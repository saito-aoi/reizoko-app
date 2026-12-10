// =============================================
// effects.js
// 廃棄に気づいてもらうための演出と、捨てなかったときにほめる演出
// （画像・動画は使わず、CSS と JavaScript だけで作る）
//
//   今までの演出
//   ・金額の数え上げ（記録画面など）
//   ・全画面の演出：お金と食材がゴミ箱に落ち、今月の廃棄額が数え上がる（レベル2のとき、1日1回）
//   ・「それでも捨てる」のあとの、ゴミ箱に落ちる演出
//
//   追加した演出
//   1. 捨てる確認シート：絵文字がしおれる・−¥ が浮き上がる・🔥 が揺れる（CSS。時間は下の定数から）
//   2. 「それでも捨てる」：ふたが閉まる・−¥ が浮かんで消える・画面が小さく揺れる・🔥 が 💨 になり日数が 0 まで減る
//                         ・ホームの今月の廃棄のタイルが赤く光り、数字が増える
//   3. 警告レベルが上がったとき：警告帯の色がなめらかに変わり、お知らせを出す
//   4. ホームのゴミ箱メーター：今月の廃棄額に応じて中身が下から満ちていく
//   5. 記録画面：棒グラフが下から順に伸びる・ムダにした食材のカードが1枚ずつ落ちてくる（CSS）
//   6. ほめる演出：「やっぱり使う」で食材が跳ねる・「使い切った」でチェックが描かれる・最高記録の更新で紙吹雪
//   7. 発表デモ用の「演出を試す」メニュー（データは変えない）
//   8. ガチャ：ハンドルが回る → カプセルが落ちる → レア度の回数だけ揺れる → 光の色で開く → キャラが登場
//
// 守ること
//   ・短く（基本は1秒以内、全画面の演出でも3秒まで）。演出中も操作は止めない（新しい演出は押しても下に通る）
//   ・点滅はしない（1秒に3回を超えない）
//   ・OS の「視差効果を減らす」がオンのときは、演出を出さずに結果だけ表示する
// =============================================

// ---- 演出の時間（ミリ秒）。あとで調整するときはここを変える ----
const EFFECT_TIMING = {
  wilt: 600,             // 1. 確認シート：絵文字の色が抜けて、しおれる
  priceRise: 450,        // 1. 確認シート：−¥ が下から浮き上がる
  priceRiseDelay: 150,   //    浮き上がり始めるまで
  flameFlicker: 900,     // 1. 確認シート：🔥 が揺れる片道（行って戻って 1.8秒。点滅ではない）
  discardDrop: 700,      // 2. 食材がゴミ箱に落ちるまで
  lidClose: 220,         // 2. ふたが閉まる
  lossFloat: 700,        // 2. −¥ が上に浮かんで消える
  shake: 260,            // 2. 画面が揺れる（0.3秒以内）
  smoke: 400,            // 2. 🔥 → 💨 に変わる
  streakCountDown: 500,  // 2. 廃棄ゼロの日数が 0 まで減る
  tileFlash: 700,        // 2. ホームの今月の廃棄のタイルが赤く光る
  tileCountUp: 700,      // 2. タイルの数字が増える
  bannerLevel: 600,      // 3. 警告帯の色が変わる
  notice: 2200,          // 3・6. 短いお知らせを出しておく時間
  meterFill: 800,        // 4. ゴミ箱メーターが満ちる
  barGrow: 500,          // 5. 棒グラフが伸びる（1本分）
  barStagger: 90,        // 5. 次の棒が伸び始めるまで
  cardDrop: 500,         // 5. ムダにした食材のカードが落ちてくる（1枚分）
  cardStagger: 90,       // 5. 次のカードが落ち始めるまで
  savedBounce: 600,      // 6. 「やっぱり使う」で食材が跳ねる
  usedCheck: 400,        // 6. チェックマークが描かれる
  usedFloat: 800,        // 6. 「＋使い切り」が浮かぶ
  confetti: 1600,        // 6. 紙吹雪
  petEat: 600,           // ③ パートナーがごはんを食べる
  petGrow: 900,          // ③ 成長する（光の輪）
  petSick: 700,          // ③ 具合が悪くなる
  petRevive: 800,        // ③ 復活する
  petDepart: 1000,       // ③ 旅立つ
  // 8. ガチャ（全体で3〜4秒。カプセルが揺れる回数はレア度で変わる：constants.js の GACHA_RARITIES）
  gachaHandle: 900,      // ハンドルが1回転する
  gachaDrop: 600,        // カプセルが落ちてきて弾む
  gachaShake: 400,       // カプセルが1回揺れる
  gachaOpen: 500,        // カプセルが開いて光が広がる（光るのは1回だけ）
  gachaPop: 700          // キャラが飛び出して登場する
};

// ---- 演出の強さ。あとで調整するときはここを変える ----
const EFFECT_STRENGTH = {
  wiltTilt: -8,          // 1. しおれて傾く角度（度）
  wiltGray: 0.65,        // 1. 色の抜け具合（0〜1）
  shakePx: 4,            // 2. 画面が揺れる幅（px）
  lossFloatPx: 56,       // 2. −¥ が浮かぶ高さ（px）
  flashAlpha: 0.45,      // 2. タイルが赤く光る強さ（0〜1）
  cardDropPx: 32,        // 5. カードが落ちてくる高さ（px）
  bounceScale: 1.3,      // 6. 食材が跳ねるときの大きさ
  bouncePx: 28,          // 6. 食材が跳ねる高さ（px）
  confettiCount: 36      // 6. 紙吹雪の数
};

// ---- 共通の道具 ----

// OS の「視差効果を減らす」（prefers-reduced-motion）がオンか
function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// 金額の表示「¥1,234」
function formatYen(amount) {
  return '¥' + formatPrice(amount);
}

// 上の定数を CSS からも使えるようにする（--fx-wilt: 600ms など）
//   CSS で作る演出（確認シート・記録画面）の時間と強さも、ここの定数で変えられる
function applyEffectSettingsToCss() {
  const root = document.documentElement.style;
  root.setProperty('--fx-wilt', EFFECT_TIMING.wilt + 'ms');
  root.setProperty('--fx-price-rise', EFFECT_TIMING.priceRise + 'ms');
  root.setProperty('--fx-price-rise-delay', EFFECT_TIMING.priceRiseDelay + 'ms');
  root.setProperty('--fx-flame', EFFECT_TIMING.flameFlicker + 'ms');
  root.setProperty('--fx-bar-grow', EFFECT_TIMING.barGrow + 'ms');
  root.setProperty('--fx-bar-stagger', EFFECT_TIMING.barStagger + 'ms');
  root.setProperty('--fx-card-drop', EFFECT_TIMING.cardDrop + 'ms');
  root.setProperty('--fx-card-stagger', EFFECT_TIMING.cardStagger + 'ms');
  root.setProperty('--fx-wilt-tilt', EFFECT_STRENGTH.wiltTilt + 'deg');
  root.setProperty('--fx-wilt-gray', EFFECT_STRENGTH.wiltGray);
  root.setProperty('--fx-card-drop-px', -EFFECT_STRENGTH.cardDropPx + 'px');
}
applyEffectSettingsToCss();

