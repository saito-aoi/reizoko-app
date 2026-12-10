// =============================================
// htmlUtils.js
// HTML を組み立てるときの小さな道具
// =============================================

// 文字列を HTML に埋め込んでも安全な形にする（< や & などを変換）
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 保存場所の値（fridge など）を画面の表示（冷蔵など）にする
function storageLabel(storage) {
  return STORAGE_LABELS[storage] || storage;
}

// 食材の状態ラベル（一覧と詳細で共通）：小さなラベル「開封済」「❄️冷凍中」だけ
function renderStatusLabels(item) {
  const labels = [];
  if (item.openedAt) {
    labels.push('<span class="label-opened">開封済</span>');
  }
  if (item.frozenAt) {
    labels.push('<span class="label-frozen">❄️冷凍中</span>');
  }
  return labels.join('');
}

// データが0件のときの表示（絵文字・見出し・説明・ボタン）
//   emoji：上に大きく出す絵文字
//   button：{ label: 'ボタンの文字', action: 'data-action の名前', primary: 緑のボタンにするか, icon: 'アイコンの名前' }（なくてもよい）
function renderEmptyState({ emoji, title, text, button }) {
  const buttonIcon = button && button.icon ? icon(button.icon, 18) : '';
  const buttonHtml = button ? `
    <button class="${button.primary ? 'primary-button' : 'outline-button'} with-icon empty-state-button" data-action="${button.action}">${buttonIcon}${button.label}</button>` : '';
  return `
    <div class="empty-state">
      <div class="empty-state-icon" aria-hidden="true">${emoji}</div>
      <div class="empty-state-title">${title}</div>
      ${text ? `<p class="empty-state-text">${text}</p>` : ''}
      ${buttonHtml}
    </div>`;
}

// ルールブックの章を開く「？」ボタン（chapter：rules.js の RULE_CHAPTERS の key）
function renderHelpButton(chapter, label = 'くわしいルール') {
  return `<button class="help-button" data-action="open-rules" data-chapter="${chapter}" aria-label="${escapeHtml(label)}（ルールブック）">${icon('circle-help', 18)}</button>`;
}

// 金額を「1,234」の形にする
function formatPrice(price) {
  return Number(price || 0).toLocaleString('ja-JP');
}
