// =============================================
// home.js
// ホーム画面（冷蔵庫の中身）
// =============================================

// ホームの絞り込みの状態
const homeState = {
  storage: 'すべて',   // 保存場所
  category: 'すべて',  // ジャンル
  search: '',          // 検索ワード
  searchOpen: false,   // 検索欄を出しているか
  expiryFilter: null   // 期限での絞り込み：null（なし）／'expired'（期限切れ）／'soon'（3日以内）
};

// 期限での絞り込みの名前
const EXPIRY_FILTER_LABELS = {
  expired: '期限切れ',
  soon: `${SOON_DAYS}日以内`
};

// ホーム画面全体
function renderHome() {
  const items = loadItems();
  const stock = items.filter(item => item.status === STATUS.active);
  const expired = getExpiredItems(stock);
  const soon = getSoonItems(stock);

  // まだ何も記録がない（はじめて使う）ときは、¥0 や 0日 の数字を並べず、次にすること（登録）だけを大きく出す
  //   チュートリアルの 3. では、見本の「もうすぐムダになる食材」カードも出す
  if (items.length === 0) {
    return `
      ${renderHomeHeader()}
      ${renderSoonCard(expired, soon)}
      <div id="home-list">${renderHomeList(stock)}</div>
      ${renderHomePetCard()}`;
  }

  return `
    ${renderHomeHeader()}
    ${renderHomePetCard()}
    ${renderWasteBanner(items)}
    ${renderStreak(items)}
    ${renderSummary(items, stock, expired, soon)}
    ${renderSoonCard(expired, soon)}
    <div id="home-filters">
      ${renderStorageTabs(stock)}
      ${renderCategoryChips()}
    </div>
    <div id="home-list">${renderHomeList(stock)}</div>`;
}

// 1. ヘッダー（日付・タイトル・検索・登録）
function renderHomeHeader() {
  return `
    <header class="home-header">
      <div>
        <div class="text-sub">${formatLongDate(today())}</div>
        <h1>冷蔵庫の中身</h1>
      </div>
      <div class="header-buttons">
        <button class="round-button" data-action="open-rules" aria-label="ルールブック">${icon('circle-help')}</button>
        <button class="round-button" data-action="toggle-search" aria-label="検索">${icon('search')}</button>
        <button class="primary-button small with-icon" data-action="open-register">${icon('plus', 18)}登録</button>
      </div>
    </header>
    ${homeState.searchOpen ? `
      <input class="text-input search-input" id="home-search" data-input="home-search"
             type="search" placeholder="食材名で絞り込み" value="${escapeHtml(homeState.search)}">` : ''}`;
}

// 2. 廃棄の警告帯（3段階）
//   レベル0：緑「今月の廃棄 ¥0」／レベル1：オレンジ／レベル2：赤＋ゆっくり脈打つ
function renderWasteBanner(items) {
  const { level, total, lastMonthTotal, increased } = getWasteLevel(items);
  if (level === 0) {
    return `<div class="waste-banner safe"><div class="waste-banner-title"><span>今月の廃棄 ¥0</span>${renderHelpButton('waste', '廃棄の警告のルール')}</div></div>`;
  }
  const yearly = total * 12;
  const milk = PRICE_REFERENCES.milk;
  // レベル2で先月より増えているときは、どれだけ増えたかも出す
  const increaseLine = level === 2 && increased
    ? `<div class="waste-banner-sub">先月（¥${formatPrice(lastMonthTotal)}）より <strong>¥${formatPrice(total - lastMonthTotal)}</strong> 増えています</div>`
    : '';
  return `
    <div class="waste-banner ${level === 2 ? 'danger pulse' : 'warning'}" data-level="${level}">
      <div class="waste-banner-title">${icon('trash', 18)}<span>今月すでに <strong>¥${formatPrice(total)}</strong> 捨てています</span>${renderHelpButton('waste', '廃棄の警告のルール')}</div>
      <div class="waste-banner-sub">このペースだと年間 ¥${formatPrice(yearly)}（${milk.name} 約${countByReference(yearly, milk)}${milk.unit}分）</div>
      ${increaseLine}
    </div>`;
}

