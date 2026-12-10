// =============================================
// app.js
// 画面の切り替え（URL の # で決める）と、クリック・入力の受け取り
//   #home        … ホーム（冷蔵庫）
//   #detail/ID   … 食材詳細
//   #recipe      … レシピ検索
//   #lookup      … 調べる
//   #shopping    … 買い物リスト
//   #record      … 記録・図鑑
//   #pet         … 育成画面（パートナー）
//   #gacha       … ガチャ
//   #rules       … ルールブック（#rules/章 で、その章を開く）
// =============================================

// 最後に画面を描いた日（日付が変わったら描き直すため）
let renderedDate = null;

// 最後に描いた画面の URL（画面が変わったときだけ動きを付けるため）
let renderedHash = null;

// View Transitions API で画面を切り替えている最中か（そのときはフェードを重ねない）
let inViewTransition = false;

// View Transitions で画面が変わるのを待つ最大の時間（ミリ秒）。ふつうは1コマ（約16ミリ秒）で変わる
const VIEW_TRANSITION_TIMEOUT = 300;

// 上から順に浮き上がらせる要素（画面のすぐ下の部品と、一覧・タイルの1つずつ）
//   一覧やタイルを入れている箱そのものは動かさず、中身を1つずつ動かす
const RISE_TARGETS = [
  ':scope > :not(header):not(#home-list):not(.summary-card):not(.wasted-grid):not(.site-list):not(.item-list)',
  '#home-list > :not(.item-list)', '.item-list > *', '.summary-card > *', '.site-list > *'  // ムダにした食材のカードは、落ちてくる動き（style.css）があるので入れない
].join(', ');
const RISE_MAX_STEPS = 10;   // 遅れを付けるのは上から10個まで（それ以降は同時に出す）

// 画面が変わったときだけ、入ってくる動きを付ける（同じ画面の描き直しでは動かさない）
//   ・View Transitions が使えないときは、画面全体を軽くフェード
//   ・カードや一覧は、上から順に少しずつ浮き上がる
function animateScreenEntrance(element) {
  const hash = location.hash || '#home';
  if (hash === renderedHash) return;
  renderedHash = hash;
  if (prefersReducedMotion()) return;

  if (!inViewTransition) {
    element.classList.remove('fade-in');
    void element.offsetWidth; // いったん描き直させて、アニメーションを最初から流す
    element.classList.add('fade-in');
  }
  element.querySelectorAll(RISE_TARGETS).forEach((target, index) => {
    target.style.setProperty('--rise-index', Math.min(index, RISE_MAX_STEPS));
    target.classList.add('rise');
  });
}

// スクロールしたら、上の見出しを半透明・ぼかしの帯にする（body に is-scrolled を付ける）
function updateScrolledState() {
  document.body.classList.toggle('is-scrolled', window.scrollY > 4);
}

// 今の URL に合わせて画面を描く
function renderApp() {
  renderedDate = today();
  const [screen, id] = location.hash.replace('#', '').split('/');
  let html;
  let tab;

  if (screen === 'detail') {
    html = renderDetail(id);
    tab = 'home';
  } else if (screen === 'recipe') {
    html = renderRecipe();
    tab = 'recipe';
  } else if (screen === 'lookup') {
    html = renderLookup();
    tab = 'lookup';
  } else if (screen === 'shopping') {
    html = renderShopping();
    tab = 'shopping';
  } else if (screen === 'record') {
    html = renderRecord();
    tab = 'record';
  } else if (screen === 'pet') {
    html = renderPet();   // 育成画面（タブには入れず、ホームのパートナーから開く）
    tab = 'home';
  } else if (screen === 'rules') {
    html = renderRules(id); // ルールブック（#rules/章 なら、その章を開いておく）
    tab = rulesReturnHash.startsWith('#record') ? 'record' : 'home';
  } else if (screen === 'gacha') {
    html = renderGacha(); // ガチャ（育成画面と、記録タブの図鑑から開く）
    tab = gachaReturnHash === '#record' ? 'record' : 'home';
  } else {
    html = renderHome();
    tab = 'home';
  }

  const screenElement = document.getElementById('screen');
  screenElement.innerHTML = html;
  animateScreenEntrance(screenElement);
  startCountUps(screenElement);   // 記録画面の廃棄額などを 0 から数え上げる
  startMeterFills(screenElement); // ホームのゴミ箱メーターが増えていたら、下から満ちていく
  document.querySelectorAll('.tab').forEach(button => {
    button.classList.toggle('active', button.dataset.tab === tab);
  });
  afterRenderTutorial();          // チュートリアル中なら、示す部分の位置を合わせ直す（tutorial.js）
}

