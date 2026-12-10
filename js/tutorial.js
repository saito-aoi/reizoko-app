// =============================================
// tutorial.js
// はじめて使う人向けのチュートリアルと、タブごとのひとことヒント
//   説明を読ませるのではなく、実際に操作しながら覚えてもらう。右上の「スキップ」でいつでもやめられる
//   流れ：0. ようこそ → 1. 登録（実際に登録する）→ 2. 使い切った／捨てた → 3. 期限とレシピ → 4. パートナー（実際にガチャを引く）
//   見た目：示す部分以外を暗くし、示す部分を丸く切り抜く。ヒント（吹き出し）は1回に1つ・2行以内・手書き風の字体
//   キーボード：Esc でスキップ、Enter で次へ。「視差効果を減らす」設定では動きを止める（style.css）
//   保存（fridge.tutorial）：{ status: 'done'（最後まで見た）/'skipped'（スキップした）, at: 日付, ticketGiven: チケットを渡したか }
// =============================================

// 進み具合「1／4」の分母（0. ようこそは数えない）
const TUTORIAL_STEP_COUNT = 4;

// 動いているチュートリアル（動いていなければ null）
//   step：'welcome' / 'register' / 'finish' / 'soon' / 'partner'
//   phase：ステップの中の段階（下の showTutorialStep を参照）
//   itemId：1. で登録した食材の ID（2. で示す）
let tutorial = null;

// ---- 保存 ----

function loadTutorialState() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEYS.tutorial) || 'null');
    return data && typeof data === 'object' ? data : {};
  } catch (e) {
    return {};
  }
}

function saveTutorialState(changes) {
  try {
    localStorage.setItem(STORAGE_KEYS.tutorial, JSON.stringify({ ...loadTutorialState(), ...changes }));
  } catch (e) {
    console.error('チュートリアルの状態を保存できませんでした', e);
  }
}

// 保存データが何もない（はじめてアプリを開いた）か。ガチャのチケットなどを作る前に調べる
function hasNoSavedData() {
  try {
    return Object.values(STORAGE_KEYS).every(key => localStorage.getItem(key) === null);
  } catch (e) {
    return false;
  }
}

// チュートリアルが動いているか（ほかのファイルから使う）
function isTutorialActive() {
  return tutorial !== null;
}

// 3. のステップで「もうすぐムダになる食材」カードを示しているか（0件でも見本のカードを出すため。home.js）
function isTutorialShowingSoonCard() {
  return tutorial !== null && tutorial.step === 'soon';
}

// ---- 始める・終える ----

// チュートリアルを始める（はじめて開いたとき・サンプルの「はじめて使う状態」・ルールブックのボタン）
function startTutorial() {
  closeSheet();
  homeState.storage = 'すべて';
  homeState.category = 'すべて';
  homeState.search = '';
  homeState.searchOpen = false;
  homeState.expiryFilter = null;
  tutorial = { step: 'welcome', phase: 'card', itemId: null };
  ensureTutorialLayer();
  if ((location.hash || '#home') !== '#home') navigate('#home');
  else renderApp();
  showTutorialStep();
}

// 終える（completed：最後まで見たか。false ならスキップ）
function endTutorial(completed) {
  if (!tutorial) return;
  tutorial = null;
  saveTutorialState({ status: completed ? 'done' : 'skipped', at: today() });
  const layer = document.getElementById('tutorial-layer');
  if (layer) layer.remove();
  document.body.classList.remove('tutorial-on');
  if ((location.hash || '#home') === '#home') renderApp();   // 見本のカードを消す
  if (!completed) showToast('チュートリアルをスキップしました。ルールブックからいつでも見られます');
}

// ---- 画面の部品 ----

