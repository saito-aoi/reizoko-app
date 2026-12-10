// =============================================
// pet.js（画面）
// 育成画面（#pet）と、ホームに出すパートナーの小さなカード
//   データと計算は js/pet.js、絵は js/charArt.js、ガチャの画面は js/screens/gacha.js、演出は js/effects.js
//   育成画面はタブには入れず、ホームのパートナーのカードから開く
// =============================================

// ---- ホームの上部 ----

// パートナーの小さなカード（今の表情と体力のバー。押すと育成画面）
//   パートナーがいないときは、ガチャ・図鑑からパートナーを決めるように案内する
function renderHomePetCard() {
  const pet = getOrCreatePet();
  if (!hasPartner(pet)) {
    const tickets = loadGachaState().tickets;
    return `
      <button class="card pet-card no-partner" data-action="open-pet" aria-label="育成画面を開いて、パートナーを決める">
        <span class="pet-mini pet-mini-empty" aria-hidden="true">${icon('ticket', 26)}</span>
        <span class="pet-card-body">
          <span class="pet-card-title"><span class="pet-card-name">パートナーを決めよう</span>${tickets > 0 ? `<span class="pet-ticket-badge">チケット ${tickets}枚</span>` : ''}</span>
          <span class="pet-warning">${getOwnedCharacters().length > 0 ? '図鑑のキャラから、育てる子を選んでください' : 'ガチャを引いて、最初のパートナーに出会いましょう'}</span>
        </span>
        ${icon('chevron-right', 20)}
      </button>`;
  }
  const items = loadItems();
  const mood = getPetMood(pet);
  const warnings = getPetWarnings(pet, items);
  const stock = getFoodStock(pet, items).length;
  const stink = warnings.some(w => w.stink);
  return `
    <button class="card pet-card mood-${mood.key}" data-action="open-pet" aria-label="${escapeHtml(getPetName(pet))}の育成画面を開く">
      <span class="pet-mini pet-avatar mood-${mood.key} ${stink ? 'stinky' : ''}">${renderCharacterSvg(pet.partnerId, { ...getPetLook(pet), size: 56 })}</span>
      <span class="pet-card-body">
        <span class="pet-card-title">
          <span class="pet-card-name">${escapeHtml(getPetName(pet))}</span>
          <span class="pet-mood-label mood-${mood.key}">${mood.label}</span>
          ${stock > 0 ? `<span class="pet-stock-badge">ごはん ${stock}</span>` : ''}
        </span>
        ${renderHpBar(pet)}
        ${warnings.map(w => `<span class="pet-warning tone-${w.tone}">${escapeHtml(w.text)}</span>`).join('')}
      </span>
      ${icon('chevron-right', 20)}
    </button>`;
}

// 体力のバー
function renderHpBar(pet) {
  const mood = getPetMood(pet);
  return `
    <span class="hp-row">
      <span class="hp-label">体力</span>
      <span class="hp-bar" role="meter" aria-label="体力" aria-valuemin="0" aria-valuemax="${PET_MAX_HP}" aria-valuenow="${pet.hp}">
        <span class="hp-bar-fill mood-${mood.key}" style="width:${pet.hp / PET_MAX_HP * 100}%"></span>
      </span>
      <span class="hp-value">${pet.hp}</span>
    </span>`;
}

// レア度のラベル
function renderRarityBadge(rarityKey) {
  const rarity = getRarity(rarityKey);
  return `<span class="rarity-badge rarity-${rarity.key}">${rarity.label}</span>`;
}

// ---- 育成画面 ----

