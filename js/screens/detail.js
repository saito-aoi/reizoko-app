// =============================================
// detail.js
// 食材詳細と、編集シート
//   期限は「今の期限」1つだけを出す。決め方（パッケージの期限・開封日・冷凍した日）は折りたたみの中
//   一番目立つボタンは「使い切った」「捨てた」。「開封した」「冷凍した」はその下に小さく
//   「この食材を調べる」「編集」は右上の「…」メニュー。日付の修正は「編集」の中だけでできる
// =============================================

// 食材詳細の画面全体
function renderDetail(id) {
  const item = findItem(id);
  if (!item) {
    return `
      ${renderDetailHeader(null)}
      ${renderEmptyState({
        emoji: '🤔',
        title: '食材が見つかりませんでした',
        text: '消えてしまったか、URL がまちがっているかもしれません。',
        button: { label: '冷蔵庫に戻る', action: 'go-home', primary: true }
      })}`;
  }

  return `
    ${renderDetailHeader(item)}
    <div class="detail-top">
      <div class="emoji-box large">${escapeHtml(item.emoji)}</div>
      <div class="detail-top-body">
        <div class="detail-name">${escapeHtml(item.name)}</div>
        <div class="item-labels">${renderStatusLabels(item)}</div>
        <div class="text-sub">${item.category}・${storageLabel(item.storage)}・×${item.quantity}・${formatPrice(item.price)}円</div>
      </div>
    </div>
    ${renderCurrentExpiry(item)}
    ${renderDetailActions(item)}
    ${renderExpiryBasis(item)}
    ${item.memo ? `<div class="note-box detail-memo">${icon('pencil', 16)}<span>${escapeHtml(item.memo)}</span></div>` : ''}`;
}

// 上の帯（戻る・タイトル・「…」メニュー）
function renderDetailHeader(item) {
  return `
    <header class="detail-header">
      <button class="back-button" data-action="go-home" aria-label="戻る">${icon('chevron-left', 24)}</button>
      <h1>食材の詳細</h1>
      ${item ? `<button class="round-button small" data-action="detail-menu" data-id="${item.id}" aria-label="ほかの操作（調べる・編集）">${icon('ellipsis', 22)}</button>` : ''}
    </header>`;
}

// 今の期限（1つだけ大きく）
function renderCurrentExpiry(item) {
  const level = getExpiryLevel(getDaysLeft(item));
  return `
    <div class="card managed-card border-${level}">
      <div class="text-sub small">今の期限</div>
      <div class="managed-date text-level-${level}">${getExpiryText(item)}</div>
    </div>`;
}

// 「期限の決め方」の折りたたみ：パッケージの期限・開封日・冷凍した日の一覧と、ルールブックへのリンク
function renderExpiryBasis(item) {
  const source = getManagedExpiryInfo(item).source;
  const packageExpiry = item.frozenAt ? item.originalExpiresAt : item.expiresAt;
  const openedGuide = item.openedShelfDays != null ? `（開封後の目安：${formatDuration(item.openedShelfDays)}）` : '';
  const sourceLabel = { package: 'パッケージの期限', opened: '開封日＋開封後の目安', frozen: '冷凍した日＋冷凍で延ばす日数' }[source] || 'なし';
  return `
    <details class="card expiry-basis">
      <summary>期限の決め方</summary>
      <dl class="basis-list">
        <div><dt>パッケージの期限</dt><dd>${packageExpiry ? formatMonthDay(packageExpiry) : 'なし'}</dd></div>
        <div><dt>開封日</dt><dd>${item.openedAt ? formatMonthDay(item.openedAt) : '未開封'}${openedGuide}</dd></div>
        <div><dt>冷凍した日</dt><dd>${item.frozenAt ? `${formatMonthDay(item.frozenAt)}（冷凍後の期限 ${formatMonthDay(item.expiresAt)}）` : 'していない'}</dd></div>
        <div><dt>今の期限に使っているもの</dt><dd>${sourceLabel}</dd></div>
      </dl>
      <p class="text-sub small">日付を直すときは、右上の「…」→「編集」から。</p>
      <button class="link-button" data-action="open-rules" data-chapter="expiry">${icon('circle-help', 16)}くわしくはルールブック</button>
    </details>`;
}

