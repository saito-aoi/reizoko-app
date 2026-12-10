// =============================================
// sampleData.js
// 動作確認・発表デモ用のサンプルデータ
// 使い方：ブラウザの開発者ツールのコンソールで loadSampleData() を実行
// 日付はすべて「実行した日」を基準に作る
// =============================================

// 今月の履歴に使う「何日前」の最大値（この値までの日付が今月に入るようにする）
const SAMPLE_THIS_MONTH_SPAN = 19;

// 今日から daysAgo 日前（今月の中に収める）
// 月の初めで今月の日数が足りないときは、間隔を縮めて今月の1日〜今日に収める（順番は変えない）
function sampleThisMonth(daysAgo) {
  const daysSinceMonthStart = parseDate(today()).getDate() - 1; // 今月の1日から今日まで何日あるか
  const scaled = daysSinceMonthStart >= SAMPLE_THIS_MONTH_SPAN
    ? daysAgo
    : Math.round(daysAgo * daysSinceMonthStart / SAMPLE_THIS_MONTH_SPAN);
  return addDays(today(), -scaled);
}

// m か月前の day 日（その月にない日なら月末）
function sampleMonthsAgo(monthsAgo, day) {
  const now = parseDate(today());
  const lastDay = new Date(now.getFullYear(), now.getMonth() - monthsAgo + 1, 0).getDate();
  return toDateString(new Date(now.getFullYear(), now.getMonth() - monthsAgo, Math.min(day, lastDay)));
}

// 在庫の食材を1つ作る（daysLeft：今日から期限までの日数）
//   storage は fridge（冷蔵）／freezer（冷凍）／pantry（常温）
function sampleActive(name, emoji, category, storage, price, daysLeft, options = {}) {
  return {
    name, emoji, category, storage, price,
    quantity: options.quantity || 1,
    purchasedAt: addDays(today(), -(options.boughtDaysAgo ?? 3)),
    expiresAt: addDays(today(), daysLeft),
    openedAt: options.openedDaysAgo != null ? addDays(today(), -options.openedDaysAgo) : null,
    openedShelfDays: options.openedShelfDays ?? null,
    memo: options.memo || '',
    status: STATUS.active
  };
}

// 冷蔵から冷凍に移した食材を1つ作る
//   frozenDaysAgo：何日前に冷凍したか／originalDaysLeft：冷凍しなかった場合の期限（今日から）
function sampleFrozen(name, emoji, category, price, frozenDaysAgo, originalDaysLeft, options = {}) {
  const frozenAt = addDays(today(), -frozenDaysAgo);
  return {
    ...sampleActive(name, emoji, category, 'freezer', price, 0, options),
    frozenAt: frozenAt,
    expiresAt: addDays(frozenAt, FREEZE_EXTENSION_DAYS[category]),
    originalExpiresAt: addDays(today(), originalDaysLeft),
    originalStorage: 'fridge'
  };
}

// 使い切った・捨てた食材を1つ作る（finishedAt：終わった日、reason があれば捨てた）
function sampleFinished(name, emoji, category, price, finishedAt, reason) {
  return {
    name, emoji, category, price,
    storage: category === '肉魚' ? 'freezer' : 'fridge',
    quantity: 1,
    purchasedAt: addDays(finishedAt, -5),
    expiresAt: addDays(finishedAt, -1),
    status: reason ? STATUS.wasted : STATUS.used,
    finishedAt: finishedAt,
    discardReason: reason || null
  };
}

// 期限内に使い切った食材を1つ作る（パートナーのごはんのストックになる）
//   finishedDaysAgo：何日前に使い切ったか／daysLeftAtFinish：使い切った日に期限まで何日あったか（0 なら期限当日）
function sampleUsedInTime(name, emoji, category, price, finishedDaysAgo, daysLeftAtFinish, options = {}) {
  const finishedAt = sampleThisMonth(finishedDaysAgo);
  return {
    name, emoji, category, price,
    storage: options.frozenDaysAgo != null ? 'freezer' : 'fridge',
    quantity: 1,
    purchasedAt: addDays(finishedAt, -3),
    expiresAt: addDays(finishedAt, daysLeftAtFinish),
    frozenAt: options.frozenDaysAgo != null ? addDays(today(), -options.frozenDaysAgo) : null,
    status: STATUS.used,
    finishedAt: finishedAt
  };
}

