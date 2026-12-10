// =============================================
// foodMaster.js
// よく使う食材の固定リスト
//
// ■ 日数を直すときは、この下の FOOD_MASTER の数字だけを書きかえてください
//   storage         … 保存場所の初期値：fridge（冷蔵）／freezer（冷凍）／pantry（常温）
//   shelfDays       … 期限の目安日数（買った日から）。パッケージの日付で管理するものは null
//   openedShelfDays … 開封後の目安日数。開封後を管理しないものは null
//   price           … 目安の値段（円）。登録で価格を入れなかったときに使う（廃棄額の計算のため）
//   aliases         … レシートで照合するための別名・読み（カタカナで書けば半角カナも自動で一致）
// ※ 日数はすべて仮の値です
// =============================================

// ジャンルごとの代表の絵文字（リストにない食材に使う）
const CATEGORY_EMOJI = {
  '野菜': '🥬',
  '肉魚': '🥩',
  '乳製品': '🧀',
  '調味料': '🧂',
  'その他': '📦'
};

// ジャンルごとの目安の値段（円）。リストにない食材で、価格を入れなかったときに使う
const CATEGORY_PRICE = {
  '野菜': 150,
  '肉魚': 350,
  '乳製品': 200,
  '調味料': 250,
  'その他': 150
};

// 価格が入っていないときの目安の値段（食材リストにあればその値段、なければジャンルの値段）
function getSuggestedPrice(name, category) {
  const food = findFoodByNameOrAlias(name);
  if (food && food.price != null) return food.price;
  return CATEGORY_PRICE[category] ?? CATEGORY_PRICE['その他'];
}

