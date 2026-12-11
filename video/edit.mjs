// =============================================
// video/edit.mjs
// 編集：録画したフレーム・ナレーション・音楽を ffmpeg で1本の mp4（1920×1080・30fps）にする
//   1. フレームを、録画したときの時刻どおりの長さで並べて映像にする
//   2. ナレーションの音声を、撮影で記録した時刻（timeline.json）に置く
//   3. 音楽：ナレーション中は小さく（ナレーションより約22LU下）、ないところは少し大きく（約12LU下）。最初はフェードイン、最後はフェードアウト
//   4. 全体の音量を -16 LUFS にそろえる（2回測って合わせる）
//   出力：video/app_intro.mp4
//   ffmpeg の場所：環境変数 FFMPEG_DIR か、winget で入れた場所を自動で探す
// =============================================
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(DIR, 'out');
const AUDIO = path.join(DIR, 'audio');
const BGM = path.join(DIR, 'bgm', 'Carefree.mp3');
const RESULT = path.join(DIR, 'app_intro.mp4');

// 音の決まり
const MIX = {
  musicGapLU: -12,     // ナレーションがないとき：ナレーションの音量よりこれだけ小さく
  musicDuckLU: -22,    // ナレーション中：ナレーションの音量よりこれだけ小さく
  duckAttack: 0.35,    // 話し始める何秒前から下げ始めるか
  duckRelease: 0.6,    // 話し終わってから何秒かけて戻すか
  fadeIn: 2.0,         // 最初のフェードイン（秒）
  fadeOut: 3.0,        // 最後のフェードアウト（秒）
  targetLUFS: -16,     // 全体の音量
  truePeak: -1.5
};
const FPS = 30;
const LEAD_MS = 500;   // 撮影の開始から、見出しが出きるまで（この分を切り落とす）

// ---- ffmpeg を探す ----
function findFfmpegDir() {
  if (process.env.FFMPEG_DIR) return process.env.FFMPEG_DIR;
  const base = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(base)) {
    for (const pkg of fs.readdirSync(base).filter(n => n.startsWith('Gyan.FFmpeg'))) {
      for (const sub of fs.readdirSync(path.join(base, pkg))) {
        const bin = path.join(base, pkg, sub, 'bin');
        if (fs.existsSync(path.join(bin, 'ffmpeg.exe'))) return bin;
      }
    }
  }
  return '';   // PATH にあるものを使う
}
const BIN = findFfmpegDir();
const FFMPEG = BIN ? path.join(BIN, 'ffmpeg.exe') : 'ffmpeg';
const run = (args, opts = {}) => execFileSync(FFMPEG, ['-hide_banner', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, ...opts });
// 音の大きさ（LUFS など）を loudnorm で測る（ffmpeg は結果を stderr に出す）
function readLoudnorm(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-i', file, '-af', `loudnorm=I=${MIX.targetLUFS}:TP=${MIX.truePeak}:LRA=11:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const text = r.stderr;
  return JSON.parse(text.slice(text.lastIndexOf('{'), text.lastIndexOf('}') + 1));
}
// ---- 読みこみ ----
const timeline = JSON.parse(fs.readFileSync(path.join(OUT, 'timeline.json'), 'utf8'));
const frames = JSON.parse(fs.readFileSync(path.join(OUT, 'frames.json'), 'utf8'));
const startMs = timeline.startMs + LEAD_MS;
const endMs = timeline.endMs;
const totalSec = (endMs - startMs) / 1000;
console.log(`動画の長さ：${totalSec.toFixed(1)}秒`);

// ---- 1. 映像：フレームを時刻どおりに並べる ----
const list = [];
const usable = frames.filter((f, i) => i === frames.length - 1 || frames[i + 1].ms > startMs);   // 始まりより前のフレームは、直前の1枚だけ使う
for (let i = 0; i < usable.length; i++) {
  const from = Math.max(usable[i].ms, startMs);
  const to = i + 1 < usable.length ? Math.max(usable[i + 1].ms, startMs) : endMs;
  if (to <= from) continue;
  list.push(`file 'frames/${usable[i].name}'`, `duration ${((to - from) / 1000).toFixed(4)}`);
}
list.push(`file 'frames/${usable[usable.length - 1].name}'`);   // concat の決まりで、最後のファイルをもう一度書く
fs.writeFileSync(path.join(OUT, 'frames.txt'), list.join('\n'));
console.log('1. 映像を作っています…');
run(['-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'frames.txt'), '-vf', `fps=${FPS},format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-t', totalSec.toFixed(3), path.join(OUT, 'video.mp4')], { cwd: OUT });