// サンプルデータの一覧を作る
function buildSampleItems() {
  const items = [
    // ---- 在庫 ----
    sampleActive('鶏もも', '🍗', '肉魚', 'fridge', 398, -1, { boughtDaysAgo: 4 }),            // 期限切れ
    sampleActive('レタス', '🥬', '野菜', 'fridge', 150, 0, { boughtDaysAgo: 5 }),             // 今日まで
    sampleActive('リンゴ', '🍎', '野菜', 'fridge', 170, 1, { boughtDaysAgo: 6 }),             // あと1日
    sampleActive('牛乳', '🥛', '乳製品', 'fridge', 198, 5,                                   // 開封済み（開封後の期限を採用）
      { boughtDaysAgo: 2, openedDaysAgo: 0, openedShelfDays: 2 }),
    sampleActive('にんじん', '🥕', '野菜', 'fridge', 128, 6, { quantity: 3, memo: 'カレー用に2本残す' }),
    sampleActive('卵', '🥚', 'その他', 'fridge', 248, 9, { boughtDaysAgo: 5 }),
    sampleActive('マヨネーズ', '🧂', '調味料', 'fridge', 298, 100,                           // 開封済み（開封後の期限を採用）
      { boughtDaysAgo: 17, openedDaysAgo: 13, openedShelfDays: 30 }),
    sampleActive('しょうゆ', '🧂', '調味料', 'fridge', 258, 200,                             // 開封済み（開封後の期限が切れている）
      { boughtDaysAgo: 40, openedDaysAgo: 35, openedShelfDays: 30 }),
    sampleActive('チーズ', '🧀', '乳製品', 'fridge', 320, 20, { openedShelfDays: 7 }),       // 未開封（開封後の管理あり）
    sampleActive('豚こま', '🥩', '肉魚', 'freezer', 450, 30, { boughtDaysAgo: 7 }),          // 最初から冷凍庫
    sampleActive('玉ねぎ', '🧅', '野菜', 'pantry', 198, 14, { quantity: 3 }),
    sampleFrozen('鶏むね', '🍗', '肉魚', 298, 3, -1,                                         // 冷凍中（冷凍しなければ昨日で期限切れ）
      { boughtDaysAgo: 4, memo: '小分けにして冷凍' }),

    // ---- 今月：捨てた（合計 ¥320） ----
    sampleFinished('キャベツ', '🥬', '野菜', 180, sampleThisMonth(7), '忘れてた'),
    sampleFinished('ヨーグルト', '🥛', '乳製品', 100, sampleThisMonth(11), '買いすぎた'),
    sampleFinished('もやし', '🌱', '野菜', 40, sampleThisMonth(19), '忘れてた'),

    // ---- 先月：捨てた（合計 ¥540） ----
    sampleFinished('ほうれん草', '🥬', '野菜', 198, sampleMonthsAgo(1, 4), '忘れてた'),
    sampleFinished('豆腐', '📦', 'その他', 98, sampleMonthsAgo(1, 9), '傷んでいた'),
    sampleFinished('食パン', '🍞', 'その他', 160, sampleMonthsAgo(1, 15), '買いすぎた'),
    sampleFinished('ピーマン', '🫑', '野菜', 84, sampleMonthsAgo(1, 22), '口に合わない'),

    // ---- 2か月前：捨てた（合計 ¥760） ----
    sampleFinished('鶏むね', '🍗', '肉魚', 380, sampleMonthsAgo(2, 6), '忘れてた'),
    sampleFinished('牛乳', '🥛', '乳製品', 198, sampleMonthsAgo(2, 12), '買いすぎた'),
    sampleFinished('トマト', '🍅', '野菜', 182, sampleMonthsAgo(2, 20), '傷んでいた'),

    // ---- 3か月前：捨てた（合計 ¥980） ----
    sampleFinished('豚バラ', '🥩', '肉魚', 480, sampleMonthsAgo(3, 3), '忘れてた'),
    sampleFinished('生クリーム', '🧀', '乳製品', 300, sampleMonthsAgo(3, 10), '買いすぎた'),
    sampleFinished('きゅうり', '🥒', '野菜', 200, sampleMonthsAgo(3, 25), '忘れてた'),

    // ---- 期限内に使い切った（パートナーのごはんのストックになる） ----
    sampleUsedInTime('ほうれん草', '🥬', '野菜', 158, 1, 2),                          // 期限内 → +10pt
    sampleUsedInTime('ヨーグルト', '🥛', '乳製品', 158, 2, 0),                        // 期限当日 → +10pt
    sampleUsedInTime('鮭', '🐟', '肉魚', 298, 1, 10, { frozenDaysAgo: 6 })            // 冷凍してから → +10＋5pt
  ];

  // ---- 使い切った食材（今月18件、過去の月は各10件） ----
  const usedFoods = [
    ['牛乳', '🥛', '乳製品', 198], ['卵', '🥚', 'その他', 248], ['にんじん', '🥕', '野菜', 128],
    ['玉ねぎ', '🧅', '野菜', 198], ['豚こま', '🥩', '肉魚', 450], ['納豆', '📦', 'その他', 98],
    ['ヨーグルト', '🥛', '乳製品', 158], ['キャベツ', '🥬', '野菜', 180], ['鮭', '🐟', '肉魚', 298]
  ];
  for (let i = 0; i < 18; i++) {
    const [name, emoji, category, price] = usedFoods[i % usedFoods.length];
    items.push(sampleFinished(name, emoji, category, price, sampleThisMonth(i + 1), null));
  }
  for (let m = 1; m <= 3; m++) {
    for (let i = 0; i < 10; i++) {
      const [name, emoji, category, price] = usedFoods[i % usedFoods.length];
      items.push(sampleFinished(name, emoji, category, price, sampleMonthsAgo(m, i * 3 + 1), null));
    }
  }

  return items.map(migrateItem);
}

