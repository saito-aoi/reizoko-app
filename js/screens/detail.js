// =============================================
// detail.js
// 食材詳細と、編集シート
//   期限は「今の期限」1つだけを出す。決め方（パッケージの期限・開封日・冷凍した日）は折りたたみの中
//   一番目立つボタンは「使い切った」「捨てた」。「開封した」「冷凍した」はその下に小さく
//   「開封した」「冷凍した」は確認シートを開き、日付と期限を選んでから決める（目安が最初に入っている）
//   「この食材を調べる」「編集」は右上の「…」メニュー。あとからの日付の修正は「編集」でできる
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
  const openedGuide = item.openedAt && item.openedShelfDays != null ? `（開封後の期限 ${formatMonthDay(addDays(item.openedAt, item.openedShelfDays))}）` : '';
  const sourceLabel = { package: 'パッケージの期限', opened: '開封後の期限', frozen: '冷凍後の期限' }[source] || 'なし';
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
  if (!item.openedAt) {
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

// ---- 「開封した」「冷凍した」の確認シート ----
//   日付（開封した日・冷凍した日）と、そのあとの期限を選んでから決める。
//   最初は「今日」と「目安の日数」が入っている。目安はこのアプリで決めた日数なので、
//   小さな「ネットで調べる」から調べて、自分で変えられるようにしている

// 選べる日数のボタン（目安のボタンは、この前に足す）
const EXPIRY_SHEET_PRESETS = {
  open:   [{ label: '3日', days: 3 }, { label: '1週間', days: 7 }, { label: '1か月', days: 30 }],
  freeze: [{ label: '2週間', days: 14 }, { label: '1か月', days: 30 }, { label: '2か月', days: 60 }]
};

// 開いている確認シートの状態 { id, mode: 'open'／'freeze', start: 日付, expiry: 期限（空欄は ''）, suggestDays: 目安の日数 }
let expirySheet = null;

// 確認シートを開く
function openExpirySheet(id, mode) {
  const item = findItem(id);
  if (!item) return;
  const suggestDays = mode === 'open' ? item.openedShelfDays : FREEZE_EXTENSION_DAYS[item.category];
  const start = today();
  expirySheet = { id, mode, start, expiry: suggestDays != null ? addDays(start, suggestDays) : '', suggestDays };
  openSheet(renderExpirySheet());
}

// 確認シートの中身
function renderExpirySheet() {
  const sheet = expirySheet;
  const item = findItem(sheet.id);
  const isOpen = sheet.mode === 'open';
  const frozenNow = isOpen && item.frozenAt; // 冷凍中に開封しても、期限は冷凍後の期限のまま

  // 日数のボタン：「目安」を先頭に。同じ日数のボタンは1つにする
  const presets = [
    ...(sheet.suggestDays != null ? [{ label: `目安 ${formatDuration(sheet.suggestDays)}`, days: sheet.suggestDays }] : []),
    ...EXPIRY_SHEET_PRESETS[sheet.mode].filter(preset => preset.days !== sheet.suggestDays)
  ];
  const presetButtons = presets.map(preset => {
    const active = sheet.expiry === addDays(sheet.start, preset.days);
    return `<button type="button" class="chip ${active ? 'active' : ''}" data-action="expiry-sheet-preset" data-days="${preset.days}">${preset.label}</button>`;
  }).join('');

  // 期限についての一言（パッケージの期限のほうが早い・空欄）
  let note = '';
  if (frozenNow) {
    note = '冷凍中は、冷凍後の期限で管理します。開封しても今の期限は変わりません。';
  } else if (isOpen && !sheet.expiry) {
    note = '空欄のときは、開封しても期限は変わりません。';
  } else if (isOpen && item.expiresAt && sheet.expiry > item.expiresAt) {
    note = `パッケージの期限（${formatShortDate(item.expiresAt)}）のほうが早いので、今の期限は${formatShortDate(item.expiresAt)}のままです。`;
  }

  const guide = sheet.suggestDays != null
    ? '「目安」は、このアプリで決めた日数です。'
    : 'この食材には、アプリの目安がありません。';

  return `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>${escapeHtml(item.name)}を${isOpen ? '開封' : '冷凍'}</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <form class="form-grid" id="expiry-sheet-form">
      <label class="full">${isOpen ? '開封した日' : '冷凍した日'}
        <input class="text-input" name="start" type="date" min="${item.purchasedAt || ''}" max="${today()}" value="${sheet.start}" data-change="expiry-sheet-start"></label>
      ${frozenNow ? '' : `
      <div class="full expiry-sheet-expiry">
        <label>${isOpen ? '開封後の期限' : '冷凍後の期限'}
          <input class="text-input" name="expiry" type="date" min="${addDays(sheet.start, 1)}" value="${sheet.expiry}" data-change="expiry-sheet-expiry"></label>
        <div class="preset-row">${presetButtons}</div>
        <p class="expiry-guide text-sub small">${guide}
          <button type="button" class="link-button small-link" data-action="expiry-sheet-search">${icon('search', 14)}ネットで調べる${icon('arrow-up-right', 14)}</button></p>
      </div>`}
    </form>
    ${note ? `<p class="note-box small">${note}</p>` : ''}
    <div class="form-error" id="expiry-sheet-error"></div>
    <button class="primary-button wide with-icon" data-action="expiry-sheet-confirm">${icon(isOpen ? 'package-open' : 'snowflake', 18)}${isOpen ? '開封した' : '冷凍する'}</button>`;
}

// 確認シートを描き直す
function refreshExpirySheet() {
  if (expirySheet) setSheetContent(renderExpirySheet());
}

// 日付が決められるか確かめる（問題があればメッセージ、なければ null）
function checkExpirySheet(item) {
  const { mode, start, expiry } = expirySheet;
  const startName = mode === 'open' ? '開封した日' : '冷凍した日';
  if (!start) return `${startName}を入れてください`;
  if (start > today()) return `${startName}に未来の日付は入れられません`;
  if (item.purchasedAt && start < item.purchasedAt) return `${startName}は購入日（${formatMonthDay(item.purchasedAt)}）より前にできません`;
  if (mode === 'freeze' && !expiry) return '冷凍後の期限を入れてください';
  if (expiry && expiry <= start) return `期限は${startName}より後の日付にしてください`;
  return null;
}

// 「開封した」：期限がどう変わったかを短く知らせる
function openedMessage(item, before) {
  const oldExpiry = getManagedExpiry(before);
  const newExpiry = getManagedExpiry(item);
  if (newExpiry && newExpiry !== oldExpiry) {
    return oldExpiry && newExpiry < oldExpiry
      ? `開封したので、期限を${formatShortDate(newExpiry)}に早めました`
      : `開封したので、期限を${formatShortDate(newExpiry)}にしました`;
  }
  return '開封しました。今の期限は変わりません';
}

// 「冷凍した」：例「冷凍したので、期限を1/10まで延ばしました」
function frozenMessage(item, before) {
  const oldExpiry = getManagedExpiry(before);
  const newExpiry = item.expiresAt;
  return !oldExpiry || newExpiry > oldExpiry
    ? `冷凍したので、期限を${formatShortDate(newExpiry)}まで延ばしました`
    : `冷凍したので、期限を${formatShortDate(newExpiry)}にしました`;
}

ACTIONS['mark-opened'] = data => openExpirySheet(data.id, 'open');
ACTIONS['freeze'] = data => openExpirySheet(data.id, 'freeze');

// 日数のボタン：選んだ日（開封した日・冷凍した日）＋日数を期限にする
ACTIONS['expiry-sheet-preset'] = data => {
  expirySheet.expiry = addDays(expirySheet.start, Number(data.days));
  refreshExpirySheet();
};

// 開封した日・冷凍した日を変えたら、期限も同じ日数だけずらす（選んだ長さはそのまま）
CHANGE_HANDLERS['expiry-sheet-start'] = value => {
  if (!value) return;
  if (expirySheet.expiry) {
    expirySheet.expiry = addDays(value, diffDays(expirySheet.start, expirySheet.expiry));
  }
  expirySheet.start = value;
  refreshExpirySheet();
};

CHANGE_HANDLERS['expiry-sheet-expiry'] = value => {
  expirySheet.expiry = value;
  refreshExpirySheet();
};

// 「ネットで調べる」：Google の検索結果を新しいタブで開く（例：「牛乳 開封後の日持ち」）
ACTIONS['expiry-sheet-search'] = () => {
  const item = findItem(expirySheet.id);
  const word = `${item.name} ${expirySheet.mode === 'open' ? '開封後の日持ち' : '冷凍 保存期間'}`;
  window.open(GOOGLE_SEARCH_URL + encodeURIComponent(word), '_blank', 'noopener');
};

// 「開封した」「冷凍する」：選んだ日付で決めて、「元に戻す」付きで知らせる
ACTIONS['expiry-sheet-confirm'] = () => {
  const item = findItem(expirySheet.id);
  if (!item) return closeSheet();
  const error = checkExpirySheet(item);
  if (error) {
    document.getElementById('expiry-sheet-error').textContent = error;
    return;
  }
  const { id, mode, start, expiry } = expirySheet;
  expirySheet = null;
  closeSheet();
  if (mode === 'open') {
    // 冷凍中は開封後の日数を変えない（期限は冷凍後の期限のまま）
    const shelfDays = item.frozenAt ? undefined : (expiry ? diffDays(start, expiry) : null);
    updateWithUndo(id, itemId => markOpened(itemId, start, shelfDays), ['openedAt', 'openedShelfDays'], openedMessage);
  } else {
    updateWithUndo(id, itemId => freezeItem(itemId, start, expiry), FREEZE_FIELDS, frozenMessage);
  }
};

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
  if (event.target.id === 'expiry-sheet-form') event.preventDefault();
});