// ---- 2. ナレーション：記録した時刻に置く ----
console.log('2. ナレーションを並べています…');
const narr = timeline.narration.map(n => ({ ...n, at: (n.atMs - startMs) / 1000 }));
const inputs = narr.flatMap(n => ['-i', path.join(AUDIO, n.file)]);
const delays = narr.map((n, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=mono,adelay=${Math.max(0, Math.round(n.at * 1000))}:all=1[n${i}]`);
const mixNarr = `${narr.map((_, i) => `[n${i}]`).join('')}amix=inputs=${narr.length}:normalize=0:duration=longest,apad=whole_dur=${totalSec.toFixed(3)},atrim=0:${totalSec.toFixed(3)}[out]`;
run([...inputs, '-filter_complex', [...delays, mixNarr].join(';'), '-map', '[out]', '-ac', '2', '-ar', '48000', path.join(OUT, 'narration.wav')]);

// ---- 3. 音楽：音量を測って、ナレーションに合わせて上げ下げする ----
console.log('3. 音楽の音量を合わせています…');
// ナレーションの音量は、話している部分だけで測る（無音の時間をふくめないように、各音声をつないで測る）
const concatList = narr.map(n => `file '${path.join(AUDIO, n.file).replace(/\\/g, '/')}'`).join('\n');
fs.writeFileSync(path.join(OUT, 'narr_list.txt'), concatList);
run(['-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'narr_list.txt'), '-ar', '48000', path.join(OUT, 'narr_only.wav')]);
const narrLoud = Number(readLoudnorm(path.join(OUT, 'narr_only.wav')).input_i);
const musicLoud = Number(readLoudnorm(BGM).input_i);
const gapGainDb = narrLoud + MIX.musicGapLU - musicLoud;
const duckGainDb = narrLoud + MIX.musicDuckLU - musicLoud;
console.log(`   ナレーション ${narrLoud.toFixed(1)} LUFS／音楽 ${musicLoud.toFixed(1)} LUFS → 音楽の音量 ふだん ${gapGainDb.toFixed(1)}dB・話しているあいだ ${duckGainDb.toFixed(1)}dB`);
const gGap = Math.pow(10, gapGainDb / 20);
const gDuck = Math.pow(10, duckGainDb / 20);
// 下げる量（0〜1）：話す少し前から下げはじめ、話し終わってからゆっくり戻す
const duckTerms = narr.map(n => {
  const s = n.at, e = n.at + n.durationMs / 1000;
  return `clip(min((t-${(s - MIX.duckAttack).toFixed(3)})/${MIX.duckAttack},(${(e + MIX.duckRelease).toFixed(3)}-t)/${MIX.duckRelease}),0,1)`;
});
let duckExpr = duckTerms[0];
for (let i = 1; i < duckTerms.length; i++) duckExpr = `max(${duckExpr},${duckTerms[i]})`;
const volumeExpr = `${gGap.toFixed(5)}-(${(gGap - gDuck).toFixed(5)})*(${duckExpr})`;
fs.writeFileSync(path.join(OUT, 'music_volume.txt'), `volume='${volumeExpr}':eval=frame`);
run(['-stream_loop', '-1', '-i', BGM, '-filter_complex',
  `[0:a]aresample=48000,atrim=0:${totalSec.toFixed(3)},asetpts=PTS-STARTPTS,volume='${volumeExpr}':eval=frame,afade=t=in:st=0:d=${MIX.fadeIn},afade=t=out:st=${(totalSec - MIX.fadeOut).toFixed(3)}:d=${MIX.fadeOut}[m]`,
  '-map', '[m]', '-ac', '2', path.join(OUT, 'music.wav')]);

// ---- 4. 合わせて、全体の音量をそろえる（2回目で測った値を使って正確に） ----
console.log('4. 音を合わせて、全体の音量をそろえています…');
run(['-i', path.join(OUT, 'narration.wav'), '-i', path.join(OUT, 'music.wav'), '-filter_complex', '[0:a][1:a]amix=inputs=2:normalize=0:duration=first[a]', '-map', '[a]', path.join(OUT, 'mix.wav')]);
const m = readLoudnorm(path.join(OUT, 'mix.wav'));
const norm = `loudnorm=I=${MIX.targetLUFS}:TP=${MIX.truePeak}:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
run(['-i', path.join(OUT, 'mix.wav'), '-af', `${norm},aresample=48000`, path.join(OUT, 'mix_norm.wav')]);

// ---- 5. 映像と音を1本にする ----
console.log('5. mp4 にまとめています…');
run(['-i', path.join(OUT, 'video.mp4'), '-i', path.join(OUT, 'mix_norm.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', RESULT]);
const final = readLoudnorm(RESULT);
console.log(`できました：${RESULT}（${totalSec.toFixed(1)}秒・全体の音量 ${Number(final.input_i).toFixed(1)} LUFS）`);
