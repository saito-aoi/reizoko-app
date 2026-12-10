// =============================================
// shopping.js
// 買い物リスト画面
// 食材名を手入力で追加し、買ったらチェック → 「冷蔵庫に登録」で登録シートを開く
// =============================================

// 買い物リスト画面全体
function renderShopping() {
  const items = loadShoppingItems();
  const toBuy = items.filter(item => !item.isBought);
  const bought = items.filter(item => item.isBought);

  return `
    <header class="page-header"><h1>買い物リスト</h1></header>
    ${renderTabTip('shopping')}
    <form class="shopping-add" id="shopping-form">
      <input class="text-input" id="shopping-input" placeholder="買うものを入力（例：牛乳）" autocomplete="off">
      <button class="primary-button small" type="submit">追加</button>
    </form>

    <div class="section-title">買うもの（${toBuy.length}）</div>
    ${toBuy.length > 0
      ? `<div class="card shopping-list">${toBuy.map(renderShoppingRow).join('')}</div>`
      : renderEmptyState({
          emoji: '🛒',
          title: '買うものはありません',
          text: '上の欄から追加できます。食材を「使い切った」ときのお知らせからも追加できます。',
          button: { label: '買うものを入力する', action: 'focus-shopping-input' }
        })}

    ${bought.length > 0 ? `
      <div class="section-title">買ったもの（${bought.length}）<span class="text-sub small">　冷蔵庫に登録するとリストから消えます</span></div>
      <div class="card shopping-list">${bought.map(renderShoppingRow).join('')}</div>` : ''}`;
}

// 買い物リストの1行分
function renderShoppingRow(item) {
  // 固定リストにある食材ならその絵文字を出す
  const food = findFoodByNameOrAlias(item.name);
  return `
    <div class="shopping-row ${item.isBought ? 'bought' : ''}">
      <button class="check-button ${item.isBought ? 'checked' : ''}" data-action="toggle-shopping" data-id="${item.id}"
              role="checkbox" aria-checked="${item.isBought}" aria-label="${escapeHtml(item.name)}を買った">${item.isBought ? icon('check', 16) : ''}</button>
      <span class="shopping-emoji">${food ? food.emoji : '🛒'}</span>
      <span class="shopping-name">${escapeHtml(item.name)}</span>
      ${item.isBought ? `<button class="register-from-shopping" data-action="register-from-shopping" data-id="${item.id}">冷蔵庫に登録</button>` : ''}
      <button class="delete-button" data-action="delete-shopping" data-id="${item.id}" aria-label="${escapeHtml(item.name)}を消す">${icon('x', 18)}</button>
    </div>`;
}

// 買い物リストに足そうとした食材が、冷蔵庫にまだあるか
//   同じ名前か、固定リストで同じ食材（たまご と 卵 など）なら「冷蔵庫にまだあります（あと◯日）」。なければ null
function getFridgeStockNote(name) {
  const key = normalizeForMatch(name);
  const food = findFoodByNameOrAlias(name);
  const same = sortByExpiry(getActiveItems()).find(item =>
    normalizeForMatch(item.name) === key || (food && findFoodByNameOrAlias(item.name) === food));
  if (!same) return null;
  return `冷蔵庫にまだあります（期限 ${getExpiryText(same)}）`;
}

// ---- ボタンと入力の動き ----

// 追加（Enter キーでも追加できるように form の送信で受け取る）
document.addEventListener('submit', event => {
  if (event.target.id !== 'shopping-form') return;
  event.preventDefault();
  const input = document.getElementById('shopping-input');
  const result = addShoppingItem(input.value);
  if (!result) return;
  if (!result.isNew) {
    showToast(`${result.item.name}はもう買い物リストにあります`);
  } else {
    // 冷蔵庫にまだあるときは知らせる（追加はする）
    const note = getFridgeStockNote(result.item.name);
    if (note) showToast(`${result.item.name}を追加しました。${note}`);
  }
  renderApp();
  document.getElementById('shopping-input').focus(); // 続けて入力できるように
});

// 「買うものを入力する」（リストが空のとき）：入力欄にカーソルを置く
ACTIONS['focus-shopping-input'] = () => document.getElementById('shopping-input').focus();

// 買った／まだ のチェック
ACTIONS['toggle-shopping'] = data => {
  const item = loadShoppingItems().find(i => i.id === data.id);
  if (!item) return;
  setShoppingBought(data.id, !item.isBought);
  renderApp();
};

// × で消す（「元に戻す」付き）
ACTIONS['delete-shopping'] = data => {
  const before = loadShoppingItems();
  const item = before.find(i => i.id === data.id);
  if (!item) return;
  deleteShoppingItem(data.id);
  renderApp();
  showToast(`${item.name}をリストから消しました`, () => {
    saveShoppingItems(before);
    renderApp();
  });
};

// 「冷蔵庫に登録」：名前が入った状態で登録シートを開く（固定リストの食材ならアイコンと期限も自動）
ACTIONS['register-from-shopping'] = data => {
  const item = loadShoppingItems().find(i => i.id === data.id);
  if (!item) return;
  openRegisterSheet({ name: item.name, shoppingId: item.id });
};
