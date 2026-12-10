// =============================================
// register.js
// 食材登録（下から出るシート）
//   基本の流れは「食材を選ぶ → 期限が自動で入る → 追加」の2タップ
//   保存場所・期限の変更・数量・価格・メモは「詳しく入力（任意）」の折りたたみの中にしまう
//   価格を入れなかったときは、食材リストの目安の値段（リストにない食材はジャンルの目安）を使う
// =============================================

// 期限のボタン（「詳しく入力」の中）
const EXPIRY_PRESETS = [
  { label: '+3日', days: 3 },
  { label: '+1週間', days: 7 },
  { label: '+2週間', days: 14 }
];

// リストにない食材の期限の初期値（日数）
const CUSTOM_FOOD_SHELF_DAYS = 7;

// 登録フォームの今の状態
let registerForm = null;

// まっさらな登録フォーム
function newRegisterForm() {
  return {
    mode: 'icon',             // 'icon'（アイコンで選ぶ）／'receipt'（レシートで読み取る）
    name: '',
    food: null,               // 食材リストから選んだ食材（リストにない名前なら null）
    custom: false,            // 「新しい食材として登録」を選んでいるか
    category: null,           // 新しい食材のときに選ぶジャンル
    storage: 'fridge',
    expiresAt: addDays(today(), CUSTOM_FOOD_SHELF_DAYS),
    customDate: false,        // 「日付指定」を選んでいるか
    openedDays: '',           // 開封後の日数（リストにない食材だけ「詳しく入力」で入れる。空なら開封による変化なし）
    quantity: 1,
    price: '',                // 空なら目安の値段を使う
    memo: '',
    detailsOpen: false,       // 「詳しく入力」を開いているか
    error: '',
    receipt: newReceiptState()  // 「レシートで読み取る」の状態
  };
}

// 「レシートで読み取る」のまっさらな状態
//   status：'idle'（写真を選ぶ前）／'reading'（読み取り中）／'done'（確認画面）／'error'（失敗）
function newReceiptState() {
  return { status: 'idle', label: '', ratio: 0, rows: [], error: '', job: 0 };
}

// 登録シートを開く
//   options.name：最初から入れておく食材名（買い物リストから開いたとき）
//   options.shoppingId：登録できたら買い物リストから消す項目のID
function openRegisterSheet(options = {}) {
  registerForm = newRegisterForm();
  registerForm.shoppingId = options.shoppingId || null;
  if (options.name) {
    const food = findFoodByNameOrAlias(options.name);
    if (food) {
      selectFood(food);              // 食材リストの食材ならアイコンと期限も自動で入れる
    } else {
      startCustomFood(options.name); // リストにない食材なら、ジャンルを選ぶだけの入力にする
    }
  }
  openSheet(renderRegisterSheet());
}

