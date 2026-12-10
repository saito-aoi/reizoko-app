// =============================================
// pet.js
// パートナー（育成キャラ）のデータと計算
//   画面は js/screens/pet.js、ガチャと図鑑の記録は js/game.js、絵は js/charArt.js、演出は js/effects.js
//   数値と条件は constants.js の「③ ゲーム要素」
//
// しくみ
//   ・図鑑に登録されたキャラ（ガチャで出たキャラ）の中から、パートナーを1体選んで育てる（途中で変えられる）
//   ・「使い切った」食材は「ごはん」としてストックされ、育成画面で与えると成長ポイントと体力が増える
//     （期限切れのあとに使い切った食材は、ごはんにならない）
//   ・成長は、ごはんの量（成長ポイント）だけで決まる：ちび → こども → おとな
//   ・パートナーが「こども」「おとな」になったとき、そのあとも一定のポイントごとに、ガチャのチケットがもらえる
//   ・「捨てた」食材は「いたんだごはん」として自動で食べさせられ、体力が減る（チケットは減らない）
//   ・日付が変わると：ごはんなしの日・期限切れの食材・廃棄ゼロの日で体力が増減する
//   ・体力が下がると瀕死 → ごはんで復活、または数日で旅立つ（思い出アルバムに残し、図鑑から次のパートナーを選ぶ）
//   ・データを変える関数は「起きたこと（イベント）」の配列を返す。画面はそれを見て演出を出す
//
// 保存の形（localStorage の fridge.pet）
//   今のパートナーの状態（partnerId・name・growth・hp など）と、全体の状態（難易度・ごはんの記録）を持つ
//   パートナーを変えると、前のパートナーの成長ポイント・体力・名前は図鑑（fridge.charDex）の saved に残す
//
// パートナーが決まる前に使い切った・捨てた食材も、ごはんのストックには入る（trackingSince より前は数えない）
// =============================================

const PET_DATA_VERSION = 3;   // 3：ガチャ方式（2 までは、食べ方で姿が決まる方式）

// ---- 読み書き ----

// まだパートナーがいない状態の新しいデータ
//   ignoreItems：今ある食材（使い切った・捨てた）を、ごはん・いたんだごはんにしないための一覧
function newPet(difficulty, ignoreItems = []) {
  const wasteDamage = {};
  const fedItemIds = [];
  ignoreItems.forEach(item => {
    if (item.status === STATUS.wasted) wasteDamage[item.id] = 0;
    if (item.status === STATUS.used) fedItemIds.push(item.id);
  });
  return {
    version: PET_DATA_VERSION,
    partnerId: null,              // 今のパートナー（CHARACTERS の id）。null ならまだいない
    name: '',                     // パートナーに付けた名前（空ならキャラの名前で呼ぶ）
    growth: 0,                    // パートナーの成長ポイント
    hp: PET_START_HP,             // パートナーの体力（0〜100）
    partnerSince: null,           // パートナーになった日
    dyingSince: null,             // 瀕死になった日（瀕死でなければ null）
    reviveFed: 0,                 // 瀕死の間に与えたごはんの数
    difficulty: difficulty || PET_DEFAULT_DIFFICULTY,
    trackingSince: today(),       // この日からの使い切り・廃棄を数える
    lastDailyCheck: today(),      // 日付が変わったときの計算を、どの日まで済ませたか
    fedItemIds: fedItemIds,       // ごはんとして食べた（または数えない）食材のID
    fedDates: [],                 // ごはんを与えた日（ごはんなしの日を調べるため。最近の分だけ）
    wasteDamage: wasteDamage      // いたんだごはんとして食べた食材のID → 減った体力（元に戻したときに返すため）
  };
}