// チュートリアルの層（暗くする部分・切り抜き・吹き出し・スキップ）を1つだけ作る
function ensureTutorialLayer() {
  let layer = document.getElementById('tutorial-layer');
  if (layer) return layer;
  layer = document.createElement('div');
  layer.id = 'tutorial-layer';
  layer.className = 'tutorial-layer';
  layer.innerHTML = `
    <div class="tutorial-dim" hidden></div>
    <div class="tutorial-spot" hidden></div>
    <div class="tutorial-bubble" role="dialog" aria-modal="false" aria-live="polite" hidden></div>
    <button class="tutorial-skip" data-action="tutorial-skip">スキップ</button>`;
  document.body.appendChild(layer);
  document.body.classList.add('tutorial-on');
  return layer;
}

// 吹き出しの中身を作る
//   lines：文（2行まで）、buttons：[{ label, action, primary }]、center：画面のまん中に出す（ようこそ）
function renderTutorialBubble({ stepNo, lines, buttons = [], center = false }) {
  return `
    ${stepNo ? `<div class="tutorial-progress">${stepNo}／${TUTORIAL_STEP_COUNT}</div>` : ''}
    ${center ? '<div class="tutorial-welcome-emoji" aria-hidden="true">🧊</div>' : ''}
    <p class="tutorial-text">${lines.map(escapeHtml).join('<br>')}</p>
    ${buttons.length ? `
      <div class="tutorial-buttons">
        ${buttons.map(b => `<button class="${b.primary ? 'primary-button' : 'outline-button'} small" data-action="${b.action}">${escapeHtml(b.label)}</button>`).join('')}
      </div>` : ''}`;
}

// 今のステップを表示する（画面を描き直したあとにも呼ぶ）
//   target：切り抜いて示す要素のセレクター（null なら画面全体を暗くして、まん中に吹き出し）
//   allow：押してよい要素のセレクター（それ以外のクリックは止める）
function showTutorialStep() {
  if (!tutorial) return;
  const layer = ensureTutorialLayer();
  const config = getTutorialStepConfig();
  tutorial.config = config;
  layer.classList.toggle('is-hidden', Boolean(config.hidden));
  const bubble = layer.querySelector('.tutorial-bubble');
  if (config.hidden) {
    bubble.hidden = true;
    bubble.dataset.key = '';   // また出すときに、中身とカーソルを作り直す
    positionTutorial();
    return;
  }
  const html = renderTutorialBubble(config);
  if (bubble.dataset.key !== config.key) {
    bubble.innerHTML = html;
    bubble.dataset.key = config.key;
    bubble.setAttribute('aria-label', `チュートリアル ${config.stepNo ? config.stepNo + '／' + TUTORIAL_STEP_COUNT : 'ようこそ'}`);
    bubble.hidden = false;
    // 示す部分を画面に入れてから位置を決める
    const target = config.target ? document.querySelector(config.target) : null;
    if (target && config.scroll !== false) target.scrollIntoView({ block: 'center', behavior: 'auto' });   // すぐに動かす（切り抜きの位置がずれないように。切り抜き自体はなめらかに動く）
    // キーボードで続けられるように、次に押すボタン（なければ示した部分）にカーソルを置く
    const focusTarget = bubble.querySelector('.primary-button') || (config.allow ? document.querySelector(config.allow) : null);
    if (focusTarget) setTimeout(() => focusTarget.focus({ preventScroll: true }), 50);
  }
  // 画面の切り替え・スクロール・浮き上がる動きのあいだも、示す部分を追いかける
  followTutorialTarget();
}

