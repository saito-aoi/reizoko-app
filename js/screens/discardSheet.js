// =============================================
// discardSheet.js
// 捨てる直前の確認シート
// すぐ捨てずに一度止め、失う金額と記録の変化を見せて「やっぱり使う」をすすめる
//   開いたとき：絵文字がしおれる・−¥ が浮き上がる・🔥 が揺れる（動きは style.css、時間は effects.js の定数）
// =============================================

// 確認シートの状態
//   id：食材のID、item：食材、reason：選んだ理由
//   intro：開いた直後か（開いたときだけ動かし、理由を選んで描き直したときは動かさない）
//   demo：「演出を試す」から開いたか（データは変えない）
let discardState = null;

// 確認シートを開く
//   options.demo：「演出を試す」から開いたとき。食材がなければ見本の食材を使う
function openDiscardSheet(id, options = {}) {
  const item = (id && findItem(id)) || (options.demo ? getDemoValues().item : null);
  if (!item) return;
  discardState = { id: item.id, item: item, reason: null, intro: true, demo: Boolean(options.demo) };
  openSheet(renderDiscardSheet());
  discardState.intro = false;
}

// 確認シートの中身
function renderDiscardSheet() {
  const item = (discardState.id && findItem(discardState.id)) || discardState.item;
  const items = loadItems();
  const monthTotal = getWasteTotal(items, monthKeyOf(today()));
  const streak = getCurrentStreak(items);
  const canDiscard = discardState.reason !== null;
  // 廃棄ゼロ記録が続いていれば、消えかけて揺れる🔥を付ける
  const flame = streak > 0 ? '<span class="streak-flame" aria-hidden="true">🔥</span>' : '';

  return `
    <div class="sheet-handle"></div>
    ${discardState.demo ? '' : renderTutorialSheetHint()}
    <div class="discard-sheet ${discardState.intro ? 'intro' : ''}">
      <div class="discard-emoji">${escapeHtml(item.emoji)}</div>
      <h2 class="discard-title">${escapeHtml(item.name)}を捨てますか？</h2>
      <div class="discard-price">−¥${formatPrice(item.price)}</div>
      ${renderDiscardPetNote(item)}

      <div class="change-row">
        <div class="change-box">
          <div class="text-sub small">今月の廃棄</div>
          <div class="change-value">¥${formatPrice(monthTotal)} → <span class="text-red">¥${formatPrice(monthTotal + item.price)}</span></div>
        </div>
        <div class="change-box">
          <div class="text-sub small">廃棄ゼロ記録</div>
          <div class="change-value">${flame}${streak}日 → <span class="text-red">0日</span></div>
        </div>
      </div>

      <div class="discard-reason-title">捨てる理由（記録に残ります）</div>
      <div class="chip-row wrap discard-reasons">
        ${DISCARD_REASONS.map(reason => `
          <button class="chip reason-chip ${discardState.reason === reason ? 'selected' : ''}"
                  data-action="select-discard-reason" data-value="${reason}">${reason}</button>`).join('')}
      </div>

      <button class="primary-button wide with-icon" data-action="discard-use-instead">${icon('chef-hat', 18)}やっぱり使う（レシピを探す）</button>
      <button class="discard-anyway" data-action="discard-confirm" ${canDiscard ? '' : 'disabled'}>
        ${canDiscard ? 'それでも捨てる' : 'それでも捨てる（理由を選んでください）'}
      </button>
    </div>`;
}

// パートナーへの影響：瀕死なら「今捨てると旅立ちます」（赤）、そうでなければ減る体力
//   理由を選ぶと、減る体力が少し軽くなる（正直に記録することを促すため）
function renderDiscardPetNote(item) {
  const pet = getOrCreatePet();
  if (!hasPartner(pet)) return '';   // パートナーがまだいないときは出さない
  const name = escapeHtml(getPetName(pet));
  if (isPetDying(pet)) {
    return `<div class="discard-pet-note danger" role="alert">今捨てると${name}が旅立ちます</div>`;
  }
  const damage = getWasteDamage(pet, { ...item, discardReason: discardState.reason });
  return `<div class="discard-pet-note">捨てると${name}が「いたんだごはん」を食べて、体力 −${damage}${discardState.reason ? '' : `（理由を記録すると −${PET_REASON_RELIEF} 軽くなります）`}</div>`;
}

// ---- ボタンの動き ----

// 理由を選ぶ（必須）
ACTIONS['select-discard-reason'] = data => {
  discardState.reason = data.value;
  setSheetContent(renderDiscardSheet());
};

// 「やっぱり使う」：食材が小さく跳ねて「¥◯◯ のムダを防ぎました」を出し、その食材を選んだ状態でレシピ検索へ
ACTIONS['discard-use-instead'] = () => {
  const { id, item, demo } = discardState;
  const emoji = document.querySelector('.discard-emoji');
  const rect = emoji ? emoji.getBoundingClientRect() : null;  // 閉じる前に、絵文字の場所を覚えておく
  closeSheet();
  if (!demo) goToRecipe([id]);
  playSavedEffect(item, rect);
};

// 「それでも捨てる」：status を wasted にし、終わった日と理由を保存
//   デモのときはデータを変えずに、演出だけを流す
ACTIONS['discard-confirm'] = () => {
  if (!discardState.reason) return;
  const { id, item, reason, demo } = discardState;
  closeSheet();
  if (demo) {
    const items = loadItems();
    const total = getWasteTotal(items, monthKeyOf(today()));
    playDiscardEffect(item, total, total + item.price,
      () => showEffectNotice('（デモ）データは変わっていません', 'good'), Math.max(1, getCurrentStreak(items)));
    return;
  }
  finishAsWasted(id, reason);
};
