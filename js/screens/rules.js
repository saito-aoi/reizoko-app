// =============================================
// rules.js（画面）
// ルールブック（#rules、章を開くときは #rules/章の key）
//   アプリのルールを1ページにまとめる。章はタップで開く折りたたみ
//   数値（日数・金額・ポイント・排出率など）は、すべて constants.js と foodMaster.js から読みこんで表示する
//   （数値を変えたときに、説明とずれないようにするため）
//   開き方：ホーム右上の「？」、育成画面・記録タブの「？」、各画面の「？」（その章が開く）
// =============================================

// ルールブックから戻る先（開いた画面）
let rulesReturnHash = '#home';

// 章の一覧（key：「？」ボタンの data-chapter に使う）
const RULE_CHAPTERS = [
  { key: 'basics', title: '使い方の基本',     render: () => renderRulesBasics() },
  { key: 'expiry', title: '期限の決まり方',   render: () => renderRulesExpiry() },
  { key: 'colors', title: '色とラベルの意味', render: () => renderRulesColors() },
  { key: 'waste',  title: '廃棄の警告',       render: () => renderRulesWaste() },
  { key: 'pet',    title: '育成キャラ',       render: () => renderRulesPet() },
  { key: 'gacha',  title: 'ガチャ',           render: () => renderRulesGacha() },
  { key: 'data',   title: 'データの保存',     render: () => renderRulesData() }
];

// ルールブックの画面（openKey：最初から開いておく章）
function renderRules(openKey) {
  return `
    <header class="detail-header">
      <button class="back-button" data-action="rules-back" aria-label="戻る">${icon('chevron-left', 24)}</button>
      <h1>ルールブック</h1>
      <span></span>
    </header>
    <button class="outline-button wide with-icon tutorial-replay" data-action="tutorial-replay">${icon('circle-help', 18)}チュートリアルをもう一度見る</button>
    <p class="rules-lead">アプリのルールをまとめました。見たい章をタップすると開きます。</p>
    <div class="rules-list">
      ${RULE_CHAPTERS.map((chapter, i) => `
        <details class="card rule-chapter" id="rule-${chapter.key}" ${chapter.key === openKey ? 'open' : ''}>
          <summary><span class="rule-number">${i + 1}</span>${chapter.title}</summary>
          <div class="rule-body">${chapter.render()}</div>
        </details>`).join('')}
    </div>`;
}

// ---- 表の部品 ----

