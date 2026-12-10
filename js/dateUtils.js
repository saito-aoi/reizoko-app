// =============================================
// dateUtils.js
// 日付と期限の計算をまとめたファイル
// 日付はすべて "2026-11-27" のような文字列で扱う（時刻は使わない）
// =============================================

// Date を "YYYY-MM-DD" の文字列にする（日本時間のまま）
function toDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// "YYYY-MM-DD" の文字列を、その日の 0時0分 の Date にする
function parseDate(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// 今日の日付（文字列）
function today() {
  return toDateString(new Date());
}

// 日付に日数を足す（マイナスなら引く）
function addDays(dateString, days) {
  const date = parseDate(dateString);
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

// from から to まで何日あるか（to が前ならマイナス）
function diffDays(fromString, toString) {
  const ms = parseDate(toString) - parseDate(fromString);
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

// 2つの日付のうち早いほう（片方が null ならもう片方）
function earlierDate(a, b) {
  if (!a) return b;
  if (!b) return a;
  return a <= b ? a : b; // "YYYY-MM-DD" は文字列のまま比べても順番が正しい
}

// 開封後の期限（開封日＋開封後の目安日数）。開封していない・管理しないなら null
function getOpenedExpiry(item) {
  if (!item.openedAt || item.openedShelfDays == null) return null;
  return addDays(item.openedAt, item.openedShelfDays);
}

// 管理する期限の日付と、どの期限を使ったか
//   source: 'frozen'（冷凍後の期限）／'opened'（開封後の期限）／'package'（パッケージの期限）／null（期限なし）
function getManagedExpiryInfo(item) {
  // 冷凍中は開封後の期限を使わず、冷凍後の期限（expiresAt）で管理する
  if (item.frozenAt) {
    return { date: item.expiresAt, source: item.expiresAt ? 'frozen' : null };
  }

  const openedExpiry = getOpenedExpiry(item);
  const packageExpiry = item.expiresAt;
  const date = earlierDate(packageExpiry, openedExpiry);

  let source = null;
  if (date && date === openedExpiry && date !== packageExpiry) source = 'opened';
  else if (date) source = 'package';

  return { date, source };
}

// 管理する期限の日付だけがほしいとき用
function getManagedExpiry(item) {
  return getManagedExpiryInfo(item).date;
}

// 期限まであと何日か（期限がなければ null）
function getDaysLeft(item) {
  const expiry = getManagedExpiry(item);
  if (!expiry) return null;
  return diffDays(today(), expiry);
}

// 残り日数の表示文字
function getDaysLeftLabel(daysLeft) {
  if (daysLeft == null) return '期限なし';
  if (daysLeft < 0) return '期限切れ';
  if (daysLeft === 0) return '今日まで';
  return `あと${daysLeft}日`;
}

// 今の期限の表示（どの画面でもこの形にそろえる）
//   例：「12/14まで（あと17日）」「12/10まで（今日）」「12/8まで（2日すぎ）」「期限なし」
function getExpiryText(item) {
  const expiry = getManagedExpiry(item);
  if (!expiry) return '期限なし';
  const days = diffDays(today(), expiry);
  const relative = days > 0 ? `あと${days}日` : days === 0 ? '今日' : `${-days}日すぎ`;
  return `${formatShortDate(expiry)}まで（${relative}）`;
}

// 日数を「3日」「約2週間」「約1か月」のような目安の言い方にする（お知らせ・ルールブック用）
function formatDuration(days) {
  if (days < 14) return `${days}日`;
  if (days < 28) return `約${Math.round(days / 7)}週間`;
  return `約${Math.round(days / 30)}か月`;
}

// 残り日数の色の段階：'danger'（赤）／'warning'（オレンジ）／'safe'（緑）
function getExpiryLevel(daysLeft) {
  if (daysLeft == null) return 'safe';
  if (daysLeft <= 0) return 'danger';
  if (daysLeft <= SOON_DAYS) return 'warning';
  return 'safe';
}

// 期限が近い順に並べた新しい配列を返す（期限なしは最後）
function sortByExpiry(items) {
  return [...items].sort((a, b) => {
    const ea = getManagedExpiry(a);
    const eb = getManagedExpiry(b);
    if (ea === eb) return 0;
    if (!ea) return 1;
    if (!eb) return -1;
    return ea < eb ? -1 : 1;
  });
}

// 開封してから何日たったか（未開封なら null）
function getDaysSinceOpened(item) {
  if (!item.openedAt) return null;
  return diffDays(item.openedAt, today());
}

// 購入日（冷凍中は冷凍した日）から期限までのうち、今日までに何割すぎたか（0〜1）。期限がなければ null
function getElapsedRatio(item) {
  const expiry = getManagedExpiry(item);
  if (!expiry) return null;
  const start = item.frozenAt || item.purchasedAt;
  const total = diffDays(start, expiry);
  if (total <= 0) return 1;
  const ratio = diffDays(start, today()) / total;
  return Math.min(1, Math.max(0, ratio));
}

// "2026-12-14" → "12月14日"（今年でなければ "2027年3月10日"）
function formatMonthDay(dateString) {
  if (!dateString) return '';
  const date = parseDate(dateString);
  const md = `${date.getMonth() + 1}月${date.getDate()}日`;
  return date.getFullYear() === parseDate(today()).getFullYear() ? md : `${date.getFullYear()}年${md}`;
}

// "2026-11-27" → "11/27"
function formatShortDate(dateString) {
  if (!dateString) return '';
  const date = parseDate(dateString);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

// "2026-11-27" → "11月27日（金）"
function formatLongDate(dateString) {
  const date = parseDate(dateString);
  const week = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()];
  return `${date.getMonth() + 1}月${date.getDate()}日（${week}）`;
}