// 前の版（食べ方で姿が決まる方式）の住人を、思い出アルバムに残してから新しい形にする
//   ごはんのストック・難易度・廃棄の記録はそのまま引きつぐ。パートナーはガチャで新しく決める
function migrateLegacyPet(raw) {
  const pet = newPet(PET_DIFFICULTIES[raw.difficulty] ? raw.difficulty : PET_DEFAULT_DIFFICULTY);
  if (Array.isArray(raw.fedItemIds)) pet.fedItemIds = raw.fedItemIds;
  if (Array.isArray(raw.fedDates)) pet.fedDates = raw.fedDates;
  if (raw.wasteDamage && typeof raw.wasteDamage === 'object') pet.wasteDamage = raw.wasteDamage;
  if (raw.trackingSince) pet.trackingSince = raw.trackingSince;
  if (raw.lastDailyCheck) pet.lastDailyCheck = raw.lastDailyCheck;
  addToPetAlbum({
    type: 'legacy',
    date: today(),
    name: raw.name || '冷蔵庫の住人',
    bornAt: raw.bornAt || null,
    growth: Number(raw.growth) || 0
  });
  return pet;
}

// 保存されているデータを読み込む（足りない項目はそろえる）。まだなければ null
function loadPet() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.pet) || 'null');
    if (!raw || typeof raw !== 'object') return null;
    if (raw.version !== PET_DATA_VERSION) {
      const migrated = migrateLegacyPet(raw);
      savePet(migrated);
      return migrated;
    }
    const pet = { ...newPet(raw.difficulty), ...raw };
    if (!PET_DIFFICULTIES[pet.difficulty]) pet.difficulty = PET_DEFAULT_DIFFICULTY;
    if (pet.partnerId && !getCharacter(pet.partnerId)) pet.partnerId = null;
    pet.hp = clampHp(Number(pet.hp));
    pet.growth = Math.max(0, Number(pet.growth) || 0);
    ['fedItemIds', 'fedDates'].forEach(key => { if (!Array.isArray(pet[key])) pet[key] = []; });
    if (!pet.wasteDamage || typeof pet.wasteDamage !== 'object') pet.wasteDamage = {};
    return pet;
  } catch (e) {
    return null;
  }
}

function savePet(pet) {
  localStorage.setItem(STORAGE_KEYS.pet, JSON.stringify(pet));
}

// データを読み込む。まだなければ、今ある食材を数えない新しいデータを作る（パートナーはまだいない）
function getOrCreatePet() {
  let pet = loadPet();
  if (!pet) {
    pet = newPet(PET_DEFAULT_DIFFICULTY, loadItems());
    savePet(pet);
  }
  return pet;
}

// 思い出アルバム（新しい順）
function loadPetAlbum() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.petAlbum) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}
function addToPetAlbum(entry) {
  localStorage.setItem(STORAGE_KEYS.petAlbum, JSON.stringify([entry, ...loadPetAlbum()]));
}

// ---- 状態を調べる ----

function clampHp(hp) {
  return Math.min(PET_MAX_HP, Math.max(0, Math.round(Number.isFinite(hp) ? hp : PET_START_HP)));
}

function getPetDifficulty(pet) {
  return PET_DIFFICULTIES[pet.difficulty] || PET_DIFFICULTIES[PET_DEFAULT_DIFFICULTY];
}

// キャラクターの情報（constants.js の CHARACTERS）。見つからなければ null
function getCharacter(id) {
  return CHARACTERS.find(c => c.id === id) || null;
}

// レア度の情報（constants.js の GACHA_RARITIES）
function getRarity(key) {
  return GACHA_RARITIES.find(r => r.key === key) || GACHA_RARITIES[0];
}

// テーマの名前
function getThemeLabel(key) {
  const theme = CHARACTER_THEMES.find(t => t.key === key);
  return theme ? theme.label : '';
}

// パートナーがいるか
function hasPartner(pet) {
  return Boolean(pet.partnerId && getCharacter(pet.partnerId));
}

// 成長ポイントから、今の段階
function getPetStage(growth) {
  let stage = PET_STAGES[0];
  PET_STAGES.forEach(s => { if (growth >= s.min) stage = s; });
  return stage;
}

// 次の段階（いちばん上まで育っていれば null）
function getNextPetStage(growth) {
  return PET_STAGES.find(s => s.min > growth) || null;
}

