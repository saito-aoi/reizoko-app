// =============================================
// video/stage.js
// 撮影ページの「監督」：台本（scenes.mjs）の順に、見出し・字幕を出し、アプリを自動で操作する
//   ・ナレーションの長さ（audio/timing.json）に合わせて、各ステップの長さを決める（話し終わる前に次へ進まない）
//   ・ナレーションを始めた時刻を console に出す（record.mjs が集めて、edit.mjs が音声をその時刻に置く）
//   ・アプリは iframe の中。同じサーバーから開くので、中の関数（loadSampleData など）を直接呼べる
// =============================================
import { SCENES, TIMING, APP_URL, CREDITS, CREDITS_MS, splitCaption } from './scenes.mjs';

const $ = id => document.getElementById(id);
const iframe = $('app');
const W = () => iframe.contentWindow;
const D = () => iframe.contentDocument;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// record.mjs に伝える記録（時刻はミリ秒）
function log(type, data = {}) {
  console.log('STAGE ' + JSON.stringify({ type, t: Date.now(), ...data }));
}

// ---- アプリの中の要素 ----

// 要素が出てくるまで待つ（セレクターか、要素を返す関数）
async function waitFor(target, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = typeof target === 'function' ? target() : D().querySelector(target);
    if (el && el.getClientRects().length > 0) return el;
    await sleep(50);
  }
  throw new Error('見つかりません: ' + target);
}

// アプリの中の要素の位置を、撮影ページの座標にする（スマホを拡大しているときも合う）
function rectOf(el) {
  const frame = iframe.getBoundingClientRect();
  const k = frame.width / iframe.offsetWidth;
  const r = el.getBoundingClientRect();
  return { left: frame.left + r.left * k, top: frame.top + r.top * k, width: r.width * k, height: r.height * k };
}

// 画面の外（上の見出し・下のタブに隠れる所も）にあれば、まん中までスクロールする
async function ensureVisible(el) {
  const r = el.getBoundingClientRect();
  const viewH = W().innerHeight;
  if (r.top >= 90 && r.bottom <= viewH - 110) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  await sleep(700);
}

// タップ：丸く広がる印を出してから押す
async function tap(target, { after = 550 } = {}) {
  const el = await waitFor(target);
  await ensureVisible(el);
  const r = rectOf(el);
  const ripple = document.createElement('div');
  ripple.className = 'ripple';
  ripple.style.left = `${r.left + r.width / 2}px`;
  ripple.style.top = `${r.top + r.height / 2}px`;
  $('ripples').appendChild(ripple);
  setTimeout(() => ripple.remove(), 900);
  await sleep(260);
  el.click();
  await sleep(after);
  return el;
}

// 文字を1文字ずつ入れる
async function typeText(target, text) {
  const el = await waitFor(target);
  el.focus();
  for (const ch of text) {
    el.value += ch;
    el.dispatchEvent(new (W().Event)('input', { bubbles: true }));
    await sleep(140);
  }
}

