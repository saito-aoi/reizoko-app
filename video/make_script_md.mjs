// =============================================
// video/make_script_md.mjs
// scenes.mjs（台本の元データ）から、人が読むための video/script.md を作る
//   audio/timing.json があれば、ナレーションの実際の長さから秒数のめやすを出す
// =============================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, TIMING, VOICE, APP_URL, splitCaption } from './scenes.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const timingFile = path.join(DIR, 'audio', 'timing.json');
const timing = fs.existsSync(timingFile) ? JSON.parse(fs.readFileSync(timingFile, 'utf8')).steps : {};

// ステップの秒数のめやす：ナレーションの長さ＋間（音声がまだなければ、1秒5文字で見積もる）
const stepSeconds = (scene, step) => {
  const t = timing[`${scene.id}_${step.id}`];
  const voice = t ? t.durationMs : step.text.length / 5 * 1000;
  return (voice + TIMING.betweenLines + TIMING.afterStep) / 1000;
};

let total = 0;
const lines = [
  '# 紹介動画の台本（自動生成）',
  '',
  '> このファイルは `video/scenes.mjs` から `node make_script_md.mjs` で作っています。台本を直すときは scenes.mjs を直してください。',
  '',
  `- 声：VOICEVOX「${VOICE.speaker}」（${VOICE.style}）、話す速さ ${VOICE.speedScale}`,
  `- 機能の見出し：${TIMING.card / 1000}秒／文と文の間：${TIMING.betweenLines / 1000}秒／字幕は1回 ${TIMING.captionMax} 文字まで`,
  `- 秒数は「ナレーションの長さ＋間」のめやすです。実際の長さは、操作が終わるまで待つので少し長くなります`,
  ''
];

SCENES.forEach((scene, index) => {
  const sceneSec = scene.steps.reduce((sum, step) => sum + stepSeconds(scene, step), 0) + TIMING.card / 1000;
  total += sceneSec;
  lines.push(`## ${index + 1}. ${scene.card.title}（約${Math.round(sceneSec)}秒）`);
  lines.push('');
  lines.push(`- 見出し：「${scene.card.title}」— ${scene.card.sub}`);
  if (scene.chapter) lines.push(`- 左上の機能名：${scene.chapter}`);
  if (scene.sample) lines.push(`- サンプルデータ：${scene.sample}`);
  lines.push('');
  lines.push('| 映す画面 | 操作 | ナレーション | 字幕 | 秒数 |');
  lines.push('|---|---|---|---|---|');
  scene.steps.forEach(step => {
    const captions = splitCaption(step.text).map(c => `「${c}」`).join('<br>');
    const reading = step.say ? `<br>（読み：${step.say}）` : '';
    lines.push(`| ${step.screen}${step.sampleBefore ? `（サンプル：${step.sampleBefore}）` : ''} | ${step.op} | ${step.text}${reading} | ${captions} | ${stepSeconds(scene, step).toFixed(1)} |`);
  });
  lines.push('');
});

lines.push(`**合計：約${Math.floor(total / 60)}分${Math.round(total % 60)}秒**（このあとにクレジットを約4秒）`);
lines.push('');
lines.push(`エンディングには公開URL（${APP_URL}）と、音楽・音声のクレジット（credits.md）を表示します。`);
lines.push('');
fs.writeFileSync(path.join(DIR, 'script.md'), lines.join('\n'), 'utf8');
console.log(`script.md を作りました（合計 約${Math.round(total)}秒）`);