// 名前（付けていなければキャラクターの名前）
function getPetName(pet) {
  if (pet.name) return pet.name;
  const character = getCharacter(pet.partnerId);
  return character ? character.name : 'パートナー';
}

function isPetDying(pet) {
  return pet.dyingSince != null;
}

// 今の様子（瀕死／元気／ふつう／しんどい）
function getPetMood(pet) {
  if (isPetDying(pet)) return { key: 'dying', label: PET_DYING_LABEL };
  return PET_MOODS.find(m => pet.hp >= m.min) || PET_MOODS[PET_MOODS.length - 1];
}

// 瀕死の間、あと何日で旅立つか
function getDaysUntilDepart(pet) {
  if (!isPetDying(pet)) return null;
  return Math.max(0, getPetDifficulty(pet).departDays - diffDays(pet.dyingSince, today()));
}

// パートナーの今の見た目（renderCharacterSvg に渡す値）
function getPetLook(pet) {
  return { charId: pet.partnerId, stage: getPetStage(pet.growth).key, mood: getPetMood(pet).key };
}

// ---- チケット（パートナーの成長でもらえる） ----

// 成長ポイントが growth になるまでに、チケットがもらえる区切りをいくつ通ったか
//   「こども」「おとな」になったとき（GACHA_TICKET_RULES.stageTickets）＋ おとなのあと afterOtonaEvery ポイントごと
function countTicketMilestones(growth) {
  let count = 0;
  PET_STAGES.forEach(s => { if (growth >= s.min) count += GACHA_TICKET_RULES.stageTickets[s.key] || 0; });
  const top = PET_STAGES[PET_STAGES.length - 1];
  const every = GACHA_TICKET_RULES.afterOtonaEvery;
  if (every > 0 && growth >= top.min) count += Math.floor((growth - top.min) / every);
  return count;
}

// 次のチケットがもらえる成長ポイント
function getNextTicketGrowth(growth) {
  const candidates = PET_STAGES.filter(s => s.min > growth && GACHA_TICKET_RULES.stageTickets[s.key]).map(s => s.min);
  const top = PET_STAGES[PET_STAGES.length - 1];
  const every = GACHA_TICKET_RULES.afterOtonaEvery;
  if (every > 0) {
    const steps = growth >= top.min ? Math.floor((growth - top.min) / every) + 1 : 1;
    candidates.push(top.min + steps * every);
  }
  return Math.min(...candidates);
}

// ---- ごはん ----

// 使い切った日に、期限まで何日残っていたか（期限がなければ null）
function getDaysLeftAtFinish(item) {
  const expiry = getManagedExpiry(item);
  if (!expiry || !item.finishedAt) return null;
  return diffDays(item.finishedAt, expiry);
}

// その食材をごはんにしたときの成長ポイント（ごはんにならなければ null）
//   期限内（当日もふくむ）+10、冷凍してから使い切った +5。期限切れのあとに使い切った食材はごはんにならない
function getFoodPoints(item) {
  const daysLeft = getDaysLeftAtFinish(item);
  if (daysLeft !== null && daysLeft < 0) return null;
  let points = PET_GROWTH_POINTS.beforeExpiry;
  if (item.frozenAt) points += PET_GROWTH_POINTS.frozenBonus;
  return points;
}

// ごはんのストック（新しい順）
function getFoodStock(pet, items) {
  return items
    .filter(item => item.status === STATUS.used && item.finishedAt
      && item.finishedAt >= pet.trackingSince
      && !pet.fedItemIds.includes(item.id)
      && getFoodPoints(item) !== null)
    .sort((a, b) => (a.finishedAt < b.finishedAt ? 1 : -1));
}

// 捨てた食材で減る体力（値段に応じて min〜max。理由を記録していれば少し軽く）
function getWasteDamage(pet, item) {
  const diff = getPetDifficulty(pet);
  const ratio = Math.min(1, Math.max(0, (Number(item.price) || 0) / PET_WASTE_DAMAGE_FULL_PRICE));
  let damage = Math.round(diff.wasteDamageMin + (diff.wasteDamageMax - diff.wasteDamageMin) * ratio);
  if (item.discardReason) damage -= PET_REASON_RELIEF;
  return Math.max(0, damage);
}

