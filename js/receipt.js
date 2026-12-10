// =============================================
// receipt.js
// レシート読み取り（Phase 9）：文字認識と、読み取った文字から食材の行を作る処理
//   画面（登録シートの「レシートで読み取る」）は register.js
//
// 流れ
//   1. 写真を少し小さくして、Tesseract.js（日本語）でブラウザの中で文字を読む
//   2. 各行を normalize('NFKC') でそろえる（半角カナ → 全角カナ など）
//   3. 行末の金額を取り出す
//   4. 固定リストの名前・別名と照合する
//      ・合計・小計・税・レジ袋などの行 → 食材ではないとして、チェックを外す
//      ・照合できない行 → その他📦・「要確認」を付けて、チェックしておく
// =============================================

// ---- 1. 文字認識 ----

// Tesseract.js を読み込む（「レシートで読み取る」を初めて使うときだけ読み込む）
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = RECEIPT_OCR.scriptUrl;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('文字認識のプログラムを読み込めませんでした'));
    };
    document.head.appendChild(script);
  });
}

// 写真を、長いほうの辺が maxImageSize 以下になるように縮める（読むのを速くするため）
//   縮められないとき（古いブラウザなど）は、そのまま使う
async function shrinkImage(file) {
  if (!window.createImageBitmap) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, RECEIPT_OCR.maxImageSize / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } catch (e) {
    return file;
  }
}

// 進み具合の段階（Tesseract.js の status）→ 画面に出す言葉と、全体のうちの範囲（0〜1）
const OCR_STAGES = {
  'loading tesseract core':       { label: '準備しています',                   from: 0,    to: 0.1 },
  'initializing tesseract':       { label: '準備しています',                   from: 0.1,  to: 0.15 },
  'loading language traineddata': { label: '日本語データを読み込んでいます',   from: 0.15, to: 0.5 },
  'initializing api':             { label: '準備しています',                   from: 0.5,  to: 0.55 },
  'recognizing text':             { label: '文字を読み取っています',           from: 0.55, to: 1 }
};

