// =============================================
// recipe.js
// レシピ検索画面
// 在庫の食材を選んで検索ワードを作り、レシピサイトの検索結果を新しいタブで開く
// =============================================

// ホームや確認シートから渡された食材のID（タブから来たときは null）
let recipeInitialIds = null;

// レシピ検索画面の状態（null なら次に表示するときに作り直す）
let recipeState = null;

// 食材を選んだ状態でレシピ検索を開く（ids が null なら期限が近い2件を選ぶ）
function goToRecipe(ids) {
  recipeInitialIds = ids;
  recipeState = null;
  navigate('#recipe');
}

// 選んだ食材の名前を半角スペースでつないで検索ワードにする
function buildSearchWord(selectedIds) {
  return selectedIds
    .map(id => findItem(id))
    .filter(Boolean)
    .map(item => item.name)
    .join(' ');
}

// 画面を開いたときの状態を作る
function createRecipeState(activeItems) {
  const activeIds = activeItems.map(item => item.id);
  const selectedIds = recipeInitialIds
    ? recipeInitialIds.filter(id => activeIds.includes(id))
    : activeIds.slice(0, 2); // タブから来たときは期限が近い2件
  return { selectedIds, word: buildSearchWord(selectedIds) };
}

// レシピ検索画面全体
function renderRecipe() {
  const activeItems = sortByExpiry(getActiveItems());
  if (!recipeState) recipeState = createRecipeState(activeItems);

  return `
    <header class="page-header"><h1>レシピ検索</h1></header>
    ${renderTabTip('recipe')}
    <div class="field-label">冷蔵庫の食材から選ぶ <span class="text-sub">期限が近い順</span></div>
    ${renderRecipeChips(activeItems)}

    <div class="card search-word-card">
      <div class="text-sub small">検索ワード（直接書きかえてもOK）</div>
      <input class="search-word-input" id="recipe-word" data-input="recipe-word"
             value="${escapeHtml(recipeState.word)}" placeholder="食材名を入れてください">
      <div class="recipe-options" role="group" aria-label="検索ワードに足す条件">
        ${RECIPE_OPTIONS.map(option => `
          <button class="chip recipe-option ${recipeOptions[option.key] ? 'active' : ''}" data-action="toggle-recipe-option" data-key="${option.key}"
                  aria-pressed="${Boolean(recipeOptions[option.key])}">${recipeOptions[option.key] ? icon('check', 16) : ''}${option.label}</button>`).join('')}
      </div>
      ${getRecipeOptionWords().length > 0 ? `<div class="text-sub small">「${getRecipeOptionWords().join(' ')}」を足して検索します</div>` : ''}
    </div>

    <div class="section-title">どのサイトで探す？</div>
    <div class="site-list">
      ${RECIPE_SITES.map((site, index) => `
        <button class="card site-button" data-action="open-recipe-site" data-index="${index}">
          <span class="site-emoji">${site.emoji}</span>
          <span class="site-body">
            <span class="site-name">${site.name}</span>
            <span class="text-sub small">${site.note}</span>
          </span>
          <span class="site-open">開く${icon('arrow-up-right', 16)}</span>
        </button>`).join('')}
    </div>

    ${renderRecentSearches()}`;
}

// 在庫の食材のチップ（タップで選ぶ・外す）
function renderRecipeChips(activeItems) {
  if (activeItems.length === 0) {
    return renderEmptyState({
      emoji: '🍳',
      title: '冷蔵庫に食材がありません',
      text: '下の検索ワードに直接入れても探せます。',
      button: { label: '食材を登録', icon: 'plus', action: 'open-register' }
    });
  }
  return `
    <div class="chip-row wrap">
      ${activeItems.map(item => {
        const days = getDaysLeft(item);
        const selected = recipeState.selectedIds.includes(item.id);
        const shortLabel = days === null ? '' : days < 0 ? '切れ' : days === 0 ? '今日' : `${days}日`;
        return `
          <button class="chip recipe-chip ${selected ? 'selected' : ''}" data-action="toggle-recipe-item" data-id="${item.id}">
            ${escapeHtml(item.emoji)} ${escapeHtml(item.name)}
            <span class="chip-days text-level-${getExpiryLevel(days)}">${shortLabel}</span>
            ${selected ? icon('check', 16) : ''}
          </button>`;
      }).join('')}
    </div>`;
}

// 最近の検索（タップで同じワードを入れ直す）
function renderRecentSearches() {
  const recent = loadRecentSearches();
  if (recent.length === 0) return '';
  return `
    <div class="section-title">最近の検索</div>
    <div class="chip-row wrap">
      ${recent.map(word => `
        <button class="chip" data-action="use-recent-search" data-word="${escapeHtml(word)}">${icon('history', 16)}${escapeHtml(word)}</button>`).join('')}
    </div>`;
}

// ---- ボタンと入力の動き ----

// 食材のチップ：選ぶ・外す。検索ワードは選んだ食材から作り直す
ACTIONS['toggle-recipe-item'] = data => {
  const ids = recipeState.selectedIds;
  recipeState.selectedIds = ids.includes(data.id) ? ids.filter(id => id !== data.id) : [...ids, data.id];
  recipeState.word = buildSearchWord(recipeState.selectedIds);
  renderApp();
};

// 検索ワードを手で書きかえたとき
INPUT_HANDLERS['recipe-word'] = value => { recipeState.word = value; };

// 「1人分」「作り置き」の切り替え（オンにすると検索ワードに足す）。画面を移っても覚えておく
const recipeOptions = {};

// オンにしている条件の言葉
function getRecipeOptionWords() {
  return RECIPE_OPTIONS.filter(option => recipeOptions[option.key]).map(option => option.word);
}

ACTIONS['toggle-recipe-option'] = data => {
  recipeOptions[data.key] = !recipeOptions[data.key];
  renderApp();
};

// サイトのボタン：検索結果を新しいタブで開き、最近の検索に残す（ミッションの回数にも数える）
ACTIONS['open-recipe-site'] = data => {
  const base = recipeState.word.trim().replace(/\s+/g, ' ');
  if (!base) {
    showToast('検索ワードを入れてください');
    return;
  }
  // すでにワードに入っている条件は、二重に足さない
  const extra = getRecipeOptionWords().filter(word => !base.split(' ').includes(word));
  const word = [base, ...extra].join(' ');
  const site = RECIPE_SITES[Number(data.index)];
  window.open(site.url(word), '_blank', 'noopener');
  saveRecentSearch(word);
  renderApp();
};

// 最近の検索をタップ：同じワードを入れ直す
ACTIONS['use-recent-search'] = data => {
  recipeState.word = data.word;
  renderApp();
};