// その日、冷蔵庫に残っていた期限切れの食材の数（日付が変わったときの計算用）
function countExpiredOnDay(items, day) {
  return items.filter(item => {
    const inFridge = item.purchasedAt <= day && (item.status === STATUS.active || (item.finishedAt && item.finishedAt > day));
    const expiry = getManagedExpiry(item);
    return inFridge && expiry && expiry < day;
  }).length;
}

// ホームや育成画面に出す注意（期限切れで弱っている・旅立ちまでのカウントダウン）
function getPetWarnings(pet, items) {
  if (!hasPartner(pet)) return [];
  const warnings = [];
  const name = getPetName(pet);
  const diff = getPetDifficulty(pet);
  if (isPetDying(pet)) {
    warnings.push({ tone: 'danger', text: `あと${getDaysUntilDepart(pet)}日で${name}が旅立ってしまいます` });
    warnings.push({ tone: 'danger', text: `${diff.reviveCount}品使い切ってごはんをあげると回復します（あと${Math.max(0, diff.reviveCount - pet.reviveFed)}品）` });
  }
  const expired = getExpiredItems(items.filter(item => item.status === STATUS.active)).length;
  if (expired > 0 && diff.expiredPerItemPerDay > 0) {
    warnings.push({ tone: 'warn', text: `期限切れの食材で${name}が弱っています（1日 −${expired * diff.expiredPerItemPerDay}）`, stink: true });
  }
  return warnings;
}

// ---- 体力・成長を変える（イベントを events に足す） ----

// 体力を増減し、瀕死になったかを調べる（day：その変化が起きた日）
function changePetHp(pet, delta, events, day = today()) {
  pet.hp = clampHp(pet.hp + delta);
  const diff = getPetDifficulty(pet);
  if (!isPetDying(pet) && pet.hp <= diff.dyingHp) {
    pet.dyingSince = day;
    pet.reviveFed = 0;
    events.push({ type: 'dying', name: getPetName(pet) });
  }
}

// 成長ポイントを足す。段階が上がったら「成長」、チケットの区切りを通ったらチケットをもらう
function growPet(pet, points, events) {
  const before = pet.growth;
  const beforeStage = getPetStage(before);
  pet.growth += points;
  const afterStage = getPetStage(pet.growth);
  if (afterStage.key !== beforeStage.key) {
    events.push({ type: 'stage-up', name: getPetName(pet), charId: pet.partnerId, from: beforeStage, to: afterStage });
  }
  const tickets = countTicketMilestones(pet.growth) - countTicketMilestones(before);
  if (tickets > 0) {
    addGachaTickets(tickets);
    events.push({ type: 'ticket', name: getPetName(pet), count: tickets });
  }
}

// パートナーをいない状態にする（旅立ったとき）。今ある食材は、次のパートナーには数えない
function clearPartner(pet, day) {
  const next = newPet(pet.difficulty, loadItems());
  return { ...next, trackingSince: day, lastDailyCheck: today() };
}

// 旅立つ：思い出アルバムに残し、パートナーがいない状態にする
//   図鑑の登録は消さない。そのキャラの成長の記録（saved）は消す（また選ぶと「ちび」から）
function departPet(pet, reason, day = today()) {
  const entry = {
    type: 'depart',
    name: getPetName(pet),
    bornAt: pet.partnerSince || pet.trackingSince,
    departedAt: day,
    days: diffDays(pet.partnerSince || pet.trackingSince, day) + 1,
    charId: pet.partnerId,
    stageKey: getPetStage(pet.growth).key,
    growth: pet.growth,
    difficulty: pet.difficulty,
    reason: reason
  };
  addToPetAlbum(entry);
  clearSavedPartner(pet.partnerId);
  return { entry, next: clearPartner(pet, day) };
}

// ---- ユーザーの操作 ----