// Web Animations API で動かす（視差効果を減らす設定のときは動かさない）
function animateElement(element, keyframes, options) {
  if (!element || prefersReducedMotion() || !element.animate) return null;
  return element.animate(keyframes, { easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both', ...options });
}

// 画面の上に、押しても下に通る（操作を止めない）飾りの要素を一時的に置く。duration ミリ秒で消える
function spawnOverlay(className, html, duration) {
  const element = document.createElement('div');
  element.className = 'fx-overlay ' + className;
  element.setAttribute('aria-hidden', 'true');
  element.innerHTML = html;
  document.body.appendChild(element);
  setTimeout(() => element.remove(), duration);
  return element;
}

// 数え上げで数字を書きかえる間隔（ミリ秒）。約30回／秒
const COUNT_UP_INTERVAL = 33;

// 数字を from から to まで数え上げる（だんだんゆっくりになる）。数え下げにも使える
//   format：数字を表示用の文字にする関数（ふつうは「¥1,234」）
//   視差効果を減らす設定のときは、すぐに最後の数字を出す
function countUp(element, from, to, duration, format = formatYen) {
  clearTimeout(element.countUpTimer);
  if (prefersReducedMotion() || from === to) {
    element.textContent = format(to);
    return;
  }
  const start = performance.now();
  const step = () => {
    const progress = Math.min(1, Math.max(0, (performance.now() - start) / duration));
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = format(Math.round(from + (to - from) * eased));
    if (progress < 1) element.countUpTimer = setTimeout(step, COUNT_UP_INTERVAL);
  };
  element.textContent = format(from);
  element.countUpTimer = setTimeout(step, COUNT_UP_INTERVAL);
}

// 画面の中の data-count-up="金額" を持つ要素を、0 から数え上げる（記録画面の廃棄額）
function startCountUps(root) {
  root.querySelectorAll('[data-count-up]').forEach(element => {
    countUp(element, 0, Number(element.dataset.countUp), EFFECT_DURATIONS.countUp);
  });
}

// ---- 短いお知らせ（3. 警告レベルが上がった／6. ムダを防いだ・最高記録） ----

// お知らせの順番待ち（バッジ・熟練度・ミッションなどが重なったとき、1つずつ出す）
const noticeQueue = [];
let noticeShowing = false;

// 画面の上に短いお知らせを出す（tone：'warn'（オレンジ）／'good'（緑）／'danger'（赤））。押しても下に通る
//   前のお知らせが出ているあいだは、順番を待つ
//   視差効果を減らす設定のときも、お知らせ（結果）は動きなしで出す
function showEffectNotice(text, tone) {
  noticeQueue.push({ text, tone });
  if (!noticeShowing) showNextNotice();
}

// 順番待ちの次のお知らせを出す
function showNextNotice() {
  const next = noticeQueue.shift();
  if (!next) {
    noticeShowing = false;
    return;
  }
  noticeShowing = true;
  const { text, tone } = next;
  const notice = document.createElement('div');
  notice.className = `fx-notice tone-${tone}`;
  notice.setAttribute('role', 'status');
  notice.textContent = text;
  document.body.appendChild(notice);
  animateElement(notice, [
    { opacity: 0, transform: 'translate(-50%, -12px) scale(0.96)' },
    { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.12 },
    { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.88 },
    { opacity: 0, transform: 'translate(-50%, -8px) scale(0.98)' }
  ], { duration: EFFECT_TIMING.notice, easing: 'ease-out' });
  setTimeout(() => {
    notice.remove();
    showNextNotice();
  }, EFFECT_TIMING.notice);
}

// ---- ゴミ箱に落ちる演出の部品 ----

// 演出用の全画面の層を作る。タップ（または Esc キー）でスキップでき、duration ミリ秒で自動で閉じる
//   閉じたら onClose を呼ぶ
function openEffectLayer(className, html, duration, onClose) {
  const layer = document.createElement('div');
  layer.className = 'effect-layer ' + className;
  layer.setAttribute('role', 'status');
  layer.innerHTML = html;
  document.body.appendChild(layer);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
    layer.classList.add('closing');
    setTimeout(() => layer.remove(), 200);  // 0.2秒でフェードアウトしてから消す
    if (onClose) onClose();
  };
  const onKey = event => { if (event.key === 'Escape') close(); };
  const timer = setTimeout(close, duration);
  layer.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  return layer;
}

// 絵文字を1つ、上からゴミ箱へ落とす（Web Animations API で動かす）
//   delay：落ち始めるまでのミリ秒、fallTime：落ちるのにかかるミリ秒
function dropIntoTrash(layer, emoji, delay, fallTime) {
  const bin = layer.querySelector('.effect-bin');
  const piece = document.createElement('span');
  piece.className = 'effect-piece';
  piece.textContent = emoji;
  layer.appendChild(piece);

  const layerRect = layer.getBoundingClientRect();
  const binRect = bin.getBoundingClientRect();
  const size = 40; // .effect-piece の大きさ（px）
  const startX = layerRect.width * (0.15 + Math.random() * 0.7) - size / 2;
  const endX = binRect.left - layerRect.left + binRect.width / 2 - size / 2;
  const endY = binRect.top - layerRect.top + binRect.height * 0.2;
  const turn = Math.round(Math.random() * 240 - 120);

  piece.animate([
    { transform: `translate(${startX}px, -60px) rotate(0deg) scale(1)`, opacity: 1 },
    { transform: `translate(${(startX + endX) / 2}px, ${endY * 0.55}px) rotate(${turn / 2}deg) scale(0.9)`, opacity: 1, offset: 0.6 },
    { transform: `translate(${endX}px, ${endY}px) rotate(${turn}deg) scale(0.35)`, opacity: 0 }
  ], { duration: fallTime, delay: delay, easing: 'ease-in', fill: 'both' });
}

// 落とす絵文字を並べる（お金と、今月捨てた食材の絵文字をまぜる）
function buildFallingEmojis(foodEmojis, count) {
  const foods = foodEmojis.length > 0 ? foodEmojis : ['🥬', '🥛', '🍞'];
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push(i % 3 === 0 ? (i % 2 === 0 ? '💴' : '🪙') : foods[i % foods.length]);
  }
  return list;
}

// ---- 全画面の演出（レベル2のとき、その日最初に開いたときだけ） ----

// 今日すでに全画面の演出を流したか
function wasWasteIntroShownToday() {
  return localStorage.getItem(STORAGE_KEYS.wasteIntroShownOn) === today();
}

