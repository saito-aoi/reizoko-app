// =============================================
// record.js
// 記録画面（月ごとのふりかえり）
// =============================================

// 表示している月（"2026-11" の形。null なら今月）
let recordMonth = null;

// 記録画面全体
function renderRecord() {
  const thisMonth = monthKeyOf(today());
  if (!recordMonth) recordMonth = thisMonth;
  const items = loadItems();
  const wasted = getFinishedInMonth(items, STATUS.wasted, recordMonth)
    .sort((a, b) => (a.finishedAt < b.finishedAt ? 1 : -1)); // 新しい順
  const monthName = recordMonth === thisMonth ? '今月' : formatMonthLabel(recordMonth);

  const isReview = recordSection === 'review';
  const section = RECORD_SECTIONS.find(s => s.key === recordSection) || RECORD_SECTIONS[0];
  // 使い切った・捨てた記録が1件もない（はじめて使う）ときは、「この調子！」ではなく、記録のため方を出す
  const hasRecords = items.some(item => item.status !== STATUS.active);
  let body;
  if (recordSection === 'chars') body = renderCharDexSection();
  else if (!hasRecords) {
    body = renderEmptyState({
      emoji: '📒',
      title: 'まだ記録がありません',
      text: '食材を「使い切った」「捨てた」にすると、使い切った金額や捨てた金額が月ごとにたまります。',
      button: { label: '冷蔵庫を見る', action: 'go-home' }
    });
  } else {
    body = `
      ${renderWasteHero(items, monthName)}
      ${renderUsedVsWasted(items, recordMonth, monthName)}
      ${renderRecordSummary(items, wasted)}
      ${renderWasteTrend(items)}
      <div class="section-title">${monthName}ムダにした食材</div>
      ${renderWastedCards(wasted)}
      ${renderReasons(items)}`;
  }

  return `
    <header class="record-header">
      <div>
        <div class="text-sub small">記録・図鑑</div>
        <h1 class="with-help">${isReview ? `${formatMonthLabel(recordMonth)}のふりかえり` : section.label}${renderHelpButton(isReview ? 'waste' : 'gacha', 'ルールブック')}</h1>
      </div>
      ${isReview && hasRecords ? `
        <div class="month-switch">
          <button data-action="record-month" data-step="-1" aria-label="前の月">${icon('chevron-left')}</button>
          <span>${formatMonthLabel(recordMonth)}</span>
          <button data-action="record-month" data-step="1" aria-label="次の月" ${recordMonth >= thisMonth ? 'disabled' : ''}>${icon('chevron-right')}</button>
        </div>` : ''}
    </header>
    ${renderTabTip('record')}
    ${renderRecordTabs()}
    ${body}
    <div class="sample-data-footer">
      <button class="sample-data-button" data-action="open-sample-confirm">サンプルデータを入れる</button>
      <button class="sample-data-button" data-action="open-effect-demo">演出を試す</button>
    </div>`;
}

// サンプルデータの種類を選ぶシート（種類は sampleData.js の SAMPLE_KINDS）
function openSampleMenuSheet() {
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>サンプルデータを選ぶ</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <div class="sample-kind-list">
      ${SAMPLE_KINDS.map(kind => `
        <button class="sample-kind" data-action="choose-sample" data-kind="${kind.key}">
          <span class="sample-kind-label">${escapeHtml(kind.label)}</span>
          <span class="sample-kind-desc">${escapeHtml(kind.description)}</span>
        </button>`).join('')}
    </div>`);
}

// 「育成済み」：図鑑のどのキャラを、おとなまで育った状態にするかを選ぶ
function openSampleCharacterSheet() {
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>どのキャラをおとなまで育てる？</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    ${renderCharacterPicker('choose-sample-char')}`);
}

