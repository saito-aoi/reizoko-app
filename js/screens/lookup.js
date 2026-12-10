// =============================================
// lookup.js
// 「調べる」ページ
// 食材と調べたいこと（切り方・保存方法など）を選び、Google の検索結果を新しいタブで開く
// =============================================

// 「調べる」ページの状態（food：食材名、topic：調べたいこと）
let lookupState = { food: '', topic: null };

// 食材を選んだ状態で「調べる」ページを開く（食材詳細の「この食材を調べる」から）
function goToLookup(foodName) {
  lookupState = { food: foodName || '', topic: null };
  navigate('#lookup');
}

// 入力した食材名を整える（前後の空白を消し、続いた空白は1つにする）
function cleanFoodName() {
  return lookupState.food.trim().replace(/\s+/g, ' ');
}

// 検索ワード：「食材名 調べたいこと」
function buildLookupWord() {
  return `${cleanFoodName()} ${lookupState.topic || ''}`.trim();
}

// 食材と調べたいことの両方がそろっているか（そろったら検索できる）
function canLookup() {
  return lookupState.food.trim() !== '' && lookupState.topic !== null;
}

// 「調べる」ページ全体
function renderLookup() {
  return `
    <header class="page-header">
      <h1>調べる</h1>
      <p class="page-lead">食材の切り方や日持ちを、Google ですぐに調べられます</p>
    </header>
    ${renderTabTip('lookup')}

    <div class="field-label">1. 食材を選ぶ</div>
    <input class="text-input" id="lookup-food" data-input="lookup-food" autocomplete="off"
           placeholder="食材名を入力（例：ブロッコリー）" value="${escapeHtml(lookupState.food)}">
    <div id="lookup-food-chips">${renderLookupFoodChips()}</div>

    <div class="field-label">2. 調べたいことを選ぶ</div>
    <div class="chip-row wrap">
      ${LOOKUP_TOPICS.map(topic => `
        <button class="chip ${lookupState.topic === topic ? 'active' : ''}" data-action="lookup-topic" data-value="${topic}">${topic}</button>`).join('')}
    </div>

    <div id="lookup-result">${renderLookupResult()}</div>
    ${renderRecentLookups()}`;
}

// 冷蔵庫の食材のチップ（期限が近い順。同じ名前は1つにまとめる）
function renderLookupFoodChips() {
  // 名前 → 絵文字（同じ名前が2つあれば、期限が近いほうの絵文字を使う）
  const emojiByName = new Map();
  sortByExpiry(getActiveItems()).forEach(item => {
    if (!emojiByName.has(item.name)) emojiByName.set(item.name, item.emoji);
  });
  if (emojiByName.size === 0) {
    return '<p class="hint-text">冷蔵庫に食材がないときは、上の欄に食材名を入れてください。</p>';
  }
  const selected = normalizeForMatch(lookupState.food);
  return `
    <div class="chip-row wrap lookup-food-chips">
      ${[...emojiByName].map(([name, emoji]) => {
        const isSelected = selected !== '' && normalizeForMatch(name) === selected;
        return `
          <button class="chip ${isSelected ? 'active' : ''}" data-action="lookup-food" data-name="${escapeHtml(name)}">
            ${escapeHtml(emoji)} ${escapeHtml(name)}</button>`;
      }).join('')}
    </div>`;
}

// 検索ボタンと、このアプリで設定している目安
function renderLookupResult() {
  const word = buildLookupWord();
  const button = canLookup()
    ? `<button class="primary-button wide lookup-search-button" data-action="lookup-search">
         Google で「${escapeHtml(word)}」を調べる${icon('arrow-up-right', 18)}</button>`
    : `<button class="primary-button wide lookup-search-button" disabled>
         ${lookupState.food.trim() ? '調べたいことを選んでください' : '食材を選んでください'}</button>`;
  return `
    ${button}
    ${renderFoodGuide()}`;
}

// 選んだ食材が固定リストにあれば、このアプリで設定している期限と開封後の目安を出す
function renderFoodGuide() {
  const food = findFoodByNameOrAlias(lookupState.food);
  if (!food) return '';
  const shelf = food.shelfDays != null ? `買った日から ${food.shelfDays}日` : 'パッケージの日付で管理';
  const opened = food.openedShelfDays != null ? `開封してから ${food.openedShelfDays}日` : '管理しない';
  return `
    <section class="card guide-card">
      <div class="guide-head">
        <span class="guide-emoji">${food.emoji}</span>
        <div>
          <div class="card-title">${escapeHtml(food.name)}の、このアプリでの目安</div>
          <div class="text-sub small">${food.category}・${storageLabel(food.storage)}</div>
        </div>
      </div>
      <dl class="guide-list">
        <div><dt>期限</dt><dd>${shelf}</dd></div>
        <div><dt>開封後</dt><dd>${opened}</dd></div>
      </dl>
      <p class="guide-note">あくまで目安です。パッケージの表示と、食材の状態を優先してください。</p>
    </section>`;
}

// 最近の検索（タップで同じ食材・調べたいことを選び直す）
function renderRecentLookups() {
  const recent = loadRecentLookups();
  if (recent.length === 0) return '';
  return `
    <div class="section-title">最近の検索</div>
    <div class="chip-row wrap">
      ${recent.map(entry => `
        <button class="chip" data-action="use-recent-lookup" data-food="${escapeHtml(entry.food)}" data-topic="${escapeHtml(entry.topic)}">
          ${icon('history', 16)}${escapeHtml(entry.food)}・${escapeHtml(entry.topic)}</button>`).join('')}
    </div>`;
}

// 食材が変わったとき：チップと検索ボタンだけ描き直す（入力欄の文字とカーソルを残すため）
function refreshLookupParts() {
  document.getElementById('lookup-food-chips').innerHTML = renderLookupFoodChips();
  document.getElementById('lookup-result').innerHTML = renderLookupResult();
}

// ---- ボタンと入力の動き ----

// 食材名を入力したとき
INPUT_HANDLERS['lookup-food'] = value => {
  lookupState.food = value;
  refreshLookupParts();
};

// 冷蔵庫の食材のチップ：選ぶ（選んでいるものをもう一度押すと外す）
ACTIONS['lookup-food'] = data => {
  const same = normalizeForMatch(lookupState.food) === normalizeForMatch(data.name);
  lookupState.food = same ? '' : data.name;
  renderApp();
};

// 調べたいことのチップ：選ぶ（もう一度押すと外す）
ACTIONS['lookup-topic'] = data => {
  lookupState.topic = lookupState.topic === data.value ? null : data.value;
  renderApp();
};

// 「Google で調べる」：検索結果を新しいタブで開き、最近の検索に残す
ACTIONS['lookup-search'] = () => {
  if (!canLookup()) return;
  window.open(GOOGLE_SEARCH_URL + encodeURIComponent(buildLookupWord()), '_blank', 'noopener');
  saveRecentLookup(cleanFoodName(), lookupState.topic);
  renderApp();
};

// 最近の検索をタップ
ACTIONS['use-recent-lookup'] = data => {
  lookupState = { food: data.food, topic: data.topic };
  renderApp();
};

// 食材詳細の「この食材を調べる」
ACTIONS['lookup-item'] = data => goToLookup(data.name);