// ボタン：大きく「使い切った」「捨てた」、その下に小さく「開封した」「冷凍した」「冷凍をやめる」
function renderDetailActions(item) {
  if (item.status !== STATUS.active) {
    const text = item.status === STATUS.used
      ? `使い切りました（${formatShortDate(item.finishedAt)}）`
      : `捨てました（${formatShortDate(item.finishedAt)}・${escapeHtml(item.discardReason || '理由なし')}）`;
    return `<div class="card status-box">${text}</div>`;
  }

  const small = [];
  if (!item.openedAt && item.openedShelfDays != null) {
    small.push(`<button class="small-action with-icon" data-action="mark-opened" data-id="${item.id}">${icon('package-open', 16)}開封した</button>`);
  }
  if (canFreeze(item)) {
    small.push(`<button class="small-action with-icon" data-action="freeze" data-id="${item.id}">${icon('snowflake', 16)}冷凍した</button>`);
  }
  if (item.frozenAt) {
    small.push(`<button class="small-action" data-action="unfreeze" data-id="${item.id}">冷凍をやめる</button>`);
  }

  return `
    <div class="detail-actions">
      <div class="button-row main-actions">
        <button class="primary-button with-icon" data-action="used" data-id="${item.id}">${icon('check', 18)}使い切った</button>
        <button class="outline-danger-button with-icon" data-action="discard" data-id="${item.id}">${icon('trash', 18)}捨てた</button>
      </div>
      ${small.length > 0 ? `<div class="small-actions">${small.join('')}</div>` : ''}
    </div>`;
}

// 「…」メニュー（この食材を調べる・編集）
function openDetailMenu(id) {
  const item = findItem(id);
  if (!item) return;
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>${escapeHtml(item.name)}</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <div class="menu-list">
      <button class="menu-item" data-action="lookup-item" data-name="${escapeHtml(item.name)}">${icon('book-open', 20)}この食材を調べる<span class="text-sub small">切り方・保存方法など</span></button>
      <button class="menu-item" data-action="edit-item" data-id="${item.id}">${icon('pencil', 20)}編集<span class="text-sub small">日付・価格・メモなど</span></button>
    </div>`);
}

// ---- 編集シート（全項目を変更できる） ----

// 編集シートを開く
function openEditSheet(id) {
  const item = findItem(id);
  if (!item) return;

  // 選択肢の HTML（toLabel：画面に出す文字に変える関数）
  const options = (list, selected, toLabel = value => value) =>
    list.map(value => `<option value="${value}" ${value === selected ? 'selected' : ''}>${toLabel(value)}</option>`).join('');

  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>食材を編集</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <form class="form-grid" id="edit-form" data-id="${item.id}">
      <label class="full">食材名
        <input class="text-input" name="name" value="${escapeHtml(item.name)}"></label>
      <label>絵文字
        <input class="text-input" name="emoji" value="${escapeHtml(item.emoji)}"></label>
      <label>ジャンル
        <select class="text-input" name="category">${options(CATEGORIES, item.category)}</select></label>
      <label>保存場所 ${item.frozenAt ? '<span class="form-hint">冷凍中は「冷凍をやめる」で戻す</span>' : ''}
        <select class="text-input" name="storage" ${item.frozenAt ? 'disabled' : ''}>${options(STORAGES, item.storage, storageLabel)}</select></label>
      <label>数量
        <input class="text-input" name="quantity" type="number" min="1" value="${item.quantity}"></label>
      <label>価格（円）
        <input class="text-input" name="price" type="number" min="0" value="${item.price}"></label>
      <label>購入日
        <input class="text-input" name="purchasedAt" type="date" value="${item.purchasedAt}"></label>
      <label class="full">${item.frozenAt ? '期限（冷凍後の期限）' : '期限（パッケージの日付）'}
        <input class="text-input" name="expiresAt" type="date" value="${item.expiresAt || ''}"></label>
      <label>開封日 <span class="form-hint">空欄＝未開封</span>
        <input class="text-input" name="openedAt" type="date" max="${today()}" value="${item.openedAt || ''}"></label>
      <label>開封後の目安日数 <span class="form-hint">空欄＝管理しない</span>
        <input class="text-input" name="openedShelfDays" type="number" min="1" value="${item.openedShelfDays ?? ''}"></label>
      <label class="full">メモ
        <textarea class="text-input memo-input" name="memo" rows="2">${escapeHtml(item.memo)}</textarea></label>
    </form>
    <div class="form-error" id="edit-error"></div>
    <button class="primary-button wide" data-action="save-edit">保存する</button>`);
}

// 開封日として入れてよいか確かめる（問題があればメッセージ、なければ null）
//   未来の日付と、購入日より前の日付はだめ
function checkOpenedAt(openedAt, purchasedAt) {
  if (!openedAt) return null;
  if (openedAt > today()) return '開封日に未来の日付は入れられません';
  if (purchasedAt && openedAt < purchasedAt) return `開封日は購入日（${formatMonthDay(purchasedAt)}）より前にできません`;
  return null;
}