// 2列の表（rows：[[見出し, 中身], ...]）
function ruleTable(rows, head) {
  return `
    <table class="rule-table">
      ${head ? `<thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead>` : ''}
      <tbody>${rows.map(row => `<tr>${row.map((cell, i) => i === 0 ? `<th scope="row">${cell}</th>` : `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>`;
}

// 食材リストから、名前を指定して日数などを取り出す（例に使う）
function ruleFoods(names) {
  return names.map(name => FOOD_MASTER.find(food => food.name === name)).filter(Boolean);
}

// ---- 1. 使い方の基本 ----
function renderRulesBasics() {
  const milk = FOOD_MASTER.find(food => food.name === '牛乳');
  return `
    <ol class="rule-steps">
      <li><strong>登録</strong>：ホームの「＋登録」で食材を選ぶと、期限が自動で入ります。そのまま「冷蔵庫に登録」を押せば登録できます。</li>
      <li><strong>使い切った</strong>：食べ終わったら、一覧の ✓ か、詳細の「使い切った」。</li>
      <li><strong>捨てた</strong>：一覧の 🗑 か、詳細の「捨てた」。捨てる理由を選んでから「それでも捨てる」。</li>
    </ol>
    <ul class="rule-list">
      <li>保存場所・期限・数量・価格・メモを変えたいときは、登録の「詳しく入力（任意）」を開きます。</li>
      <li>価格を入れなかったときは、目安の値段を使います（例：${milk ? `${milk.name} ¥${formatPrice(milk.price)}` : ''}）。リストにない食材は、ジャンルごとの目安の値段です。</li>
      <li>リストにない食材は、名前を入れて「＋新しい食材として登録」を押し、ジャンルを選ぶだけで登録できます。</li>
      <li>「レシートで読み取る」では、写真から食材と価格をまとめて登録できます。写真は外に送らず、この端末の中だけで読み取ります（初回だけ、文字データのダウンロードにネット接続が必要です）。</li>
      <li>まちがえて押しても、下に出るお知らせの「元に戻す」で取り消せます。</li>
      <li>はじめて使うときは、操作しながら覚えるチュートリアル（${TUTORIAL_STEP_COUNT}ステップ）が出ます。右上の「スキップ」か Esc キーでいつでもやめられ、このページの一番上のボタンからもう一度見られます。とちゅうの「使い切る」「捨てる」は練習用の食材で試し、終わったら（スキップしたときも）練習の前の状態に戻ります。</li>
      <li>レシピ検索と「調べる」は、外のサイト（レシピサイト・Google）の検索結果を新しいタブで開きます。</li>
    </ul>
    ${ruleTable(CATEGORIES.map(c => [`${CATEGORY_EMOJI[c]} ${c}`, `¥${formatPrice(CATEGORY_PRICE[c])}`]), ['ジャンル', '目安の値段（リストにない食材）'])}`;
}

// ---- 2. 期限の決まり方 ----
function renderRulesExpiry() {
  const shelfExamples = ruleFoods(['もやし', '鶏もも', '牛乳', 'キャベツ', '卵']);
  const openedFoods = FOOD_MASTER.filter(food => food.openedShelfDays != null);
  return `
    <p>画面に出す期限は、いつも「今の期限」1つだけです（例：「12/14まで（あと17日）」）。今の期限は、次のように決まります。</p>
    <h3>パッケージの期限</h3>
    <ul class="rule-list">
      <li>登録したときの期限です。食材リストの食材は「買った日＋目安の日数」が自動で入ります。</li>
      <li>例：${shelfExamples.map(food => `${food.name} ${food.shelfDays}日`).join('・')}</li>
      <li>調味料など、目安の日数がない食材は「期限なし」で登録され、開封すると開封後の目安で期限が決まります。</li>
    </ul>
    <h3>開封したとき</h3>
    <ul class="rule-list">
      <li>「開封した」を押すと、開封した日と開封後の期限を選ぶ画面が出ます。最初は「今日」と「今日＋開封後の目安」が入っていて、日付や日数のボタンで変えられます。</li>
      <li>「開封後の期限」と「パッケージの期限」の<strong>早いほう</strong>が、今の期限になります。</li>
      <li>パッケージの期限のほうが早ければ、開封しても期限は変わりません。</li>
      <li>アプリの開封後の目安：${openedFoods.map(food => `${food.name} ${formatDuration(food.openedShelfDays)}`).join('・')}</li>
    </ul>
    <h3>冷凍したとき</h3>
    <ul class="rule-list">
      <li>「冷凍した」を押すと、冷凍した日と冷凍後の期限を選ぶ画面が出ます。最初は「今日」と「今日＋ジャンルごとの目安の日数」が入っていて、変えられます。</li>
      <li>冷凍後の期限が、今の期限になります。冷凍中は、開封後の期限は使いません。</li>
      <li>期限切れの食材は冷凍できません（今日までの食材は冷凍できます）。</li>
      <li>「冷凍をやめる」を押すと、冷凍する前の期限と保存場所に戻ります。</li>
    </ul>
    ${ruleTable(CATEGORIES.map(c => [c, FREEZE_EXTENSION_DAYS[c] == null ? '冷凍できません' : `冷凍した日＋${FREEZE_EXTENSION_DAYS[c]}日`]), ['ジャンル', '冷凍したときの期限（目安）'])}
    <p class="text-sub small">日付（パッケージの期限・開封日など）を直すときは、食材詳細の右上「…」→「編集」から。日数はどれも目安です。開封・冷凍の画面の小さな「ネットで調べる」から、その食材の日持ちを調べられます。パッケージの表示と、食材の状態を優先してください。</p>`;
}

// ---- 3. 色とラベルの意味 ----
function renderRulesColors() {
  return `
    ${ruleTable([
      ['<span class="days-label level-danger">赤</span>', '期限切れ、または今日まで'],
      ['<span class="days-label level-warning">オレンジ</span>', `あと1〜${SOON_DAYS}日`],
      ['<span class="days-label level-safe">緑</span>', `あと${SOON_DAYS + 1}日以上`]
    ], ['色', '意味'])}
    <ul class="rule-list">
      <li>ホームの「期限切れ」は、期限をすぎた食材の数です。「${SOON_DAYS}日以内」は、今日まで〜あと${SOON_DAYS}日の食材の数です（期限切れはふくみません）。押すと、その食材だけを一覧に出します。</li>
      <li><span class="label-opened">開封済</span> は開封した食材、<span class="label-frozen">❄️冷凍中</span> は冷凍している食材です。</li>
      <li>一覧の細いバーは、買った日（冷凍中は冷凍した日）から期限までのうち、どれだけ日がすぎたかです。</li>
      <li>「12/14まで（あと17日）」の「まで」は今の期限の日付、かっこの中は今日から数えた日数です。すぎていれば「2日すぎ」と出ます。</li>
    </ul>`;
}

// ---- 4. 廃棄の警告 ----
function renderRulesWaste() {
  const { milk, onigiri } = PRICE_REFERENCES;
  const danger = WASTE_WARNING.dangerAmount;
  return `
    <p>ホームの警告帯は、今月捨てた金額で3段階に変わります。</p>
    ${ruleTable([
      ['緑', '今月の廃棄 ¥0'],
      ['オレンジ', `¥1〜¥${formatPrice(danger - 1)}`],
      ['赤（ゆっくり脈打つ）', `¥${formatPrice(danger)}以上${WASTE_WARNING.dangerIfMoreThanLastMonth ? '、または先月より増えたとき' : ''}`]
    ], ['段階', '今月捨てた金額'])}
    <ul class="rule-list">
      <li>赤の日は、その日はじめてアプリを開いたときだけ、全画面の演出が流れます（タップでスキップ）。</li>
      <li>「このペースだと年間」は、今月の金額×12 です。${milk.name}（¥${formatPrice(milk.price)}）や${onigiri.name}（¥${formatPrice(onigiri.price)}）が何${milk.unit === onigiri.unit ? milk.unit : 'つ'}分かに置きかえて見せます。</li>
      <li>今月の廃棄のタイルのゴミ箱メーターは、¥${formatPrice(WASTE_METER_FULL_AMOUNT)}で満杯になります。</li>
      <li>「廃棄ゼロ ◯日連続」は、最後に捨てた日から今日までの日数です。</li>
      <li>価格を入れずに登録した食材は、目安の値段で計算します。</li>
    </ul>`;
}

// ---- 5. 育成キャラ ----
function renderRulesPet() {
  const g = PET_GROWTH_POINTS;
  const diffs = PET_DIFFICULTY_ORDER.map(key => PET_DIFFICULTIES[key]);
  const row = (label, fn) => [label, ...diffs.map(fn)];
  return `
    <h3>ごはんと成長</h3>
    <ul class="rule-list">
      <li>期限内（当日もふくむ）に「使い切った」食材が「ごはん」になります。育成画面でタップしてあげると +${g.beforeExpiry}pt。冷凍してから使い切った食材は、さらに +${g.frozenBonus}pt。</li>
      <li>期限切れのあとに使い切った食材は、ごはんになりません。</li>
      <li>成長は、ごはんの量（成長ポイント）だけで決まります：${PET_STAGES.map(s => `${s.label}（${s.min}pt）`).join(' → ')}。食べた食材の種類では姿は変わりません。</li>
    </ul>
    <h3>体力</h3>
    <ul class="rule-list">
      <li>体力は0〜${PET_MAX_HP}。${PET_MOODS.map(m => `${m.label}（${m.min}〜）`).join('・')}で表情が変わります。</li>
      <li><strong>いたんだごはん</strong>：「捨てた」食材は自動で食べてしまい、体力が減ります。値段が高いほど多く減り、¥${formatPrice(PET_WASTE_DAMAGE_FULL_PRICE)}以上で最大です。捨てた理由を記録すると ${PET_REASON_RELIEF} 軽くなります。</li>
      <li>日付が変わると、ごはんをあげなかった日・冷蔵庫に期限切れの食材が残っていた日は体力が減り、廃棄ゼロの日は少し増えます。</li>
    </ul>
    <h3>瀕死と旅立ち</h3>
    <ul class="rule-list">
      <li>体力が難易度の境目以下になると<strong>瀕死</strong>です。決まった数のごはんをあげると復活します。</li>
      <li>瀕死のまま決まった日数がたつか、瀕死の間に食材を捨てると<strong>旅立ち</strong>ます。思い出アルバムに残り、図鑑から次のパートナーを選びます（図鑑の登録は消えません）。</li>
      <li>パートナーはいつでも変えられます（瀕死の間はのぞく）。成長ポイント・体力はキャラごとに残ります。</li>
    </ul>
    <h3>難易度</h3>
    ${ruleTable([
      row('捨てたときに減る体力', d => `${d.wasteDamageMin}〜${d.wasteDamageMax}`),
      row('ごはんで増える体力', d => `+${d.feedHp}`),
      row('廃棄ゼロの日', d => `+${d.zeroWasteDayHp}`),
      row('期限切れ（1品・1日）', d => d.expiredPerItemPerDay > 0 ? `−${d.expiredPerItemPerDay}` : 'なし'),
      row('ごはんなしの日', d => d.noFeedDayPenalty > 0 ? `−${d.noFeedDayPenalty}` : 'なし'),
      row('瀕死になる体力', d => `${d.dyingHp}以下`),
      row('復活に必要なごはん', d => `${d.reviveCount}品（体力${d.reviveHp}で復活）`),
      row('旅立つまで', d => `瀕死のまま${d.departDays}日`)
    ], ['', ...diffs.map(d => d.label)])}
    <p class="text-sub small">最初は「${PET_DIFFICULTIES[PET_DEFAULT_DIFFICULTY].label}」です。育成画面で変えられます（思い出アルバムに記録されます）。</p>`;
}

// ---- 6. ガチャ ----
function renderRulesGacha() {
  const r = GACHA_TICKET_RULES;
  const stageNames = PET_STAGES.filter(s => r.stageTickets[s.key]).map(s => `「${s.label}」`).join('・');
  return `
    <h3>チケットのもらい方</h3>
    <ul class="rule-list">
      <li>はじめて使うときに ${r.welcome}枚プレゼント（最初のパートナーを決めるため）。</li>
      <li>チュートリアルのパートナーを決めるところでチケットが0枚のときは、1回だけ ${r.tutorial}枚（はじめてのチケットが残っていれば、それを使います）。</li>
      <li>パートナーが${stageNames}になったときに1枚ずつ。</li>
      <li>おとなになったあとも、成長ポイント${r.afterOtonaEvery}ごとに1枚。</li>
      <li>このほかは、チケットはパートナーの成長でだけもらえます。お金や課金はありません。捨ててもチケットは減りません。</li>
    </ul>
    <h3>出てくるキャラの割合</h3>
    ${ruleTable(GACHA_RARITIES.map(rarity => {
      const count = CHARACTERS.filter(c => c.rarity === rarity.key).length;
      return [renderRarityBadge(rarity.key), `${rarity.rate}%`, `${count}種類（1種類あたり約${(rarity.rate / count).toFixed(1)}%）`];
    }), ['レア度', '割合', 'キャラの数'])}
    <h3>かけら</h3>
    <ul class="rule-list">
      <li>すでに持っているキャラが出たら、かけらを${GACHA_SHARDS_PER_DUPLICATE}個もらえます。</li>
      <li>かけら${GACHA_SHARDS_FOR_EXCHANGE}個で、まだ持っていない好きなキャラ1体と交換できます（図鑑・ガチャの画面の「交換する」）。</li>
    </ul>`;
}

// ---- 7. データの保存 ----
function renderRulesData() {
  return `
    <ul class="rule-list">
      <li>データ（食材・記録・パートナー・図鑑など）は、<strong>このブラウザの中</strong>だけに保存されます。どこかのサーバーに送ることはありません。</li>
      <li>次のようなときは、データが見えなくなったり、消えたりします。
        <ul>
          <li>ブラウザの設定で「閲覧履歴」「Cookie とサイトのデータ」を消したとき</li>
          <li>プライベートモード（シークレットウィンドウ）で使ったとき（閉じると消えます）</li>
          <li>別のブラウザ・別のスマホやパソコンで開いたとき（データは引きつがれません）</li>
          <li>別の場所で開いたとき（パソコンのファイルをダブルクリックで開いたものと、公開したページは別あつかいです）</li>
        </ul>
      </li>
      <li>「サンプルデータを入れる」を使うと、今のデータはブラウザの中にバックアップしてから置きかえます（アプリの画面からは見えなくなります）。</li>
    </ul>`;
}

// ---- ボタンの動き ----

// ルールブックを開く（data-chapter があれば、その章を開いてそこまでスクロール）
ACTIONS['open-rules'] = data => {
  closeSheet();
  if (!location.hash.startsWith('#rules')) rulesReturnHash = location.hash || '#home';
  navigate(data.chapter ? `#rules/${data.chapter}` : '#rules');
  scrollToRuleChapter();   // すでにルールブックを開いていたとき（画面が切りかわらないとき）用
};

// URL が #rules/章 なら、その章までスクロールする（画面を描いたあとに app.js からも呼ぶ）
function scrollToRuleChapter() {
  const [screen, key] = location.hash.replace('#', '').split('/');
  if (screen !== 'rules' || !key) return;
  const chapter = document.getElementById('rule-' + key);
  if (chapter) chapter.scrollIntoView({ block: 'start' });
}

ACTIONS['rules-back'] = () => navigate(rulesReturnHash);