// 下のタブ
ACTIONS['tab'] = data => {
  if (data.tab === 'recipe') {
    goToRecipe(null); // タブから来たときは、期限が近い2件を選ぶ
  } else if (data.tab === 'record') {
    recordMonth = null;        // タブから来たときは今月の
    recordSection = 'review';  // ふりかえりを表示する
    navigate('#record');
  } else {
    navigate('#' + data.tab);
  }
};

ACTIONS['go-home'] = () => navigate('#home');

// クリックをまとめて受け取り、data-action に合う関数を呼ぶ
document.addEventListener('click', event => {
  // シートの外側（暗い部分）を押したら閉じる
  if (event.target.id === 'sheet-backdrop') {
    closeSheet();
    return;
  }
  const element = event.target.closest('[data-action]');
  if (!element) return;
  const action = ACTIONS[element.dataset.action];
  if (action) action(element.dataset, element);
});

// 入力をまとめて受け取り、data-input に合う関数を呼ぶ
document.addEventListener('input', event => {
  const element = event.target.closest('[data-input]');
  if (!element) return;
  const handler = INPUT_HANDLERS[element.dataset.input];
  if (handler) handler(element.type === 'checkbox' ? element.checked : element.value, element);
});

// 入力の確定をまとめて受け取り、data-change に合う関数を呼ぶ
document.addEventListener('change', event => {
  const element = event.target.closest('[data-change]');
  if (!element) return;
  const handler = CHANGE_HANDLERS[element.dataset.change];
  if (handler) handler(element.value, element);
});

// ボタン以外（食材の行など）も、キーボードの Enter・スペースで押せるようにする
document.addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const element = event.target;
  if (element.tagName !== 'BUTTON' && element.matches('[data-action][tabindex]')) {
    event.preventDefault();
    element.click();
  }
});

// 画面を開いたまま日付が変わったら描き直す（残り日数などを今日に合わせる）
function refreshIfDateChanged() {
  if (renderedDate !== today()) {
    const gameEvents = checkGameProgress(); // パートナーの1日の変化・ミッションの週がわり など
    renderApp();
    playOpeningEffects(gameEvents);         // 新しい日の最初なので、廃棄が多ければ全画面の演出、最高記録の更新なら紙吹雪
  }
}
setInterval(refreshIfDateChanged, 60 * 1000);            // 1分ごとに確認
document.addEventListener('visibilitychange', () => {    // 別のアプリから戻ってきたとき
  if (!document.hidden) refreshIfDateChanged();
});

// 画面が変わったら描き直して、いちばん上に戻る
//   View Transitions API が使えれば、前の画面から次の画面へなめらかに切り替える
window.addEventListener('hashchange', () => {
  const update = () => {
    closeSheet();
    renderApp();
    window.scrollTo(0, 0);
    scrollToRuleChapter();   // ルールブックの章を指定して開いたときは、その章まで
    scrollToTutorialTarget(); // チュートリアル中は、示す部分まで（tutorial.js）
    updateScrolledState();
  };
  if (!document.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }
  // 画面の描き直しは1回だけ（下の「念のため」と重ならないように）
  let updated = false;
  const runUpdate = () => {
    if (updated) return;
    updated = true;
    update();
  };
  inViewTransition = true;
  const transition = document.startViewTransition(runUpdate);
  transition.ready.catch(() => {}); // 動きをやめたとき（skipTransition）のエラーは無視してよい
  // 念のため：ブラウザが描き直しを始めないまま時間がたったら、切り替えの動きをやめて画面だけ変える
  const fallbackTimer = setTimeout(() => {
    if (updated) return;
    transition.skipTransition();
    runUpdate();
  }, VIEW_TRANSITION_TIMEOUT);
  transition.finished.finally(() => {
    clearTimeout(fallbackTimer);
    inViewTransition = false;
  });
});

window.addEventListener('scroll', updateScrolledState, { passive: true });

// パートナー（日付が変わったときの体力の増減など）とミッション・バッジを、描く前に今日に合わせる
function checkGameProgress() {
  try {
    removeRetiredGameData();   // 前の版のミッション・バッジのデータを消す
    loadGachaState();          // はじめて使うときは、ここでチケットを1枚プレゼントする
    return syncPet();
  } catch (e) {
    console.error('パートナー・ミッションの計算でエラーが出ました', e);  // ゲーム部分で失敗しても、冷蔵庫の機能は使えるようにする
    return [];
  }
}

fillStaticIcons(); // 下のタブのアイコン
const isFirstLaunch = hasNoSavedData();   // 保存データが何もない ＝ はじめて開いた（チケットなどを作る前に調べる）
const openingGameEvents = checkGameProgress();
renderApp();
if (isFirstLaunch && !loadTutorialState().status) {
  startTutorial();                       // はじめて開いたときだけ、チュートリアルを自動で出す（tutorial.js）
} else {
  playOpeningEffects(openingGameEvents); // その日最初に開いたとき：廃棄が多い（レベル2）なら全画面の演出、最高記録を更新していたら紙吹雪、パートナーの変化
}