const FOOD_MASTER = [
  // ---- 野菜（果物もここに入れる） ----
  { name: 'キャベツ',     emoji: '🥬', category: '野菜', storage: 'fridge', shelfDays: 7,  openedShelfDays: null, price: 198, aliases: ['キャベツ', '春キャベツ'] },
  { name: 'レタス',       emoji: '🥬', category: '野菜', storage: 'fridge', shelfDays: 5,  openedShelfDays: null, price: 158, aliases: ['レタス'] },
  { name: 'にんじん',     emoji: '🥕', category: '野菜', storage: 'fridge', shelfDays: 14, openedShelfDays: null, price: 128, aliases: ['ニンジン', '人参'] },
  { name: '玉ねぎ',       emoji: '🧅', category: '野菜', storage: 'pantry', shelfDays: 30, openedShelfDays: null, price: 198, aliases: ['タマネギ', 'たまねぎ', '玉葱'] },
  { name: 'じゃがいも',   emoji: '🥔', category: '野菜', storage: 'pantry', shelfDays: 30, openedShelfDays: null, price: 198, aliases: ['ジャガイモ', '馬鈴薯', 'メークイン', '男爵'] },
  { name: 'トマト',       emoji: '🍅', category: '野菜', storage: 'fridge', shelfDays: 5,  openedShelfDays: null, price: 198, aliases: ['トマト', 'ミニトマト'] },
  { name: 'きゅうり',     emoji: '🥒', category: '野菜', storage: 'fridge', shelfDays: 5,  openedShelfDays: null, price: 98, aliases: ['キュウリ', '胡瓜'] },
  { name: 'ほうれん草',   emoji: '🥬', category: '野菜', storage: 'fridge', shelfDays: 3,  openedShelfDays: null, price: 158, aliases: ['ホウレンソウ', 'ほうれんそう'] },
  { name: 'もやし',       emoji: '🌱', category: '野菜', storage: 'fridge', shelfDays: 2,  openedShelfDays: null, price: 40, aliases: ['モヤシ'] },
  { name: 'ピーマン',     emoji: '🫑', category: '野菜', storage: 'fridge', shelfDays: 7,  openedShelfDays: null, price: 128, aliases: ['ピーマン'] },
  { name: 'ブロッコリー', emoji: '🥦', category: '野菜', storage: 'fridge', shelfDays: 4,  openedShelfDays: null, price: 198, aliases: ['ブロッコリー', 'ブロッコリ'] },
  { name: 'ねぎ',         emoji: '🌿', category: '野菜', storage: 'fridge', shelfDays: 7,  openedShelfDays: null, price: 128, aliases: ['ネギ', '長ねぎ', '長ネギ', '青ネギ', '万能ネギ'] },
  { name: 'しめじ',       emoji: '🍄', category: '野菜', storage: 'fridge', shelfDays: 5,  openedShelfDays: null, price: 98, aliases: ['シメジ', 'ブナシメジ', 'ぶなしめじ'] },
  { name: 'リンゴ',       emoji: '🍎', category: '野菜', storage: 'fridge', shelfDays: 14, openedShelfDays: null, price: 170, aliases: ['リンゴ', 'りんご', '林檎', 'フジ'] },
  { name: 'バナナ',       emoji: '🍌', category: '野菜', storage: 'pantry', shelfDays: 4,  openedShelfDays: null, price: 158, aliases: ['バナナ'] },

  // ---- 肉魚 ----
  { name: '鶏もも',       emoji: '🍗', category: '肉魚', storage: 'fridge', shelfDays: 2,  openedShelfDays: null, price: 398, aliases: ['トリモモ', 'ワカドリモモ', '若鶏もも', '鶏モモ', '若鶏モモ'] },
  { name: '鶏むね',       emoji: '🍗', category: '肉魚', storage: 'fridge', shelfDays: 2,  openedShelfDays: null, price: 298, aliases: ['トリムネ', 'ワカドリムネ', '若鶏むね', '鶏ムネ', '若鶏ムネ'] },
  { name: '豚こま',       emoji: '🥩', category: '肉魚', storage: 'fridge', shelfDays: 3,  openedShelfDays: null, price: 398, aliases: ['ブタコマ', '豚小間', '豚コマ', '豚こま切れ'] },
  { name: 'ひき肉',       emoji: '🥩', category: '肉魚', storage: 'fridge', shelfDays: 1,  openedShelfDays: null, price: 348, aliases: ['ヒキニク', '挽肉', '合挽', 'アイビキ', '合いびき'] },
  { name: '牛こま',       emoji: '🥩', category: '肉魚', storage: 'fridge', shelfDays: 3,  openedShelfDays: null, price: 498, aliases: ['ギュウコマ', '牛小間', '牛コマ', '牛こま切れ'] },
  { name: '鮭',           emoji: '🐟', category: '肉魚', storage: 'fridge', shelfDays: 2,  openedShelfDays: null, price: 298, aliases: ['サケ', 'シャケ', '生鮭', '塩鮭', '銀鮭'] },
  { name: 'ベーコン',     emoji: '🥓', category: '肉魚', storage: 'fridge', shelfDays: null, openedShelfDays: 5, price: 248, aliases: ['ベーコン'] },
  { name: 'ハム',         emoji: '🍖', category: '肉魚', storage: 'fridge', shelfDays: null, openedShelfDays: 3, price: 248, aliases: ['ハム', 'ロースハム'] },

  // ---- 乳製品 ----
  { name: '牛乳',         emoji: '🥛', category: '乳製品', storage: 'fridge', shelfDays: 7,  openedShelfDays: 2, price: 198,  aliases: ['ギュウニュウ', 'ｷﾞｭｳﾆｭｳ', 'ミルク', '成分無調整'] },
  { name: 'ヨーグルト',   emoji: '🥛', category: '乳製品', storage: 'fridge', shelfDays: 10, openedShelfDays: 2, price: 158,  aliases: ['ヨーグルト', 'ﾖｰｸﾞﾙﾄ'] },
  { name: 'チーズ',       emoji: '🧀', category: '乳製品', storage: 'fridge', shelfDays: 30, openedShelfDays: 7, price: 320,  aliases: ['チーズ', 'スライスチーズ', 'とろけるチーズ'] },
  { name: 'バター',       emoji: '🧈', category: '乳製品', storage: 'fridge', shelfDays: null, openedShelfDays: 14, price: 398, aliases: ['バター', 'マーガリン'] },
  { name: '生クリーム',   emoji: '🥛', category: '乳製品', storage: 'fridge', shelfDays: 7,  openedShelfDays: 2, price: 298,  aliases: ['ナマクリーム', 'ホイップ'] },

  // ---- 調味料 ----
  { name: 'マヨネーズ',   emoji: '🧂', category: '調味料', storage: 'fridge', shelfDays: null, openedShelfDays: 30, price: 298, aliases: ['マヨネーズ', 'マヨ'] },
  { name: 'ケチャップ',   emoji: '🧂', category: '調味料', storage: 'fridge', shelfDays: null, openedShelfDays: 30, price: 198, aliases: ['ケチャップ', 'トマトケチャップ'] },
  { name: 'しょうゆ',     emoji: '🧂', category: '調味料', storage: 'fridge', shelfDays: null, openedShelfDays: 30, price: 258, aliases: ['ショウユ', '醤油', 'こいくち'] },
  { name: 'みそ',         emoji: '🧂', category: '調味料', storage: 'fridge', shelfDays: null, openedShelfDays: 60, price: 298, aliases: ['ミソ', '味噌'] },
  { name: 'ドレッシング', emoji: '🧂', category: '調味料', storage: 'fridge', shelfDays: null, openedShelfDays: 30, price: 258, aliases: ['ドレッシング', 'ドレツシング'] },

  // ---- その他 ----
  { name: '卵',           emoji: '🥚', category: 'その他', storage: 'fridge', shelfDays: 14, openedShelfDays: null, price: 248, aliases: ['タマゴ', 'たまご', '玉子', '鶏卵'] },
  { name: '豆腐',         emoji: '📦', category: 'その他', storage: 'fridge', shelfDays: 5,  openedShelfDays: 1, price: 98,  aliases: ['トウフ', 'とうふ', '絹ごし', '木綿'] },
  { name: '納豆',         emoji: '📦', category: 'その他', storage: 'fridge', shelfDays: 7,  openedShelfDays: null, price: 98, aliases: ['ナットウ', 'なっとう'] },
  { name: '食パン',       emoji: '🍞', category: 'その他', storage: 'pantry', shelfDays: 4,  openedShelfDays: null, price: 160, aliases: ['ショクパン', 'パン'] }
];