function renderPet() {
  const pet = getOrCreatePet();
  const items = loadItems();
  const header = `
    <header class="detail-header">
      <button class="back-button" data-action="go-home" aria-label="戻る">${icon('chevron-left', 24)}</button>
      <h1>パートナー</h1>
      <button class="link-button" data-action="open-pet-album">${icon('image', 18)}アルバム</button>
    </header>`;
  if (!hasPartner(pet)) return header + renderNoPartner(pet, items);

  const stage = getPetStage(pet.growth);
  const next = getNextPetStage(pet.growth);
  const mood = getPetMood(pet);
  const diff = getPetDifficulty(pet);
  const stock = getFoodStock(pet, items);
  const warnings = getPetWarnings(pet, items);
  const character = getCharacter(pet.partnerId);
  const growthRatio = next ? (pet.growth - stage.min) / (next.min - stage.min) : 1;
  const nextTicket = getNextTicketGrowth(pet.growth);
  const tickets = loadGachaState().tickets;

  return `${header}
    <section class="card pet-hero mood-${mood.key}">
      <div class="pet-stage pet-avatar mood-${mood.key} ${warnings.some(w => w.stink) ? 'stinky' : ''}" id="pet-stage">
        ${renderCharacterSvg(pet.partnerId, { ...getPetLook(pet), size: 168 })}
      </div>
      ${pet.name ? `
        <div class="pet-name-row">
          <h2 class="pet-name">${escapeHtml(pet.name)}</h2>
          <button class="round-button small" data-action="rename-pet" aria-label="名前を変える">${icon('pencil', 16)}</button>
        </div>` : renderPetNameForm()}
      <p class="pet-character">${renderRarityBadge(character.rarity)} 「${escapeHtml(character.name)}」${escapeHtml(character.description)}</p>
      <div class="pet-tags">
        <span class="pet-tag">${stage.label}</span>
        <span class="pet-mood-label mood-${mood.key}">${mood.label}</span>
        <span class="pet-tag">${diffDays(pet.partnerSince || today(), today()) + 1}日目</span>
      </div>
      <div class="pet-meters">
        ${renderHpBar(pet)}
        <span class="hp-row">
          <span class="hp-label">成長</span>
          <span class="growth-bar"><span class="growth-bar-fill" style="width:${Math.round(growthRatio * 100)}%"></span></span>
          <span class="hp-value">${pet.growth}</span>
        </span>
        <span class="growth-note">${next ? `「${next.label}」まで あと ${next.min - pet.growth}pt` : 'おとなに育ちました'}</span>
        <div class="ticket-progress">
          ${icon('ticket', 18)}<span>次のチケットまで あと <strong>${nextTicket - pet.growth}pt</strong></span>
        </div>
      </div>
      ${warnings.length > 0 ? `<div class="pet-warnings">${warnings.map(w => `<div class="pet-warning-box tone-${w.tone}">${escapeHtml(w.text)}</div>`).join('')}</div>` : ''}
      <div class="button-row pet-actions">
        <button class="primary-button with-icon" data-action="open-gacha" data-from="#pet">${icon('ticket', 18)}ガチャ（${tickets}枚）</button>
        <button class="outline-button" data-action="open-partner-picker">パートナーを変える</button>
      </div>
    </section>

    <div class="section-title">ごはんのストック <span class="text-sub small">${stock.length}品・タップであげる</span></div>
    ${renderFoodStock(stock)}

    <div class="section-title">難易度 ${renderHelpButton('pet', '難易度のちがい')}</div>
    <div class="segmented flush" role="radiogroup" aria-label="難易度">
      ${PET_DIFFICULTY_ORDER.map(key => `
        <button class="segment ${pet.difficulty === key ? 'active' : ''}" data-action="set-pet-difficulty" data-value="${key}"
                role="radio" aria-checked="${pet.difficulty === key}">${PET_DIFFICULTIES[key].label}</button>`).join('')}
    </div>
    <p class="hint-text">捨てると体力 −${diff.wasteDamageMin}〜${diff.wasteDamageMax}・体力${diff.dyingHp}以下で瀕死</p>
    ${renderPetRulesLink()}`;
}

// パートナーがいないとき：ガチャを引くか、持っているキャラから選ぶ
function renderNoPartner(pet, items) {
  const owned = getOwnedCharacters();
  const tickets = loadGachaState().tickets;
  const stock = getFoodStock(pet, items).length;
  return `
    <section class="card pet-hero no-partner">
      <div class="no-partner-art">${renderGachaMachineSvg(110)}</div>
      <h2 class="pet-name">${owned.length > 0 ? '次のパートナーを選ぼう' : '最初のパートナーに出会おう'}</h2>
      <p class="pet-character">${owned.length > 0
        ? '図鑑のキャラから、育てる子を1体選んでください。'
        : 'ガチャで出たキャラが、パートナーになります。'}</p>
      <button class="primary-button wide with-icon" data-action="open-gacha" data-from="#pet">${icon('ticket', 18)}ガチャを引く（チケット ${tickets}枚）</button>
      ${stock > 0 ? `<p class="hint-text">ごはんが${stock}品たまっています。パートナーを決めると、あげられます。</p>` : ''}
    </section>
    ${owned.length > 0 ? `
      <div class="section-title">持っているキャラから選ぶ <span class="text-sub small">${owned.length}体</span></div>
      ${renderPartnerChoices(pet)}` : ''}
    ${renderPetRulesLink()}`;
}