// パートナーを選ぶ・変える。戻り値：{ ok, message }
//   前のパートナーの成長ポイント・体力・名前は図鑑に残し、選んだキャラの記録があれば読み込む
//   瀕死の間は変えられない（瀕死から逃げられないようにするため）
function setPartner(charId) {
  const pet = getOrCreatePet();
  if (!getCharacter(charId) || !isCharacterOwned(charId)) return { ok: false, message: 'まだ持っていないキャラです' };
  if (pet.partnerId === charId) return { ok: false, message: 'すでにパートナーです' };
  if (hasPartner(pet) && isPetDying(pet)) return { ok: false, message: '瀕死の間はパートナーを変えられません' };
  if (hasPartner(pet)) {
    savePartnerRecord(pet.partnerId, { name: pet.name, growth: pet.growth, hp: pet.hp, partnerSince: pet.partnerSince });
  }
  const saved = getSavedPartner(charId) || {};
  pet.partnerId = charId;
  pet.name = saved.name || '';
  pet.growth = Math.max(0, Number(saved.growth) || 0);
  pet.hp = saved.hp != null ? clampHp(Number(saved.hp)) : PET_START_HP;
  pet.partnerSince = saved.partnerSince || today();
  pet.dyingSince = null;
  pet.reviveFed = 0;
  pet.lastDailyCheck = today();
  savePet(pet);
  return { ok: true, message: `${getPetName(pet)}がパートナーになりました` };
}

// ごはんを与える。戻り値：イベントの配列（パートナーがいない・ごはんにならない食材なら空）
function feedPet(itemId) {
  const pet = getOrCreatePet();
  if (!hasPartner(pet)) return [];
  const items = loadItems();
  const item = getFoodStock(pet, items).find(i => i.id === itemId);
  if (!item) return [];
  const diff = getPetDifficulty(pet);
  const points = getFoodPoints(item);
  const events = [{ type: 'eat', name: getPetName(pet), item: item, points: points, hp: isPetDying(pet) ? 0 : diff.feedHp }];
  pet.fedItemIds.push(item.id);
  pet.fedDates = [...new Set([...pet.fedDates, today()])].slice(-30);

  if (isPetDying(pet)) {
    // 瀕死の間は、ごはんの数で復活する（体力は復活したときにまとめて戻る）
    pet.reviveFed += 1;
    if (pet.reviveFed >= diff.reviveCount) {
      pet.dyingSince = null;
      pet.reviveFed = 0;
      pet.hp = diff.reviveHp;
      events.push({ type: 'revive', name: getPetName(pet) });
    }
  } else {
    changePetHp(pet, diff.feedHp, events);
  }
  growPet(pet, points, events);
  savePet(pet);
  return events;
}

// 名前を付ける・変える
function renamePet(name) {
  const pet = getOrCreatePet();
  pet.name = String(name || '').trim().slice(0, 12);
  savePet(pet);
  return pet;
}

// 難易度を変える（思い出アルバムに記録する）。新しい基準で瀕死かどうかを調べ直す
function setPetDifficulty(key) {
  if (!PET_DIFFICULTIES[key]) return [];
  const pet = getOrCreatePet();
  if (pet.difficulty === key) return [];
  addToPetAlbum({ type: 'difficulty', date: today(), name: getPetName(pet), from: pet.difficulty, to: key });
  pet.difficulty = key;
  const events = [];
  const diff = getPetDifficulty(pet);
  if (isPetDying(pet) && pet.hp > diff.dyingHp) {
    pet.dyingSince = null;      // 新しい難易度では瀕死ではない
    pet.reviveFed = 0;
  } else if (hasPartner(pet)) {
    changePetHp(pet, 0, events);
  }
  savePet(pet);
  return events;
}

// ---- 食材の変化と日付の変化をまとめて反映する ----

