// =============================================
// tutorial.js
// はじめて使う人向けのチュートリアルと、タブごとのひとことヒント
//   説明を読ませるのではなく、実際に操作しながら覚えてもらう。右上の「スキップ」でいつでもやめられる
//   流れ：0. ようこそ → 1. 登録（実際に登録する）→ 2. パートナー（実際にガチャを引く）
//         → 3. 使い切る（練習用の食材に ✓ → 育成画面でごはんをあげる → 育つ）
//         → 4. 捨てる（練習用の食材をゴミ箱へ → パートナーの体力が減る）→ 5. 期限とレシピ
//   3.・4. は練習：始める前のデータを保存しておき、4. が終わったら（スキップしたときも）元に戻す
//   見た目：示す部分以外を暗くし、示す部分を丸く切り抜く。ヒント（吹き出し）は1回に1つ・2行以内・手書き風の字体
//   キーボード：Esc でスキップ、Enter で次へ。「視差効果を減らす」設定では動きを止める（style.css）
//   保存（fridge.tutorial）：{ status: 'done'（最後まで見た）/'skipped'（スキップした）, at: 日付, ticketGiven: チケットを渡したか,
//                             practiceBackup: 練習を始める前のデータ（練習中だけ） }
// =============================================

// 進み具合「1／5」の分母（0. ようこそは数えない）
const TUTORIAL_STEP_COUNT = 5;

// 練習に使う食材（食材リストの名前と、今日から期限までの日数）。名前には「（練習）」を付ける
const TUTORIAL_PRACTICE_FOODS = {
  used:  { name: 'にんじん', days: 5 },   // 3. 使い切る
  waste: { name: '牛乳', days: 3 }        // 4. 捨てる
};

// 演出が終わるのを待つ時間（ミリ秒）
const TUTORIAL_WAIT = {
  afterUsed: 900,     // ✓ のチェックの演出
  afterEat: 1800,     // ごはんを食べる演出
  afterWaste: 1500    // ゴミ箱の演出のあと、パートナーの体力が減る演出
};

// 動いているチュートリアル（動いていなければ null）
//   step：'welcome' / 'register' / 'partner' / 'used' / 'waste' / 'soon'
//   phase：ステップの中の段階（getTutorialStepConfig を参照）
//   practice：練習用の食材の ID（{ usedId, wasteId }）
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

// ---- 練習（3.・4.）の前後でデータを戻す ----

// 練習で変わるデータ（チュートリアル・ヒント以外のすべて）
function getPracticeKeys() {
  return Object.values(STORAGE_KEYS).filter(key => key !== STORAGE_KEYS.tutorial && key !== STORAGE_KEYS.tips);
}

// 練習を始める前のデータを保存しておく
function savePracticeBackup() {
  const backup = {};
  getPracticeKeys().forEach(key => { backup[key] = localStorage.getItem(key); });
  saveTutorialState({ practiceBackup: backup });
}

// 練習を始める前のデータに戻す（練習用の食材・ごはん・体力・廃棄の記録を消す）。戻したら true
function restorePracticeBackup() {
  const backup = loadTutorialState().practiceBackup;
  if (tutorial) tutorial.practice = null;
  if (!backup) return false;
  try {
    Object.entries(backup).forEach(([key, value]) => {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    });
  } catch (e) {
    console.error('練習の前のデータに戻せませんでした', e);
  }
  saveTutorialState({ practiceBackup: null });
  return true;
}

// 練習のとちゅうでアプリを閉じたときは、次に開いたときに戻す
restorePracticeBackup();

// 練習用の食材を冷蔵庫に入れる（食材リストの絵文字・ジャンル・値段を使う）
function addPracticeItem({ name, days }) {
  const food = findFoodByNameOrAlias(name);
  return addItem({
    name: `${name}（練習）`,
    emoji: food ? food.emoji : '🥕',
    category: food ? food.category : 'その他',
    storage: food ? food.storage : 'fridge',
    quantity: 1,
    price: food ? food.price : getSuggestedPrice(name, 'その他'),
    expiresAt: addDays(today(), days),
    openedShelfDays: food ? food.openedShelfDays : null,
    memo: '',
    tutorialPractice: true
  });
}