// ステップごとの表示の決まり
function getTutorialStepConfig() {
  const t = tutorial;
  if (t.step === 'welcome') {
    const buttons = [{ label: 'はじめる', action: 'tutorial-start', primary: true }];
    // 冷蔵庫が空のときだけ「サンプルデータで試す」を出す（今のデータを置きかえてしまわないように）
    if (getActiveItems().length === 0) buttons.push({ label: 'サンプルデータで試す', action: 'tutorial-sample' });
    return { key: 'welcome', center: true, lines: ['冷蔵庫の食材を期限内に使い切って、', 'ムダを減らすアプリです'], buttons };
  }
  if (t.step === 'register') {
    // 登録シートを開いているあいだは、暗くするのをやめて、シートの中のヒントに任せる（register.js）
    if (t.phase === 'sheet') return { key: 'register-sheet', hidden: true };
    return {
      key: 'register', stepNo: 1, target: '.home-header [data-action="open-register"]', allow: '.home-header [data-action="open-register"]',
      lines: ['まずは食材を1つ登録してみよう', '「＋登録」を押してください'], scroll: false
    };
  }
  if (t.step === 'finish') {
    if (t.phase === 'wait') return { key: 'finish-wait', hidden: true };
    const row = `.item-row[data-id="${t.itemId}"]`;
    if (t.phase === 'used') {
      return { key: 'finish-used', stepNo: 2, target: `${row} .icon-button.used`,
        lines: ['使い切ったら ✓ を押します', '期限内ならパートナーのごはんに！'], buttons: [{ label: '次へ', action: 'tutorial-next', primary: true }] };
    }
    return { key: 'finish-discard', stepNo: 2, target: `${row} .icon-button.discard`,
      lines: ['捨ててしまったら ゴミ箱 を押します', '捨てた金額が記録に残ります'], buttons: [{ label: '次へ', action: 'tutorial-next', primary: true }] };
  }
  if (t.step === 'soon') {
    return { key: 'soon', stepNo: 3, target: '.soon-card',
      lines: ['期限が近い食材はここに出ます', 'ここからレシピも探せます'], buttons: [{ label: '次へ', action: 'tutorial-next', primary: true }] };
  }
  // 4. パートナー
  if (t.phase === 'drawing') return { key: 'partner-drawing', hidden: true };
  if (t.phase === 'draw') {
    return { key: 'partner-draw', stepNo: 4, target: '[data-action="draw-gacha"]', allow: '[data-action="draw-gacha"]',
      lines: ['「1回引く」を押してみよう'] };
  }
  if (t.phase === 'end') {
    return { key: 'partner-end', stepNo: 4, target: '.pet-card',
      lines: ['食材を使い切るとごはんになって、', 'パートナーが育ちます'], buttons: [{ label: 'おわり', action: 'tutorial-finish', primary: true }] };
  }
  // phase 'point'：ホームのパートナーのカードを示して、ガチャへ
  const pet = getOrCreatePet();
  return { key: 'partner-point', stepNo: 4, target: '.pet-card',
    lines: [t.ticketMessage || 'チケットが1枚あります',
      hasPartner(pet) ? 'ガチャでキャラを増やそう' : 'ガチャでパートナーを決めよう'],
    buttons: [{ label: 'ガチャを引く', action: 'tutorial-gacha', primary: true }] };
}