// ---- サンプルデータの種類（記録画面の「サンプルデータを入れる」から選ぶ） ----
const SAMPLE_KINDS = [
  { key: 'standard', label: '標準のデモ',                  description: 'パートナーは「こども」のまめっち。期限切れの食材で少し弱っています。図鑑は7種類、チケット1枚・かけら3個。' },
  { key: 'pinch',    label: 'ピンチ（瀕死の状態）',        description: '期限切れの食材がたくさんあり、今月の廃棄も多く、パートナーが瀕死の状態。警告や演出を見せる用です。' },
  { key: 'honor',    label: '優等生',                      description: '廃棄ゼロが続いていて、パートナーが元気な「おとな」。図鑑は12種類、かけら4個。' },
  { key: 'grown',    label: '育成済み（キャラを選ぶ）',    description: '図鑑から好きなキャラを選ぶと、そのキャラがおとなまで育った状態のパートナーになります。' },
  { key: 'empty',    label: 'はじめて使う状態',            description: 'データが空で、パートナーはまだいません。はじめてのチケットが1枚あります。' },
  { key: 'complete', label: '図鑑コンプリート（チート）', description: '全30種類のキャラを持っている状態。思い出アルバムにも何体か入ります。' },
  { key: 'gacha99',  label: 'ガチャ引き放題（チート）',    description: '標準のデモに、チケット99枚を足した状態。ガチャの演出を何回でも見られます。' }
];

// バックアップを残しておく数（種類ごとに、新しいものから）。
//   サンプルデータを何度も入れるとバックアップがたまり、ブラウザの保存容量（約5MB）があふれるため
const SAMPLE_BACKUP_KEEP = 3;
const BACKUP_PREFIXES = [STORAGE_KEYS.items + '.backup-', STORAGE_KEYS.shoppingItems + '.backup-', 'fridge.gameBackup-'];

// 古いバックアップを消して、種類ごとに新しい keep 個だけ残す
function pruneBackups(keep) {
  BACKUP_PREFIXES.forEach(prefix => {
    Object.keys(localStorage)
      .filter(key => key.startsWith(prefix))
      .sort((a, b) => Number(b.slice(prefix.length)) - Number(a.slice(prefix.length)))   // 新しい順
      .slice(keep)
      .forEach(key => localStorage.removeItem(key));
  });
}

// 今のデータを、消さずに別のキーにバックアップする（食材・買い物リスト・パートナー・アルバム・図鑑・ガチャ）
//   古いバックアップは新しい3つだけ残す。それでも保存できないときは、エラーにして入れかえを止める
function backupCurrentData() {
  const stamp = Date.now();
  const write = () => {
    const current = localStorage.getItem(STORAGE_KEYS.items);
    if (current) localStorage.setItem(STORAGE_KEYS.items + '.backup-' + stamp, current);
    const currentShopping = localStorage.getItem(STORAGE_KEYS.shoppingItems);
    if (currentShopping) localStorage.setItem(STORAGE_KEYS.shoppingItems + '.backup-' + stamp, currentShopping);
    const backup = {};
    ['pet', 'petAlbum', 'charDex', 'gacha'].forEach(key => {
      const value = localStorage.getItem(STORAGE_KEYS[key]);
      if (value !== null) backup[STORAGE_KEYS[key]] = value;
    });
    if (Object.keys(backup).length > 0) localStorage.setItem('fridge.gameBackup-' + stamp, JSON.stringify(backup));
  };
  pruneBackups(SAMPLE_BACKUP_KEEP - 1);   // 今から1つ足すので、残すのは2つ
  try {
    write();
  } catch (e) {
    pruneBackups(0);                       // 容量が足りない：古いバックアップをすべて消して、もう一度
    write();                               // それでもだめならエラー（今のデータは置きかえない）
  }
}

