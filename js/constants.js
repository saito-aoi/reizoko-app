// =============================================
// constants.js
// アプリ全体で使う決まった値をまとめたファイル
// =============================================

// localStorage に保存するときのキー（名前）
const STORAGE_KEYS = {
  items: 'fridge.items',                  // 食材データ
  recentSearches: 'fridge.recentSearches', // 最近のレシピ検索
  shoppingItems: 'fridge.shoppingItems',   // 買い物リスト
  recentLookups: 'fridge.recentLookups',   // 「調べる」ページの最近の検索
  wasteIntroShownOn: 'fridge.wasteIntroShownOn', // 廃棄の全画面演出を最後に流した日
  streakCelebratedOn: 'fridge.streakCelebratedOn', // 廃棄ゼロの最高記録更新の紙吹雪を最後に出した日
  pet: 'fridge.pet',                 // パートナー（育成キャラ）
  petAlbum: 'fridge.petAlbum',       // 思い出アルバム（旅立ったパートナー・難易度の変更）
  charDex: 'fridge.charDex',         // キャラクター図鑑（持っているキャラ → 初めて出会った日・育てた記録）
  gacha: 'fridge.gacha',             // ガチャ（チケット・かけらの数）
  tutorial: 'fridge.tutorial',       // チュートリアル（最後まで見たか・スキップしたか）
  tips: 'fridge.tips'                // タブごとのひとことヒント（× で閉じたもの）
};

// 保存データの形のバージョン。項目を増やしたら数字を上げて、storage.js の変換処理を足す
//   1：最初の形
//   2：要件定義書に合わせて status・storage の値を変更、memo・createdAt・冷凍の項目を追加
const DATA_VERSION = 2;

// ジャンル
const CATEGORIES = ['野菜', '肉魚', '乳製品', '調味料', 'その他'];

// 保存場所（データに保存する値）
const STORAGES = ['fridge', 'freezer', 'pantry'];

// 保存場所の画面での表示
const STORAGE_LABELS = {
  fridge: '冷蔵',
  freezer: '冷凍',
  pantry: '常温'
};

// 食材の状態
const STATUS = {
  active: 'active',  // 在庫
  used: 'used',      // 使い切った
  wasted: 'wasted'   // 捨てた
};

// 冷凍したときに延長する日数（冷凍した日＋この日数を新しい期限にする）
// null のジャンルは「冷凍した」ボタンを出さない
// ※ 肉魚以外は仮の値。チームで決めて直す
const FREEZE_EXTENSION_DAYS = {
  '野菜': 30,
  '肉魚': 30,
  '乳製品': 14,
  '調味料': null,
  'その他': 30
};

// 捨てた理由
const DISCARD_REASONS = ['買いすぎた', '忘れてた', '傷んでいた', '口に合わない'];

// 一番多い「捨てた理由」に合わせた一言（記録画面）
const REASON_ADVICE = {
  '忘れてた': '毎日ホームの「もうすぐムダになる食材」を確認しよう',
  '買いすぎた': '買う量を減らすか、冷凍保存を使おう',
  '傷んでいた': '保存場所を見直そう',
  '口に合わない': '初めての食材は少量から買おう'
};

// 理由が記録されていないとき（Phase 8 より前に捨てたデータなど）の表示
const NO_REASON_LABEL = '理由なし';

// 「期限が近い」とみなす残り日数（この日数以内ならオレンジ）
const SOON_DAYS = 3;

// レシピを探すサイト（url：検索ワードを入れた URL を作る関数）
const RECIPE_SITES = [
  { name: 'クックパッド',   emoji: '🍳', note: '投稿レシピが豊富',     url: word => `https://cookpad.com/jp/search/${encodeURIComponent(word)}` },
  { name: 'クラシル',       emoji: '🎬', note: '動画で手順がわかる',   url: word => `https://www.kurashiru.com/search?query=${encodeURIComponent(word)}` },
  { name: 'DELISH KITCHEN', emoji: '🥘', note: '管理栄養士監修',       url: word => `https://delishkitchen.tv/search?q=${encodeURIComponent(word)}` }
];

// 最近の検索を何件まで残すか（レシピ検索・調べる の両方）
const MAX_RECENT_SEARCHES = 5;

// 「調べる」ページの、調べたいこと（食材名のうしろにつけて検索ワードにする）
const LOOKUP_TOPICS = ['切り方', '保存方法', '賞味期限の目安', '開封後の日持ち', '冷凍のしかた', '下処理'];

// 「調べる」ページで使う検索サイト（このあとに encodeURIComponent した検索ワードをつなげる）
const GOOGLE_SEARCH_URL = 'https://www.google.com/search?q=';

