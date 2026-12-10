// =============================================
// itemActions.js
// 「使い切った」「捨てた」を実行して、「元に戻す」を出す
// ホームと食材詳細の両方から使う
// =============================================

// 詳細画面にいたらホームに戻り、そうでなければ今の画面を描き直す
function refreshAfterFinish() {
  if (location.hash.startsWith('#detail/')) {
    navigate('#home');
  } else {
    renderApp();
  }
}

// 「元に戻す」を押したとき：在庫に戻して描き直す
//   捨てたのを元に戻したときは、パートナーの減った体力も返す（syncPet）
function undoFinish(id) {
  restoreToActive(id);
  syncPet();
  renderApp();
}

// 使い切った：「元に戻す」と並べて「買い物リストに追加」を出す
function finishAsUsed(id) {
  const item = markUsed(id);
  if (!item) return;
  tutorialNotify('item-used', id);   // チュートリアル中なら、次は育成画面でごはんをあげる（tutorial.js）
  refreshAfterFinish();
  showToast(`${item.name}を使い切りました`, () => undoFinish(id), {
    label: '買い物リストに追加',
    onClick: () => addToShoppingFromToast(item.name)
  });
  // 使い切った食材は、パートナーのごはんのストックになる（育成画面であげる）
}

// お知らせのボタンから買い物リストに追加する
function addToShoppingFromToast(name) {
  const result = addShoppingItem(name);
  const note = result.isNew ? getFridgeStockNote(name) : null;   // 同じ食材がまだ冷蔵庫にあれば知らせる
  showToast(result.isNew ? `${name}を買い物リストに追加しました${note ? '。' + note : ''}` : `${name}はもう買い物リストにあります`);
  if (location.hash === '#shopping') renderApp();
}

// 捨てた（理由は確認シートで選んだもの）
//   ゴミ箱に落ちる短い演出のあとで、
//   ・パートナーが「いたんだごはん」を食べて具合が悪くなる（瀕死なら旅立つ）
//   ・ホームの今月の廃棄のタイルを光らせて、数字を増やす
//   ・警告レベルが上がっていたら、警告帯の色を変えてお知らせする
//   ・「元に戻す」付きのお知らせを出す
function finishAsWasted(id, reason) {
  const itemsBefore = loadItems();
  const before = getWasteLevel(itemsBefore);           // 捨てる前の今月の廃棄額と警告レベル
  const streakBefore = getCurrentStreak(itemsBefore);  // 捨てる前の廃棄ゼロの日数
  const item = markWasted(id, reason);
  if (!item) return;
  refreshAfterFinish();
  const after = getWasteLevel(loadItems());
  playDiscardEffect(item, before.total, after.total, () => {
    // パートナーが「いたんだごはん」を食べる（瀕死なら、その場で旅立つ）
    const petEvents = syncPet();
    const onHome = location.hash === '#home' || location.hash === '';
    if (onHome) renderApp();          // パートナーのカードを新しい体力で描き直す
    if (onHome) flashWasteTile(before.total, after.total);
    if (after.level > before.level) announceWasteLevelUp(before.level);
    showToast(`${item.name}を捨てました`, () => undoFinish(id));
    playGameEvents(petEvents);
    tutorialNotify('item-wasted', id);   // チュートリアル中なら、減った体力を示す（tutorial.js）
  }, streakBefore);
}

// ✓ ボタン：チェックマークが描かれ、「＋使い切り」が浮かぶ（押した場所に出す）
ACTIONS['used'] = (data, element) => {
  const rect = element.getBoundingClientRect();
  finishAsUsed(data.id);
  playUsedEffect(rect);
};

// 🗑 ボタン：すぐ捨てずに確認シートを開く
ACTIONS['discard'] = data => openDiscardSheet(data.id);