// 種類ごとの食材
function buildSampleItemsFor(kind) {
  if (kind === 'empty') return [];
  const items = buildSampleItems();
  if (kind === 'pinch') {
    // 期限切れの食材を増やし、今月の廃棄を ¥500 以上にする。瀕死から復活させるためのごはんも1品足す
    return items.concat([
      sampleActive('豆腐', '📦', 'その他', 'fridge', 98, -2, { boughtDaysAgo: 7 }),
      sampleActive('ヨーグルト', '🥛', '乳製品', 'fridge', 158, -3, { boughtDaysAgo: 10 }),
      sampleActive('ほうれん草', '🥬', '野菜', 'fridge', 198, -1, { boughtDaysAgo: 5 }),
      sampleActive('ハム', '🍖', '肉魚', 'fridge', 248, -4, { boughtDaysAgo: 9 }),
      sampleFinished('鮭', '🐟', '肉魚', 298, sampleThisMonth(3), '忘れてた'),
      sampleFinished('牛乳', '🥛', '乳製品', 198, sampleThisMonth(5), '傷んでいた'),
      sampleUsedInTime('にんじん', '🥕', '野菜', 128, 1, 3)
    ].map(migrateItem));
  }
  if (kind === 'honor') {
    // 期限切れの食材も、最近の廃棄もない（捨てたのは2か月以上前だけ）
    const twoMonthsAgo = sampleMonthsAgo(2, 31);
    return items.filter(item => {
      if (item.status === STATUS.active) return getDaysLeft(item) === null || getDaysLeft(item) >= 1;
      if (item.status === STATUS.wasted) return item.finishedAt <= twoMonthsAgo;
      return true;
    });
  }
  return items;
}

// サンプルデータを入れる（今のデータは別のキーにバックアップしてから置きかえる）
//   kind：SAMPLE_KINDS の key（なければ標準のデモ）、options.charId：「育成済み」で選んだキャラ
function loadSampleData(kind = 'standard', options = {}) {
  backupCurrentData();
  const items = buildSampleItemsFor(kind);
  saveItems(items);
  saveShoppingItems(kind === 'empty' ? [] : [
    { name: 'たまご', isBought: false },        // 別名で固定リストの「卵」と一致する
    { name: '食パン', isBought: false },
    { name: 'トイレットペーパー', isBought: false },
    { name: 'ヨーグルト', isBought: true },     // 買ったもの →「冷蔵庫に登録」を試せる
    { name: 'パクチー', isBought: true }        // 固定リストにない食材
  ].map(migrateShoppingItem));
  loadSampleGame(items, kind, options.charId);
  console.log(`サンプルデータ（${kind}）を ${items.length} 件入れました`);
  if (typeof renderApp === 'function') renderApp();
  return items.length;
}

// ---- パートナー・図鑑・ガチャのサンプル ----

// 標準のデモで図鑑に入れておくキャラ（最初の1体がパートナー）
const SAMPLE_DEX_STANDARD = ['mamecchi', 'yukidamaru', 'koorin', 'toaston', 'pukarin', 'hiyasshi', 'kaburan'];
// 優等生で図鑑に入れておくキャラ
const SAMPLE_DEX_HONOR = [...SAMPLE_DEX_STANDARD, 'chibiuo', 'karashin', 'donarin', 'wasabin', 'takomaru'];

// パートナーのサンプルを作る（今までの廃棄は、もう食べたことにする）
function samplePet(items, partnerId, overrides = {}) {
  const wasteDamage = {};
  items.filter(item => item.status === STATUS.wasted).forEach(item => { wasteDamage[item.id] = 0; });
  return {
    ...newPet('hard'),
    partnerId: partnerId,
    name: 'もっち',
    growth: 100,
    hp: 52,
    partnerSince: addDays(today(), -40),
    trackingSince: addDays(today(), -40),
    lastDailyCheck: today(),
    fedDates: [addDays(today(), -1)],
    wasteDamage: wasteDamage,
    ...overrides
  };
}

// 図鑑のサンプル（ids の順に、少しずつ前の日付で出会ったことにする）
function sampleDex(ids, startDaysAgo = 60) {
  const dex = {};
  ids.forEach((id, i) => {
    dex[id] = { firstMetAt: addDays(today(), -Math.max(0, startDaysAgo - i * 4)), count: 1 + (i % 3 === 0 ? 1 : 0) };
  });
  return dex;
}