// 廃棄の警告の段階（ホームの警告帯）。今月の廃棄額で決める
//   レベル0：¥0（緑）
//   レベル1：¥1 〜 dangerAmount 未満（オレンジ）
//   レベル2：dangerAmount 以上、または先月より増えたとき（赤＋ゆっくり脈打つ。その日最初に開いたときだけ全画面の演出）
const WASTE_WARNING = {
  dangerAmount: 500,               // この金額（円）以上でレベル2
  dangerIfMoreThanLastMonth: true  // true なら、先月より増えたときもレベル2
};

// ホームのゴミ箱メーターが満杯になる金額（円）。今月の廃棄額がこの金額で満杯、¥0 で空
const WASTE_METER_FULL_AMOUNT = 1000;

// 演出の長さ（ミリ秒）※ 新しく追加した演出の時間と強さは effects.js の先頭の EFFECT_TIMING・EFFECT_STRENGTH
const EFFECT_DURATIONS = {
  wasteIntro: 2700,   // 全画面の演出（レベル2のとき、1日1回）
  discard: 1600,      // 「それでも捨てる」のあとの短い演出
  countUp: 1000       // 記録画面の金額の数え上げ
};

// =============================================
// ③ ゲーム要素（数値・段階の境目・条件はすべてここで調整する）
// =============================================

// ---- パートナー（育成キャラ） ----
// 図鑑に登録されたキャラ（ガチャで出たキャラ）の中から1体を選んで育てる。成長ポイントはキャラごとに記録する

// ごはん（使い切った食材）で増える成長ポイント
//   期限切れのあとに「使い切った」食材は、ごはんにならない（期限切れの食品を食べることに報酬を出さないため）
const PET_GROWTH_POINTS = {
  beforeExpiry: 10,  // 期限内（当日もふくむ）に使い切った
  frozenBonus: 5     // 冷凍してから使い切った（上に足す）
};

// 成長の段階（成長ポイントがこの値以上で、その段階になる）
//   成長はごはんの量（成長ポイント）だけで決まる。食べた食材の種類では姿は変わらない
//   scale：絵の大きさ（おとなを 1 とする）。段階が上がると大きくなり、付属品が増える（js/charArt.js）
const PET_STAGES = [
  { key: 'chibi',  label: 'ちび',   min: 0,   scale: 0.72 },
  { key: 'kodomo', label: 'こども', min: 80,  scale: 0.86 },
  { key: 'otona',  label: 'おとな', min: 160, scale: 1 }
];

// ---- ガチャ ----

// チケットのもらい方（パートナーの成長でだけもらえる。イベント・ミッション・お金や課金の要素はない）
//   目安：一人暮らしで、期限内に使い切る食材が月15品くらい → 月150pt前後 → 1か月に2枚くらい
//   捨てたときにチケットは減らさない（体力が減るだけ）
const GACHA_TICKET_RULES = {
  welcome: 1,                             // はじめて使うときだけプレゼント（最初のパートナーを決めるため）
  tutorial: 1,                            // チュートリアルの最後で、チケットが0枚のときに1回だけ渡す枚数（はじめてのチケットが残っていれば、それを使う）
  stageTickets: { kodomo: 1, otona: 1 },  // パートナーがその段階になったときにもらえる枚数
  afterOtonaEvery: 80                     // おとなになったあとも、成長ポイントこの数ごとに1枚
};

// レア度と排出率（rate：％。合計100）
//   shakes：演出でカプセルが揺れる回数／light：カプセルが開くときの光の色／leak：開く前に光がもれる
const GACHA_RARITIES = [
  { key: 'normal', label: 'ノーマル',     short: 'N',  rate: 60, shakes: 1, light: 'white',   leak: false },
  { key: 'rare',   label: 'レア',         short: 'R',  rate: 28, shakes: 2, light: 'blue',    leak: false },
  { key: 'super',  label: 'スーパーレア', short: 'SR', rate: 10, shakes: 3, light: 'gold',    leak: false },
  { key: 'legend', label: '伝説',         short: '伝説', rate: 2, shakes: 3, light: 'rainbow', leak: true }
];

// かけら：すでに持っているキャラが出たらもらえる。集めると、まだ持っていない好きなキャラ1体と交換できる
const GACHA_SHARDS_PER_DUPLICATE = 1;   // ダブり1回でもらえる数
const GACHA_SHARDS_FOR_EXCHANGE = 5;    // 交換に必要な数