// チュートリアルが動いているか（ほかのファイルから使う）
function isTutorialActive() {
  return tutorial !== null;
}

// 5. のステップで「もうすぐムダになる食材」カードを示しているか（0件でも見本のカードを出すため。home.js）
function isTutorialShowingSoonCard() {
  return tutorial !== null && tutorial.step === 'soon';
}

// ---- 始める・終える ----

// チュートリアルを始める（はじめて開いたとき・サンプルの「はじめて使う状態」・ルールブックのボタン）
function startTutorial() {
  closeSheet();
  resetHomeFilters();
  tutorial = { step: 'welcome', phase: null, itemId: null, practice: null };
  ensureTutorialLayer();
  if ((location.hash || '#home') !== '#home') navigate('#home');
  else renderApp();
  showTutorialStep();
}

// 終える（completed：最後まで見たか。false ならスキップ）。練習のとちゅうなら、データを元に戻す
function endTutorial(completed) {
  if (!tutorial) return;
  tutorial = null;
  const restored = restorePracticeBackup();
  saveTutorialState({ status: completed ? 'done' : 'skipped', at: today() });
  const layer = document.getElementById('tutorial-layer');
  if (layer) layer.remove();
  document.body.classList.remove('tutorial-on');
  if (restored) {
    closeSheet();
    if ((location.hash || '#home') !== '#home') navigate('#home');
  }
  if ((location.hash || '#home') === '#home') renderApp();   // 見本のカード・練習用の食材を消す
  if (!completed) showToast('チュートリアルをスキップしました。ルールブックからいつでも見られます');
}