// 写真の文字を読む。onProgress({ label, ratio }) で進み具合を知らせる
//   戻り値：読み取った文字（改行区切り）
async function recognizeReceiptImage(file, onProgress) {
  await loadTesseract();
  const image = await shrinkImage(file);
  const worker = await Tesseract.createWorker(RECEIPT_OCR.language, 1, {
    logger: message => {
      const stage = OCR_STAGES[message.status];
      if (stage) onProgress({ label: stage.label, ratio: stage.from + (stage.to - stage.from) * (message.progress || 0) });
    }
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}

// ---- 2〜4. 読み取った文字から、食材の行を作る ----

// 1行を照合しやすくそろえる（NFKC で全角・半角をそろえ、余分な空白をまとめる）
function normalizeReceiptLine(line) {
  return String(line || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
}

// 行末の金額を取り出す。戻り値：{ price, rest（金額より前の文字） }。金額がなければ null
//   「¥198」「\198」（¥ が \ と読まれる）「1,280円」「198※」「198軽」などに対応
function extractPrice(line) {
  const match = line.match(/^(.*?)[\s¥\\]*(\d{1,3}(?:[,.]\d{3})+|\d+)\s*円?\s*(?:[*※軽外内]|\(軽\))?\s*$/);
  if (!match) return null;
  const price = Number(match[2].replace(/[,.]/g, ''));
  if (!(price > 0) || price > RECEIPT_MAX_PRICE) return null;
  return { price, rest: match[1] };
}

// 金額より前の文字から、食材名の部分を取り出す
//   先頭の商品番号や記号を消す。日本語の文字のあいだの空白（「ギュ ウニ ュ ウ」）は詰める
function cleanItemName(text) {
  return text
    .replace(/^[\s\d*※#・.:\-]+/, '')
    .replace(/[\s¥\\*※]+$/, '')
    .replace(/(?<=[^\x00-\x7F])\s+(?=[^\x00-\x7F])/g, '')
    .trim();
}

// 食材名らしい文字（かな・漢字・英字）が入っているか（日付や数字だけの行を除くため）
function hasNameCharacters(text) {
  return /[A-Za-z぀-ヿ一-鿿]/.test(text);
}

// 日付や時刻の行か（「2026年12月04日 18:32」の「32」を金額と読まないため）
function isDateOrTimeLine(line) {
  return /\d{2,4}\s*[年/.\-]\s*\d{1,2}\s*[月/.\-]\s*\d{1,2}/.test(line)   // 2026年12月04日・2026/12/04
    || /\d{1,2}\s*[:：]\s*\d{2}\s*$/.test(line);                         // 行末が 18:32
}

// 食材ではない行（合計・小計・税・レジ袋など）か
function isExcludedReceiptLine(text) {
  const compact = text.replace(/\s/g, '').toUpperCase();
  return RECEIPT_EXCLUDE_WORDS.some(word => compact.includes(word.toUpperCase()));
}

// 文字の中に含まれる、固定リストの食材を探す（名前か別名。一番長く一致したものを選ぶ）
//   例：「トマトケチャップ」はトマトではなくケチャップ
function matchReceiptFood(text) {
  const target = normalizeForMatch(text);
  if (!target) return null;
  let best = null;
  let bestLength = 0;
  FOOD_MASTER.forEach(food => {
    [food.name, ...food.aliases].forEach(word => {
      const key = normalizeForMatch(word);
      if (key && target.includes(key) && key.length > bestLength) {
        best = food;
        bestLength = key.length;
      }
    });
  });
  return best;
}

// 1行分の確認用データを作る（食材名を直したときにも使う）
//   food：照合できた固定リストの食材（なければ null → その他📦・要確認）
function describeReceiptRow(row) {
  const food = row.food;
  const shelfDays = food ? food.shelfDays : RECEIPT_DEFAULT_SHELF_DAYS;
  return {
    emoji: food ? food.emoji : CATEGORY_EMOJI['その他'],
    category: food ? food.category : 'その他',
    storage: food ? food.storage : 'fridge',
    expiresAt: shelfDays != null ? addDays(today(), shelfDays) : null,  // パッケージの日付で管理する食材は期限なし
    openedShelfDays: food ? food.openedShelfDays : null
  };
}

// 読み取った文字全体から、確認画面の行を作る
//   金額のある行だけを並べる（店名・日付など金額のない行は出さない）
function parseReceiptText(text) {
  const rows = [];
  String(text || '').split(/\r?\n/).forEach(rawLine => {
    const line = normalizeReceiptLine(rawLine);
    if (!line || isDateOrTimeLine(line)) return;
    const found = extractPrice(line);
    if (!found) return;
    const excluded = isExcludedReceiptLine(line);
    const cleaned = cleanItemName(found.rest);
    if (!excluded && !hasNameCharacters(cleaned)) return;     // 日付・番号だけの行
    const food = excluded ? null : matchReceiptFood(cleaned);
    rows.push({
      id: 'r' + rows.length,
      raw: line,                                     // 読み取った文字（そろえたあと）
      name: excluded ? cleaned || line : (food ? food.name : cleaned),
      food: food,
      price: found.price,
      excluded: excluded,                            // 合計・レジ袋など（食材ではない）
      needsCheck: !excluded && !food,                // 固定リストにない（要確認）
      checked: !excluded                             // 食材ではない行はチェックを外しておく
    });
  });
  return rows;
}

// 確認画面の行を、冷蔵庫に追加する食材のデータにする
function receiptRowToItem(row) {
  const info = describeReceiptRow(row);
  return {
    name: row.name.trim(),
    emoji: info.emoji,
    category: info.category,
    storage: info.storage,
    quantity: 1,
    price: row.price > 0 ? row.price : getSuggestedPrice(row.name, info.category),   // 読み取れなかったときは目安の値段
    expiresAt: info.expiresAt,
    openedAt: null,
    openedShelfDays: info.openedShelfDays,
    memo: ''
  };
}