// ---- キャラクター（全30種類。ガチャで出て、図鑑に並ぶ） ----
//   theme：テーマ（CHARACTER_THEMES）／rarity：レア度（GACHA_RARITIES の key）
//   shape：体の形（CHARACTER_SHAPES。同じ形は3体まで）／color：体の色（30体で色味がかぶらないようにしている）
//   見た目（体の形・目・口・付属品）は js/charArt.js の CHARACTER_ART で描く。すべてオリジナルのデザイン
const CHARACTER_THEMES = [
  { key: 'ice',    label: '冷蔵庫・氷' },
  { key: 'veg',    label: '野菜・畑' },
  { key: 'sea',    label: '海・魚' },
  { key: 'sweets', label: 'パン・お菓子' },
  { key: 'spice',  label: '調味料・スパイス' },
  { key: 'tools',  label: 'キッチン道具' }
];

// 体の形の名前（確認用の docs/characters.html に出す）
const CHARACTER_SHAPES = {
  box: '四角い箱', round: '丸', cloud: '雲', tall: '細長い', winged: '羽で浮かぶ', bean: 'おまめ形',
  triangle: '三角', onion: 'たまねぎ形', mushroom: 'きのこ形', biped: '二本足で立つ', bell: 'つりがね形',
  drop: 'しずく', fan: 'おうぎ形', octopus: 'たこ形', star: '星', trapezoid: '台形', ring: 'わっか',
  crescent: '三日月形', bottle: 'びん形', mitten: 'ミトン形', pan: 'フライパン形'
};