// 照合しやすい形にそろえる（全角・半角をそろえ、ひらがなをカタカナに、空白を消す）
function normalizeForMatch(text) {
  return String(text || '')
    .normalize('NFKC')
    .replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60))
    .replace(/\s/g, '')
    .toLowerCase();
}

// 食材名か別名に、入力した文字が含まれる食材を返す（空なら全部）
function searchFoods(query) {
  const q = normalizeForMatch(query);
  if (!q) return FOOD_MASTER;
  return FOOD_MASTER.filter(food =>
    normalizeForMatch(food.name).includes(q) ||
    food.aliases.some(alias => normalizeForMatch(alias).includes(q))
  );
}

// 食材名か別名が完全に一致する食材を返す（買い物リストから登録するときに使う）
function findFoodByNameOrAlias(name) {
  const n = normalizeForMatch(name);
  if (!n) return null;
  return FOOD_MASTER.find(food =>
    normalizeForMatch(food.name) === n || food.aliases.some(alias => normalizeForMatch(alias) === n)
  ) || null;
}

// 食材名が完全に一致する食材を返す（なければ null）
function findFoodByName(name) {
  const n = normalizeForMatch(name);
  if (!n) return null;
  return FOOD_MASTER.find(food => normalizeForMatch(food.name) === n) || null;
}
