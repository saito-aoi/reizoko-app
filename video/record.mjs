// =============================================
// video/record.mjs
// 撮影：小さなサーバーでアプリと撮影ページを出し、新しいブラウザ（データが空）で stage.html を自動で動かして録画する
//   ・録画は Chrome の画面の送り出し（CDP の screencast）で、1枚ずつ JPEG と時刻を保存する（画質がよく、時刻が正確）
//   ・ナレーションを始めた時刻（stage.js の console）を、録画の始まりからのミリ秒にして保存する
//   出力：video/out/frames/*.jpg、video/out/frames.json（各フレームの時刻）、video/out/timeline.json（ナレーションの時刻）
//   使い方：node record.mjs（Chrome が入っていること。Playwright 同梱のブラウザを使うときは BROWSER_CHANNEL= を空にする）
// =============================================
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '..');                 // アプリのフォルダ（index.html がある所）
const OUT = path.join(DIR, 'out');
const FRAMES = path.join(OUT, 'frames');
const PORT = 8765;
const SEED = 20261211;                                 // ガチャの結果などを毎回同じにするための数

// ---- アプリのフォルダを出す小さなサーバー ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(ROOT, urlPath);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(resolve => server.listen(PORT, '127.0.0.1', resolve));

fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });

// ---- ブラウザ（毎回まっさらな状態） ----
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: 'ja-JP' });
// 乱数を固定する（アプリの iframe の中にも効く）
await context.addInitScript(seed => {
  let s = seed >>> 0;
  Math.random = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}, SEED);
const page = await context.newPage();

const events = [];
page.on('console', msg => {
  const text = msg.text();
  if (text.startsWith('STAGE ')) {
    const event = JSON.parse(text.slice(6));
    events.push(event);
    if (event.type !== 'narration') console.log(`  ${event.type} ${event.id || ''}`);
  } else if (msg.type() === 'error') {
    console.log('  [ブラウザのエラー]', text);
  }
});
page.on('pageerror', error => console.log('  [ページのエラー]', error.message));

await page.goto(`http://127.0.0.1:${PORT}/video/stage.html`);
await page.waitForFunction(() => window.stageReady === true, null, { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);

// ---- 録画（フレームが来るたびに保存） ----
const cdp = await context.newCDPSession(page);
const frames = [];
let frameNo = 0;
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const name = `f${String(++frameNo).padStart(6, '0')}.jpg`;
  fs.writeFileSync(path.join(FRAMES, name), Buffer.from(data, 'base64'));
  frames.push({ name, t: metadata.timestamp * 1000 });
  try {
    await cdp.send('Page.screencastFrameAck', { sessionId });
  } catch (e) { /* 止めたあとは無視 */ }
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
await new Promise(resolve => setTimeout(resolve, 500));

console.log('撮影を始めます');
const started = Date.now();
await page.evaluate(() => window.runStage());
await new Promise(resolve => setTimeout(resolve, 300));
await cdp.send('Page.stopScreencast');
console.log(`撮影が終わりました（${((Date.now() - started) / 1000).toFixed(1)}秒・${frames.length}枚）`);

// ---- 時刻をそろえて保存（0 ＝ 最初のフレーム） ----
const t0 = frames[0].t;
const startEvent = events.find(e => e.type === 'start');
const endEvent = events.find(e => e.type === 'end');
fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify(frames.map(f => ({ name: f.name, ms: Math.round(f.t - t0) })), null, 0));
fs.writeFileSync(path.join(OUT, 'timeline.json'), JSON.stringify({
  startMs: startEvent.t - t0,
  endMs: endEvent.t - t0,
  narration: events.filter(e => e.type === 'narration').map(e => ({ key: e.key, file: e.file, atMs: e.t - t0, durationMs: e.durationMs })),
  scenes: events.filter(e => e.type === 'scene').map(e => ({ id: e.id, atMs: e.t - t0 }))
}, null, 2));

await browser.close();
server.close();