// 育成のルールは、ルールブックの「育成キャラ」「ガチャ」の章にまとめている（数値は constants.js から）
function renderPetRulesLink() {
  return `
    <div class="rules-links">
      <button class="outline-button with-icon" data-action="open-rules" data-chapter="pet">${icon('circle-help', 18)}育成のルール</button>
      <button class="outline-button with-icon" data-action="open-rules" data-chapter="gacha">${icon('circle-help', 18)}ガチャのルール</button>
    </div>`;
}

// 名前を付けるフォーム（まだ名前がないとき）
function renderPetNameForm() {
  return `
    <form class="pet-name-form" id="pet-name-form">
      <input class="text-input" id="pet-name-input" maxlength="12" placeholder="名前を付けよう（12文字まで）" autocomplete="off">
      <button class="primary-button small" type="submit">決める</button>
    </form>`;
}

// ごはんのストック（押すと与える）
function renderFoodStock(stock) {
  if (stock.length === 0) {
    return renderEmptyState({ emoji: '🍽️', title: 'ごはんがありません', text: '期限内に食材を「使い切った」にすると、ごはんになります。' });
  }
  return `
    <div class="food-stock">
      ${stock.map(item => `
        <button class="food-stock-item" data-action="feed-pet" data-id="${item.id}" aria-label="${escapeHtml(item.name)}をあげる（+${getFoodPoints(item)}pt）">
          <span class="food-stock-emoji">${escapeHtml(item.emoji)}</span>
          <span class="food-stock-name">${escapeHtml(item.name)}</span>
          <span class="food-stock-points">+${getFoodPoints(item)}pt${item.frozenAt ? '・❄️' : ''}</span>
        </button>`).join('')}
    </div>`;
}

// ---- パートナーを選ぶ ----

// 持っているキャラの一覧（押すとパートナーにする）。育てた記録があれば、その段階の姿で出す
function renderPartnerChoices(pet) {
  return `
    <div class="partner-grid">
      ${getOwnedCharacters().map(c => {
        const isCurrent = pet.partnerId === c.id;
        const saved = isCurrent ? { growth: pet.growth, name: pet.name } : getSavedPartner(c.id);
        const stage = getPetStage(saved ? Number(saved.growth) || 0 : 0);
        return `
          <button class="partner-pick ${isCurrent ? 'current' : ''}" data-action="choose-partner" data-id="${c.id}" ${isCurrent ? 'aria-current="true"' : ''}>
            ${renderCharacterSvg(c.id, { stage: stage.key, size: 64 })}
            <span class="partner-pick-name">${escapeHtml(saved && saved.name ? saved.name : c.name)}</span>
            <span class="partner-pick-stage">${isCurrent ? '今のパートナー' : `${stage.label}${saved ? `・${saved.growth}pt` : ''}`}</span>
          </button>`;
      }).join('')}
    </div>`;
}

// パートナーを変えるシート
function openPartnerPickerSheet() {
  const pet = getOrCreatePet();
  const blocked = hasPartner(pet) && isPetDying(pet);
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>パートナーを変える</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    ${blocked
      ? `<p class="discard-pet-note danger" role="alert">瀕死の間はパートナーを変えられません。ごはんをあげて、${escapeHtml(getPetName(pet))}を助けてください。</p>`
      : '<p class="confirm-text">成長ポイント・体力・名前は、キャラごとに残ります。また選ぶと、続きから育てられます。</p>'}
    ${blocked ? '' : renderPartnerChoices(pet)}`);
}

// ---- 思い出アルバム ----

function openPetAlbumSheet() {
  const album = loadPetAlbum();
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>思い出アルバム</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    ${album.length === 0
      ? '<p class="confirm-text">まだ思い出はありません。旅立ったパートナーと、難易度を変えたことが、ここに残ります。</p>'
      : `<div class="album-list">${album.map(renderAlbumEntry).join('')}</div>`}`);
}

