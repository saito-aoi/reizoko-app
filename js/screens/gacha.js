// =============================================
// gacha.js（画面）
// ガチャの画面（#gacha）と、かけらの交換
//   チケット・かけら・引く処理は js/game.js、ガチャマシンの絵は js/charArt.js、演出は js/effects.js
//   育成画面（ホームのパートナーから）と、記録タブのキャラ図鑑の両方から開ける
// =============================================

// ガチャの画面から戻る先（開いた画面）
let gachaReturnHash = '#pet';

function renderGacha() {
  const state = loadGachaState();
  const pet = getOrCreatePet();
  const owned = getOwnedCharacters().length;
  const ticketNote = hasPartner(pet)
    ? `${escapeHtml(getPetName(pet))}があと ${getNextTicketGrowth(pet.growth) - pet.growth}pt 育つと、次のチケットがもらえます`
    : 'パートナーを決めて育てると、チケットがもらえます';
  return `
    <header class="detail-header">
      <button class="back-button" data-action="gacha-back" aria-label="戻る">${icon('chevron-left', 24)}</button>
      <h1>ガチャ</h1>
      <span class="text-sub small">${owned}／${CHARACTERS.length}種類</span>
    </header>

    <section class="card gacha-card">
      <div class="gacha-machine-idle">${renderGachaMachineSvg(150)}</div>
      <div class="gacha-tickets">${icon('ticket', 22)}<span>チケット</span><strong>${state.tickets}</strong><span>枚</span></div>
      <button class="primary-button wide with-icon" data-action="draw-gacha" ${state.tickets < 1 ? 'disabled' : ''}>
        ${state.tickets < 1 ? 'チケットがありません' : '1回引く（チケット1枚）'}
      </button>
      <p class="hint-text">${ticketNote}</p>
    </section>

    ${renderShardCard()}

    <p class="rates-line">${GACHA_RARITIES.map(r => `${r.label} ${r.rate}%`).join('・')} ${renderHelpButton('gacha', '排出率とチケットのもらい方')}</p>`;
}

// かけらの数と交換のボタン（ガチャの画面と図鑑の両方に出す）
function renderShardCard() {
  const state = loadGachaState();
  const need = GACHA_SHARDS_FOR_EXCHANGE;
  const unowned = getUnownedCharacters().length;
  const note = unowned === 0 ? 'すべてのキャラを持っています'
    : state.shards >= need ? '交換できます！' : `あと${need - state.shards}個で交換できます`;
  return `
    <section class="card shard-card">
      <div class="shard-head">
        <span class="shard-icon" aria-hidden="true">${icon('gem', 20)}</span>
        <span class="shard-title">かけら <strong>${state.shards}</strong>／${need}</span>
        <button class="outline-button small" data-action="open-exchange" ${canExchangeShards() ? '' : 'disabled'}>交換する</button>
      </div>
      <span class="shard-bar" role="meter" aria-label="かけら" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${Math.min(state.shards, need)}">
        <span class="shard-bar-fill" style="width:${Math.min(1, state.shards / need) * 100}%"></span>
      </span>
      <span class="hint-text">${note}</span>
    </section>`;
}

// ---- かけらの交換 ----

// 交換するキャラを選んでいる途中の状態（選んだ id）
let exchangeSelection = null;

// 交換のシート：まだ持っていないキャラ（影とレア度・テーマ）から1体を選ぶ
function renderExchangeSheet() {
  const list = getUnownedCharacters();
  const selected = getCharacter(exchangeSelection);
  return `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>かけらで交換する</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <p class="confirm-text">かけら${GACHA_SHARDS_FOR_EXCHANGE}個で、まだ持っていないキャラ1体と交換します。どの子が来るかは、交換してからのお楽しみ。</p>
    <div class="exchange-grid">
      ${list.map(c => `
        <button class="exchange-pick ${exchangeSelection === c.id ? 'selected' : ''}" data-action="select-exchange" data-id="${c.id}" aria-pressed="${exchangeSelection === c.id}">
          <span class="char-art silhouette">${renderCharacterSvg(c.id, { size: 60, label: 'まだ持っていないキャラ' })}</span>
          ${renderRarityBadge(c.rarity)}
          <span class="exchange-theme">${getThemeLabel(c.theme)}</span>
        </button>`).join('')}
    </div>
    <div class="button-row">
      <button class="outline-button" data-action="close-sheet">やめる</button>
      <button class="primary-button" data-action="confirm-exchange" ${selected ? '' : 'disabled'}>${selected ? `${getRarity(selected.rarity).label}と交換する` : 'キャラを選んでください'}</button>
    </div>`;
}

// ---- ボタンの動き ----

// ガチャの画面を開く（data-from：戻る先）
ACTIONS['open-gacha'] = data => {
  gachaReturnHash = data.from || '#pet';
  navigate('#gacha');
};

ACTIONS['gacha-back'] = () => navigate(gachaReturnHash);

// 1回引く：チケットを使ってキャラを出し、演出のあとに結果を出す
ACTIONS['draw-gacha'] = () => {
  const result = drawGacha();
  if (!result) {
    showToast('チケットがありません。パートナーを育てると、もらえます');
    return;
  }
  playGachaEffect(result, {
    onClose: () => {
      renderApp();
      tutorialNotify('gacha-closed');   // チュートリアル中なら最後の説明へ（tutorial.js）
    }
  });
};

ACTIONS['open-exchange'] = () => {
  exchangeSelection = null;
  openSheet(renderExchangeSheet());
};

ACTIONS['select-exchange'] = data => {
  exchangeSelection = data.id;
  setSheetContent(renderExchangeSheet());
};

// 交換する：カプセルが開くところから演出を流す
ACTIONS['confirm-exchange'] = () => {
  const result = exchangeShards(exchangeSelection);
  closeSheet();
  exchangeSelection = null;
  if (!result) {
    showToast('交換できませんでした');
    return;
  }
  playGachaEffect(result, { exchange: true, onClose: () => renderApp() });
};