// 登録シートを描き直す（focusName：食材名の入力欄にカーソルを戻すか）
function rerenderRegister(focusName) {
  setSheetContent(renderRegisterSheet());
  if (focusName) {
    const input = document.getElementById('register-name');
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
}

// 食材リストの食材を選んだとき：絵文字・ジャンル・保存場所・期限・開封後の日数を自動で入れる
//   期限の目安がない食材（調味料など）は、期限なしで登録する（開封すると開封後の日数で期限が決まる）
function selectFood(food) {
  const form = registerForm;
  form.food = food;
  form.custom = false;
  form.name = food.name;
  form.category = food.category;
  form.storage = food.storage;
  form.expiresAt = food.shelfDays != null ? addDays(today(), food.shelfDays) : null;
  form.customDate = food.shelfDays != null && !EXPIRY_PRESETS.some(preset => preset.days === food.shelfDays);
  form.openedDays = food.openedShelfDays ?? '';
  form.error = '';
}

// 「新しい食材として登録」：リストにない食材。ジャンルを選ぶだけで追加できる（期限などは初期値）
function startCustomFood(name) {
  const blank = newRegisterForm();
  Object.assign(registerForm, {
    name: name,
    food: null,
    custom: true,
    category: null,
    storage: blank.storage,
    expiresAt: blank.expiresAt,
    customDate: false,
    openedDays: '',
    error: ''
  });
}

// 入力した名前が、食材リストの食材名と完全に一致しないか（「＋新しい食材として登録」を出すか）
function isNewFoodName(name) {
  return name.trim() !== '' && !findFoodByName(name);
}

// ---- 表示 ----

// 登録シート全体
function renderRegisterSheet() {
  const form = registerForm;
  return `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>食材を登録</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    ${renderTutorialSheetHint()}
    <div class="segmented">
      <button class="segment ${form.mode === 'icon' ? 'active' : ''}" data-action="register-mode" data-value="icon">${icon('layout-grid', 18)}アイコンで選ぶ</button>
      <button class="segment ${form.mode === 'receipt' ? 'active' : ''}" data-action="register-mode" data-value="receipt">${icon('receipt', 18)}レシートで読み取る</button>
    </div>
    ${form.mode === 'receipt' ? renderReceiptForm() : renderIconForm()}`;
}

// ---- レシートで読み取る（Phase 9。読み取りの処理は receipt.js） ----

// 「レシートで読み取る」の画面（状態ごとに出しわける）
function renderReceiptForm() {
  const receipt = registerForm.receipt;
  if (receipt.status === 'reading') return renderReceiptReading();
  if (receipt.status === 'done') return renderReceiptConfirm();
  return `
    ${receipt.status === 'error' ? `<div class="receipt-error" role="alert">${escapeHtml(receipt.error)}</div>` : ''}
    <div class="receipt-intro">
      <div class="receipt-intro-icon">${icon('receipt', 28)}</div>
      <p>レシートを撮ると、食材と価格を読み取ります。<br>読み取ったあとで、名前を直したり、外したりできます。</p>
    </div>
    ${renderReceiptPickers()}
    <p class="hint-text with-help">初回だけネット接続が必要です。写真は外に送りません ${renderHelpButton('basics', 'レシート読み取りについて')}</p>`;
}

// 写真を選ぶボタン（スマホでは「カメラで撮る」でカメラが開く）
function renderReceiptPickers() {
  return `
    <div class="receipt-pickers">
      <label class="primary-button with-icon receipt-pick">
        ${icon('receipt', 18)}カメラで撮る
        <input class="visually-hidden" type="file" accept="image/*" capture="environment" data-change="receipt-file">
      </label>
      <label class="outline-button with-icon receipt-pick">
        ${icon('layout-grid', 18)}写真を選ぶ
        <input class="visually-hidden" type="file" accept="image/*" data-change="receipt-file">
      </label>
    </div>`;
}

// 読み取り中（進み具合を表示）
function renderReceiptReading() {
  const receipt = registerForm.receipt;
  const percent = Math.round(receipt.ratio * 100);
  return `
    <div class="receipt-reading" role="status" aria-live="polite">
      <div class="receipt-reading-label" id="receipt-progress-label">${escapeHtml(receipt.label || '準備しています')}… ${percent}%</div>
      <div class="receipt-progress"><div class="receipt-progress-fill" id="receipt-progress-fill" style="width:${percent}%"></div></div>
      <p class="hint-text">初回は日本語データのダウンロードに少し時間がかかります。</p>
    </div>`;
}

// 確認画面：チェック・絵文字・食材名（タップで修正）・「読み取った文字 → 食材名・期限」・価格
function renderReceiptConfirm() {
  const rows = registerForm.receipt.rows;
  const count = rows.filter(row => row.checked).length;
  if (rows.length === 0) {
    return `
      <div class="receipt-error" role="alert">食材の行が見つかりませんでした。明るい場所で、レシートをまっすぐ撮り直してください。</div>
      ${renderReceiptPickers()}`;
  }
  return `
    <div class="field-label">読み取った行 <span class="text-sub">名前をタップすると直せます</span></div>
    <div class="receipt-list">${rows.map(renderReceiptRow).join('')}</div>
    ${registerForm.error ? `<div class="form-error">${escapeHtml(registerForm.error)}</div>` : ''}
    <button class="primary-button wide" data-action="receipt-submit" ${count === 0 ? 'disabled' : ''}>${count}件を冷蔵庫に登録</button>
    <button class="link-button receipt-retry" data-action="receipt-retry">別のレシートを読み取る</button>`;
}

// 確認画面の1行分
function renderReceiptRow(row) {
  const info = describeReceiptRow(row);
  const expiry = info.expiresAt ? `期限 ${formatShortDate(info.expiresAt)}` : '期限はパッケージの日付で';
  const result = row.excluded ? '食材ではない行' : `${escapeHtml(row.name)}・${expiry}`;
  return `
    <div class="receipt-row ${row.checked ? '' : 'off'}">
      <button class="check-button ${row.checked ? 'checked' : ''}" data-action="receipt-toggle" data-id="${row.id}"
              role="checkbox" aria-checked="${row.checked}" aria-label="${escapeHtml(row.name)}を追加する">${row.checked ? icon('check', 16) : ''}</button>
      <span class="receipt-emoji" aria-hidden="true">${row.excluded ? '🧾' : info.emoji}</span>
      <div class="receipt-body">
        <input class="receipt-name" value="${escapeHtml(row.name)}" aria-label="食材名"
               data-change="receipt-name" data-id="${row.id}">
        <div class="receipt-raw">「${escapeHtml(row.raw)}」→ ${result}</div>
        ${row.needsCheck ? '<span class="receipt-badge">要確認</span>' : ''}
      </div>
      <label class="receipt-price">
        <input type="number" min="0" inputmode="numeric" value="${row.price}" aria-label="${escapeHtml(row.name)}の価格"
               data-input="receipt-price" data-id="${row.id}"><span>円</span>
      </label>
    </div>`;
}

// 写真を選んだら読み取る。読み取り中にシートを閉じた・切り替えたときは、結果を捨てる
async function readReceiptFile(file) {
  const form = registerForm;
  const receipt = form.receipt;
  receipt.job += 1;
  const job = receipt.job;
  Object.assign(receipt, { status: 'reading', label: '準備しています', ratio: 0, rows: [], error: '' });
  form.error = '';
  rerenderRegister(false);
  const stillHere = () => registerForm === form && form.receipt.job === job && form.mode === 'receipt';

  try {
    const text = await recognizeReceiptImage(file, progress => {
      if (!stillHere()) return;
      receipt.label = progress.label;
      receipt.ratio = progress.ratio;
      updateReceiptProgress();
    });
    if (!stillHere()) return;
    receipt.rows = parseReceiptText(text);
    receipt.status = 'done';
  } catch (e) {
    if (!stillHere()) return;
    console.error('レシートを読み取れませんでした', e);
    receipt.status = 'error';
    receipt.error = 'レシートを読み取れませんでした。ネットにつながっているか確かめて、もう一度試してください。';
  }
  if (!document.getElementById('sheet-backdrop').hidden) rerenderRegister(false);
}

// 進み具合だけを書きかえる（シート全体を描き直すと、ちらつくため）
function updateReceiptProgress() {
  const receipt = registerForm.receipt;
  const percent = Math.round(receipt.ratio * 100);
  const label = document.getElementById('receipt-progress-label');
  const fill = document.getElementById('receipt-progress-fill');
  if (label) label.textContent = `${receipt.label}… ${percent}%`;
  if (fill) fill.style.width = percent + '%';
}

// 確認画面のチェックした行を、冷蔵庫に登録する
function submitReceiptRows() {
  const form = registerForm;
  const rows = form.receipt.rows.filter(row => row.checked);
  if (rows.some(row => !row.name.trim())) {
    form.error = '食材名が空の行があります';
    rerenderRegister(false);
    return;
  }
  if (rows.some(row => !(row.price >= 0))) {
    form.error = '価格は0以上にしてください';
    rerenderRegister(false);
    return;
  }
  const added = rows.map(row => addItem(receiptRowToItem(row)));
  if (added.length > 0) tutorialNotify('item-added', added[0].id);   // チュートリアル中なら次のステップへ（tutorial.js）
  closeSheet();
  renderApp();
  showToast(`${rows.length}件を冷蔵庫に登録しました`);
}

// 確認画面の行を ID で探す
function findReceiptRow(id) {
  return registerForm.receipt.rows.find(row => row.id === id);
}

// 「アイコンで選ぶ」のフォーム
//   食材を選ぶ（または「＋新しい食材として登録」を押す）と、上に「選んだ食材・期限・追加ボタン」が出る
function renderIconForm() {
  const form = registerForm;
  return `
    <input class="text-input" id="register-name" data-input="register-name"
           placeholder="食材名を入力（リストにない食材もOK）" value="${escapeHtml(form.name)}">
    ${form.food || form.custom ? renderSelectedFood() : ''}
    ${form.custom ? '' : renderFoodChoices()}`;
}

// 食材リストから選ぶ：「＋新しい食材として登録」とアイコンのグリッド
function renderFoodChoices() {
  const form = registerForm;
  const newFoodButton = isNewFoodName(form.name) ? `
    <button class="new-food-button" data-action="register-new-food">
      <span class="new-food-plus">${icon('plus', 18)}</span>
      <span>「${escapeHtml(form.name.trim())}」を新しい食材として登録</span>
    </button>` : '';
  return `${newFoodButton}${renderFoodGrid()}`;
}

// 選んだ食材：絵文字・名前・今の期限と「冷蔵庫に登録」。リストにない食材はジャンルを選ぶ
function renderSelectedFood() {
  const form = registerForm;
  const category = form.food ? form.food.category : form.category;
  const emoji = form.food ? form.food.emoji : (category ? CATEGORY_EMOJI[category] : '❔');
  const expiry = form.expiresAt
    ? getExpiryText({ expiresAt: form.expiresAt })
    : '期限なし（開封すると開封後の目安で決まります）';
  return `
    <section class="selected-food">
      <div class="selected-food-head">
        <span class="selected-food-emoji" aria-hidden="true">${emoji}</span>
        <div class="selected-food-body">
          <div class="selected-food-name">${escapeHtml(form.name.trim()) || '（食材名を入れてください）'}</div>
          <div class="selected-food-expiry">期限 ${expiry}</div>
        </div>
        ${form.custom ? `<button class="link-button" data-action="register-back-to-list">リストから選ぶ</button>` : ''}
      </div>
      ${form.custom ? `
        <div class="field-label">ジャンルを選んでください</div>
        <div class="chip-row wrap">
          ${CATEGORIES.map(c => `
            <button class="chip ${form.category === c ? 'active' : ''}" data-action="register-category" data-value="${c}">${CATEGORY_EMOJI[c]} ${c}</button>`).join('')}
        </div>` : ''}
      ${form.error ? `<div class="form-error">${form.error}</div>` : ''}
      <button class="primary-button wide" data-action="register-submit" ${form.custom && !form.category ? 'disabled' : ''}>冷蔵庫に登録</button>
      <button class="details-toggle" data-action="register-toggle-details" aria-expanded="${form.detailsOpen}">
        ${icon('chevron-right', 16)}詳しく入力（任意）<span class="text-sub small">保存場所・期限・数量・価格・メモ</span>
      </button>
      ${form.detailsOpen ? renderRegisterDetails() : ''}
    </section>`;
}

// 「詳しく入力（任意）」の中身：保存場所・期限の変更・数量・価格・（リストにない食材は）開封後の日数・メモ
function renderRegisterDetails() {
  const form = registerForm;
  const category = form.food ? form.food.category : form.category;
  const suggested = getSuggestedPrice(form.name, category || 'その他');
  return `
    <div class="register-details">
      <div class="field-label">保存場所</div>
      <div class="segmented flush">
        ${STORAGES.map(storage => `
          <button class="segment ${form.storage === storage ? 'active' : ''}" data-action="register-storage" data-value="${storage}">${storageLabel(storage)}</button>`).join('')}
      </div>

      <div class="field-label">期限 <span class="text-sub" id="register-expiry-label">${form.expiresAt ? formatLongDate(form.expiresAt) : '期限なし'}</span></div>
      <div class="preset-row">
        ${EXPIRY_PRESETS.map(preset => {
          const active = !form.customDate && form.expiresAt === addDays(today(), preset.days);
          return `<button class="chip ${active ? 'active' : ''}" data-action="register-preset" data-days="${preset.days}">${preset.label}</button>`;
        }).join('')}
        <button class="chip ${form.customDate ? 'active' : ''}" data-action="register-custom-date">${icon('calendar', 16)}指定</button>
      </div>
      ${form.customDate ? `
        <input class="text-input date-input" type="date" data-input="register-expiry" value="${form.expiresAt || ''}">` : ''}

      <div class="qty-price-row">
        <div class="stepper">
          <button data-action="register-qty" data-step="-1" aria-label="減らす">${icon('minus')}</button>
          <span>${form.quantity}</span>
          <button data-action="register-qty" data-step="1" aria-label="増やす">${icon('plus')}</button>
        </div>
        <div class="price-field">
          <input class="text-input" type="number" min="0" inputmode="numeric" placeholder="目安 ${suggested}"
                 data-input="register-price" value="${escapeHtml(form.price)}" aria-label="価格（空なら目安の${suggested}円）">
          <span>円</span>
        </div>
      </div>

      ${form.custom ? `
        <div class="field-label">開封後の日数 <span class="text-sub">入れなければ、開封しても期限は変わりません</span></div>
        <input class="text-input days-input" type="number" min="1" inputmode="numeric" placeholder="例：3"
               data-input="register-opened-days" value="${escapeHtml(form.openedDays)}">` : ''}

      <div class="field-label">メモ</div>
      <textarea class="text-input memo-input" rows="2" placeholder="自由にメモ（例：半分は冷凍）"
                data-input="register-memo">${escapeHtml(form.memo)}</textarea>
    </div>`;
}

// 食材リストのアイコンのグリッド（食材名で絞り込む）
function renderFoodGrid() {
  const form = registerForm;
  // 食材を選んだあとは全部を表示して、選んだものを光らせる（ほかの食材に選び直せるように）
  const selectedByName = form.food && normalizeForMatch(form.name) === normalizeForMatch(form.food.name);
  const foods = searchFoods(selectedByName ? '' : form.name);
  if (foods.length === 0) return '';
  return `
    <div class="field-label">よく買う食材 <span class="text-sub">タップで期限を自動入力</span></div>
    <div class="food-grid">
      ${foods.map(food => `
        <button class="food-cell ${registerForm.food === food ? 'selected' : ''}" data-action="register-select-food" data-name="${escapeHtml(food.name)}">
          <span class="food-cell-emoji">${food.emoji}</span>
          ${escapeHtml(food.name)}
        </button>`).join('')}
    </div>`;
}

// ---- 登録する ----

// 入力内容を確かめて、冷蔵庫に登録する
function submitRegisterForm() {
  const form = registerForm;
  const name = form.name.trim();
  const category = form.food ? form.food.category : form.category;
  const openedDays = form.openedDays === '' ? null : Number(form.openedDays);

  let error = '';
  if (!name) error = '食材名を入力してください';
  else if (!category) error = 'ジャンルを選んでください';
  else if (form.custom && openedDays !== null && (!Number.isInteger(openedDays) || openedDays < 1)) error = '開封後の日数は1以上にしてください';
  else if (form.price !== '' && !(Number(form.price) >= 0)) error = '価格は0以上にしてください';

  if (error) {
    form.error = error;
    if (error.includes('開封') || error.includes('価格')) form.detailsOpen = true;   // 直す欄が見えるように開く
    rerenderRegister(false);
    return;
  }

  const added = addItem({
    name: name,
    emoji: form.food ? form.food.emoji : CATEGORY_EMOJI[category],
    category: category,
    storage: form.storage,
    quantity: form.quantity,
    price: form.price === '' ? getSuggestedPrice(name, category) : Number(form.price),
    expiresAt: form.expiresAt,
    openedAt: null,
    openedShelfDays: form.food ? form.food.openedShelfDays : openedDays,   // リストの食材は自動で決まる
    memo: form.memo.trim()
  });
  // 買い物リストから開いたときは、その項目をリストから消す
  if (form.shoppingId) deleteShoppingItem(form.shoppingId);
  tutorialNotify('item-added', added.id);   // チュートリアル中なら次のステップへ（tutorial.js）
  closeSheet();
  renderApp();
  showToast(form.shoppingId
    ? `${name}を冷蔵庫に登録しました（買い物リストから外しました）`
    : `${name}を冷蔵庫に登録しました`);
}

// ---- ボタンと入力の動き ----

ACTIONS['open-register'] = () => openRegisterSheet();

ACTIONS['register-mode'] = data => {
  const receipt = registerForm.receipt;
  // 読み取り中に切り替えたら、その読み取りはやめる（戻ってきたら、写真を選ぶところから）
  if (data.value !== 'receipt' && receipt.status === 'reading') {
    registerForm.receipt = { ...newReceiptState(), job: receipt.job + 1 };
  }
  registerForm.mode = data.value;
  registerForm.error = '';
  rerenderRegister(false);
};

// ---- レシートで読み取る ----

// 写真を選んだ（カメラで撮った）とき
CHANGE_HANDLERS['receipt-file'] = (value, element) => {
  const file = element.files && element.files[0];
  if (file) readReceiptFile(file);
};

// 行のチェック（追加する／しない）
ACTIONS['receipt-toggle'] = data => {
  const row = findReceiptRow(data.id);
  if (!row) return;
  row.checked = !row.checked;
  registerForm.error = '';
  rerenderRegister(false);
};

// 食材名を入力しているとき：名前だけ覚えておく
INPUT_HANDLERS['receipt-name'] = (value, element) => {
  const row = findReceiptRow(element.dataset.id);
  if (row) row.name = value;
};

// 食材名を直し終わったとき（入力欄から離れたとき）：固定リストと照合し直し、絵文字と期限を入れ直す
//   入力した名前はそのまま使う。合計などの行でも、食材の名前に直したら食材の行として扱う
//   その行だけを描き直す（シート全体を描き直すと、続けて押した「追加」ボタンが効かなくなるため）
CHANGE_HANDLERS['receipt-name'] = (value, element) => {
  const row = findReceiptRow(element.dataset.id);
  if (!row) return;
  row.name = value.trim();
  row.food = matchReceiptFood(row.name);
  if (row.food) row.excluded = false;
  row.needsCheck = !row.excluded && !row.food;
  element.closest('.receipt-row').outerHTML = renderReceiptRow(row);
};

// 価格を直したとき
INPUT_HANDLERS['receipt-price'] = (value, element) => {
  const row = findReceiptRow(element.dataset.id);
  if (row) row.price = value === '' ? 0 : Number(value);
};

ACTIONS['receipt-submit'] = () => submitReceiptRows();

ACTIONS['receipt-retry'] = () => {
  registerForm.receipt = newReceiptState();
  registerForm.error = '';
  rerenderRegister(false);
};

// 食材名を入力したとき：リストの名前と完全に一致すれば自動で選ぶ
//   新しい食材の入力中は、リストの名前と一致しない限りそのまま続ける
INPUT_HANDLERS['register-name'] = value => {
  const form = registerForm;
  form.name = value;
  const match = findFoodByName(value);
  if (match && match !== form.food) {
    selectFood(match);
    form.name = value;   // 入力中の文字はそのまま残す
  } else if (!match && form.food) {
    form.food = null;    // リストにない名前になった → 候補から選び直すか、新しい食材として登録してもらう
    form.category = null;
  }
  rerenderRegister(true);
};

// 「＋『◯◯』を新しい食材として登録」：ジャンルを選ぶだけで追加できる
ACTIONS['register-new-food'] = () => {
  startCustomFood(registerForm.name);
  rerenderRegister(false);
};

// 新しい食材の入力をやめて、リストから選び直す
ACTIONS['register-back-to-list'] = () => {
  registerForm.custom = false;
  registerForm.category = null;
  rerenderRegister(false);
};

// 食材を選んだ：上に「選んだ食材・期限・追加ボタン」が出るので、シートをいちばん上までスクロールする
ACTIONS['register-select-food'] = data => {
  selectFood(FOOD_MASTER.find(food => food.name === data.name));
  rerenderRegister(false);
  document.getElementById('sheet').scrollTop = 0;
};

ACTIONS['register-category'] = data => {
  registerForm.category = data.value;
  registerForm.error = '';
  rerenderRegister(false);
};

ACTIONS['register-toggle-details'] = () => {
  registerForm.detailsOpen = !registerForm.detailsOpen;
  rerenderRegister(false);
};

ACTIONS['register-storage'] = data => {
  registerForm.storage = data.value;
  rerenderRegister(false);
};

ACTIONS['register-preset'] = data => {
  registerForm.expiresAt = addDays(today(), Number(data.days));
  registerForm.customDate = false;
  rerenderRegister(false);
};

ACTIONS['register-custom-date'] = () => {
  registerForm.customDate = true;
  rerenderRegister(false);
};

// 日付を選んだとき：日付の表示だけ書きかえる（カレンダーが閉じないように）
INPUT_HANDLERS['register-expiry'] = value => {
  registerForm.expiresAt = value || null;
  document.getElementById('register-expiry-label').textContent = value ? formatLongDate(value) : '期限なし';
};

INPUT_HANDLERS['register-opened-days'] = value => { registerForm.openedDays = value; };
INPUT_HANDLERS['register-price'] = value => { registerForm.price = value; };
INPUT_HANDLERS['register-memo'] = value => { registerForm.memo = value; };

ACTIONS['register-qty'] = data => {
  registerForm.quantity = Math.max(1, registerForm.quantity + Number(data.step));
  rerenderRegister(false);
};

ACTIONS['register-submit'] = () => submitRegisterForm();
