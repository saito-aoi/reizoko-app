// =============================================
// video/scenes.mjs
// 紹介動画の台本（ただ1つの元データ）
//   ・tts.mjs（ナレーションの音声を作る）、stage.js（画面を動かして撮影する）、make_script_md.mjs（script.md を作る）が読む
//   ・text：字幕とナレーションの文（字幕は自動で20文字くらいまでに区切る）
//   ・say：読み上げ用の文（読み間違えやすい言葉をひらがなにしたもの。なければ text をそのまま読む）
//   ・act：stage.js の ACTS の名前（このシーンで行う操作）
//   ・screen / op：script.md に書く「映す画面」「操作」の説明
// =============================================

// ナレーションの声（VOICEVOX）。tts.mjs が使う
export const VOICE = {
  speaker: 'No.7',          // キャラクター名
  style: 'アナウンス',       // 声のスタイル（落ち着いた読み上げ）
  speedScale: 0.95,         // 話す速さ（1.0 がふつう。少しゆっくりめ）
  pitchScale: 0,
  intonationScale: 1.0,
  volumeScale: 1.0,
  prePhonemeLength: 0.1,    // 文の前の無音（秒）
  postPhonemeLength: 0.15   // 文の後の無音（秒）
};

// 間（ミリ秒）
export const TIMING = {
  card: 1800,          // 機能の見出しを画面いっぱいに出す時間
  betweenLines: 500,   // ナレーションの文と文の間
  afterStep: 500,      // 操作と操作の間
  captionMax: 20       // 字幕1回の最大文字数
};

export const APP_URL = 'https://saito-aoi.github.io/reizoko-app/';

// エンディングに出すクレジット（くわしくは credits.md）
export const CREDITS = [
  '音楽：「Carefree」Kevin MacLeod (incompetech.com)',
  'Licensed under Creative Commons: By Attribution 4.0',
  'https://creativecommons.org/licenses/by/4.0/',
  'ナレーション：VOICEVOX:No.7'
];
export const CREDITS_MS = 4500;   // クレジットを出しておく時間