// 旅立ったパートナーのアルバムの1件
function sampleAlbumDepart(name, charId, stageKey, departedDaysAgo, days) {
  return {
    type: 'depart', name, charId, stageKey,
    bornAt: addDays(today(), -(departedDaysAgo + days - 1)), departedAt: addDays(today(), -departedDaysAgo), days,
    growth: (PET_STAGES.find(s => s.key === stageKey) || PET_STAGES[0]).min + 20, difficulty: 'hard', reason: '瀕死のまま日がたった'
  };
}

// パートナー・アルバム・図鑑・ガチャのサンプル（発表のデモですぐ見せられる状態）
//   charId：「育成済み」で選んだキャラ
function loadSampleGame(items, kind = 'standard', charId = 'mamecchi') {
  let dex = sampleDex(SAMPLE_DEX_STANDARD);
  let album = [
    { type: 'difficulty', date: addDays(today(), -40), name: 'もっち', from: 'normal', to: 'hard' },
    sampleAlbumDepart('ぷるん', 'chibiuo', 'chibi', 41, 30)
  ];
  let gacha = { tickets: 1, shards: 3, totalDraws: 9, welcomedAt: addDays(today(), -70) };
  let pet;

  if (kind === 'pinch') {
    // 瀕死（きのうから）。ストックの4品をあげると復活できる
    pet = samplePet(items, 'mamecchi', { growth: 120, hp: 6, dyingSince: addDays(today(), -1), reviveFed: 1 });
    localStorage.removeItem(STORAGE_KEYS.wasteIntroShownOn);   // 開いたときの全画面の演出を見せる
  } else if (kind === 'honor') {
    pet = samplePet(items, 'kaburan', { name: 'かぶちゃん', growth: 200, hp: 96 });
    dex = sampleDex(SAMPLE_DEX_HONOR, 90);
    dex.mamecchi.saved = { name: 'もっち', growth: 130, hp: 80, partnerSince: addDays(today(), -60) };
    gacha = { tickets: 0, shards: 4, totalDraws: 16, welcomedAt: addDays(today(), -100) };
  } else if (kind === 'grown') {
    // 選んだキャラが、おとなまで育った状態
    const character = getCharacter(charId) || getCharacter('mamecchi');
    pet = samplePet(items, character.id, { name: '', growth: PET_STAGES[PET_STAGES.length - 1].min + 10, hp: 90 });
    dex = sampleDex([...new Set([...SAMPLE_DEX_STANDARD, character.id])]);
  } else if (kind === 'complete') {
    // 全30種類を持っている状態。アルバムにも何体か
    dex = sampleDex(CHARACTERS.map(c => c.id), 200);
    album = [
      sampleAlbumDepart('ほしみ', 'shinkai', 'otona', 60, 80),
      sampleAlbumDepart('ゆき', 'tsurara', 'kodomo', 150, 45),
      sampleAlbumDepart('キング', 'nasutono', 'otona', 240, 90),
      ...album
    ];
    pet = samplePet(items, 'luminapan', { name: 'ルミ', growth: 260, hp: 80 });
    gacha = { tickets: 2, shards: 7, totalDraws: 48, welcomedAt: addDays(today(), -300) };
  } else if (kind === 'empty') {
    // はじめて使う状態：パートナーはまだいない。はじめてのチケットが1枚
    localStorage.setItem(STORAGE_KEYS.charDex, JSON.stringify({}));
    localStorage.setItem(STORAGE_KEYS.petAlbum, JSON.stringify([]));
    saveGachaState({ tickets: GACHA_TICKET_RULES.welcome, shards: 0, totalDraws: 0, welcomedAt: today() });
    savePet(newPet(PET_DEFAULT_DIFFICULTY, []));
    return;
  } else {
    // 標準のデモ（とガチャ引き放題）：まめっちが「こども」（成長100pt）。期限切れの食材が残っていて、体力が減っている（52）
    pet = samplePet(items, 'mamecchi');
    if (kind === 'gacha99') gacha = { ...gacha, tickets: 99 };
  }
  if (kind !== 'pinch') localStorage.setItem(STORAGE_KEYS.wasteIntroShownOn, today());
  localStorage.setItem(STORAGE_KEYS.charDex, JSON.stringify(dex));
  localStorage.setItem(STORAGE_KEYS.petAlbum, JSON.stringify(album));
  saveGachaState(gacha);
  savePet(pet);
}
