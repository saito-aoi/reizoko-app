// =============================================
// storage.js
// 食材データを localStorage に読み書きするファイル
// 「使い切った」「捨てた」でもデータは削除せず、status を変えて残す
// =============================================

// 古いバージョンの値 → 今の値（バージョン1のデータを読みこむため）
const OLD_STATUS_VALUES = { stock: 'active', discarded: 'wasted' };
const OLD_STORAGE_VALUES = { '冷蔵': 'fridge', '冷凍': 'freezer', '常温': 'pantry' };

// 一意のIDを作る（時刻＋乱数）
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// 今の日時（登録日時に使う）
function nowDateTime() {
  return new Date().toISOString();
}

// 保存場所の値を今の形にそろえる（古い値は変換、わからない値は冷蔵）
function normalizeStorage(value) {
  const storage = OLD_STORAGE_VALUES[value] || value;
  return STORAGES.includes(storage) ? storage : null;
}

// 古い形・足りない項目があるデータを、今の形にそろえる
// 知らない項目も消さずにそのまま残す（...raw）
function migrateItem(raw) {
  const category = CATEGORIES.includes(raw.category) ? raw.category : 'その他';
  const statusValue = OLD_STATUS_VALUES[raw.status] || raw.status;
  const status = Object.values(STATUS).includes(statusValue) ? statusValue : STATUS.active;
  const purchasedAt = raw.purchasedAt || (raw.createdAt ? String(raw.createdAt).slice(0, 10) : today());

  return {
    ...raw,
    id: raw.id || generateId(),
    name: raw.name || '（名前なし）',
    emoji: raw.emoji || CATEGORY_EMOJI[category],
    category: category,
    storage: normalizeStorage(raw.storage) || 'fridge',
    quantity: Number(raw.quantity) || 1,
    price: Number(raw.price) || 0,
    purchasedAt: purchasedAt,
    createdAt: raw.createdAt || parseDate(purchasedAt).toISOString(), // わからなければ購入日の0時（新しく登録したときと同じ形式）
    expiresAt: raw.expiresAt || null,
    openedAt: raw.openedAt || null,
    openedShelfDays: raw.openedShelfDays ?? null,
    frozenAt: raw.frozenAt || null,
    originalExpiresAt: raw.originalExpiresAt || null,
    originalStorage: normalizeStorage(raw.originalStorage),
    memo: raw.memo || '',
    status: status,
    finishedAt: raw.finishedAt || null,
    discardReason: raw.discardReason || null
  };
}

// 保存されている食材をすべて読み込む（変換処理つき）
function loadItems() {
  const text = localStorage.getItem(STORAGE_KEYS.items);
  if (!text) return [];

  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    // 壊れたデータは上書きで消えないよう、別のキーに退避してから空で始める
    localStorage.setItem(STORAGE_KEYS.items + '.broken-' + Date.now(), text);
    console.error('食材データが読み込めなかったため退避しました', e);
    return [];
  }

  // バージョンがない古い形（配列そのもの）にも対応する
  const rawItems = Array.isArray(data) ? data : (data.items || []);
  return rawItems.map(migrateItem);
}

// 食材をすべて保存する
function saveItems(items) {
  const data = { version: DATA_VERSION, items: items };
  localStorage.setItem(STORAGE_KEYS.items, JSON.stringify(data));
}

// IDで1つの食材を探す
function findItem(id) {
  return loadItems().find(item => item.id === id) || null;
}

// 在庫（status が active）の食材だけ
function getActiveItems() {
  return loadItems().filter(item => item.status === STATUS.active);
}

// 食材を追加して、追加した食材を返す
function addItem(data) {
  const items = loadItems();
  const item = migrateItem({
    ...data,
    id: generateId(),
    status: STATUS.active,
    purchasedAt: data.purchasedAt || today(),
    createdAt: nowDateTime()
  });
  items.push(item);
  saveItems(items);
  return item;
}

// 食材の一部の項目を書きかえて、書きかえた食材を返す
function updateItem(id, changes) {
  const items = loadItems();
  const index = items.findIndex(item => item.id === id);
  if (index === -1) return null;
  items[index] = migrateItem({ ...items[index], ...changes });
  saveItems(items);
  return items[index];
}

// 「使い切った」：削除せず status と finishedAt を更新
function markUsed(id) {
  return updateItem(id, { status: STATUS.used, finishedAt: today() });
}

// 「捨てた」：削除せず status・finishedAt・捨てた理由を保存
function markWasted(id, reason) {
  return updateItem(id, { status: STATUS.wasted, finishedAt: today(), discardReason: reason });
}

// 「元に戻す」：在庫に戻す
function restoreToActive(id) {
  return updateItem(id, { status: STATUS.active, finishedAt: null, discardReason: null });
}

// 「開封した」：開封日と開封後の日数を入れる（確認シートで選んだ値。省略したら今日・食材の目安のまま）
//   shelfDays が null なら、開封しても期限は変えない
function markOpened(id, openedAt = today(), shelfDays) {
  const changes = { openedAt };
  if (shelfDays !== undefined) changes.openedShelfDays = shelfDays;
  return updateItem(id, changes);
}

// ---- 最近のレシピ検索 ----