// シーン（上から順に撮る）
//   chapter：左上に出す機能名／card：最初に画面いっぱいに出す見出しと一言／sample：撮る前に入れるサンプルデータ
export const SCENES = [
  {
    id: 'opening', type: 'opening',
    card: { title: '冷蔵庫の中身', sub: '冷蔵庫の食材を、期限内に使い切る' },
    steps: [
      { id: 'op', act: 'none', screen: 'タイトル画面（アプリ名と一言）', op: 'なし',
        text: '冷蔵庫の中身は、食材を期限内に使い切って、ムダを減らすためのアプリです。' }
    ]
  },
  {
    id: 'tutorial', chapter: 'はじめての使い方',
    card: { title: 'はじめての使い方', sub: '操作しながら覚えるチュートリアル' },
    sample: 'empty',
    steps: [
      { id: 'welcome', act: 'tutorialWelcome', screen: 'ホーム＋チュートリアルのようこそ画面', op: '「はじめる」を押す',
        text: 'はじめて開くと、チュートリアルが始まります。' },
      { id: 'register', act: 'tutorialRegister', screen: '登録シート', op: '「＋登録」→「もやし」を選ぶ→期限を囲む→「冷蔵庫に登録」',
        text: 'よく買う食材を選ぶだけで、期限が自動で入ります。' },
      { id: 'partner', act: 'tutorialPartner', screen: 'ガチャの画面と演出', op: '「ガチャを引く」→「1回引く」→結果を閉じる',
        text: '最初のチケットでガチャを引いて、育てるパートナーを決めます。' },
      { id: 'used', act: 'tutorialUsed', screen: 'ホーム→育成画面', op: '練習用の食材の ✓ →パートナーのカード→ごはんをあげる',
        text: '使い切ったら、チェックを押します。使い切った食材は、パートナーのごはんになります。' },
      { id: 'waste', act: 'tutorialWaste', screen: 'ホーム→捨てる確認シート→ホーム', op: 'ゴミ箱→理由を選ぶ→「それでも捨てる」→体力を囲む',
        text: '捨ててしまったら、ゴミ箱を押します。捨てると、パートナーの体力が減ってしまいます。' },
      { id: 'soon', act: 'tutorialSoon', screen: 'ホームの「もうすぐムダになる食材」→レシピ検索', op: 'カードを囲む→「おわり」→「この食材でレシピを探す」',
        text: '期限が近い食材はホームにまとめて出て、そこからレシピも探せます。' }
    ]
  },
  {
    id: 'openfreeze', chapter: '開封・冷凍',
    card: { title: '開封・冷凍', sub: '目安から期限を決める' },
    sample: 'standard',
    steps: [
      { id: 'open', act: 'openItem', screen: 'チーズの詳細', op: '「開封した」→開封後の期限を囲む→「開封した」→今の期限を囲む',
        text: '開封すると、目安の期限が入ります。日付は自分で変えられ、目安はネットでも調べられます。',
        say: 'かいふうすると、目安の期限が入ります。日付は自分で変えられ、目安はネットでも調べられます。' },
      { id: 'freeze', act: 'freezeItem', screen: 'にんじんの詳細', op: '「冷凍した」→「冷凍する」→お知らせと今の期限を囲む',
        text: '冷凍すると期限がのび、変わった日付はお知らせで確かめられます。',
        say: 'れいとうすると期限がのび、変わった日付はお知らせで確かめられます。' }
    ]
  },
  {
    id: 'waste', chapter: '捨てる前の確認と警告',
    card: { title: '捨てる前の確認と警告', sub: 'ムダに気づける' },
    sample: 'pinch',
    steps: [
      { id: 'intro', act: 'wasteIntro', screen: '全画面の演出→ホームの赤い警告', op: '演出を見せる→警告帯を囲む',
        text: '捨てた金額が多いと、開いたときに大きく知らせ、警告も赤くなります。' },
      { id: 'confirm', act: 'wasteConfirm', screen: '捨てる確認シート', op: 'ゴミ箱→失う金額を囲む→理由→「それでも捨てる」',
        text: '捨てる前には、失う金額と記録の変化を確かめられます。' }
    ]
  },
  {
    id: 'pet', chapter: '育成キャラ',
    card: { title: '育成キャラ', sub: '使い切るほど育つパートナー' },
    sample: 'pinch',
    steps: [
      { id: 'dying', act: 'petDying', screen: '育成画面（瀕死）', op: '体力と状態を囲む',
        text: '捨てたり期限切れを放っておくと、体力が減って瀕死になってしまいます。',
        say: '捨てたり期限切れをほうっておくと、体力が減って、ひんしになってしまいます。' },
      { id: 'feed', act: 'petFeed', screen: '育成画面のごはんのストック', op: 'ごはんを続けてあげる',
        text: '使い切った食材をごはんにあげると、元気を取り戻します。' }
    ]
  },
  {
    id: 'gacha', chapter: 'ガチャとキャラ図鑑',
    card: { title: 'ガチャとキャラ図鑑', sub: '全30種類のキャラを集める' },
    sample: 'gacha99',
    steps: [
      { id: 'draw', act: 'gachaDraw', screen: 'ガチャの画面と演出', op: '「1回引く」を2回',
        text: 'パートナーが育つとチケットがもらえて、ガチャを引けます。レア度で演出が変わります。',
        say: 'パートナーが育つとチケットがもらえて、ガチャを引けます。レアどで演出が変わります。' },
      { id: 'dex', act: 'gachaDex', screen: '記録・図鑑のキャラ図鑑（コンプリート）', op: '図鑑をスクロール',
        text: '出会ったキャラは、図鑑に登録されます。',
        sampleBefore: 'complete' }
    ]
  },
  {
    id: 'lookup', chapter: '調べる',
    card: { title: '調べる', sub: '切り方や日持ちをすぐ検索' },
    sample: 'standard',
    steps: [
      { id: 'lookup', act: 'lookup', screen: '調べる', op: '食材を選ぶ→「切り方」→検索ボタンと目安を囲む',
        text: '食材と調べたいことを選ぶだけで、切り方や日持ちを検索できます。' }
    ]
  },
  {
    id: 'shopping', chapter: '買い物リスト',
    card: { title: '買い物リスト', sub: '買ったらそのまま登録' },
    sample: 'standard',
    steps: [
      { id: 'shopping', act: 'shopping', screen: '買い物リスト', op: '「ツナ缶」を追加→買ったものの「冷蔵庫に登録」を囲む',
        text: '買うものを書いておき、買ったらチェック。そのまま冷蔵庫に登録できます。' }
    ]
  },
  {
    id: 'record', chapter: '記録',
    card: { title: '記録', sub: '月ごとのふりかえり' },
    sample: 'standard',
    steps: [
      { id: 'record', act: 'record', screen: '記録・図鑑のふりかえり', op: '捨てた金額を囲む→推移のグラフ→捨てた理由',
        text: '月ごとに、捨てた金額や理由をふりかえって、次の買い物に生かせます。' }
    ]
  },
  {
    id: 'rules', chapter: 'ルールブック',
    card: { title: 'ルールブック', sub: '決まりをいつでも確認' },
    sample: 'standard',
    steps: [
      { id: 'rules', act: 'rules', screen: 'ルールブック', op: 'ホームの「？」→章を開く',
        text: '期限やポイントの細かい決まりは、ルールブックでいつでも確かめられます。' }
    ]
  },
  {
    id: 'ending', type: 'ending',
    card: { title: '冷蔵庫の中身', sub: '食材を、ムダなくおいしく' },
    steps: [
      { id: 'end', act: 'none', screen: 'まとめの一言と公開URL→クレジット', op: 'なし',
        text: 'ムダなく、おいしく。冷蔵庫の中身を、ぜひ使ってみてください。' }
    ]
  }
];

// 字幕を区切る：句読点のあとで区切り、maxChars を超えないようにまとめる
export function splitCaption(text, maxChars = TIMING.captionMax) {
  const pieces = text.match(/[^、。！？]+[、。！？]?/g) || [text];
  const chunks = [];
  let current = '';
  for (const piece of pieces) {
    // 「。」で終わった文のあとは、短くても必ず区切る
    if (current && /[。！？]$/.test(current)) {
      chunks.push(current);
      current = '';
    }
    if ((current + piece).length <= maxChars) {
      current += piece;
      continue;
    }
    if (current) chunks.push(current);
    // 1つの区切りが長すぎるときは、文字数で割る
    let rest = piece;
    while (rest.length > maxChars) {
      chunks.push(rest.slice(0, maxChars));
      rest = rest.slice(maxChars);
    }
    current = rest;
  }
  if (current) chunks.push(current);
  return chunks.map(c => c.replace(/[、。]$/, ''));   // 字幕の最後の「、」「。」は消す
}