// 3. 廃棄ゼロの連続日数と最高記録
function renderStreak(items) {
  return `
    <div class="card streak-card">
      <span class="streak-main"><span class="streak-icon">${icon('flame', 18)}</span><span>廃棄ゼロ <strong>${getCurrentStreak(items)}日</strong>連続</span></span>
      <span class="text-sub">最高記録 ${getBestStreak(items)}日</span>
    </div>`;
}

// 4. サマリー（在庫・期限切れ・3日以内・今月の廃棄）
//   大きさの違うタイルを組み合わせたグリッド（Bento grid）。今月の廃棄を一番大きなタイルにする
//   期限切れと3日以内は、押すと一覧をその食材だけに絞り込む
function renderSummary(items, stock, expired, soon) {
  const { total, lastMonthTotal } = getWasteLevel(items);
  return `
    <div class="summary-card bento">
      <div class="summary-cell tile tile-stock">
        <span class="summary-label">在庫</span>
        <span class="summary-value">${stock.length}<small>品</small></span>
      </div>
      <button class="summary-cell tile tile-expired ${expired.length > 0 ? 'has-items' : ''}" data-action="show-expiry" data-value="expired" aria-label="期限切れの食材を表示">
        <span class="summary-label">${EXPIRY_FILTER_LABELS.expired}</span>
        <span class="summary-value text-red">${expired.length}</span>
      </button>
      <button class="summary-cell tile tile-soon ${soon.length > 0 ? 'has-items' : ''}" data-action="show-expiry" data-value="soon" aria-label="期限まで${SOON_DAYS}日以内の食材を表示">
        <span class="summary-label">${EXPIRY_FILTER_LABELS.soon}</span>
        <span class="summary-value text-orange">${soon.length}</span>
      </button>
      <div class="summary-cell tile tile-waste">
        <span class="summary-label">今月の廃棄</span>
        <span class="summary-value ${total > 0 ? 'text-red' : ''}">¥${formatPrice(total)}</span>
        <span class="tile-note">先月 ¥${formatPrice(lastMonthTotal)}</span>
        ${renderWasteMeter(total)}
      </div>
    </div>`;
}

// 今月の廃棄のタイルの、小さなゴミ箱メーター
//   ¥0 で空、WASTE_METER_FULL_AMOUNT（constants.js）で満杯。増えたときは下から満ちていく（effects.js）
function renderWasteMeter(total) {
  const ratio = meterRatio(total);
  const percent = Math.round(ratio * 100);
  return `
    <div class="waste-meter ${ratio >= 0.5 ? 'high' : ''}" role="img"
         aria-label="ゴミ箱メーター：満杯（¥${formatPrice(WASTE_METER_FULL_AMOUNT)}）の${percent}%">
      <span class="waste-meter-lid"></span>
      <span class="waste-meter-body"><span class="waste-meter-fill" data-meter="${ratio}" style="height:${ratio * 100}%"></span></span>
    </div>`;
}

// 「もうすぐムダになる食材」カードに、見出しごとに出す件数
const SOON_CARD_LIMIT = 2;

// 5. 「もうすぐムダになる食材」カード
//   「期限切れ」と「もうすぐ期限」の見出しで分け、それぞれ期限が近い順に2件まで表示する
function renderSoonCard(expired, soon) {
  if (expired.length === 0 && soon.length === 0) return isTutorialShowingSoonCard() ? renderSoonCardSample() : '';
  const shown = [...expired.slice(0, SOON_CARD_LIMIT), ...soon.slice(0, SOON_CARD_LIMIT)];
  const ids = shown.map(item => item.id).join(',');

  return `
    <section class="soon-card">
      <div class="soon-title">${icon('clock', 18)}<span>もうすぐムダになる食材</span>${renderHelpButton('colors', '色とラベルの意味')}</div>
      ${renderSoonGroup('expired', '期限切れ', expired)}
      ${renderSoonGroup('soon', `もうすぐ期限（${SOON_DAYS}日以内）`, soon)}
      <button class="primary-button wide with-icon" data-action="recipe-from-soon" data-ids="${ids}">${icon('chef-hat', 18)}この食材でレシピを探す</button>
    </section>`;
}

