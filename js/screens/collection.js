// =============================================
// collection.js
// 「記録・図鑑」タブの切り替え（ふりかえり・キャラ図鑑）と、キャラ図鑑の中身
//   ふりかえりの中身は record.js、図鑑の記録は js/game.js、キャラクターの一覧は constants.js
// =============================================

// 「記録・図鑑」タブで表示している切り替え：'review'（ふりかえり）／'chars'（キャラ図鑑）
let recordSection = 'review';

const RECORD_SECTIONS = [
  { key: 'review', label: 'ふりかえり' },
  { key: 'chars',  label: 'キャラ図鑑' }
];

// ページ内の切り替えタブ
function renderRecordTabs() {
  return `
    <div class="segmented record-tabs" role="tablist" aria-label="記録・図鑑の切り替え">
      ${RECORD_SECTIONS.map(section => `
        <button class="segment ${recordSection === section.key ? 'active' : ''}" role="tab" aria-selected="${recordSection === section.key}"
                data-action="record-section" data-value="${section.key}">${section.label}</button>`).join('')}
    </div>`;
}

// ---- ふりかえり：使い切った金額と捨てた金額をくらべる ----

function renderUsedVsWasted(items, monthKey, monthName) {
  const used = getUsedTotal(items, monthKey);
  const wasted = getWasteTotal(items, monthKey);
  const max = Math.max(used, wasted, 1);
  const note = used + wasted === 0 ? 'まだ記録がありません'
    : wasted === 0 ? 'ムダにせず使い切れています'
    : `使い切った金額は、捨てた金額の約${(used / wasted).toFixed(1)}倍`;
  return `
    <section class="card compare-card">
      <div class="card-title">${monthName}使い切った金額と捨てた金額</div>
      <div class="compare-row">
        <span class="compare-label">使い切った</span>
        <span class="compare-bar"><span class="compare-fill used" style="width:${used / max * 100}%"></span></span>
        <span class="compare-value text-level-safe">¥${formatPrice(used)}</span>
      </div>
      <div class="compare-row">
        <span class="compare-label">捨てた</span>
        <span class="compare-bar"><span class="compare-fill wasted" style="width:${wasted / max * 100}%"></span></span>
        <span class="compare-value text-red">¥${formatPrice(wasted)}</span>
      </div>
      <p class="hint-text">${note}</p>
    </section>`;
}

// ---- キャラ図鑑 ----
//   30体をテーマごとに並べる。持っているキャラは色付き、まだ持っていないキャラは影と「？？？」（レア度だけわかる）
//   上に集めた数・かけらと交換のボタン・ガチャと思い出アルバムへのボタン

function renderCharDexSection() {
  const dex = loadCharDex();
  const pet = getOrCreatePet();
  const met = CHARACTERS.filter(c => dex[c.id]).length;
  return `
    <div class="char-dex-head">
      <p class="char-dex-count"><strong>${met}</strong> ／ ${CHARACTERS.length}種類</p>
      <div class="char-dex-buttons">
        <button class="primary-button small with-icon" data-action="open-gacha" data-from="#record">${icon('ticket', 18)}ガチャ</button>
        <button class="outline-button small with-icon" data-action="open-pet-album">${icon('image', 18)}アルバム</button>
      </div>
    </div>
    ${renderShardCard()}
    <p class="hint-text with-help">${met === 0
      ? 'まだキャラがいません。上の「ガチャ」を引くと、ここに登録されます'
      : 'ガチャで出たキャラが登録されます'} ${renderHelpButton('gacha', 'ガチャと図鑑のルール')}</p>
    ${CHARACTER_THEMES.map(theme => {
      const list = CHARACTERS.filter(c => c.theme === theme.key);
      const themeMet = list.filter(c => dex[c.id]).length;
      return `
        <div class="section-title">${theme.label} <span class="text-sub small">${themeMet} / ${list.length}</span></div>
        <div class="char-grid">${list.map(c => renderCharCard(c, dex[c.id], pet.partnerId === c.id)).join('')}</div>`;
    }).join('')}`;
}

// 図鑑の1枚分（持っているキャラは色付きで名前・レア度・説明・初めて出会った日。まだなら影と「？？？」とレア度）
function renderCharCard(character, record, isPartner) {
  if (!record) {
    return `
      <div class="card char-card unknown">
        <span class="char-art silhouette">${renderCharacterSvg(character.id, { size: 84, label: 'まだ持っていないキャラ' })}</span>
        ${renderRarityBadge(character.rarity)}
        <span class="char-name">？？？</span>
      </div>`;
  }
  return `
    <div class="card char-card rarity-card-${character.rarity}">
      <span class="char-art">${renderCharacterSvg(character.id, { size: 84 })}</span>
      ${renderRarityBadge(character.rarity)}
      <span class="char-name">${escapeHtml(character.name)}</span>
      <span class="char-desc">${escapeHtml(character.description)}</span>
      ${isPartner ? '<span class="char-pets">今のパートナー</span>' : ''}
      <span class="char-date">${formatMonthDay(record.firstMetAt)} 初めて出会った</span>
    </div>`;
}

// ---- ボタンの動き ----

ACTIONS['record-section'] = data => {
  recordSection = data.value;
  renderApp();
};