// 編集フォームの内容を確かめて保存する
function saveEditForm() {
  const form = document.getElementById('edit-form');
  const value = name => form.elements[name].value.trim();
  const error = message => { document.getElementById('edit-error').textContent = message; };

  const quantity = Number(value('quantity'));
  const price = Number(value('price') || 0);
  const shelfText = value('openedShelfDays');
  const shelfDays = shelfText === '' ? null : Number(shelfText);

  if (!value('name')) return error('食材名を入力してください');
  if (!Number.isInteger(quantity) || quantity < 1) return error('数量は1以上の整数にしてください');
  if (!(price >= 0)) return error('価格は0以上にしてください');
  if (!value('purchasedAt')) return error('購入日を入力してください');
  const openedError = checkOpenedAt(value('openedAt'), value('purchasedAt'));
  if (openedError) return error(openedError);
  if (shelfDays !== null && (!Number.isInteger(shelfDays) || shelfDays < 1)) return error('開封後の目安日数は1以上の整数にしてください');

  const category = value('category');
  updateItem(form.dataset.id, {
    name: value('name'),
    emoji: value('emoji') || CATEGORY_EMOJI[category],
    category: category,
    storage: value('storage'),
    quantity: quantity,
    price: price,
    purchasedAt: value('purchasedAt'),
    expiresAt: value('expiresAt') || null,
    openedAt: value('openedAt') || null,
    openedShelfDays: shelfDays,
    memo: value('memo')
  });
  closeSheet();
  renderApp();
  showToast('保存しました');
}

// ---- ボタンと入力の動き ----

// 変更前の値に戻す「元に戻す」付きで、食材を書きかえる
//   changeFn：書きかえる関数／fields：元に戻すときに使う項目／message(変更後, 変更前)：お知らせの文
function updateWithUndo(id, changeFn, fields, message) {
  const before = findItem(id);
  const snapshot = {};
  fields.forEach(field => { snapshot[field] = before[field]; });
  const item = changeFn(id);
  if (!item) return;
  renderApp();
  showToast(message(item, before), () => {
    updateItem(id, snapshot);
    renderApp();
  });
}

const FREEZE_FIELDS = ['storage', 'expiresAt', 'frozenAt', 'originalExpiresAt', 'originalStorage'];

// 「開封した」：開封日に今日を入れ、期限がどう変わったかを短く知らせる
//   例：「開封したので、期限を12/14に早めました（開封後の目安：約1か月）」／パッケージの期限のほうが早ければ「期限は変わりません」
function openedMessage(item, before) {
  const oldExpiry = getManagedExpiry(before);
  const newExpiry = getManagedExpiry(item);
  const guide = `（開封後の目安：${formatDuration(item.openedShelfDays)}）`;
  if (newExpiry && newExpiry !== oldExpiry) {
    return oldExpiry
      ? `開封したので、期限を${formatShortDate(newExpiry)}に早めました${guide}`
      : `開封したので、期限を${formatShortDate(newExpiry)}にしました${guide}`;
  }
  return '開封しました。パッケージの期限のほうが早いので、期限は変わりません';
}

// 「冷凍した」：例「冷凍したので、期限を1/10まで延ばしました」
function frozenMessage(item, before) {
  const oldExpiry = getManagedExpiry(before);
  const newExpiry = item.expiresAt;
  return !oldExpiry || newExpiry > oldExpiry
    ? `冷凍したので、期限を${formatShortDate(newExpiry)}まで延ばしました`
    : `冷凍したので、期限を${formatShortDate(newExpiry)}にしました`;
}

ACTIONS['mark-opened'] = data => updateWithUndo(data.id, markOpened, ['openedAt'], openedMessage);

ACTIONS['freeze'] = data => updateWithUndo(data.id, freezeItem, FREEZE_FIELDS, frozenMessage);

// 「冷凍をやめる」：保存場所と期限を元に戻す
ACTIONS['unfreeze'] = data =>
  updateWithUndo(data.id, unfreezeItem, FREEZE_FIELDS, item => {
    const expiry = getManagedExpiry(item);
    return expiry ? `冷凍をやめたので、期限を元の${formatShortDate(expiry)}に戻しました` : '冷凍をやめました';
  });

ACTIONS['detail-menu'] = data => openDetailMenu(data.id);
ACTIONS['edit-item'] = data => openEditSheet(data.id);
ACTIONS['save-edit'] = () => saveEditForm();

// 編集フォームで Enter を押しても画面が再読み込みされないようにする
document.addEventListener('submit', event => {
  if (event.target.id === 'edit-form') {
    event.preventDefault();
    saveEditForm();
  }
});