// 条件がそろっていれば全画面の演出を流す（アプリを開いたとき・日付が変わったときに呼ぶ）
//   条件：廃棄の警告がレベル2・今日はまだ流していない・視差効果を減らす設定ではない・シートを開いていない
//   流したら true を返す
function maybeShowWasteIntro() {
  if (prefersReducedMotion() || wasWasteIntroShownToday()) return false;
  if (!document.getElementById('sheet-backdrop').hidden) return false;
  const items = loadItems();
  const { level, total } = getWasteLevel(items);
  if (level !== 2) return false;

  localStorage.setItem(STORAGE_KEYS.wasteIntroShownOn, today()); // 途中でスキップしても今日はもう流さない
  const monthKey = monthKeyOf(today());
  const foodEmojis = [...new Set(getFinishedInMonth(items, STATUS.wasted, monthKey).map(item => item.emoji))];
  showWasteIntro(total, foodEmojis);
  return true;
}

// 全画面の演出：お金と食材がゴミ箱に落ちていき、今月の廃棄額が 0 から数え上がる
function showWasteIntro(total, foodEmojis) {
  const milk = PRICE_REFERENCES.milk;
  const yearly = total * 12;
  const layer = openEffectLayer('waste-intro', `
    <div class="effect-text">
      <div class="effect-label">今月</div>
      <div class="effect-amount">¥0</div>
      <div class="effect-label">を捨てました</div>
      <div class="effect-sub">このペースだと年間 ${formatYen(yearly)}（${milk.name} 約${countByReference(yearly, milk)}${milk.unit}分）</div>
    </div>
    <div class="effect-bin" aria-hidden="true">🗑️</div>
    <div class="effect-skip">タップでスキップ</div>`, EFFECT_DURATIONS.wasteIntro);

  const fallTime = 900;
  const emojis = buildFallingEmojis(foodEmojis, 10);
  const spread = EFFECT_DURATIONS.wasteIntro - fallTime - 500; // 最後の1つが閉じる少し前に落ちきるように
  emojis.forEach((emoji, i) => dropIntoTrash(layer, emoji, Math.round(i * spread / emojis.length), fallTime));
  countUp(layer.querySelector('.effect-amount'), 0, total, EFFECT_DURATIONS.wasteIntro - 700);
}

// ---- 2. 「それでも捨てる」のあとの演出 ----

// 食材の絵文字がゴミ箱に落ちて、今月の廃棄額が増えていく（before → after）
//   食材が入ったら：ふたが閉まる・−¥ が浮かんで消える・画面が1回だけ小さく揺れる
//   streakBefore（捨てる前の廃棄ゼロの日数）が1日以上なら：🔥 が 💨 になり、日数が 0 まで減る
//   演出が終わったら（スキップしても）onDone を呼ぶ。視差効果を減らす設定のときはすぐに onDone
function playDiscardEffect(item, before, after, onDone, streakBefore = 0) {
  if (prefersReducedMotion()) {
    onDone();
    return;
  }
  const streakLine = streakBefore > 0 ? `
      <div class="effect-streak">
        <span class="effect-streak-icon">🔥</span>廃棄ゼロ記録 <span class="effect-streak-days">${streakBefore}日</span>
      </div>` : '';
  const layer = openEffectLayer('discard-effect', `
    <div class="effect-text">
      <div class="effect-label">今月の廃棄</div>
      <div class="effect-amount small">${formatYen(before)}</div>
      <div class="effect-sub">${escapeHtml(item.name)} −${formatYen(item.price)}</div>
      ${streakLine}
    </div>
    <div class="effect-bin" aria-hidden="true"><span class="effect-bin-lid"></span>🗑️<span class="effect-loss">−${formatYen(item.price)}</span></div>`,
    EFFECT_DURATIONS.discard, onDone);

  const landed = EFFECT_TIMING.discardDrop;          // 食材がゴミ箱に入る時刻
  dropIntoTrash(layer, item.emoji, 0, landed);
  setTimeout(() => countUp(layer.querySelector('.effect-amount'), before, after, 600), landed - 150);
  setTimeout(() => closeTrashLid(layer), landed - 50);
  setTimeout(() => {
    floatLossAmount(layer);
    shakeScreen(layer);
  }, landed);
  if (streakBefore > 0) setTimeout(() => breakStreak(layer, streakBefore), landed + 100);
}