function renderAlbumEntry(entry) {
  if (entry.type === 'difficulty') {
    return `
      <div class="album-note">${formatMonthDay(entry.date)}：難易度を「${PET_DIFFICULTIES[entry.from] ? PET_DIFFICULTIES[entry.from].label : entry.from}」から「${PET_DIFFICULTIES[entry.to] ? PET_DIFFICULTIES[entry.to].label : entry.to}」に変えました（${escapeHtml(entry.name)}）</div>`;
  }
  if (entry.type === 'legacy') {
    return `
      <div class="album-entry">
        <span class="album-pet">${renderLegacyPetSvg(72)}</span>
        <span class="album-body">
          <span class="album-name">${escapeHtml(entry.name)}</span>
          <span class="text-sub small">前の版の住人・成長 ${entry.growth}pt</span>
          <span class="text-sub small">${formatMonthDay(entry.date)} ガチャ方式に変わったときに、思い出になりました</span>
        </span>
      </div>`;
  }
  const character = getCharacter(entry.charId);
  return `
    <div class="album-entry">
      <span class="album-pet">${character ? renderCharacterSvg(character.id, { stage: entry.stageKey || 'otona', mood: 'futsuu', size: 72 }) : renderLegacyPetSvg(72)}</span>
      <span class="album-body">
        <span class="album-name">${escapeHtml(entry.name)}</span>
        <span class="text-sub small">${character ? escapeHtml(character.name) : '前の版の住人'}・${entry.days}日いっしょに過ごした</span>
        <span class="text-sub small">${formatMonthDay(entry.bornAt)} 〜 ${formatMonthDay(entry.departedAt)}</span>
        ${entry.reason ? `<span class="text-sub small">${escapeHtml(entry.reason)}</span>` : ''}
      </span>
    </div>`;
}

// 名前を変えるシート
function openRenamePetSheet() {
  const pet = getOrCreatePet();
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>名前を変える</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <form class="pet-name-form" id="pet-name-form">
      <input class="text-input" id="pet-name-input" maxlength="12" value="${escapeHtml(pet.name)}" autocomplete="off">
      <button class="primary-button small" type="submit">決める</button>
    </form>`);
  document.getElementById('pet-name-input').focus();
}

// ---- ボタンの動き ----

ACTIONS['open-pet'] = () => navigate('#pet');
ACTIONS['open-pet-album'] = () => openPetAlbumSheet();
ACTIONS['rename-pet'] = () => openRenamePetSheet();
ACTIONS['open-partner-picker'] = () => openPartnerPickerSheet();

// パートナーを選ぶ（育成画面の一覧・シートの両方から）
ACTIONS['choose-partner'] = data => {
  const result = setPartner(data.id);
  closeSheet();
  if (location.hash !== '#pet') navigate('#pet');
  else renderApp();
  showToast(result.message);
};

// ごはんをあげる：食べる演出 → 成長・チケット・復活などの演出
ACTIONS['feed-pet'] = (data, element) => {
  const rect = element.getBoundingClientRect();
  const events = feedPet(data.id);
  if (events.length === 0) return;
  renderApp();
  playGameEvents(events, { fromRect: rect });
  tutorialNotify('pet-fed', data.id);   // チュートリアル中なら、育ったことを示す（tutorial.js）
};

// 難易度を変える
ACTIONS['set-pet-difficulty'] = data => {
  const events = setPetDifficulty(data.value);
  renderApp();
  showToast(`難易度を「${PET_DIFFICULTIES[data.value].label}」にしました（思い出アルバムに記録しました）`);
  playGameEvents(events);
};

// 名前を決める（Enter でも決められるように form の送信で受け取る）
document.addEventListener('submit', event => {
  if (event.target.id !== 'pet-name-form') return;
  event.preventDefault();
  const name = document.getElementById('pet-name-input').value.trim();
  if (!name) return;
  renamePet(name);
  closeSheet();
  renderApp();
  showToast(`名前を「${name}」にしました`);
});