// チュートリアルで見せる、中身が空の「もうすぐムダになる食材」カード（期限が近い食材がないとき）
function renderSoonCardSample() {
  return `
    <section class="soon-card">
      <div class="soon-title">${icon('clock', 18)}<span>もうすぐムダになる食材</span></div>
      <p class="hint-text">今はありません。期限まで${SOON_DAYS}日以内になった食材が、ここに出ます</p>
      <button class="primary-button wide with-icon" disabled>${icon('chef-hat', 18)}この食材でレシピを探す</button>
    </section>`;
}

// 「もうすぐムダになる食材」カードの見出し1つ分（0件なら出さない）
function renderSoonGroup(filter, title, list) {
  if (list.length === 0) return '';
  return `
    <div class="soon-group-header ${filter}">
      <span class="soon-group-title">${title}</span>
      <button class="link-button" data-action="show-expiry" data-value="${filter}">${list.length}件すべて見る${icon('chevron-right', 16)}</button>
    </div>
    ${list.slice(0, SOON_CARD_LIMIT).map(renderSoonItem).join('')}`;
}

// 「もうすぐムダになる食材」の1行分
function renderSoonItem(item) {
  const days = getDaysLeft(item);
  return `
    <div class="soon-item" data-action="open-detail" data-id="${item.id}" tabindex="0" role="button">
      <div class="emoji-box level-bg-${getExpiryLevel(days)}">${escapeHtml(item.emoji)}</div>
      <div class="soon-item-body">
        <div class="item-name">${escapeHtml(item.name)}</div>
        <div class="text-level-${getExpiryLevel(days)} small-bold">${getExpiryText(item)}</div>
      </div>
      <div class="soon-price">−¥${formatPrice(item.price)}</div>
    </div>`;
}

// 6. 保存場所の切り替え（件数付き）
function renderStorageTabs(stock) {
  const options = ['すべて', ...STORAGES];
  return `
    <div class="segmented">
      ${options.map(storage => {
        const count = storage === 'すべて' ? stock.length : stock.filter(item => item.storage === storage).length;
        const active = homeState.storage === storage ? 'active' : '';
        const label = storage === 'すべて' ? 'すべて' : storageLabel(storage);
        return `<button class="segment ${active}" data-action="filter-storage" data-value="${storage}">
                  ${label} <span class="segment-count">${count}</span></button>`;
      }).join('')}
    </div>`;
}

// 7. ジャンルのチップ
function renderCategoryChips() {
  const options = ['すべて', ...CATEGORIES];
  return `
    <div class="chip-row">
      ${options.map(category => {
        const active = homeState.category === category ? 'active' : '';
        const emoji = category === 'すべて' ? '' : CATEGORY_EMOJI[category] + ' ';
        return `<button class="chip ${active}" data-action="filter-category" data-value="${category}">${emoji}${category}</button>`;
      }).join('')}
    </div>`;
}

// 絞り込みの条件に合う在庫を、期限が近い順に
function getFilteredStock(stock) {
  const query = normalizeForMatch(homeState.search);
  return sortByExpiry(stock.filter(item => {
    if (homeState.storage !== 'すべて' && item.storage !== homeState.storage) return false;
    if (homeState.category !== 'すべて' && item.category !== homeState.category) return false;
    if (query && !normalizeForMatch(item.name).includes(query)) return false;
    if (homeState.expiryFilter === 'expired' && !isExpired(item)) return false;
    if (homeState.expiryFilter === 'soon' && !isSoon(item)) return false;
    return true;
  }));
}

// 期限で絞り込んでいるときのお知らせ（期限切れ／3日以内を切り替えられる）
function renderExpiryFilterNotice(stock) {
  if (!homeState.expiryFilter) return '';
  const counts = { expired: getExpiredItems(stock).length, soon: getSoonItems(stock).length };
  return `
    <div class="filter-notice">
      <div class="filter-notice-chips">
        ${['expired', 'soon'].map(filter => `
          <button class="chip filter-chip ${filter} ${homeState.expiryFilter === filter ? 'active' : ''}"
                  data-action="show-expiry" data-value="${filter}" data-stay="1">
            ${EXPIRY_FILTER_LABELS[filter]} ${counts[filter]}</button>`).join('')}
      </div>
      <button class="link-button" data-action="clear-expiry-filter">${icon('x', 16)}解除</button>
    </div>`;
}