// ホームの絞り込みを外す（示す食材が一覧に見えるように）
function resetHomeFilters() {
  homeState.storage = 'すべて';
  homeState.category = 'すべて';
  homeState.search = '';
  homeState.searchOpen = false;
  homeState.expiryFilter = null;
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
//   key：吹き出しの種類／stepNo：「1／5」の数字／target：切り抜いて示す要素／allow：押してよい要素（ほかは押せない）
//   onAllowed：allow の要素が押されたときに、先に呼ぶ（段階を進める）／hidden：暗くせず吹き出しも出さない（シートや演出のあいだ）
function getTutorialStepConfig() {
  const t = tutorial;
  const next = { label: '次へ', action: 'tutorial-next', primary: true };
  const setPhase = phase => () => { t.phase = phase; showTutorialStep(); };

  if (t.step === 'welcome') {
    const buttons = [{ label: 'はじめる', action: 'tutorial-start', primary: true }];
    // 冷蔵庫が空のときだけ「サンプルデータで試す」を出す（今のデータを置きかえてしまわないように）
    if (getActiveItems().length === 0) buttons.push({ label: 'サンプルデータで試す', action: 'tutorial-sample' });
    return { key: 'welcome', center: true, lines: ['冷蔵庫の食材を期限内に使い切って、', 'ムダを減らすアプリです'], buttons };
  }

  // 1. 登録
  if (t.step === 'register') {
    // 登録シートを開いているあいだは、暗くするのをやめて、シートの中のヒントに任せる（register.js）
    if (t.phase === 'sheet') return { key: 'register-sheet', hidden: true };
    const button = '.home-header [data-action="open-register"]';
    return { key: 'register', stepNo: 1, target: button, allow: button, scroll: false,
      lines: ['まずは食材を1つ登録してみよう', '「＋登録」を押してください'] };
  }

  // 2. パートナー
  if (t.step === 'partner') {
    if (t.phase === 'wait' || t.phase === 'drawing') return { key: 'partner-' + t.phase, hidden: true };
    if (t.phase === 'draw') {
      const button = '[data-action="draw-gacha"]';
      return { key: 'partner-draw', stepNo: 2, target: button, allow: button, onAllowed: setPhase('drawing'),
        lines: ['「1回引く」を押してみよう'] };
    }
    // ホームのパートナーのカードを示して、ガチャへ（もうパートナーがいれば、引かずに次へも進める）
    const has = hasPartner(getOrCreatePet());
    return { key: 'partner-point', stepNo: 2, target: '.pet-card',
      lines: [t.ticketMessage || 'チケットが1枚あります', has ? 'ガチャでキャラを増やそう' : 'ガチャでパートナーを決めよう'],
      buttons: has
        ? [{ label: 'ガチャを引く', action: 'tutorial-gacha', primary: true }, { label: '次へ', action: 'tutorial-next' }]
        : [{ label: 'ガチャを引く', action: 'tutorial-gacha', primary: true }] };
  }

  // 3. 使い切る（練習用の食材に ✓ → 育成画面でごはんをあげる → 育つ）
  if (t.step === 'used') {
    const id = t.practice && t.practice.usedId;
    if (t.phase === 'wait' || t.phase === 'eating') return { key: 'used-' + t.phase, hidden: true };
    if (t.phase === 'to-pet') {
      return { key: 'used-to-pet', stepNo: 3, target: '.pet-card', allow: '.pet-card', onAllowed: () => { t.phase = 'feed'; },   // 育成画面を描いたときに出す
        lines: ['使い切った食材はごはんになります', 'パートナーのカードを押そう'] };
    }
    if (t.phase === 'feed') {
      const button = `.food-stock-item[data-id="${id}"]`;
      return { key: 'used-feed', stepNo: 3, target: button, allow: button, onAllowed: setPhase('eating'),
        lines: ['ごはんを押して、あげてみよう'] };
    }
    if (t.phase === 'grew') {
      return { key: 'used-grew', stepNo: 3, target: '.pet-meters', lines: ['ごはんを食べて、成長しました！', '期限内に使い切るほど育ちます'], buttons: [next] };
    }
    const button = `.item-row[data-id="${id}"] .icon-button.used`;
    return { key: 'used-point', stepNo: 3, target: button, allow: button, onAllowed: setPhase('wait'),
      lines: ['練習用の食材で試してみよう', '使い切ったら ✓ を押します'] };
  }

  // 4. 捨てる（練習用の食材をゴミ箱へ → パートナーの体力が減る）
  if (t.step === 'waste') {
    if (t.phase === 'sheet') {
      // 確認シートでは、理由と「それでも捨てる」だけを押せる（シートの中のヒントは discardSheet.js）
      return { key: 'waste-sheet', hidden: true, allow: '#sheet .reason-chip, #sheet [data-action="discard-confirm"]',
        onAllowed: element => { if (element.matches('[data-action="discard-confirm"]')) t.phase = 'wasting'; } };
    }
    if (t.phase === 'wasting') return { key: 'waste-wasting', hidden: true };
    if (t.phase === 'hurt') {
      return { key: 'waste-hurt', stepNo: 4, target: '.pet-card',
        lines: ['捨てると、いたんだごはんで', 'パートナーの体力が減ります'], buttons: [next] };
    }
    const button = `.item-row[data-id="${t.practice && t.practice.wasteId}"] .icon-button.discard`;
    return { key: 'waste-point', stepNo: 4, target: button, allow: button, onAllowed: setPhase('sheet'),
      lines: ['捨ててしまったときは', 'ゴミ箱を押してみよう'] };
  }

  // 5. 期限とレシピ（最後）
  return { key: 'soon', stepNo: 5, target: '.soon-card',
    lines: ['期限が近い食材はここに出ます', 'ここからレシピも探せます'],
    buttons: [{ label: 'おわり', action: 'tutorial-finish', primary: true }] };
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
  const skip = layer.querySelector('.tutorial-skip');
  if (config.hidden) {
    dim.hidden = true;
    spot.hidden = true;
    placeSkip(skip, null);
    return;
  }
  const target = config.target ? document.querySelector(config.target) : null;
  bubble.classList.toggle('is-center', !target);
  if (!target) {
    // 示す部分がない：画面全体を暗くして、吹き出しはまん中
    dim.hidden = false;
    spot.hidden = true;
    placeSkip(skip, null);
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
  // 「スキップ」が示す部分（「＋登録」など）に重ならないように置く。押しまちがえないように
  placeSkip(skip, rect);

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

// 「スキップ」の置き場所：ふだんは右上。示す部分に重なる（近い）ときは右下（タブの上）、そこも重なるなら左上
const SKIP_CLEARANCE = 12;   // 示す部分とのあいだに、最低これだけあける（px）
const SKIP_TOP_BAND = 80;    // 示す部分の上の端が「スキップの下の端＋これ」より上なら、右上には置かない（px）
//   スマホでは文字の読み込みや画面上の切り欠き（ノッチ）で位置が少しずれることがあるので、余裕を持たせる
function placeSkip(skip, targetRect) {
  if (!skip) return;
  skip.classList.remove('is-bottom', 'is-left');
  if (!targetRect) return;
  const c = SKIP_CLEARANCE;
  const near = r => r.left < targetRect.right + c && r.right > targetRect.left - c
    && r.top < targetRect.bottom + c && r.bottom > targetRect.top - c;
  const top = skip.getBoundingClientRect();
  if (!near(top) && targetRect.top >= top.bottom + SKIP_TOP_BAND) return;
  skip.classList.add('is-bottom');
  if (!near(skip.getBoundingClientRect())) return;
  skip.classList.remove('is-bottom');
  skip.classList.add('is-left');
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
  resetHomeFilters();
  if ((location.hash || '#home') !== '#home') navigate('#home');   // 画面が変わったら、描き直しのあとに表示される
  else renderApp();
}

// 2. パートナー：チケットがなければ1回だけ渡す
//   チケットがなく、パートナーもいなければ、練習（3.・4.）はできないので 5. へ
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
  if (loadGachaState().tickets < 1) {
    startPracticeStep();   // パートナーがいなければ、この中で 5. へ
    return;
  }
  goTutorialStepOnHome('partner', 'point');
}

// 3. 使い切る：今のデータを保存してから、練習用の食材を2つ入れる
function startPracticeStep() {
  if (!tutorial) return;
  if (!hasPartner(getOrCreatePet())) {
    startSoonStep();
    return;
  }
  if (!tutorial.practice) {
    savePracticeBackup();
    tutorial.practice = {
      usedId: addPracticeItem(TUTORIAL_PRACTICE_FOODS.used).id,
      wasteId: addPracticeItem(TUTORIAL_PRACTICE_FOODS.waste).id
    };
  }
  goTutorialStepOnHome('used', 'point');
}

// 4. 捨てる
function startWasteStep() {
  goTutorialStepOnHome('waste', 'point');
}

// 5. 期限とレシピ：練習のデータを元に戻してから。期限が近い食材がなくても、見本のカードを出す（home.js）
function startSoonStep() {
  if (!tutorial) return;
  if (restorePracticeBackup()) showToast('練習の食材は消して、練習の前の状態に戻しました');
  goTutorialStepOnHome('soon');
}

// ほかのファイルからの知らせ
//   'item-added'（register.js）：食材を登録した／'sheet-opened'・'sheet-closed'（sheet.js）／'gacha-closed'（gacha.js）
//   'item-used'（itemActions.js）／'pet-fed'（screens/pet.js）／'item-wasted'（itemActions.js）
function tutorialNotify(event, detail) {
  if (!tutorial) return;
  const t = tutorial;
  if (event === 'sheet-opened' && t.step === 'register') {
    goTutorialStep('register', 'sheet');
  } else if (event === 'sheet-closed' && t.step === 'register' && t.phase === 'sheet') {
    // 登録せずに閉じた：もう一度「＋登録」を示す（登録したときは item-added が先に来ている）
    setTimeout(() => { if (tutorial && tutorial.step === 'register') goTutorialStep('register', null); }, 0);
  } else if (event === 'item-added' && t.step === 'register') {
    t.itemId = detail;
    t.step = 'partner';   // シートが閉じた知らせより先に、次のステップに進めておく
    t.phase = 'wait';     // 一覧が描き直されるまでは何も出さない
    setTimeout(startPartnerStep, 300);   // 「登録しました」のお知らせと一覧の描き直しを待つ
  } else if (event === 'gacha-closed' && t.step === 'partner') {
    startPracticeStep();
  } else if (event === 'item-used' && t.step === 'used' && t.practice && detail === t.practice.usedId) {
    t.phase = 'wait';
    setTimeout(() => { if (tutorial && tutorial.step === 'used') goTutorialStepOnHome('used', 'to-pet'); }, TUTORIAL_WAIT.afterUsed);
  } else if (event === 'pet-fed' && t.step === 'used') {
    t.phase = 'eating';
    setTimeout(() => { if (tutorial && tutorial.step === 'used') goTutorialStep('used', 'grew'); }, TUTORIAL_WAIT.afterEat);
  } else if (event === 'item-wasted' && t.step === 'waste' && t.practice && detail === t.practice.wasteId) {
    t.phase = 'wasting';
    setTimeout(() => { if (tutorial && tutorial.step === 'waste') goTutorialStepOnHome('waste', 'hurt'); }, TUTORIAL_WAIT.afterWaste);
  }
}

// シートの上に出すヒント（1. の登録シートは register.js、4. の捨てる確認シートは discardSheet.js から）
function renderTutorialSheetHint() {
  if (!tutorial) return '';
  let stepNo;
  let text;
  if (tutorial.step === 'register') {
    stepNo = 1;
    text = '下の食材を1つ選んで、<br>「冷蔵庫に登録」を押してみよう';
  } else if (tutorial.step === 'waste') {
    stepNo = 4;
    text = '理由を選んで「それでも捨てる」<br>練習なので、あとで元に戻します';
  } else {
    return '';
  }
  return `
    <div class="tutorial-sheet-hint" role="note">
      <span class="tutorial-progress">${stepNo}／${TUTORIAL_STEP_COUNT}</span>
      <span class="tutorial-text">${text}</span>
    </div>`;
}

// 画面が切りかわって、いちばん上に戻したあと（app.js）：示す部分が画面に入るように、もう一度スクロールする
function scrollToTutorialTarget() {
  if (!tutorial || !tutorial.config || tutorial.config.hidden || !tutorial.config.target || tutorial.config.scroll === false) return;
  const target = document.querySelector(tutorial.config.target);
  if (target) target.scrollIntoView({ block: 'center', behavior: 'auto' });
  followTutorialTarget();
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
  if (tutorial.step === 'partner') startPracticeStep();      // もうパートナーがいて、ガチャを引かずに進む
  else if (tutorial.step === 'used') startWasteStep();
  else if (tutorial.step === 'waste') startSoonStep();
};

// 2. 「ガチャを引く」：ガチャの画面を開いて「1回引く」を示す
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
//   押してよい部分（allow）が押されたら、onAllowed で段階を進めてから、ふつうの動きに任せる
window.addEventListener('click', event => {
  if (!tutorial || !tutorial.config) return;
  const config = tutorial.config;
  if (config.hidden && !config.allow) return;   // シート・演出のあいだ（押せるものを決めていないとき）は止めない
  if (event.target.closest('#tutorial-layer')) return;
  const allowed = config.allow ? event.target.closest(config.allow) : null;
  if (allowed) {
    if (config.onAllowed) config.onAllowed(allowed);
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