// サンプルデータを入れる前の確認シート
function openSampleConfirmSheet(kindKey, charId) {
  const kind = SAMPLE_KINDS.find(k => k.key === kindKey) || SAMPLE_KINDS[0];
  const target = charId ? `（${getCharacter(charId).name}）` : '';
  openSheet(`
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2>「${escapeHtml(kind.label)}」を入れますか？</h2>
      <button class="close-button" data-action="close-sheet" aria-label="閉じる">${icon('x', 22)}</button>
    </div>
    <p class="confirm-text">
      ${escapeHtml(kind.description)}${escapeHtml(target)}<br><br>
      今の食材・履歴・買い物リスト・パートナー・キャラ図鑑・ガチャのチケットは、サンプルデータに<strong>置きかわります</strong>。<br>
      今のデータはブラウザの中にバックアップとして残りますが、アプリの画面からは見えなくなります。
    </p>
    <div class="button-row">
      <button class="outline-button" data-action="close-sheet">やめる</button>
      <button class="primary-button" data-action="confirm-load-sample" data-kind="${kind.key}" data-char="${charId || ''}">入れる</button>
    </div>`);
}

// 濃い色の帯：捨てた金額を大きく、身近なモノに置きかえて添える
function renderWasteHero(items, monthName) {
  const total = getWasteTotal(items, recordMonth);
  const { onigiri, milk } = PRICE_REFERENCES;
  const yearly = total * 12;
  const detail = total === 0
    ? 'ムダにした食材はありません。この調子！'
    : `＝ ${onigiri.name} 約${countByReference(total, onigiri)}${onigiri.unit}分<br>
       年間ペース ¥${formatPrice(yearly)} ＝ ${milk.name} 約${countByReference(yearly, milk)}${milk.unit}分`;

  return `
    <div class="waste-hero">
      <div class="waste-hero-label">${monthName}捨てた金額</div>
      <div class="waste-hero-amount ${total === 0 ? 'zero' : ''}" data-count-up="${total}">¥${formatPrice(total)}</div>
      <div class="waste-hero-detail">${detail}</div>
    </div>`;
}

// サマリー：捨てた件数・使い切り率・廃棄ゼロ連続日数
function renderRecordSummary(items, wasted) {
  const rate = getUseRate(items, recordMonth);
  return `
    <div class="card summary-card">
      <div class="summary-cell">
        <div class="summary-value text-red">${wasted.length}品</div>
        <div class="summary-label">捨てた</div>
      </div>
      <div class="summary-cell">
        <div class="summary-value">${rate === null ? '—' : Math.round(rate * 100) + '%'}</div>
        <div class="summary-label">使い切り率</div>
      </div>
      <div class="summary-cell">
        <div class="summary-value">${getCurrentStreak(items)}日</div>
        <div class="summary-label">廃棄ゼロ連続（今）</div>
      </div>
    </div>`;
}

// 棒グラフの一番高い棒の高さ（px）
const TREND_BAR_MAX_HEIGHT = 100;

// 廃棄額の推移（直近4か月の棒グラフ）
//   今月の棒は赤。棒は表示されるときに、左から順に下から伸びる（style.css。時間は effects.js の定数）
function renderWasteTrend(items) {
  const thisMonth = monthKeyOf(today());
  const months = [-3, -2, -1, 0].map(n => addMonths(recordMonth, n));
  const totals = months.map(month => getWasteTotal(items, month));
  const max = Math.max(...totals, 1);
  // 金額に比例した棒の高さ（0円でなければ最低4px）
  const barHeight = total => total === 0 ? 0 : Math.max(4, Math.round(total / max * TREND_BAR_MAX_HEIGHT));

  return `
    <section class="card trend-card">
      <div class="card-title">廃棄額の推移</div>
      <div class="trend-chart">
        ${months.map((month, i) => `
          <div class="trend-col">
            <span class="trend-value">¥${formatPrice(totals[i])}</span>
            <div class="trend-bar ${month === recordMonth ? 'current' : ''} ${month === thisMonth ? 'this-month' : ''}"
                 style="height:${barHeight(totals[i])}px; --bar-index:${i}"></div>
            <span class="trend-month ${month === recordMonth ? 'current' : ''}">${formatMonthLabel(month)}</span>
          </div>`).join('')}
      </div>
    </section>`;
}