// 8. 食材一覧
function renderHomeList(stock) {
  const list = getFilteredStock(stock);
  const notice = renderExpiryFilterNotice(stock);

  if (stock.length === 0) {
    return renderEmptyState({
      emoji: '🧊',
      title: '冷蔵庫は空です',
      text: '買ってきた食材を登録すると、期限が近い順に並びます。',
      button: { label: '食材を登録', icon: 'plus', action: 'open-register', primary: true }
    });
  }
  if (list.length === 0) {
    return `${notice}${renderEmptyState({
      emoji: '🔍',
      title: '条件に合う食材はありません',
      text: '保存場所・ジャンル・検索・期限の絞り込みを確かめてください。',
      button: { label: '絞り込みを解除', action: 'clear-home-filters' }
    })}`;
  }
  return `${notice}<div class="item-list">${list.map(renderItemRow).join('')}</div>`;
}

// 食材1行分
function renderItemRow(item) {
  const days = getDaysLeft(item);
  const level = getExpiryLevel(days);
  const ratio = getElapsedRatio(item);
  const labels = renderStatusLabels(item);

  return `
    <div class="card item-row" data-action="open-detail" data-id="${item.id}" tabindex="0" role="button">
      <div class="emoji-box level-bg-${level}">${escapeHtml(item.emoji)}</div>
      <div class="item-body">
        <div class="item-title">
          <span class="item-name">${escapeHtml(item.name)}</span>
          <span class="days-label level-${level}">${getExpiryText(item)}</span>
        </div>
        ${labels ? `<div class="item-labels">${labels}</div>` : ''}
        <div class="text-sub small">${storageLabel(item.storage)}・×${item.quantity}・${formatPrice(item.price)}円</div>
        ${ratio === null ? '' : `
          <div class="expiry-bar"><div class="expiry-bar-fill bar-${level}" style="width:${Math.round(ratio * 100)}%"></div></div>`}
      </div>
      <button class="icon-button used" data-action="used" data-id="${item.id}" aria-label="使い切った">${icon('check')}</button>
      <button class="icon-button discard" data-action="discard" data-id="${item.id}" aria-label="捨てた">${icon('trash')}</button>
    </div>`;
}

// ---- ボタンの動き ----

// 検索欄の表示・非表示
ACTIONS['toggle-search'] = () => {
  homeState.searchOpen = !homeState.searchOpen;
  if (!homeState.searchOpen) homeState.search = '';
  renderApp();
  if (homeState.searchOpen) document.getElementById('home-search').focus();
};

// 検索欄に入力したとき：一覧だけを描き直す（入力欄の文字が消えないように）
INPUT_HANDLERS['home-search'] = value => {
  homeState.search = value;
  document.getElementById('home-list').innerHTML = renderHomeList(getActiveItems());
};

// 保存場所・ジャンルの切り替え
ACTIONS['filter-storage'] = data => {
  homeState.storage = data.value;
  renderApp();
};
ACTIONS['filter-category'] = data => {
  homeState.category = data.value;
  renderApp();
};

// 「N件すべて見る」・サマリーの件数：一覧を期限切れだけ／3日以内だけにする
//   ほかの絞り込みは外す。絞り込みのお知らせの中で切り替えたとき（data-stay）は、スクロールしない
ACTIONS['show-expiry'] = data => {
  homeState.expiryFilter = data.value;
  homeState.storage = 'すべて';
  homeState.category = 'すべて';
  homeState.search = '';
  homeState.searchOpen = false;
  renderApp();
  if (!data.stay) document.getElementById('home-filters').scrollIntoView({ behavior: 'smooth' });
};
ACTIONS['clear-expiry-filter'] = () => {
  homeState.expiryFilter = null;
  renderApp();
};

// 「絞り込みを解除」（条件に合う食材が0件のとき）：すべての絞り込みを外す
ACTIONS['clear-home-filters'] = () => {
  homeState.storage = 'すべて';
  homeState.category = 'すべて';
  homeState.search = '';
  homeState.searchOpen = false;
  homeState.expiryFilter = null;
  renderApp();
};

// 「この食材でレシピを探す」
ACTIONS['recipe-from-soon'] = data => goToRecipe(data.ids.split(','));

// 行をタップ：食材詳細へ
ACTIONS['open-detail'] = data => navigate('#detail/' + data.id);
