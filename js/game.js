// =============================================
// game.js
// キャラクター図鑑（持っているキャラの記録）と、ガチャ（チケット・かけら・引く・交換）
//   キャラクターの一覧と排出率は constants.js、パートナーの計算は js/pet.js、
//   画面は js/screens/gacha.js（ガチャ）と js/screens/collection.js（図鑑）、演出は js/effects.js
//
// 図鑑の記録の形（fridge.charDex）：{ キャラクターID: { firstMetAt: 初めて出会った日, count: 出た回数, saved: パートナーの記録 } }
//   saved：パートナーを変えたときの { name, growth, hp, partnerSince }（また選んだときに続きから育てる）
//   ※ 前の版（食べ方で姿が決まる方式）の記録が残っていても、今のキャラの id と重ならないので数えない
// ガチャの形（fridge.gacha）：{ tickets: チケットの枚数, shards: かけらの数, totalDraws: 引いた回数, welcomedAt: プレゼントした日 }
// =============================================

// 前の版で使っていて、今は使わないデータ（実績バッジ・週のミッション・食材図鑑の熟練度・回数）
const RETIRED_GAME_KEYS = ['fridge.badges', 'fridge.dexSeen', 'fridge.missions', 'fridge.gameStats'];

// 使わなくなったデータを消す（アプリを開いたときに呼ぶ）
function removeRetiredGameData() {
  RETIRED_GAME_KEYS.forEach(key => localStorage.removeItem(key));
}

// ---- キャラクター図鑑 ----

// 図鑑を読み込む
function loadCharDex() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEYS.charDex) || '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch (e) {
    return {};
  }
}

function saveCharDex(dex) {
  localStorage.setItem(STORAGE_KEYS.charDex, JSON.stringify(dex));
}

// そのキャラを持っているか
function isCharacterOwned(charId) {
  return Boolean(getCharacter(charId) && loadCharDex()[charId]);
}

// 持っているキャラ（図鑑の並び順）
function getOwnedCharacters() {
  const dex = loadCharDex();
  return CHARACTERS.filter(c => dex[c.id]);
}

// まだ持っていないキャラ
function getUnownedCharacters() {
  const dex = loadCharDex();
  return CHARACTERS.filter(c => !dex[c.id]);
}

// キャラを図鑑に登録する（初めてなら今日の日付）。戻り値：初めてなら true
function registerCharacter(charId) {
  if (!getCharacter(charId)) return false;
  const dex = loadCharDex();
  const isNew = !dex[charId];
  const entry = dex[charId] || { firstMetAt: today(), count: 0 };
  entry.count = (Number(entry.count) || 0) + 1;
  dex[charId] = entry;
  saveCharDex(dex);
  return isNew;
}

// パートナーを変えたときに、前のパートナーの記録を残す
function savePartnerRecord(charId, record) {
  const dex = loadCharDex();
  if (!dex[charId]) return;
  dex[charId].saved = record;
  saveCharDex(dex);
}

// 残しておいたパートナーの記録（なければ null）
function getSavedPartner(charId) {
  const entry = loadCharDex()[charId];
  return entry && entry.saved ? entry.saved : null;
}

// パートナーの記録を消す（旅立ったとき。図鑑の登録は消さない）
function clearSavedPartner(charId) {
  const dex = loadCharDex();
  if (!dex[charId] || !dex[charId].saved) return;
  delete dex[charId].saved;
  saveCharDex(dex);
}

// ---- ガチャ ----

// ガチャの状態を読み込む。はじめて使うときは、チケットを1枚プレゼントして作る
function loadGachaState() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEYS.gacha) || 'null');
    if (data && typeof data === 'object') {
      return {
        tickets: Math.max(0, Number(data.tickets) || 0),
        shards: Math.max(0, Number(data.shards) || 0),
        totalDraws: Math.max(0, Number(data.totalDraws) || 0),
        welcomedAt: data.welcomedAt || null
      };
    }
  } catch (e) {
    // 読めないときは、新しく作る
  }
  const state = { tickets: GACHA_TICKET_RULES.welcome, shards: 0, totalDraws: 0, welcomedAt: today() };
  saveGachaState(state);
  return state;
}

function saveGachaState(state) {
  localStorage.setItem(STORAGE_KEYS.gacha, JSON.stringify(state));
}

// チケットを足す（パートナーの成長でもらえる）
function addGachaTickets(count) {
  const state = loadGachaState();
  state.tickets += count;
  saveGachaState(state);
}

// レア度を排出率で選ぶ（random：0以上1未満の数。確かめるときに決まった数を渡せる）
function pickGachaRarity(random = Math.random()) {
  const total = GACHA_RARITIES.reduce((sum, r) => sum + r.rate, 0);
  let point = random * total;
  for (const rarity of GACHA_RARITIES) {
    if (point < rarity.rate) return rarity;
    point -= rarity.rate;
  }
  return GACHA_RARITIES[0];
}

// そのレア度のキャラから1体を選ぶ
function pickCharacterOfRarity(rarityKey, random = Math.random()) {
  const list = CHARACTERS.filter(c => c.rarity === rarityKey);
  return list[Math.min(list.length - 1, Math.floor(random * list.length))];
}

// 出たキャラを図鑑に登録する。ダブりならかけらを足す。パートナーがいなければ、そのキャラをパートナーにする
//   戻り値：{ charId, rarity, isNew, shardsGained, shards, becamePartner }
function receiveCharacter(charId, state) {
  const character = getCharacter(charId);
  const isNew = registerCharacter(charId);
  const shardsGained = isNew ? 0 : GACHA_SHARDS_PER_DUPLICATE;
  state.shards += shardsGained;
  saveGachaState(state);
  let becamePartner = false;
  if (!hasPartner(getOrCreatePet())) becamePartner = setPartner(charId).ok;
  return { charId, rarity: character.rarity, isNew, shardsGained, shards: state.shards, becamePartner };
}

// ガチャを1回引く（チケットを1枚使う）。チケットがなければ null
function drawGacha() {
  const state = loadGachaState();
  if (state.tickets < 1) return null;
  state.tickets -= 1;
  state.totalDraws += 1;
  const rarity = pickGachaRarity();
  const character = pickCharacterOfRarity(rarity.key);
  return receiveCharacter(character.id, state);
}

// かけらで交換できるか（かけらが足りていて、まだ持っていないキャラがいる）
function canExchangeShards() {
  return loadGachaState().shards >= GACHA_SHARDS_FOR_EXCHANGE && getUnownedCharacters().length > 0;
}

// かけらを使って、まだ持っていないキャラと交換する。できなければ null
function exchangeShards(charId) {
  const state = loadGachaState();
  if (state.shards < GACHA_SHARDS_FOR_EXCHANGE || !getCharacter(charId) || isCharacterOwned(charId)) return null;
  state.shards -= GACHA_SHARDS_FOR_EXCHANGE;
  return receiveCharacter(charId, state);
}