// 大事な場所を枠で囲む（zoom：スマホをその場所を中心に拡大する倍率）
async function focus(target, { zoom = 1 } = {}) {
  const el = await waitFor(target);
  await ensureVisible(el);
  if (zoom !== 1) await zoomTo(el, zoom);
  const r = rectOf(el);
  const pad = 10;
  const box = $('focus');
  Object.assign(box.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
  box.hidden = false;
  await sleep(350);
}
async function unfocus() {
  $('focus').hidden = true;
  if ($('phone-wrap').style.transform) {
    $('phone-wrap').style.transform = '';
    await sleep(700);
  }
}

// スマホを、要素を中心にして拡大する
async function zoomTo(el, scale) {
  const wrap = $('phone-wrap');
  wrap.style.transform = '';
  const w = wrap.getBoundingClientRect();
  const r = rectOf(el);
  wrap.style.transformOrigin = `${r.left + r.width / 2 - w.left}px ${r.top + r.height / 2 - w.top}px`;
  wrap.style.transform = `scale(${scale})`;
  await sleep(750);
}

// アプリの中をなめらかにスクロールする
async function scrollApp(dy, wait = 900) {
  W().scrollBy({ top: dy, behavior: 'smooth' });
  await sleep(wait);
}

// 名前で在庫の食材の ID を探す
const itemIdByName = name => W().loadItems().find(item => item.name === name && item.status === 'active').id;

// ---- 字幕・見出し・ナレーション ----

let timing = {};

// ナレーションを1文：始めた時刻を記録し、字幕を20文字くらいずつ出す。話し終わるまで待つ
async function say(key) {
  const t = timing[key];
  if (!t) throw new Error('音声がありません: ' + key + '（先に node tts.mjs を実行）');
  log('narration', { key, file: t.file, durationMs: t.durationMs });
  const chunks = splitCaption(t.text);
  const totalChars = chunks.reduce((sum, c) => sum + c.length, 0);
  const caption = $('caption');
  caption.hidden = false;
  for (const chunk of chunks) {
    caption.textContent = chunk;
    await sleep(t.durationMs * chunk.length / totalChars);
  }
  caption.hidden = true;
  await sleep(TIMING.betweenLines);
}

// 画面いっぱいの見出し
async function showCard({ title, sub, extra = '', credits = false }) {
  $('card-title').textContent = title;
  $('card-sub').textContent = sub || '';
  $('card-extra').innerHTML = extra;
  $('card').classList.toggle('credits', credits);
  $('card-icon').hidden = credits;
  $('card').hidden = false;
  await sleep(20);
  $('card').classList.add('show');
  await sleep(450);
}
async function hideCard() {
  $('card').classList.remove('show');
  await sleep(450);
  $('card').hidden = true;
}

function setChapter(scene) {
  $('chapter').hidden = !scene.chapter;
  $('chapter-text').textContent = scene.chapter || '';
  $('side-title').textContent = scene.card.title;
  $('side-sub').textContent = scene.card.sub;
  $('side').classList.toggle('show', Boolean(scene.chapter));
}

// ---- サンプルデータ ----

// サンプルデータを入れて、ホームのいちばん上から始める（チュートリアル・タブのヒントは出さない）
async function loadSample(kind) {
  const w = W();
  if (kind === 'empty') {
    // はじめて開いたとき（撮影は新しいブラウザなので、最初はこの状態）。チュートリアルが動いていなければ始める
    if (!w.eval('isTutorialActive()')) {
      w.loadSampleData('empty');
      w.startTutorial();
    }
    return;
  }
  w.eval('if (isTutorialActive()) endTutorial(true)');
  w.closeSheet();
  D().querySelectorAll('.effect-layer').forEach(el => el.remove());
  w.loadSampleData(kind);
  w.localStorage.setItem('fridge.tutorial', JSON.stringify({ status: 'done' }));
  w.localStorage.setItem('fridge.tips', JSON.stringify({ recipe: 1, lookup: 1, shopping: 1, record: 1 }));
  w.eval(`homeState.storage = 'すべて'; homeState.category = 'すべて'; homeState.search = ''; homeState.searchOpen = false;
          homeState.expiryFilter = null; recordSection = 'review'; recordMonth = null; gachaReturnHash = '#home';`);
  if (w.location.hash !== '#home') w.location.hash = '#home';
  await sleep(400);
  w.renderApp();
  w.scrollTo(0, 0);
  D().getElementById('toast').hidden = true;
  await sleep(300);
}

// ---- シーンごとの操作（scenes.mjs の act） ----

const bubble = key => `#tutorial-layer .tutorial-bubble[data-key="${key}"]:not([hidden])`;
const practice = () => W().eval('tutorial && tutorial.practice');

const ACTS = {
  async none() {},

  // ---- はじめての使い方（チュートリアルをそのまま進める） ----
  async tutorialWelcome() {
    await sleep(1500);
    await tap('#tutorial-layer .tutorial-bubble [data-action="tutorial-start"]');
  },
  async tutorialRegister() {
    await tap('.home-header [data-action="open-register"]');
    await tap('#sheet [data-action="register-select-food"][data-name="もやし"]');
    await focus('#sheet .selected-food-expiry');
    await sleep(1300);
    await unfocus();
    await tap('#sheet [data-action="register-submit"]');
    await waitFor(bubble('partner-point'));
  },
  async tutorialPartner() {
    await sleep(600);
    await tap('#tutorial-layer [data-action="tutorial-gacha"]');
    await waitFor(bubble('partner-draw'));
    await tap('[data-action="draw-gacha"]', { after: 300 });
    await waitFor('.gacha-effect.is-done', 12000);
    await sleep(1000);
    await tap('.gacha-result [data-action="gacha-close"]');
    await waitFor(bubble('used-point'));
  },
  async tutorialUsed() {
    const p = practice();
    await sleep(500);
    await tap(`.item-row[data-id="${p.usedId}"] .icon-button.used`);
    await waitFor(bubble('used-to-pet'));
    await sleep(500);
    await tap('.pet-card');
    await waitFor(bubble('used-feed'));
    await tap(`.food-stock-item[data-id="${p.usedId}"]`);
    await waitFor(bubble('used-grew'), 8000);
    await focus('.pet-meters');
    await sleep(1200);
    await unfocus();
  },
  async tutorialWaste() {
    const p = practice();
    await tap('#tutorial-layer [data-action="tutorial-next"]');
    await waitFor(bubble('waste-point'));
    await sleep(300);
    await tap(`.item-row[data-id="${p.wasteId}"] .icon-button.discard`);
    await sleep(300);
    await tap('#sheet .reason-chip');
    await tap('#sheet [data-action="discard-confirm"]');
    await waitFor(bubble('waste-hurt'), 15000);
    await focus('.pet-card .hp-bar');
    await sleep(1400);
    await unfocus();
  },
  async tutorialSoon() {
    await tap('#tutorial-layer [data-action="tutorial-next"]');
    await waitFor(bubble('soon'));
    await sleep(1000);
    await tap('#tutorial-layer [data-action="tutorial-finish"]');
    await sleep(500);
    await tap('[data-action="recipe-from-soon"]');
    await sleep(700);
    await focus('.chip-row.wrap');
    await sleep(1300);
    await unfocus();
  },

  // ---- 開封・冷凍 ----
  async openItem() {
    await tap(`.item-row[data-id="${itemIdByName('チーズ')}"] .item-body`, { after: 900 });
    await tap('[data-action="mark-opened"]', { after: 600 });
    await focus('.expiry-sheet-expiry', { zoom: 1.3 });   // 開封後の期限（目安が入っている・変えられる）
    await sleep(1400);
    await unfocus();
    await tap('[data-action="expiry-sheet-confirm"]', { after: 400 });
    await focus('.managed-card', { zoom: 1.3 });
    await sleep(1400);
    await unfocus();
  },
  async freezeItem() {
    await tap('.back-button', { after: 800 });
    await tap(`.item-row[data-id="${itemIdByName('にんじん')}"] .item-body`, { after: 900 });
    await tap('[data-action="freeze"]', { after: 600 });
    await tap('[data-action="expiry-sheet-confirm"]', { after: 400 });
    await focus('#toast');
    await sleep(1200);
    await focus('.managed-card');
    await sleep(1000);
    await unfocus();
  },

  // ---- 捨てる前の確認と警告（ピンチ） ----
  async wasteIntro() {
    W().maybeShowWasteIntro();
    await sleep(3200);
    await focus('.waste-banner', { zoom: 1.25 });
    await sleep(1800);
    await unfocus();
  },
  async wasteConfirm() {
    await tap('.item-list .item-row .icon-button.discard', { after: 800 });
    await focus('#sheet .discard-price');
    await sleep(1100);
    await focus('#sheet .change-row');
    await sleep(1300);
    $('focus').hidden = true;
    await tap('#sheet .reason-chip');
    await tap('#sheet [data-action="discard-confirm"]', { after: 2600 });
  },

  // ---- 育成キャラ（ピンチ：瀕死） ----
  async petDying() {
    await tap('.pet-card', { after: 1000 });
    await focus('.pet-meters');
    await sleep(1200);
    await focus('.pet-warnings');
    await sleep(1200);
    await unfocus();
  },
  async petFeed() {
    for (let i = 0; i < 3; i++) {
      await tap('.food-stock-item', { after: 1400 });
    }
  },

  // ---- ガチャとキャラ図鑑 ----
  async gachaDraw() {
    W().location.hash = '#gacha';
    await sleep(1000);
    await tap('[data-action="draw-gacha"]', { after: 300 });
    await waitFor('.gacha-effect.is-done', 12000);
    await sleep(900);
    await tap('.gacha-result [data-action="gacha-again"]', { after: 400 });
    await waitFor(() => [...D().querySelectorAll('.gacha-effect.is-done')].find(el => !el.classList.contains('closing')), 12000);
    await sleep(900);
    await tap('.gacha-result [data-action="gacha-close"]');
  },
  async gachaDex() {
    W().eval("recordSection = 'chars'");
    W().location.hash = '#record';
    await sleep(1200);
    await scrollApp(600, 1200);
    await scrollApp(700, 1200);
  },

  // ---- 調べる ----
  async lookup() {
    await tap('.tab[data-tab="lookup"]', { after: 900 });
    await tap('[data-action="lookup-food"]');
    await tap('[data-action="lookup-topic"][data-value="切り方"]');
    await focus('#lookup-result');
    await sleep(1800);
    await unfocus();
  },

  // ---- 買い物リスト ----
  async shopping() {
    await tap('.tab[data-tab="shopping"]', { after: 900 });
    await tap('#shopping-input', { after: 200 });
    await typeText('#shopping-input', 'ツナ缶');
    await tap('#shopping-form button[type="submit"]', { after: 700 });
    const row = () => [...D().querySelectorAll('.shopping-row')].find(r => r.textContent.includes('ツナ缶'));
    await tap(() => row() && row().querySelector('.check-button'), { after: 800 });
    await focus(() => row() && row().querySelector('.register-from-shopping'));
    await sleep(1600);
    await unfocus();
  },

  // ---- 記録 ----
  async record() {
    await tap('.tab[data-tab="record"]', { after: 1400 });
    await focus('.waste-hero', { zoom: 1.15 });
    await sleep(1200);
    await unfocus();
    await focus('.trend-card');
    await sleep(1100);
    await focus('.reason-card');
    await sleep(1100);
    await unfocus();
  },

  // ---- ルールブック ----
  async rules() {
    await tap('.home-header [data-action="open-rules"]', { after: 1000 });
    await tap('#rule-expiry summary', { after: 800 });
    await focus('#rule-expiry');
    await sleep(1600);
    await unfocus();
  }
};

// ---- 全体の流れ ----

async function run() {
  timing = (await (await fetch('audio/timing.json', { cache: 'no-store' })).json()).steps;
  log('start');
  for (const scene of SCENES) {
    log('scene', { id: scene.id });
    if (scene.type === 'opening') {
      setChapter(scene);
      await showCard(scene.card);
      for (const step of scene.steps) await say(`${scene.id}_${step.id}`);
      await sleep(400);
      continue;
    }
    if (scene.type === 'ending') {
      setChapter(scene);
      await showCard({ ...scene.card, extra: `<span class="url">${APP_URL}</span>` });
      for (const step of scene.steps) await say(`${scene.id}_${step.id}`);
      await sleep(1200);
      $('card').classList.remove('show');
      await sleep(450);
      await showCard({ title: 'クレジット', sub: '', extra: CREDITS.join('<br>'), credits: true });
      await sleep(CREDITS_MS);
      continue;
    }
    // 機能の見出し → そのあいだにサンプルデータを入れる → 操作
    await showCard(scene.card);
    const shownAt = Date.now();
    if (scene.sample) await loadSample(scene.sample);
    setChapter(scene);
    await sleep(Math.max(0, TIMING.card - (Date.now() - shownAt)));
    await hideCard();
    await sleep(400);
    for (const step of scene.steps) {
      if (step.sampleBefore) await loadSample(step.sampleBefore);
      await Promise.all([say(`${scene.id}_${step.id}`), ACTS[step.act](step)]);
      await sleep(TIMING.afterStep);
    }
  }
  log('end');
}

// アプリの読み込みを待ってから、準備完了にする
iframe.addEventListener('load', async () => {
  await waitFor('.home-header', 15000);
  await sleep(500);
  window.runStage = run;
  window.stageReady = true;
  if (new URLSearchParams(location.search).has('play')) run();   // ふつうのブラウザで ?play を付けて開いたとき
});