const CHARACTERS = [
  // 冷蔵庫・氷
  { id: 'koorin',     theme: 'ice',    rarity: 'normal', shape: 'box',       color: '#9FE0EC', name: 'こおりん',       description: '製氷皿から生まれた、角がちょっぴり丸い氷のキューブ。' },
  { id: 'yukidamaru', theme: 'ice',    rarity: 'normal', shape: 'round',     color: '#F5F7FA', name: 'ゆきだまる',     description: '冷凍庫のすみで転がっていた雪玉。赤いマフラーがお気に入り。' },
  { id: 'hiyasshi',   theme: 'ice',    rarity: 'rare',   shape: 'cloud',     color: '#BFC8F2', name: 'ひやっしー',     description: '冷蔵庫を開けると出てくる、ひんやり空気のかたまり。' },
  { id: 'tsurara',    theme: 'ice',    rarity: 'super',  shape: 'tall',      color: '#3F78C9', name: 'つららっこ',     description: '冷凍庫の天井で育ったつらら。氷のかんむりがきらきら光る。', dark: true },
  { id: 'aurora',     theme: 'ice',    rarity: 'legend', shape: 'winged',    color: '#8FD8D2', name: 'オーロラひめ',   description: '冷凍庫の奥に夜空を見つけた、氷の国のおひめさま。' },
  // 野菜・畑
  { id: 'mamecchi',   theme: 'veg',    rarity: 'normal', shape: 'bean',      color: '#A8D04A', name: 'まめっち',       description: 'さやから飛び出した元気なお豆。頭のふたばがチャームポイント。' },
  { id: 'ninjiro',    theme: 'veg',    rarity: 'normal', shape: 'triangle',  color: '#F38B2A', name: 'にんじろう',     description: '畑からぬけ出したにんじん。日なたぼっこが大好き。' },
  { id: 'kaburan',    theme: 'veg',    rarity: 'rare',   shape: 'onion',     color: '#C83E6E', name: 'かぶらん',       description: '葉っぱのリボンがじまんの、おめかし好きな赤かぶ。', dark: true },
  { id: 'kinokobo',   theme: 'veg',    rarity: 'rare',   shape: 'mushroom',  color: '#B5523B', name: 'きのこぼう',     description: '雨の日に生えてきたきのこ。小枝のつえで森をおさんぽ。' },
  { id: 'nasutono',   theme: 'veg',    rarity: 'super',  shape: 'biped',     color: '#6B3FA0', name: 'なすのとの',     description: '畑をおさめる、なすのとのさま。金の扇子でおおらかにあおぐ。', dark: true },
  // 海・魚
  { id: 'pukarin',    theme: 'sea',    rarity: 'normal', shape: 'bell',      color: '#F9B4DA', name: 'ぷかりん',       description: '海をぷかぷかただよう、のんびり屋のくらげ。' },
  { id: 'chibiuo',    theme: 'sea',    rarity: 'normal', shape: 'drop',      color: '#36B5A2', name: 'ちびうお',       description: '小さいけれど、泳ぎはだれよりも速い。' },
  { id: 'hotaten',    theme: 'sea',    rarity: 'rare',   shape: 'fan',       color: '#F7C6A3', name: 'ほたてん',       description: '貝がらの上で真珠をみがいている、きれい好き。' },
  { id: 'takomaru',   theme: 'sea',    rarity: 'super',  shape: 'octopus',   color: '#FF6F59', name: 'たこまる',       description: 'はちまきをしめた力持ち。たくさんの足で、家事をいっぺんにこなす。' },
  { id: 'shinkai',    theme: 'sea',    rarity: 'legend', shape: 'star',      color: '#233466', name: 'しんかいのぬし', description: '深い海の底で光る、ひとでの王さま。頭のあかりで道を照らす。', dark: true },
  // パン・お菓子
  { id: 'toaston',    theme: 'sweets', rarity: 'normal', shape: 'box',       color: '#E2B878', name: 'トーストン',     description: 'こんがり焼けた食パン。頭のバターが、とけそうでとけない。' },
  { id: 'konpeiton',  theme: 'sweets', rarity: 'normal', shape: 'star',      color: '#DDB8F2', name: 'こんぺいとん',   description: 'とげとげだけど、さわるとあまい。小さな星の砂糖菓子。' },
  { id: 'pururin',    theme: 'sweets', rarity: 'rare',   shape: 'trapezoid', color: '#F7D774', name: 'ぷるりん',       description: 'カラメルの帽子とさくらんぼがじまん。いつもぷるぷるしている。' },
  { id: 'donarin',    theme: 'sweets', rarity: 'rare',   shape: 'ring',      color: '#A6EBD0', name: 'ドーナりん',     description: 'まんなかの穴から景色をのぞくのが好き。ミント味のアイシングつき。' },
  { id: 'shortcake',  theme: 'sweets', rarity: 'super',  shape: 'triangle',  color: '#FFF1D6', name: 'いちごショーテ', description: 'いちごのかんむりをのせた、ショートケーキのおじょうさま。' },
  // 調味料・スパイス
  { id: 'karashin',   theme: 'spice',  rarity: 'normal', shape: 'tall',      color: '#D9B21E', name: 'からしん',       description: 'チューブから少しだけ顔を出す、ぴりっと元気な子。' },
  { id: 'koshomaru',  theme: 'spice',  rarity: 'normal', shape: 'biped',     color: '#5E5A55', name: 'こしょまる',     description: '二本足でちょこちょこ歩く、こしょうのつぶ。くしゃみに注意。', dark: true },
  { id: 'wasabin',    theme: 'spice',  rarity: 'rare',   shape: 'drop',      color: '#6FB35A', name: 'わさびん',       description: 'つんとくる、いたずら好き。おこると鼻の奥がつーんとする。' },
  { id: 'sosuke',     theme: 'spice',  rarity: 'rare',   shape: 'bottle',    color: '#8B4A2B', name: 'ソースケ',       description: '蝶ネクタイのおしゃれなソースびん。どんな料理にも合わせられる。' },
  { id: 'togarashin', theme: 'spice',  rarity: 'super',  shape: 'crescent',  color: '#D7263D', name: 'とうがらしん',   description: 'ほのおをまとった、とびきり辛いとうがらし。ちょっぴり短気。', dark: true },
  // キッチン道具
  { id: 'spoonsuke',  theme: 'tools',  rarity: 'normal', shape: 'tall',      color: '#9AA7B1', name: 'スプーンすけ',   description: 'ぴかぴかのスプーン。顔がうつるほどみがかれている。' },
  { id: 'mitten',     theme: 'tools',  rarity: 'normal', shape: 'mitten',    color: '#E25555', name: 'ミトンちゃん',   description: 'ギンガムチェックのミトン。熱いおなべもへっちゃら。' },
  { id: 'yakanbo',    theme: 'tools',  rarity: 'rare',   shape: 'round',     color: '#2F6B4F', name: 'やかんぼう',     description: 'お湯がわくと湯気で教えてくれる、のんびりしたやかん。', dark: true },
  { id: 'onabe',      theme: 'tools',  rarity: 'super',  shape: 'box',       color: '#C87533', name: 'なべだいしょう', description: 'おたまを持って台所をしきる、おなべの大将。' },
  { id: 'luminapan',  theme: 'tools',  rarity: 'legend', shape: 'pan',       color: '#F2C94C', name: 'ルミナパン',     description: '金色にかがやくフライパン。焼いたものを、なんでもごちそうに変える。' }
];

