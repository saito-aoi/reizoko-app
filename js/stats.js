// =============================================
// stats.js
// 集計（廃棄額・廃棄ゼロの連続日数など）
// =============================================

// "2026-11-27" → "2026-11"（月ごとの集計に使う）
function monthKeyOf(dateString) {
  return dateString.slice(0, 7);
}

// "2026-11" に n か月を足す（マイナスなら引く）→ "2027-01" など
function addMonths(monthKey, n) {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1 + n, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

// "2026-11" → "11月"（今年でなければ "2025年12月"）
function formatMonthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return y === parseDate(today()).getFullYear() ? `${m}月` : `${y}年${m}月`;
}

// ある月に「使い切った」または「捨てた」食材
function getFinishedInMonth(items, status, monthKey) {
  return items.filter(item =>
    item.status === status && item.finishedAt && monthKeyOf(item.finishedAt) === monthKey);
}

// 使い切り率（使い切った ÷（使い切った＋捨てた））。どちらもなければ null
function getUseRate(items, monthKey) {
  const used = getFinishedInMonth(items, STATUS.used, monthKey).length;
  const wasted = getFinishedInMonth(items, STATUS.wasted, monthKey).length;
  if (used + wasted === 0) return null;
  return used / (used + wasted);
}

// 捨てた理由ごとの件数（多い順。同じ件数なら DISCARD_REASONS の順。0件の理由は入れない）
function getReasonCounts(items, monthKey) {
  const order = [...DISCARD_REASONS, NO_REASON_LABEL];
  const counts = {};
  getFinishedInMonth(items, STATUS.wasted, monthKey).forEach(item => {
    const reason = item.discardReason || NO_REASON_LABEL;
    counts[reason] = (counts[reason] || 0) + 1;
  });
  return Object.keys(counts)
    .map(reason => ({ reason, count: counts[reason] }))
    .sort((a, b) => b.count - a.count || order.indexOf(a.reason) - order.indexOf(b.reason));
}

// 捨てた食材だけ
function getWastedItems(items) {
  return items.filter(item => item.status === STATUS.wasted && item.finishedAt);
}

// ある月に捨てた金額の合計
function getWasteTotal(items, monthKey) {
  return getWastedItems(items)
    .filter(item => monthKeyOf(item.finishedAt) === monthKey)
    .reduce((sum, item) => sum + item.price, 0);
}

// 今月の廃棄の警告レベル（0／1／2）と、その理由になった金額
//   基準は constants.js の WASTE_WARNING
function getWasteLevel(items) {
  const thisMonth = monthKeyOf(today());
  const total = getWasteTotal(items, thisMonth);
  const lastMonthTotal = getWasteTotal(items, addMonths(thisMonth, -1));
  const increased = total > lastMonthTotal;

  let level = 0;
  if (total > 0) level = 1;
  if (total >= WASTE_WARNING.dangerAmount) level = 2;
  if (total > 0 && increased && WASTE_WARNING.dangerIfMoreThanLastMonth) level = 2;
  return { level, total, lastMonthTotal, increased };
}

// ある月に使い切った金額の合計（捨てた金額と比べるため）
function getUsedTotal(items, monthKey) {
  return getFinishedInMonth(items, STATUS.used, monthKey).reduce((sum, item) => sum + item.price, 0);
}

// 金額が、身近なモノ（牛乳など）の約何個分か
function countByReference(amount, reference) {
  return Math.round(amount / reference.price);
}

// 一番古い登録日（データがなければ null）
function getFirstDate(items) {
  const dates = items.map(item => item.purchasedAt).filter(Boolean).sort();
  return dates[0] || null;
}

// 捨てた日を古い順に（同じ日は1つにまとめる）
function getWasteDates(items) {
  const dates = getWastedItems(items).map(item => item.finishedAt);
  return [...new Set(dates)].sort();
}

// 今の廃棄ゼロ連続日数
// 最後に捨てた日から今日までの日数。一度も捨てていなければ最初の登録日から数える
function getCurrentStreak(items) {
  const dates = getWasteDates(items);
  const start = dates.length > 0 ? dates[dates.length - 1] : getFirstDate(items);
  if (!start) return 0;
  return Math.max(0, diffDays(start, today()));
}

// 今の連続より前の、廃棄ゼロ連続日数の最高記録（最高記録を更新したかを調べるのに使う）
// 捨てた日の前日までの連続日数 ＝ 前回捨てた日（最初は登録日）からの日数 − 1
function getPreviousBestStreak(items) {
  const dates = getWasteDates(items);
  let best = 0;
  let previous = getFirstDate(items);
  for (const date of dates) {
    if (previous) best = Math.max(best, diffDays(previous, date) - 1);
    previous = date;
  }
  return best;
}

// 廃棄ゼロ連続日数の最高記録（今の連続も含める。履歴から毎回計算する）
function getBestStreak(items) {
  return Math.max(getCurrentStreak(items), getPreviousBestStreak(items));
}

// 期限切れか（残り日数がマイナス）
function isExpired(item) {
  const days = getDaysLeft(item);
  return days !== null && days < 0;
}

// 期限まで3日以内か（今日まで〜あと3日。期限切れは含まない）
function isSoon(item) {
  const days = getDaysLeft(item);
  return days !== null && days >= 0 && days <= SOON_DAYS;
}

// 期限切れの在庫を、期限が古い順に
function getExpiredItems(activeItems) {
  return sortByExpiry(activeItems.filter(isExpired));
}

// 期限まで3日以内（期限切れは含まない）の在庫を、期限が近い順に
function getSoonItems(activeItems) {
  return sortByExpiry(activeItems.filter(isSoon));
}
