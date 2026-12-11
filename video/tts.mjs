// =============================================
// video/tts.mjs
// 台本（scenes.mjs）のナレーションを、VOICEVOX で音声（wav）にする
//   前もって VOICEVOX を起動しておく（アプリを開くか、vv-engine/run.exe。http://127.0.0.1:50021 で待ち受ける）
//   出力：video/audio/シーン_ステップ.wav と video/audio/timing.json（各音声の長さ・読み）
//   読みの確認：timing.json の kana（カタカナの読み）を見て、まちがっていれば scenes.mjs の say をひらがなで直す
// =============================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, VOICE } from './scenes.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(DIR, 'audio');
const ENGINE = process.env.VOICEVOX_URL || 'http://127.0.0.1:50021';
fs.mkdirSync(OUT, { recursive: true });

// キャラクター名とスタイル名から、声の番号を探す
async function findStyleId() {
  const speakers = await (await fetch(`${ENGINE}/speakers`)).json();
  const speaker = speakers.find(s => s.name === VOICE.speaker);
  if (!speaker) throw new Error(`VOICEVOX に「${VOICE.speaker}」が見つかりません`);
  const style = speaker.styles.find(s => s.name === VOICE.style) || speaker.styles[0];
  return style.id;
}

// wav の長さ（ミリ秒）：ヘッダーから計算する
function wavDurationMs(buffer) {
  const byteRate = buffer.readUInt32LE(28);
  let offset = 12;
  while (offset < buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (id === 'data') return Math.round(size / byteRate * 1000);
    offset += 8 + size;
  }
  throw new Error('wav の data が見つかりません');
}

const styleId = await findStyleId();
const timing = {};
for (const scene of SCENES) {
  for (const step of scene.steps) {
    const key = `${scene.id}_${step.id}`;
    const text = step.say || step.text;
    const query = await (await fetch(`${ENGINE}/audio_query?speaker=${styleId}&text=${encodeURIComponent(text)}`, { method: 'POST' })).json();
    Object.assign(query, {
      speedScale: VOICE.speedScale, pitchScale: VOICE.pitchScale, intonationScale: VOICE.intonationScale,
      volumeScale: VOICE.volumeScale, prePhonemeLength: VOICE.prePhonemeLength, postPhonemeLength: VOICE.postPhonemeLength,
      outputSamplingRate: 48000
    });
    const response = await fetch(`${ENGINE}/synthesis?speaker=${styleId}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query)
    });
    const wav = Buffer.from(await response.arrayBuffer());
    const file = `${key}.wav`;
    fs.writeFileSync(path.join(OUT, file), wav);
    timing[key] = { file, durationMs: wavDurationMs(wav), text: step.text, kana: query.kana };
    console.log(`${key}\t${(timing[key].durationMs / 1000).toFixed(1)}秒\t${query.kana}`);
  }
}
fs.writeFileSync(path.join(OUT, 'timing.json'), JSON.stringify({ voice: VOICE, styleId, steps: timing }, null, 2), 'utf8');
const total = Object.values(timing).reduce((sum, t) => sum + t.durationMs, 0);
console.log(`合計 ${(total / 1000).toFixed(1)} 秒（${Object.keys(timing).length} 文）`);