// ゴミ箱のふたが閉まる（開いた状態から、少し弾んで閉じる）
function closeTrashLid(layer) {
  const lid = layer.querySelector('.effect-bin-lid');
  if (!lid) return;
  lid.classList.add('closed');
  animateElement(lid, [
    { transform: 'rotate(-40deg)' },
    { transform: 'rotate(0deg)' }
  ], { duration: EFFECT_TIMING.lidClose, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' });
}

// 「−¥◯◯」の赤い文字が、ゴミ箱の上に浮かんで消える
function floatLossAmount(layer) {
  const loss = layer.querySelector('.effect-loss');
  animateElement(loss, [
    { opacity: 0, transform: 'translate(-50%, 0) scale(0.9)' },
    { opacity: 1, transform: `translate(-50%, ${-EFFECT_STRENGTH.lossFloatPx * 0.4}px) scale(1)`, offset: 0.3 },
    { opacity: 0, transform: `translate(-50%, ${-EFFECT_STRENGTH.lossFloatPx}px) scale(1)` }
  ], { duration: EFFECT_TIMING.lossFloat, easing: 'ease-out' });
}

// 画面が1回だけ小さく揺れる（演出の層と、その下の画面の両方）
function shakeScreen(layer) {
  const px = EFFECT_STRENGTH.shakePx;
  const frames = [
    { transform: 'translateX(0)' },
    { transform: `translateX(${-px}px)` },
    { transform: `translateX(${px}px)` },
    { transform: `translateX(${-px / 2}px)` },
    { transform: 'translateX(0)' }
  ];
  [layer, document.getElementById('screen')].forEach(element =>
    animateElement(element, frames, { duration: EFFECT_TIMING.shake, easing: 'ease-in-out', fill: 'none' }));
}

// 廃棄ゼロ記録が途切れた：🔥 が消えて 💨 になり、日数が 0 まで数え下がる
function breakStreak(layer, streakBefore) {
  const fire = layer.querySelector('.effect-streak-icon');
  const days = layer.querySelector('.effect-streak-days');
  if (!fire || !days) return;
  const half = EFFECT_TIMING.smoke / 2;
  animateElement(fire, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.4) translateY(4px)' }], { duration: half, fill: 'none' });
  setTimeout(() => {
    fire.textContent = '💨';
    animateElement(fire, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(-2px)' }], { duration: half });
  }, half);
  countUp(days, streakBefore, 0, EFFECT_TIMING.streakCountDown, n => n + '日');
}

// ホームに戻ったら、今月の廃棄のタイルが一瞬赤く光り、数字が before から after へ増える。ゴミ箱メーターもたまる
function flashWasteTile(before, after) {
  const tile = document.querySelector('.tile-waste');
  if (!tile) return;
  const value = tile.querySelector('.summary-value');
  if (value) countUp(value, before, after, EFFECT_TIMING.tileCountUp);
  animateElement(tile, [
    { boxShadow: `0 0 0 0 rgba(210, 60, 60, ${EFFECT_STRENGTH.flashAlpha})` },
    { boxShadow: `0 0 0 6px rgba(210, 60, 60, ${EFFECT_STRENGTH.flashAlpha})`, offset: 0.3 },
    { boxShadow: '0 0 0 12px rgba(210, 60, 60, 0)' }
  ], { duration: EFFECT_TIMING.tileFlash, easing: 'ease-out', fill: 'none' });
  const fill = tile.querySelector('.waste-meter-fill');
  if (fill) fillWasteMeter(fill, meterRatio(before), meterRatio(after));
}

// ---- 3. 警告レベルが上がったとき ----

// 警告帯の色を、前の段階の色から今の段階の色へなめらかに変え、お知らせを出す
//   視差効果を減らす設定のときは、色はすぐ今の段階にして、お知らせだけ出す
function announceWasteLevelUp(oldLevel) {
  showEffectNotice('警告レベルが上がりました', 'warn');
  const banner = document.querySelector('.waste-banner');
  if (!banner || prefersReducedMotion()) return;
  const levelClass = ['safe', 'warning', 'danger'];
  const newClasses = banner.className;
  const newStyle = getComputedStyle(banner);
  const to = { backgroundColor: newStyle.backgroundColor, color: newStyle.color };
  banner.className = `waste-banner ${levelClass[oldLevel]}`;   // いったん前の段階の色を調べる
  const oldStyle = getComputedStyle(banner);
  const from = { backgroundColor: oldStyle.backgroundColor, color: oldStyle.color };
  banner.className = newClasses;
  animateElement(banner, [from, to], { duration: EFFECT_TIMING.bannerLevel, easing: 'ease-in-out', fill: 'none' });
}

// ---- 4. ホームのゴミ箱メーター ----

// 最後にホームに出したメーターのたまり具合（0〜1）。増えたときだけ下から満ちていく
let lastMeterRatio = 0;

// 今月の廃棄額 → メーターのたまり具合（0〜1）
function meterRatio(total) {
  return Math.min(1, Math.max(0, total / WASTE_METER_FULL_AMOUNT));
}

// メーターの中身を from から to まで、下から満ちていくように動かす
function fillWasteMeter(fill, from, to) {
  fill.style.height = (to * 100) + '%';
  animateElement(fill, [{ height: (from * 100) + '%' }, { height: (to * 100) + '%' }],
    { duration: EFFECT_TIMING.meterFill, easing: 'cubic-bezier(0.34, 1.2, 0.64, 1)', fill: 'none' });
}

// 画面を描いたあとに呼ぶ：メーターが前より増えていたら、下から満ちていく
function startMeterFills(root) {
  const fill = root.querySelector('.waste-meter-fill');
  if (!fill) return;
  const ratio = Number(fill.dataset.meter);
  if (ratio > lastMeterRatio) fillWasteMeter(fill, lastMeterRatio, ratio);
  lastMeterRatio = ratio;
}

// ---- 6. 捨てなかったときにほめる演出 ----

// 「やっぱり使う」：食材が小さく跳ねて、「¥◯◯ のムダを防ぎました」の緑のお知らせを出す
//   rect：跳ねさせる位置（確認シートの絵文字があった場所）
function playSavedEffect(item, rect) {
  showEffectNotice(item.price > 0 ? `¥${formatPrice(item.price)} のムダを防ぎました` : 'ムダを防ぎました', 'good');
  if (prefersReducedMotion() || !rect) return;
  const size = Math.max(48, Math.min(rect.width, rect.height));
  const piece = spawnOverlay('fx-bounce', escapeHtml(item.emoji), EFFECT_TIMING.savedBounce);
  Object.assign(piece.style, {
    left: rect.left + rect.width / 2 - size / 2 + 'px',
    top: rect.top + rect.height / 2 - size / 2 + 'px',
    width: size + 'px', height: size + 'px', fontSize: size * 0.8 + 'px'
  });
  const up = EFFECT_STRENGTH.bouncePx, scale = EFFECT_STRENGTH.bounceScale;
  animateElement(piece, [
    { transform: 'translateY(0) scale(1)', opacity: 1 },
    { transform: `translateY(${-up}px) scale(${scale})`, opacity: 1, offset: 0.35 },
    { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.65 },
    { transform: `translateY(${-up / 3}px) scale(1.05)`, opacity: 1, offset: 0.8 },
    { transform: 'translateY(0) scale(1)', opacity: 0 }
  ], { duration: EFFECT_TIMING.savedBounce, easing: 'ease-out' });
}

// 「使い切った」：押した場所にチェックマークが描かれ、「＋使い切り」の緑の文字が浮かぶ
function playUsedEffect(rect) {
  if (prefersReducedMotion() || !rect) return;
  const total = EFFECT_TIMING.usedCheck + EFFECT_TIMING.usedFloat;
  const mark = spawnOverlay('fx-used', `
    <svg class="fx-used-check" viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20 6 9 17l-5-5" pathLength="1"/>
    </svg>
    <span class="fx-used-text">＋使い切り</span>`, total);
  mark.style.left = rect.left + rect.width / 2 + 'px';
  mark.style.top = rect.top + rect.height / 2 + 'px';
  animateElement(mark.querySelector('path'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
    { duration: EFFECT_TIMING.usedCheck, easing: 'ease-out' });
  animateElement(mark.querySelector('.fx-used-check'), [
    { opacity: 1, transform: 'scale(0.8)' }, { opacity: 1, transform: 'scale(1)', offset: 0.4 }, { opacity: 0, transform: 'scale(1)' }
  ], { duration: total });
  animateElement(mark.querySelector('.fx-used-text'), [
    { opacity: 0, transform: 'translate(-50%, 0)' },
    { opacity: 1, transform: 'translate(-50%, -16px)', offset: 0.3 },
    { opacity: 0, transform: 'translate(-50%, -44px)' }
  ], { duration: EFFECT_TIMING.usedFloat, delay: EFFECT_TIMING.usedCheck / 2 });
}

// 紙吹雪を1回だけ降らせる（押しても下に通る）
function playConfetti() {
  if (prefersReducedMotion()) return;
  const layer = spawnOverlay('fx-confetti', '', EFFECT_TIMING.confetti + 400);
  const width = window.innerWidth, height = window.innerHeight;
  for (let i = 0; i < EFFECT_STRENGTH.confettiCount; i++) {
    const piece = document.createElement('span');
    piece.className = `fx-confetti-piece c${i % 5}`;
    layer.appendChild(piece);
    const x = Math.random() * width;
    const drift = (Math.random() - 0.5) * 120;
    const fall = height * (0.5 + Math.random() * 0.45);
    const turn = Math.round((Math.random() - 0.5) * 720);
    animateElement(piece, [
      { transform: `translate(${x}px, -20px) rotate(0deg)`, opacity: 1 },
      { transform: `translate(${x + drift}px, ${fall}px) rotate(${turn}deg)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${x + drift * 1.2}px, ${fall + 30}px) rotate(${turn}deg)`, opacity: 0 }
    ], { duration: EFFECT_TIMING.confetti * (0.75 + Math.random() * 0.25), delay: Math.random() * 300, easing: 'cubic-bezier(0.25, 0.6, 0.4, 1)' });
  }
}

// 廃棄ゼロの連続日数が最高記録を更新した日は、アプリを開いたときに紙吹雪を1回だけ出す
//   視差効果を減らす設定のときは、お知らせだけ出す
function maybeCelebrateStreak() {
  if (localStorage.getItem(STORAGE_KEYS.streakCelebratedOn) === today()) return false;
  const items = loadItems();
  const current = getCurrentStreak(items);
  if (current <= 0 || current <= getPreviousBestStreak(items)) return false;
  localStorage.setItem(STORAGE_KEYS.streakCelebratedOn, today());
  playConfetti();
  showEffectNotice(`廃棄ゼロ ${current}日連続！最高記録を更新しました`, 'good');
  return true;
}

// アプリを開いたとき（日付が変わったとき）の演出。全画面の演出を流したら、ほかはそのあとにする
//   gameEvents：パートナーの1日の変化など（app.js が syncPet で調べたもの）
function playOpeningEffects(gameEvents = []) {
  const introShown = maybeShowWasteIntro();
  const rest = () => {
    maybeCelebrateStreak();
    playGameEvents(gameEvents);
  };
  if (introShown) {
    setTimeout(rest, EFFECT_DURATIONS.wasteIntro + 300);
  } else {
    rest();
  }
}

// ---- ③ パートナーの演出（食べる・成長・チケット・具合が悪くなる・瀕死・復活・旅立つ） ----

// パートナーが表示されている場所（育成画面の大きな姿、なければホームの小さな姿）
function findPetElement() {
  return document.getElementById('pet-stage') || document.querySelector('.pet-mini.pet-avatar');
}

// 四角のまん中の上あたりに、文字を浮かべて消す（+15pt・−30 など）
function floatTextAt(rect, text, tone) {
  if (prefersReducedMotion() || !rect) return;
  const label = spawnOverlay(`fx-float tone-${tone}`, escapeHtml(text), EFFECT_TIMING.usedFloat);
  label.style.left = rect.left + rect.width / 2 + 'px';
  label.style.top = rect.top + rect.height * 0.25 + 'px';
  animateElement(label, [
    { opacity: 0, transform: 'translate(-50%, 0)' },
    { opacity: 1, transform: 'translate(-50%, -16px)', offset: 0.3 },
    { opacity: 0, transform: 'translate(-50%, -48px)' }
  ], { duration: EFFECT_TIMING.usedFloat });
}

// パートナーのまわりに光の輪が広がる（成長・復活）
function ringAround(rect, tone, duration) {
  if (prefersReducedMotion() || !rect) return;
  const size = Math.max(rect.width, rect.height);
  const ring = spawnOverlay(`fx-ring tone-${tone}`, '', duration);
  Object.assign(ring.style, {
    left: rect.left + rect.width / 2 - size / 2 + 'px', top: rect.top + rect.height / 2 - size / 2 + 'px',
    width: size + 'px', height: size + 'px'
  });
  animateElement(ring, [{ opacity: 0.9, transform: 'scale(0.6)' }, { opacity: 0, transform: 'scale(1.5)' }], { duration });
}

// 食べる：ごはんがパートナーの口に飛んでいき、もぐもぐして、+pt が浮かぶ
function playPetEat(event, fromRect) {
  const pet = findPetElement();
  if (!pet || prefersReducedMotion()) return;
  const target = pet.getBoundingClientRect();
  if (fromRect) {
    const food = spawnOverlay('fx-bounce', escapeHtml(event.item.emoji), EFFECT_TIMING.petEat);
    Object.assign(food.style, { left: fromRect.left + fromRect.width / 2 - 20 + 'px', top: fromRect.top + fromRect.height / 2 - 20 + 'px', width: '40px', height: '40px', fontSize: '32px' });
    const dx = target.left + target.width / 2 - (fromRect.left + fromRect.width / 2);
    const dy = target.top + target.height * 0.6 - (fromRect.top + fromRect.height / 2);
    animateElement(food, [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(0.9)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.3)`, opacity: 0 }
    ], { duration: EFFECT_TIMING.petEat, easing: 'ease-in' });
  }
  const svg = pet.querySelector('svg');
  animateElement(svg, [
    { transform: 'scale(1, 1)' }, { transform: 'scale(1.08, 0.92)', offset: 0.55 }, { transform: 'scale(0.96, 1.04)', offset: 0.7 },
    { transform: 'scale(1.06, 0.94)', offset: 0.85 }, { transform: 'scale(1, 1)' }
  ], { duration: EFFECT_TIMING.petEat, fill: 'none' });
  setTimeout(() => floatTextAt(target, `+${event.points}pt`, 'good'), EFFECT_TIMING.petEat * 0.6);
}

// 成長する（ちび → こども → おとな）：光の輪と、お知らせ
function playPetGrow(event, element = findPetElement()) {
  showEffectNotice(`${event.name}が「${event.to.label}」に成長しました！`, 'good');
  if (!element) return;
  ringAround(element.getBoundingClientRect(), 'good', EFFECT_TIMING.petGrow);
  animateElement(element.querySelector('svg'), [
    { transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: 0.4 }, { transform: 'scale(1)' }
  ], { duration: EFFECT_TIMING.petGrow, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)', fill: 'none' });
}

// チケットをもらった：お知らせと、チケットの数が浮かぶ
function playTicketGain(event) {
  showEffectNotice(`チケットを${event.count}枚もらいました！（${event.name}の成長）`, 'good');
  const pet = findPetElement();
  if (pet) floatTextAt(pet.getBoundingClientRect(), `チケット +${event.count}`, 'good');
}

// 具合が悪くなる（いたんだごはん）：色がくすんで、ふらつき、−体力 が浮かぶ
function playPetSick(event) {
  showEffectNotice(`${event.name}がいたんだごはんを食べて、具合が悪くなった（体力 −${event.damage}）`, 'warn');
  const pet = findPetElement();
  if (!pet) return;
  animateElement(pet.querySelector('svg'), [
    { transform: 'rotate(0deg)', filter: 'none' },
    { transform: 'rotate(-6deg)', filter: 'saturate(0.3) hue-rotate(40deg)', offset: 0.25 },
    { transform: 'rotate(5deg)', filter: 'saturate(0.3) hue-rotate(40deg)', offset: 0.5 },
    { transform: 'rotate(-3deg)', filter: 'saturate(0.5)', offset: 0.75 },
    { transform: 'rotate(0deg)', filter: 'none' }
  ], { duration: EFFECT_TIMING.petSick, fill: 'none' });
  floatTextAt(pet.getBoundingClientRect(), `体力 −${event.damage}`, 'bad');
}

// 瀕死：お知らせと、小さくふるえる
function playPetDying(event) {
  showEffectNotice(`${event.name}が瀕死です…ごはんをあげて助けてください`, 'danger');
  const pet = findPetElement();
  if (!pet) return;
  animateElement(pet.querySelector('svg'), [
    { transform: 'translateX(0)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(0)' }
  ], { duration: EFFECT_TIMING.petSick, fill: 'none' });
}

// 復活：緑の光の輪と、お知らせ
function playPetRevive(event) {
  showEffectNotice(`${event.name}が復活しました！`, 'good');
  const pet = findPetElement();
  if (!pet) return;
  ringAround(pet.getBoundingClientRect(), 'good', EFFECT_TIMING.petRevive);
  animateElement(pet.querySelector('svg'), [
    { transform: 'translateY(0)' }, { transform: 'translateY(-14px)', offset: 0.35 }, { transform: 'translateY(0)', offset: 0.7 }, { transform: 'translateY(-5px)', offset: 0.85 }, { transform: 'translateY(0)' }
  ], { duration: EFFECT_TIMING.petRevive, fill: 'none' });
}

// 旅立つ：パートナーがふわっと上にのぼって消え、お知らせ（思い出アルバムに残す）
function playPetDepart(event) {
  showEffectNotice(`${event.name}が旅立ちました…思い出アルバムに残しました。図鑑から次のパートナーを選んでください`, 'danger');
  const pet = findPetElement();
  if (!pet || prefersReducedMotion()) return;
  const rect = pet.getBoundingClientRect();
  const ghost = spawnOverlay('fx-ghost', pet.querySelector('svg').outerHTML, EFFECT_TIMING.petDepart);
  Object.assign(ghost.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
  animateElement(ghost, [
    { opacity: 1, transform: 'translateY(0) scale(1)' },
    { opacity: 0, transform: 'translateY(-80px) scale(0.8)' }
  ], { duration: EFFECT_TIMING.petDepart, easing: 'ease-in' });
}

// 日付が変わったときの体力の増減
function playPetDaily(event) {
  if (!event.delta) return;
  const smell = event.expiredDamage > 0 ? `（期限切れの食材のにおいで −${event.expiredDamage}）` : '';
  showEffectNotice(`日付が変わって、${event.name}の体力が ${event.delta > 0 ? '+' : ''}${event.delta}${smell}`, event.delta < 0 ? 'warn' : 'good');
}

// イベントの配列（js/pet.js が返すもの）を、順番に演出する
//   options.fromRect：ごはんを押した場所（食べる演出で、そこから飛ばす）
function playGameEvents(events, options = {}) {
  (events || []).forEach(event => {
    if (event.type === 'eat') playPetEat(event, options.fromRect);
    else if (event.type === 'stage-up') playPetGrow(event);
    else if (event.type === 'ticket') playTicketGain(event);
    else if (event.type === 'sick') playPetSick(event);
    else if (event.type === 'dying') playPetDying(event);
    else if (event.type === 'revive') playPetRevive(event);
    else if (event.type === 'depart') playPetDepart(event);
    else if (event.type === 'daily') playPetDaily(event);
  });
}

// ---- 8. ガチャの演出 ----
//   1. ガチャマシンのハンドルが回り、カプセルが落ちてくる
//   2. カプセルが揺れる（ノーマル1回・レア2回・スーパーレア3回・伝説3回＋すきまから光がもれる）
//   3. カプセルが開くときの光の色：ノーマル白・レア青・スーパーレア金・伝説は虹色がゆっくり変わる
//   4. キャラが飛び出して登場し、名前・レア度・「NEW!」（ダブりなら「かけら +1」）を出す
//   全体で3〜4秒。タップ（または Esc）でスキップできる。光るのは開くときの1回だけ（点滅しない）
//   視差効果を減らす設定のときは、演出なしで結果だけを出す

// カプセルの上半分の色（どの色でもレア度はわからない）
const GACHA_CAPSULE_COLORS = ['#F28BA8', '#6FB3F2', '#FFD166', '#7ED9A6', '#B79CF0', '#FF9F68'];

// いま出ているガチャの演出（閉じるボタンから使う）
let currentGachaEffect = null;

// ガチャの演出を流して、結果を出す
//   result：drawGacha・exchangeShards の戻り値（{ charId, rarity, isNew, shardsGained, shards, becamePartner }）
//   options.exchange：かけらの交換（マシンは出さず、カプセルが開くところから）
//   options.demo：「演出を試す」から（データは変えない。結果のボタンは「閉じる」だけ）
//   options.onClose：閉じたあとに呼ぶ
function playGachaEffect(result, options = {}) {
  closeGachaEffect(false);
  const character = getCharacter(result.charId);
  const rarity = getRarity(result.rarity);
  const color = GACHA_CAPSULE_COLORS[Math.floor(Math.random() * GACHA_CAPSULE_COLORS.length)];
  const layer = document.createElement('div');
  layer.className = `effect-layer gacha-effect light-${rarity.light}${options.exchange ? ' is-exchange' : ''}`;
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', 'ガチャの結果');
  layer.innerHTML = `
    <div class="gacha-stage" aria-hidden="true">
      ${options.exchange ? '' : `<div class="gacha-fx-machine">${renderGachaMachineSvg(150)}</div>`}
      <div class="gacha-fx-light"></div>
      ${rarity.leak ? '<div class="gacha-fx-rays"></div>' : ''}
      <div class="gacha-fx-capsule">${renderCapsuleSvg(color, 96)}</div>
      <div class="gacha-fx-char">${renderCharacterSvg(character.id, { size: 170 })}</div>
    </div>
    <div class="gacha-result" hidden>${renderGachaResult(result, options)}</div>
    <div class="effect-skip">タップでスキップ</div>`;
  document.body.appendChild(layer);

  const effect = { layer, options, timers: [], anims: [], done: false };
  currentGachaEffect = effect;
  const at = (ms, fn) => effect.timers.push(setTimeout(fn, ms));
  const run = (element, frames, opts) => {
    const animation = animateElement(element, frames, opts);
    if (animation) effect.anims.push(animation);
  };

  // 演出のとちゅうで押す・Esc：スキップして結果を出す。結果が出たあとの Esc：閉じる
  layer.addEventListener('click', () => { if (!effect.done) finishGachaEffect(effect); });
  effect.onKey = event => {
    if (event.key !== 'Escape') return;
    if (effect.done) closeGachaEffect(true);
    else finishGachaEffect(effect);
  };
  document.addEventListener('keydown', effect.onKey);

  if (prefersReducedMotion()) {
    finishGachaEffect(effect);
    return;
  }

  const T = EFFECT_TIMING;
  const capsule = layer.querySelector('.gacha-fx-capsule');
  let t = 0;
  // 1. ハンドルが回る → カプセルが落ちてくる
  if (!options.exchange) {
    run(layer.querySelector('.gacha-handle'), [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: T.gachaHandle, easing: 'ease-in-out', fill: 'none' });
    t += T.gachaHandle;
  }
  at(t, () => run(capsule, [
    { opacity: 0, transform: options.exchange ? 'translateY(-120px) scale(0.8)' : 'translate(44px, -60px) scale(0.5)' },
    { opacity: 1, transform: 'translate(0, 0) scale(1)', offset: 0.6 },
    { opacity: 1, transform: 'translate(0, -14px) scale(1)', offset: 0.8 },
    { opacity: 1, transform: 'translate(0, 0) scale(1)' }
  ], { duration: T.gachaDrop, easing: 'ease-out' }));
  t += T.gachaDrop;
  // 2. レア度の回数だけ揺れる（伝説はすきまから光がもれる）
  const shakeTime = T.gachaShake * rarity.shakes;
  at(t, () => {
    run(capsule.querySelector('svg'), [
      { transform: 'rotate(0deg)' }, { transform: 'rotate(-14deg)', offset: 0.25 }, { transform: 'rotate(12deg)', offset: 0.55 },
      { transform: 'rotate(-5deg)', offset: 0.8 }, { transform: 'rotate(0deg)' }
    ], { duration: T.gachaShake, iterations: rarity.shakes, easing: 'ease-in-out', fill: 'none' });
    const rays = layer.querySelector('.gacha-fx-rays');
    if (rays) run(rays, [{ opacity: 0 }, { opacity: 0.85 }], { duration: shakeTime, easing: 'ease-in' });
  });
  t += shakeTime;
  // 3. カプセルが開いて、レア度の色の光が広がる（1回だけ）
  at(t, () => {
    run(capsule.querySelector('.capsule-top'), [{ transform: 'translate(0, 0) rotate(0deg)', opacity: 1 }, { transform: 'translate(-10px, -46px) rotate(-35deg)', opacity: 0 }], { duration: T.gachaOpen, easing: 'ease-out' });
    run(capsule.querySelector('.capsule-bottom'), [{ transform: 'translate(0, 0)', opacity: 1 }, { transform: 'translate(0, 30px)', opacity: 0 }], { duration: T.gachaOpen, easing: 'ease-out' });
    run(layer.querySelector('.gacha-fx-light'), [
      { opacity: 0, transform: 'scale(0.2)' }, { opacity: 1, transform: 'scale(1.15)', offset: 0.45 }, { opacity: 0.6, transform: 'scale(1)' }
    ], { duration: T.gachaOpen, easing: 'ease-out' });
    const machine = layer.querySelector('.gacha-fx-machine');
    if (machine) run(machine, [{ opacity: 1 }, { opacity: 0 }], { duration: T.gachaOpen * 0.6 });
  });
  t += T.gachaOpen * 0.5;
  // 4. キャラが飛び出して登場する
  at(t, () => run(layer.querySelector('.gacha-fx-char'), [
    { opacity: 0, transform: 'translateY(90px) scale(0.2)' },
    { opacity: 1, transform: 'translateY(-16px) scale(1.12)', offset: 0.6 },
    { opacity: 1, transform: 'translateY(0) scale(1)' }
  ], { duration: T.gachaPop, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' }));
  t += T.gachaPop;
  at(t, () => finishGachaEffect(effect));
}

// 演出を終わらせて、結果（最後の見た目と、名前・ボタン）を出す
function finishGachaEffect(effect) {
  if (effect.done) return;
  effect.done = true;
  effect.timers.forEach(clearTimeout);
  effect.anims.forEach(animation => animation.cancel());
  const layer = effect.layer;
  layer.classList.add('is-done');
  layer.querySelector('.gacha-result').hidden = false;
  const skip = layer.querySelector('.effect-skip');
  if (skip) skip.remove();
  const button = layer.querySelector('.gacha-result button');
  if (button) button.focus();
}

// 演出を閉じる（callOnClose：閉じたあとの処理を呼ぶか）
function closeGachaEffect(callOnClose = true) {
  const effect = currentGachaEffect;
  if (!effect) return;
  currentGachaEffect = null;
  effect.timers.forEach(clearTimeout);
  document.removeEventListener('keydown', effect.onKey);
  effect.layer.classList.add('closing');
  setTimeout(() => effect.layer.remove(), 200);
  if (callOnClose && effect.options.onClose) effect.options.onClose();
}

// 結果の表示（名前・レア度・NEW!／かけら・ボタン）
function renderGachaResult(result, options) {
  const character = getCharacter(result.charId);
  const pet = getOrCreatePet();
  const tickets = options.demo ? 0 : loadGachaState().tickets;
  const canBePartner = !options.demo && !result.becamePartner && pet.partnerId !== result.charId && !(hasPartner(pet) && isPetDying(pet));
  const status = result.isNew
    ? '<span class="gacha-new">NEW!</span>'
    : `<span class="gacha-shard">${icon('gem', 16)}かけら +${result.shardsGained}（${result.shards}／${GACHA_SHARDS_FOR_EXCHANGE}）</span>`;
  return `
    <div class="gacha-result-badges">${renderRarityBadge(character.rarity)}${status}</div>
    <div class="gacha-result-name">${escapeHtml(character.name)}</div>
    <div class="gacha-result-theme">${getThemeLabel(character.theme)}</div>
    <p class="gacha-result-desc">${escapeHtml(character.description)}</p>
    ${result.becamePartner ? '<p class="gacha-result-partner">パートナーになりました！</p>' : ''}
    ${options.demo ? '<p class="gacha-result-note">デモなので、図鑑には登録されません</p>' : ''}
    <div class="gacha-result-buttons">
      ${canBePartner ? `<button class="outline-button on-dark" data-action="gacha-set-partner" data-id="${character.id}">パートナーにする</button>` : ''}
      ${!options.demo && !options.exchange && tickets > 0 ? `<button class="outline-button on-dark" data-action="gacha-again">もう1回引く（のこり${tickets}枚）</button>` : ''}
      <button class="primary-button" data-action="gacha-close">閉じる</button>
    </div>`;
}

ACTIONS['gacha-close'] = () => closeGachaEffect(true);

ACTIONS['gacha-again'] = () => {
  closeGachaEffect(false);
  renderApp();
  ACTIONS['draw-gacha']();
};

ACTIONS['gacha-set-partner'] = data => {
  const outcome = setPartner(data.id);
  closeGachaEffect(true);
  showToast(outcome.message);
};

// ---- 7. 発表デモ用の「演出を試す」メニュー（データは変えない） ----

// メニューに並べる演出（label：ボタンの文字、run：再生する関数）
const EFFECT_DEMOS = [
  { name: 'intro',        label: '全画面の演出（廃棄が多い日の最初）', run: () => demoWithTotals(t => showWasteIntro(t.total || 1280, t.emojis)) },
  { name: 'discard-sheet', label: '1. 捨てる確認シートを開く',           run: () => openDiscardSheet(null, { demo: true }) },
  { name: 'discard',      label: '2. それでも捨てる（ふた・揺れ・煙）',   run: () => demoWithTotals(t => playDiscardEffect(t.item, t.total, t.total + t.item.price, () => {}, Math.max(1, t.streak))) },
  { name: 'tile',         label: '2. ホームの廃棄タイルが光る',           run: () => demoOnHome(t => flashWasteTile(Math.max(0, t.total - t.item.price), t.total)) },
  { name: 'level',        label: '3. 警告レベルが上がる',                 run: () => demoOnHome(t => announceWasteLevelUp(Math.max(0, t.level - 1))) },
  { name: 'meter',        label: '4. ゴミ箱メーターがたまる',             run: () => demoOnHome(t => { const fill = document.querySelector('.waste-meter-fill'); if (fill) fillWasteMeter(fill, 0, meterRatio(t.total)); }) },
  { name: 'record',       label: '5. 記録の棒グラフとカード',             run: () => { recordMonth = null; recordSection = 'review'; navigate('#record'); } },  // 記録画面を描き直すと、棒とカードの動きがもう一度流れる
  { name: 'saved',        label: '6. やっぱり使う（ムダを防いだ）',       run: () => demoWithTotals(t => playSavedEffect(t.item, centerRect(96))) },
  { name: 'used',         label: '6. 使い切った（チェック）',             run: () => playUsedEffect(centerRect(44)) },
  { name: 'confetti',     label: '6. 最高記録の更新（紙吹雪）',           run: () => { playConfetti(); showEffectNotice('廃棄ゼロの最高記録を更新しました（デモ）', 'good'); } },
  ...GACHA_RARITIES.map(r => ({ name: `gacha-${r.key}`, label: `8. ガチャ：${r.label}`, run: () => playGachaDemo(r.key) })),
  { name: 'pet-eat',      label: 'パートナー：ごはんを食べる',           run: () => demoOnPet(n => playPetEat({ name: n, item: { emoji: '🥕' }, points: PET_GROWTH_POINTS.beforeExpiry }, centerRect(48))) },
  { name: 'pet-grow',     label: 'パートナー：成長する（キャラを選ぶ）', run: () => openGrowDemoPicker() },
  { name: 'pet-ticket',   label: 'パートナー：チケットをもらう',         run: () => demoOnPet(n => playTicketGain({ name: n, count: 1 })) },
  { name: 'pet-sick',     label: 'パートナー：具合が悪くなる',           run: () => demoOnPet(n => playPetSick({ name: n, damage: 30 })) },
  { name: 'pet-dying',    label: 'パートナー：瀕死',                     run: () => demoOnPet(n => playPetDying({ name: n })) },
  { name: 'pet-revive',   label: 'パートナー：復活',                     run: () => demoOnPet(n => playPetRevive({ name: n })) },
  { name: 'pet-depart',   label: 'パートナー：旅立ち',                   run: () => demoOnPet(n => playPetDepart({ name: n })) }
];

// ガチャの演出のデモ：そのレア度のキャラから1体を選んで再生する（チケット・図鑑・かけらは変えない）
function playGachaDemo(rarityKey) {
  const character = pickCharacterOfRarity(rarityKey);
  playGachaEffect({ charId: character.id, rarity: rarityKey, isNew: true, shardsGained: 0, shards: loadGachaState().shards, becamePartner: false }, { demo: true });
}

// 成長の演出のデモ：図鑑のどのキャラでも選んで、こども → おとなに育つところを再生する（データは変えない）
function openGrowDemoPicker() {
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>どのキャラを成長させる？</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <p class="confirm-text">選んだキャラが「こども」から「おとな」に育つ演出を再生します。<strong>データは変わりません。</strong></p>
    ${renderCharacterPicker('play-grow-demo')}`);
}

// キャラクターを選ぶ一覧（成長のデモと、サンプルデータ「育成済み」で使う）
function renderCharacterPicker(action) {
  return CHARACTER_THEMES.map(theme => `
    <div class="char-picker-title">${theme.label}</div>
    <div class="char-picker">
      ${CHARACTERS.filter(c => c.theme === theme.key).map(c => `
        <button class="char-pick" data-action="${action}" data-id="${c.id}">
          ${renderCharacterSvg(c.id, { size: 56 })}
          <span>${escapeHtml(c.name)}</span>
        </button>`).join('')}
    </div>`).join('');
}

// 選んだキャラの成長を再生する：こどもの姿を出し、少しあとでおとなの姿にして光の輪とお知らせ
//   育成画面にパートナーがいればその場所で（3秒後に元に戻す）、いなければ画面のまん中に一時的に出す
function playGrowDemo(charId) {
  closeSheet();
  demoOnPet(() => {
    const character = getCharacter(charId);
    const stageElement = document.getElementById('pet-stage');
    const holder = stageElement || spawnOverlay('fx-demo-pet', '', 3000);
    if (!stageElement) Object.assign(holder.style, { left: window.innerWidth / 2 - 84 + 'px', top: window.innerHeight * 0.4 - 84 + 'px', width: '168px', height: '168px' });
    const original = holder.innerHTML;
    holder.innerHTML = renderCharacterSvg(charId, { stage: 'kodomo', size: 168 });
    setTimeout(() => {
      if (!holder.isConnected) return;
      holder.innerHTML = renderCharacterSvg(charId, { stage: 'otona', size: 168 });
      playPetGrow({ name: character.name, to: PET_STAGES[PET_STAGES.length - 1] }, holder);
    }, 500);
    if (stageElement) setTimeout(() => { if (stageElement.isConnected) stageElement.innerHTML = original; }, 3000);
  });
}

ACTIONS['play-grow-demo'] = data => playGrowDemo(data.id);

// 育成画面を開いてから、パートナーの演出を再生する（データは変えない）
function demoOnPet(fn) {
  const name = getPetName(getOrCreatePet());
  navigate('#pet');
  setTimeout(() => fn(name), 400);
}

// デモに使う値（今のデータから作る。データは変えない）
function getDemoValues() {
  const items = loadItems();
  const { level, total } = getWasteLevel(items);
  const active = sortByExpiry(items.filter(item => item.status === STATUS.active));
  const item = active[0] || { id: null, name: '牛乳', emoji: '🥛', price: 198 };
  const emojis = [...new Set(getFinishedInMonth(items, STATUS.wasted, monthKeyOf(today())).map(i => i.emoji))];
  return { item, level, total, emojis, streak: getCurrentStreak(items) };
}
function demoWithTotals(fn) { fn(getDemoValues()); }

// ホームを開いてから演出を再生する（画面が変わるのを少し待つ）
function demoOnHome(fn) {
  const values = getDemoValues();
  navigate('#home');
  setTimeout(() => fn(values), 400);
}

// 画面のまん中あたりの四角（デモで、跳ねる・チェックの位置に使う）
function centerRect(size) {
  const x = window.innerWidth / 2 - size / 2, y = window.innerHeight * 0.45 - size / 2;
  return { left: x, top: y, width: size, height: size };
}

// 「演出を試す」のメニュー（下から出るシート）
function openEffectDemoMenu() {
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>演出を試す</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <p class="confirm-text">発表のデモ用です。押した演出を1つずつ再生します。<strong>データは変わりません。</strong>
      ${prefersReducedMotion() ? '<br>※ いまは「視差効果を減らす」がオンなので、動きは出ず、結果（お知らせなど）だけが出ます。' : ''}</p>
    <div class="demo-list">
      ${EFFECT_DEMOS.map(demo => `
        <button class="outline-button demo-button" data-action="play-effect-demo" data-name="${demo.name}">${demo.label}</button>`).join('')}
    </div>`);
}

ACTIONS['open-effect-demo'] = () => openEffectDemoMenu();

ACTIONS['play-effect-demo'] = data => {
  const demo = EFFECT_DEMOS.find(d => d.name === data.name);
  if (!demo) return;
  closeSheet();
  demo.run();
};