// しばらくのあいだ（TUTORIAL_FOLLOW_MS）、毎コマ位置を合わせ直す
const TUTORIAL_FOLLOW_MS = 1500;   // 一覧が上から順に浮き上がる動き（app.js）が終わるまで
let tutorialFollowUntil = 0;
function followTutorialTarget() {
  const running = performance.now() < tutorialFollowUntil;
  tutorialFollowUntil = performance.now() + TUTORIAL_FOLLOW_MS;
  positionTutorial();
  if (running) return;   // すでに追いかけている
  const tick = () => {
    if (!tutorial) return;
    positionTutorial();
    if (performance.now() < tutorialFollowUntil) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// 切り抜きと吹き出しの位置を、示す部分に合わせる
function positionTutorial() {
  if (!tutorial || !tutorial.config) return;
  const layer = document.getElementById('tutorial-layer');
  if (!layer) return;
  const config = tutorial.config;
  const dim = layer.querySelector('.tutorial-dim');
  const spot = layer.querySelector('.tutorial-spot');
  const bubble = layer.querySelector('.tutorial-bubble');
  if (config.hidden) {
    dim.hidden = true;
    spot.hidden = true;
    layer.querySelector('.tutorial-skip').classList.remove('is-bottom');
    return;
  }
  const target = config.target ? document.querySelector(config.target) : null;
  bubble.classList.toggle('is-center', !target);
  if (!target) {
    // 示す部分がない：画面全体を暗くして、吹き出しはまん中
    dim.hidden = false;
    spot.hidden = true;
    layer.querySelector('.tutorial-skip').classList.remove('is-bottom');
    bubble.style.left = bubble.style.top = bubble.style.bottom = '';
    return;
  }
  dim.hidden = true;
  spot.hidden = false;
  const rect = target.getBoundingClientRect();
  const pad = 6;
  const width = rect.width + pad * 2;
  const height = rect.height + pad * 2;
  spot.style.left = `${rect.left - pad}px`;
  spot.style.top = `${rect.top - pad}px`;
  spot.style.width = `${width}px`;
  spot.style.height = `${height}px`;
  // 小さいボタンは丸く、大きいカードは角を丸めて切り抜く
  spot.style.borderRadius = Math.min(width, height) < 96 ? '999px' : '28px';
  // 「スキップ」が示す部分（「＋登録」など）に重なるときは、画面の下（タブの上）に移す。押しまちがえないように
  avoidSkipOverlap(layer.querySelector('.tutorial-skip'), rect);

  // 吹き出し：示す部分が画面の上半分なら下に、下半分なら上に出す
  const margin = 16;
  const gap = 14;
  const bubbleWidth = Math.min(320, window.innerWidth - margin * 2);
  bubble.style.width = `${bubbleWidth}px`;
  const centerX = rect.left + rect.width / 2;
  const left = Math.max(margin, Math.min(window.innerWidth - margin - bubbleWidth, centerX - bubbleWidth / 2));
  bubble.style.left = `${left}px`;
  bubble.style.setProperty('--arrow-x', `${Math.max(20, Math.min(bubbleWidth - 20, centerX - left))}px`);
  const below = rect.top + rect.height / 2 < window.innerHeight / 2;
  bubble.classList.toggle('is-below', below);
  bubble.classList.toggle('is-above', !below);
  if (below) {
    bubble.style.top = `${rect.bottom + pad + gap}px`;
    bubble.style.bottom = '';
  } else {
    bubble.style.top = '';
    bubble.style.bottom = `${window.innerHeight - rect.top + pad + gap}px`;
  }
}

// 「スキップ」と示す部分が重なる（近すぎる）か調べて、重なるなら下に移す
const SKIP_CLEARANCE = 12;   // 示す部分とのあいだに、最低これだけあける（px）
const SKIP_TOP_BAND = 80;     // 示す部分の上の端が「スキップの下の端＋これ」より上なら、スキップを下に移す（px）
function avoidSkipOverlap(skip, targetRect) {
  if (!skip) return;
  skip.classList.remove('is-bottom');
  const r = skip.getBoundingClientRect();
  const c = SKIP_CLEARANCE;
  const overlaps = r.left < targetRect.right + c && r.right > targetRect.left - c
    && r.top < targetRect.bottom + c && r.bottom > targetRect.top - c;
  // 示す部分が画面の上のほう（スキップと同じ高さのあたり）にあるときも、重なっていなくても下に移す
  //   スマホでは文字の読み込みや画面上の切り欠き（ノッチ）で位置が少しずれることがあるので、余裕を持たせる
  const inTopBand = targetRect.top < r.bottom + SKIP_TOP_BAND;
  if (overlaps || inTopBand) skip.classList.add('is-bottom');
}

// ---- 進める ----

function goTutorialStep(step, phase = null) {
  if (!tutorial) return;
  tutorial.step = step;
  tutorial.phase = phase;
  showTutorialStep();
}

// ステップを変えてから、ホームを描き直す（描き直したあとに、そのステップの表示が出る）
function goTutorialStepOnHome(step, phase = null) {
  if (!tutorial) return;
  tutorial.step = step;
  tutorial.phase = phase;
  if ((location.hash || '#home') !== '#home') navigate('#home');   // 画面が変わったら、描き直しのあとに表示される
  else renderApp();
}

// 2. 使い切った／捨てた：登録した食材が一覧に見えるように、ホームの絞り込みを外して示す
function startFinishStep() {
  if (!tutorial) return;
  const item = tutorial.itemId ? findItem(tutorial.itemId) : null;
  if (!item || item.status !== STATUS.active) {
    startSoonStep();
    return;
  }
  homeState.storage = 'すべて';
  homeState.category = 'すべて';
  homeState.search = '';
  homeState.searchOpen = false;
  homeState.expiryFilter = null;
  goTutorialStepOnHome('finish', 'used');
}

// 3. 期限とレシピ：期限が近い食材がなくても、見本のカードを出す（home.js）
function startSoonStep() {
  goTutorialStepOnHome('soon');
}

// 4. パートナー：チケットがなければ1回だけ渡す。それでもなければ、ガチャは飛ばして最後の説明へ
function startPartnerStep() {
  if (!tutorial) return;
  const state = loadTutorialState();
  const gacha = loadGachaState();
  tutorial.ticketMessage = null;
  if (gacha.tickets < 1 && !state.ticketGiven) {
    addGachaTickets(GACHA_TICKET_RULES.tutorial);
    tutorial.ticketMessage = `チケットを${GACHA_TICKET_RULES.tutorial}枚どうぞ`;
  } else if (gacha.tickets >= 1) {
    tutorial.ticketMessage = `チケットが${gacha.tickets}枚あります`;
  }
  saveTutorialState({ ticketGiven: true });   // はじめてのチケットが残っていたときも、それを渡したことにする
  goTutorialStepOnHome('partner', loadGachaState().tickets < 1 ? 'end' : 'point');
}

// ほかのファイルからの知らせ
//   'item-added'（register.js）：食材を登録した／'sheet-opened'・'sheet-closed'（sheet.js）／'gacha-closed'（gacha.js）
function tutorialNotify(event, detail) {
  if (!tutorial) return;
  if (event === 'sheet-opened' && tutorial.step === 'register') {
    goTutorialStep('register', 'sheet');
  } else if (event === 'sheet-closed' && tutorial.step === 'register' && tutorial.phase === 'sheet') {
    // 登録せずに閉じた：もう一度「＋登録」を示す（登録したときは item-added が先に来ている）
    setTimeout(() => { if (tutorial && tutorial.step === 'register') goTutorialStep('register', null); }, 0);
  } else if (event === 'item-added' && tutorial.step === 'register') {
    tutorial.itemId = detail;
    tutorial.step = 'finish';   // シートが閉じた知らせより先に、次のステップに進めておく
    tutorial.phase = 'wait';    // 一覧が描き直されるまでは何も出さない
    setTimeout(startFinishStep, 300);   // 「登録しました」のお知らせと一覧の描き直しを待つ
  } else if (event === 'gacha-closed' && tutorial.step === 'partner') {
    goTutorialStepOnHome('partner', 'end');
  }
}

// 1. のステップで登録シートを開いているときに、シートの上に出すヒント（register.js）
function renderTutorialSheetHint() {
  if (!tutorial || tutorial.step !== 'register') return '';
  return `
    <div class="tutorial-sheet-hint" role="note">
      <span class="tutorial-progress">1／${TUTORIAL_STEP_COUNT}</span>
      <span class="tutorial-text">下の食材を1つ選んで、<br>「冷蔵庫に登録」を押してみよう</span>
    </div>`;
}

// 画面を描き直したあと（app.js の renderApp から）
function afterRenderTutorial() {
  if (tutorial) showTutorialStep();
}

// ---- ボタンの動き ----

ACTIONS['tutorial-skip'] = () => endTutorial(false);

// 0. ようこそ：「はじめる」
ACTIONS['tutorial-start'] = () => goTutorialStep('register');

// 0. ようこそ：「サンプルデータで試す」（標準のデモを入れて、そのまま続ける）
ACTIONS['tutorial-sample'] = () => {
  try {
    loadSampleData('standard');
  } catch (e) {
    console.error(e);
    showToast('保存容量が足りないため、サンプルデータを入れられませんでした');
  }
  renderApp();
  goTutorialStep('register');
};

// 「次へ」
ACTIONS['tutorial-next'] = () => {
  if (!tutorial) return;
  if (tutorial.step === 'finish' && tutorial.phase === 'used') goTutorialStep('finish', 'discard');
  else if (tutorial.step === 'finish') startSoonStep();
  else if (tutorial.step === 'soon') startPartnerStep();
};

// 4. 「ガチャを引く」：ガチャの画面を開いて「1回引く」を示す
ACTIONS['tutorial-gacha'] = () => {
  gachaReturnHash = '#home';
  tutorial.phase = 'draw';
  navigate('#gacha');
};

ACTIONS['tutorial-finish'] = () => {
  endTutorial(true);
  showToast('準備ができました。さっそく使ってみましょう');
};

// ルールブックの「チュートリアルをもう一度見る」
ACTIONS['tutorial-replay'] = () => startTutorial();

// ---- クリックとキーボード ----

// チュートリアル中は、示した部分と吹き出し・スキップ以外は押せないようにする（先に受け取って止める）
window.addEventListener('click', event => {
  if (!tutorial || !tutorial.config || tutorial.config.hidden) return;
  if (event.target.closest('#tutorial-layer')) return;
  const allow = tutorial.config.allow;
  if (allow && event.target.closest(allow)) {
    if (tutorial.step === 'partner' && tutorial.phase === 'draw') {
      tutorial.phase = 'drawing';   // 演出のあいだは隠れる
      showTutorialStep();
    }
    return;
  }
  event.preventDefault();
  event.stopPropagation();
}, true);

// Esc：スキップ／Enter：次へ（吹き出しのボタン。入力欄で押したときは使わない）
window.addEventListener('keydown', event => {
  if (!tutorial) return;
  if (event.key === 'Escape') {
    if (currentGachaEffect) return;   // ガチャの演出中は、演出のスキップに使う
    event.preventDefault();
    event.stopPropagation();
    endTutorial(false);
    return;
  }
  if (event.key !== 'Enter' || !tutorial.config || tutorial.config.hidden) return;
  const active = document.activeElement;
  if (active && active !== document.body && !active.closest('#tutorial-layer')) return;   // 示した部分などのボタンは、そのまま押させる
  const primary = document.querySelector('#tutorial-layer .tutorial-bubble .primary-button');
  if (primary && active !== primary) {
    event.preventDefault();
    primary.click();
  }
}, true);

window.addEventListener('resize', positionTutorial);
// 文字（Web フォント）の読み込みが終わると、ボタンの大きさや位置が少し変わるので合わせ直す
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => positionTutorial());
window.addEventListener('load', () => positionTutorial());
window.addEventListener('scroll', positionTutorial, { passive: true });

// ---- タブごとのひとことヒント ----
//   「レシピ検索」「調べる」「買い物」「記録・図鑑」の上に1行（375px の幅で1行に収まる長さ）。× で閉じたら二度と出さない
const TAB_TIPS = {
  recipe:   '食材を選ぶと、レシピを探せます',
  lookup:   '食材と調べたいことを選ぶだけ',
  shopping: '買ったらチェック →「冷蔵庫に登録」',
  record:   '使い切った・捨てた記録がたまります'
};

function loadDismissedTips() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEYS.tips) || '{}');
    return data && typeof data === 'object' ? data : {};
  } catch (e) {
    return {};
  }
}

// ヒントの1行（閉じたものは出さない）
function renderTabTip(key) {
  if (!TAB_TIPS[key] || loadDismissedTips()[key]) return '';
  return `
    <div class="tab-tip" role="note">
      <span class="tab-tip-icon" aria-hidden="true">${icon('circle-help', 18)}</span>
      <span class="tab-tip-text">${escapeHtml(TAB_TIPS[key])}</span>
      <button class="tab-tip-close" data-action="dismiss-tip" data-key="${key}" aria-label="このヒントを閉じる">${icon('x', 18)}</button>
    </div>`;
}

ACTIONS['dismiss-tip'] = (data, element) => {
  try {
    localStorage.setItem(STORAGE_KEYS.tips, JSON.stringify({ ...loadDismissedTips(), [data.key]: today() }));
  } catch (e) {
    console.error(e);
  }
  const tip = element.closest('.tab-tip');
  if (tip) tip.remove();
};