// ムダにした食材（色を抜いたカード）
//   表示されるときに、上から1枚ずつ落ちてきて、色が抜けた状態で止まる（style.css）
function renderWastedCards(wasted) {
  if (wasted.length === 0) {
    return renderEmptyState({
      emoji: '🎉',
      title: 'ムダにした食材はありません',
      text: 'この調子で、期限が近い食材から使っていきましょう。',
      button: { label: '冷蔵庫を見る', action: 'go-home' }
    });
  }
  return `
    <div class="wasted-grid">
      ${wasted.map((item, index) => `
        <div class="card wasted-card" style="--card-index:${Math.min(index, 8)}">
          <div class="wasted-emoji">${escapeHtml(item.emoji)}</div>
          <div class="item-name">${escapeHtml(item.name)}</div>
          <div class="text-sub small">¥${formatPrice(item.price)}・${formatShortDate(item.finishedAt)}</div>
          <span class="reason-tag">${escapeHtml(item.discardReason || NO_REASON_LABEL)}</span>
        </div>`).join('')}
    </div>`;
}

// 捨てた理由の件数（横棒）と、一番多い理由に合わせた一言
function renderReasons(items) {
  const counts = getReasonCounts(items, recordMonth);
  if (counts.length === 0) return '';
  const max = counts[0].count;
  const top = counts[0].reason;
  const advice = REASON_ADVICE[top];

  return `
    <section class="card reason-card">
      <div class="card-title">捨てた理由</div>
      ${counts.map((row, i) => `
        <div class="reason-row">
          <span class="reason-name">${escapeHtml(row.reason)}</span>
          <div class="reason-bar"><div class="reason-bar-fill ${i === 0 ? 'top' : ''}" style="width:${Math.round(row.count / max * 100)}%"></div></div>
          <span class="reason-count">${row.count}</span>
        </div>`).join('')}
      ${advice ? `<div class="advice-box">「${top}」が一番多い → ${advice}</div>` : ''}
    </section>`;
}

// ---- ボタンの動き ----

// 「サンプルデータを入れる」：確認シートを出す
ACTIONS['open-sample-confirm'] = () => openSampleMenuSheet();

// 種類を選んだ：「育成済み」なら姿を選び、それ以外はすぐ確認
ACTIONS['choose-sample'] = data => {
  if (data.kind === 'grown') openSampleCharacterSheet();
  else openSampleConfirmSheet(data.kind);
};
ACTIONS['choose-sample-char'] = data => openSampleConfirmSheet('grown', data.id);

// 確認シートの「入れる」：サンプルデータを入れてホームに戻る
//   「ピンチ」は、そのあと全画面の演出も見せる
ACTIONS['confirm-load-sample'] = data => {
  const kind = SAMPLE_KINDS.find(k => k.key === data.kind) || SAMPLE_KINDS[0];
  closeSheet();
  try {
    loadSampleData(kind.key, { charId: data.char || undefined });
  } catch (e) {
    // ブラウザの保存容量が足りず、今のデータをバックアップできなかった（今のデータはそのまま）
    console.error(e);
    showToast('保存容量が足りないため、サンプルデータを入れられませんでした（今のデータはそのままです）');
    return;
  }
  recordSection = 'review';
  navigate('#home');
  showToast(`サンプルデータ「${kind.label}」を入れました`);
  if (kind.key === 'pinch') setTimeout(maybeShowWasteIntro, 600);
  if (kind.key === 'empty') setTimeout(startTutorial, 400);   // 「はじめて使う状態」は、チュートリアルから始める（tutorial.js）
};

// 月の切り替え（未来の月には進めない）
ACTIONS['record-month'] = data => {
  const next = addMonths(recordMonth, Number(data.step));
  if (next > monthKeyOf(today())) return;
  recordMonth = next;
  renderApp();
};