// 捨てた食材・元に戻した食材・日付の変化を、パートナーに反映する。戻り値：イベントの配列
//   アプリを開いたとき・日付が変わったとき・捨てたあと・元に戻したあとに呼ぶ
//   パートナーがいないときは、体力の計算はしない（捨てた食材は「もう数えた」ことにする）
function syncPet() {
  let pet = getOrCreatePet();
  const items = loadItems();
  const events = [];
  const byId = new Map(items.map(item => [item.id, item]));

  if (!hasPartner(pet)) {
    items.filter(item => item.status === STATUS.wasted && !(item.id in pet.wasteDamage)).forEach(item => { pet.wasteDamage[item.id] = 0; });
    pet.lastDailyCheck = today();
    savePet(pet);
    return events;
  }

  // 1. 元に戻した食材：いたんだごはんで減った体力を返す
  Object.keys(pet.wasteDamage).forEach(id => {
    const item = byId.get(id);
    if (!item || item.status !== STATUS.wasted) {
      const damage = pet.wasteDamage[id];
      delete pet.wasteDamage[id];
      if (damage > 0) changePetHp(pet, damage, events);
    }
  });

  // 2. 捨てた食材：いたんだごはんとして自動で食べる（瀕死なら、その場で旅立つ）
  const spoiled = items
    .filter(item => item.status === STATUS.wasted && item.finishedAt && item.finishedAt >= pet.trackingSince && !(item.id in pet.wasteDamage))
    .sort((a, b) => (a.finishedAt < b.finishedAt ? -1 : 1));
  for (const item of spoiled) {
    if (isPetDying(pet)) {
      const { entry, next } = departPet(pet, `瀕死のときに${item.name}を捨てた`);
      events.push({ type: 'depart', name: entry.name, entry: entry });
      savePet(next);
      return events;          // 次のパートナーは、今ある食材を数えない
    }
    const damage = getWasteDamage(pet, item);
    pet.wasteDamage[item.id] = damage;
    events.push({ type: 'sick', name: getPetName(pet), item: item, damage: damage });
    changePetHp(pet, -damage, events);
  }

  // 3. 日付が変わった：その日ごとに、ごはんなし・期限切れ・廃棄ゼロで体力を増減する
  pet = applyDailyChanges(pet, items, events);

  savePet(pet);
  return events;
}

// 前回から今日までの「日付が変わったとき」の計算（終わった日ごと）
function applyDailyChanges(pet, items, events) {
  const now = today();
  if (pet.lastDailyCheck >= now) return pet;
  let day = pet.lastDailyCheck < addDays(now, -PET_CATCH_UP_MAX_DAYS) ? addDays(now, -PET_CATCH_UP_MAX_DAYS) : pet.lastDailyCheck;
  let total = 0;
  let expiredTotal = 0;
  const name = getPetName(pet);
  for (; day < now; day = addDays(day, 1)) {
    const diff = getPetDifficulty(pet);
    const nextDay = addDays(day, 1);
    let delta = 0;
    if (diff.noFeedDayPenalty > 0 && !pet.fedDates.includes(day)) delta -= diff.noFeedDayPenalty;
    const wastedThatDay = items.some(item => item.status === STATUS.wasted && item.finishedAt === day);
    if (!wastedThatDay && diff.zeroWasteDayHp > 0) delta += diff.zeroWasteDayHp;
    const expired = countExpiredOnDay(items, day);
    if (expired > 0 && diff.expiredPerItemPerDay > 0) {
      delta -= expired * diff.expiredPerItemPerDay;
      expiredTotal += expired * diff.expiredPerItemPerDay;
    }
    if (delta !== 0) changePetHp(pet, delta, events, nextDay);
    total += delta;
    // 瀕死のまま決まった日数がたつと旅立つ
    if (isPetDying(pet) && diffDays(pet.dyingSince, nextDay) >= diff.departDays) {
      const { entry, next } = departPet(pet, '瀕死のまま日がたった', nextDay);
      events.push({ type: 'depart', name: entry.name, entry: entry });
      pet = next;
      break;
    }
  }
  if (total !== 0 || expiredTotal > 0) {
    events.unshift({ type: 'daily', name: name, delta: total, expiredDamage: expiredTotal });
  }
  pet.lastDailyCheck = now;
  return pet;
}