// 最近の検索ワードを読み込む（新しい順）
function loadRecentSearches() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.recentSearches) || '[]');
    return Array.isArray(list) ? list.filter(word => typeof word === 'string') : [];
  } catch (e) {
    return [];
  }
}

// 検索ワードを先頭に追加する（同じワードは1つにまとめ、最大5件）
function saveRecentSearch(word) {
  const list = [word, ...loadRecentSearches().filter(w => w !== word)].slice(0, MAX_RECENT_SEARCHES);
  localStorage.setItem(STORAGE_KEYS.recentSearches, JSON.stringify(list));
  return list;
}

// ---- 「調べる」ページの最近の検索（{ food: 食材名, topic: 調べたいこと } の形） ----

// 最近の検索を読み込む（新しい順）
function loadRecentLookups() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.recentLookups) || '[]');
    return Array.isArray(list)
      ? list.filter(entry => entry && typeof entry.food === 'string' && typeof entry.topic === 'string')
      : [];
  } catch (e) {
    return [];
  }
}

// 検索を先頭に追加する（同じ食材・同じ調べたいことは1つにまとめ、最大5件）
function saveRecentLookup(food, topic) {
  const others = loadRecentLookups().filter(entry => !(entry.food === food && entry.topic === topic));
  const list = [{ food, topic }, ...others].slice(0, MAX_RECENT_SEARCHES);
  localStorage.setItem(STORAGE_KEYS.recentLookups, JSON.stringify(list));
  return list;
}

// ---- 買い物リスト（shoppingItems：id・name・isBought・createdAt） ----

// 足りない項目をそろえる
function migrateShoppingItem(raw) {
  return {
    ...raw,
    id: raw.id || generateId(),
    name: String(raw.name || '').trim() || '（名前なし）',
    isBought: Boolean(raw.isBought),
    createdAt: raw.createdAt || nowDateTime()
  };
}

// 買い物リストを読み込む（古い順）
function loadShoppingItems() {
  const text = localStorage.getItem(STORAGE_KEYS.shoppingItems);
  if (!text) return [];
  try {
    const data = JSON.parse(text);
    const rawItems = Array.isArray(data) ? data : (data.items || []);
    return rawItems.map(migrateShoppingItem);
  } catch (e) {
    // 壊れたデータは別のキーに退避してから空で始める
    localStorage.setItem(STORAGE_KEYS.shoppingItems + '.broken-' + Date.now(), text);
    return [];
  }
}

// 買い物リストを保存する
function saveShoppingItems(items) {
  localStorage.setItem(STORAGE_KEYS.shoppingItems, JSON.stringify({ version: 1, items: items }));
}

// 買い物リストに追加する。まだ買っていない同じ名前があれば追加しない
//   戻り値：{ item: 項目, isNew: 新しく追加したか }（名前が空なら null）
function addShoppingItem(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return null;
  const items = loadShoppingItems();
  const same = items.find(item => !item.isBought && normalizeForMatch(item.name) === normalizeForMatch(trimmed));
  if (same) return { item: same, isNew: false };
  const item = migrateShoppingItem({ name: trimmed, isBought: false, createdAt: nowDateTime() });
  items.push(item);
  saveShoppingItems(items);
  return { item, isNew: true };
}

// 買った／まだ のチェックを切り替える
function setShoppingBought(id, isBought) {
  const items = loadShoppingItems();
  const item = items.find(i => i.id === id);
  if (!item) return null;
  item.isBought = isBought;
  saveShoppingItems(items);
  return item;
}

// 買い物リストから消す（冷蔵庫に登録したとき・×を押したとき）
function deleteShoppingItem(id) {
  saveShoppingItems(loadShoppingItems().filter(item => item.id !== id));
}

// 冷凍で期限を延長できるか
//   在庫にある・冷凍庫に入っていない・ジャンルの延長日数が決まっている・期限切れではない（今日までならOK）
function canFreeze(item) {
  const daysLeft = getDaysLeft(item);
  return item.status === STATUS.active
    && item.storage !== 'freezer'
    && FREEZE_EXTENSION_DAYS[item.category] != null
    && !(daysLeft !== null && daysLeft < 0);
}

// 「冷凍した」：元の期限と保存場所を残して、期限を冷凍後の期限にする
//   frozenAt・expiresAt は確認シートで選んだ日付。省略したら「今日」と「今日＋ジャンルの延長日数（目安）」
function freezeItem(id, frozenAt = today(), expiresAt) {
  const item = findItem(id);
  if (!item || !canFreeze(item)) return null;
  return updateItem(id, {
    storage: 'freezer',
    frozenAt: frozenAt,
    originalExpiresAt: item.expiresAt,
    originalStorage: item.storage,
    expiresAt: expiresAt || addDays(frozenAt, FREEZE_EXTENSION_DAYS[item.category])
  });
}

// 「冷凍をやめる」：保存場所と期限を冷凍する前に戻す
function unfreezeItem(id) {
  const item = findItem(id);
  if (!item || !item.frozenAt) return null;
  return updateItem(id, {
    storage: item.originalStorage || 'fridge',
    expiresAt: item.originalExpiresAt,
    frozenAt: null,
    originalExpiresAt: null,
    originalStorage: null
  });
}