// 体力の段階（表情・色・動きが変わる）。上から順に、体力がこの値以上ならその段階
const PET_MOODS = [
  { key: 'genki',  label: '元気',     min: 70 },
  { key: 'futsuu', label: 'ふつう',   min: 40 },
  { key: 'shindoi', label: 'しんどい', min: 0 }
];
// 瀕死のときの表示（体力が難易度の dyingHp 以下になると瀕死）
const PET_DYING_LABEL = '瀕死';

// 難易度（最初は「きびしい」）
//   wasteDamageMin/Max：捨てたときに減る体力（値段が wasteDamageFullPrice 円以上で最大）
//   feedHp：ごはんで増える体力／zeroWasteDayHp：廃棄ゼロの日に増える体力（1日ごと）
//   expiredPerItemPerDay：冷蔵庫に期限切れの食材が残っているとき、1品・1日ごとに減る体力
//   noFeedDayPenalty：ごはんを1回も与えなかった日に減る体力（日付が変わったときに減る）
//   dyingHp：この体力以下で瀕死／departDays：瀕死のまま何日で旅立つか
//   reviveCount：瀕死の間に何品のごはんで復活するか／reviveHp：復活したときの体力
const PET_DIFFICULTIES = {
  hard:   { label: 'きびしい', wasteDamageMin: 25, wasteDamageMax: 50, feedHp: 3, zeroWasteDayHp: 1, expiredPerItemPerDay: 5, noFeedDayPenalty: 5, dyingHp: 10, departDays: 3,  reviveCount: 5, reviveHp: 20 },
  normal: { label: 'ふつう',   wasteDamageMin: 10, wasteDamageMax: 30, feedHp: 5, zeroWasteDayHp: 3, expiredPerItemPerDay: 0, noFeedDayPenalty: 0, dyingHp: 0,  departDays: 7,  reviveCount: 3, reviveHp: 30 },
  easy:   { label: 'やさしい', wasteDamageMin: 5,  wasteDamageMax: 15, feedHp: 8, zeroWasteDayHp: 5, expiredPerItemPerDay: 0, noFeedDayPenalty: 0, dyingHp: 0,  departDays: 14, reviveCount: 2, reviveHp: 50 }
};
const PET_DEFAULT_DIFFICULTY = 'hard';
const PET_DIFFICULTY_ORDER = ['easy', 'normal', 'hard'];   // 切り替えボタンの並び

const PET_WASTE_DAMAGE_FULL_PRICE = 500;  // 捨てた食材がこの値段（円）以上なら、減る体力が最大
const PET_REASON_RELIEF = 5;              // 捨てた理由を記録すると、減る体力をこれだけ軽くする
const PET_MAX_HP = 100;
const PET_START_HP = 100;
const PET_CATCH_UP_MAX_DAYS = 60;         // 久しぶりに開いたとき、さかのぼって計算する日数の上限

// ---- 差別化のための機能 ----
// レシピ検索の切り替え（オンにすると検索ワードに足す）
const RECIPE_OPTIONS = [
  { key: 'single', label: '1人分',    word: '1人分' },
  { key: 'batch',  label: '作り置き', word: '作り置き' }
];

// ---- レシート読み取り（Phase 9） ----

// 文字認識（Tesseract.js）の設定。外部から読み込むのは、このライブラリだけ
//   初回は日本語の学習データ（数MB）をダウンロードするので、ネット接続が必要
const RECEIPT_OCR = {
  scriptUrl: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
  language: 'jpn',
  maxImageSize: 1600   // 写真の長いほうの辺をこの大きさ（px）まで小さくしてから読む（速くするため）
};

// この言葉を含む行は食材ではないとして、チェックを外した状態で表示する
//   （「レジ袋」が「レジ 付」と読まれることもあるので「レジ」も入れている）
const RECEIPT_EXCLUDE_WORDS = [
  '合計', '小計', '税', '値引', '割引', 'レジ袋', 'レジ', 'ポイント', 'お預', '預り', 'お釣', '釣銭', 'おつり',
  '現金', 'クレジット', 'カード', '点数', '対象', '領収', '残高', 'TEL', '電話', '登録番号', '担当'
];

// 固定リストにない食材（その他📦・要確認）に入れておく期限の日数
const RECEIPT_DEFAULT_SHELF_DAYS = 7;

// 金額として読む上限（これより大きい数字は金額ではないとみなす）
const RECEIPT_MAX_PRICE = 99999;

// 廃棄額を身近なモノに置きかえるときの金額
const PRICE_REFERENCES = {
  milk:    { name: '牛乳',     price: 198, unit: '本' },
  onigiri: { name: 'おにぎり', price: 160, unit: '個' }
};
