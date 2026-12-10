// =============================================
// charArt.js
// キャラクター30種類の見た目（SVG で描く。画像ファイルは使わない）と、ガチャマシン・カプセルの絵
//   キャラクターの名前・レア度・色などは constants.js の CHARACTERS
//   すべてオリジナルのデザイン。体の形から作り分け、目・口・付属品の組み合わせもキャラごとに変えている
//
// 1体ぶんの描き方（CHARACTER_ART）
//   draw(t)：体と付属品を返す { back：体のうしろ, body：体, front：顔より前 }
//            t.lv：成長段階（0 ちび／1 こども／2 おとな）。段階が上がるほど付属品が増えて豪華になる
//            t.color：体の色、t.uid()：グラデーションなどの id（ほかの SVG と重ならない番号）、t.def()：<defs> に足す
//   face：顔の位置と種類 { x, y, gap（目の間の半分）, eyes, mouth }
//   lift：浮いているキャラは上にずらす／shadow：足もとの影の横幅
//
// 座標：横 0〜120、地面は y=108 あたり（viewBox は少し広めの -10 -14 140 140）
// 成長段階の大きさは constants.js の PET_STAGES の scale
// =============================================

// SVG の中で使う id が、ほかの SVG と重ならないようにする番号
let charSvgSeq = 0;

const ART_INK = '#2B2F2C';                                     // 目や口の色（明るい体のとき）
const ART_OUTLINE = 'stroke="rgba(0,0,0,0.16)" stroke-width="2"'; // 体のふちの線
const ART_MOUTH_FILL = '#7A3B3B';                              // 開いた口の中の色

// ---- 小さな部品 ----

// きらきら（4つの角の星）
function artSparkle(x, y, r, color = '#F2C94C') {
  return `<path d="M${x} ${y - r} Q${x + r * 0.25} ${y - r * 0.25} ${x + r} ${y} Q${x + r * 0.25} ${y + r * 0.25} ${x} ${y + r} Q${x - r * 0.25} ${y + r * 0.25} ${x - r} ${y} Q${x - r * 0.25} ${y - r * 0.25} ${x} ${y - r} Z" fill="${color}"/>`;
}

// 雪の結晶
function artSnowflake(x, y, r, color = '#FFFFFF', stroke = '#7BB8DE') {
  const arms = [0, 60, 120].map(deg => `<path d="M${x} ${y - r} V${y + r} M${x - r * 0.35} ${y - r * 0.75} L${x} ${y - r * 0.45} L${x + r * 0.35} ${y - r * 0.75} M${x - r * 0.35} ${y + r * 0.75} L${x} ${y + r * 0.45} L${x + r * 0.35} ${y + r * 0.75}" transform="rotate(${deg} ${x} ${y})"/>`).join('');
  return `<g stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" fill="none">${arms}</g><g stroke="${color}" stroke-width="1.6" stroke-linecap="round" fill="none">${arms}</g>`;
}

// 泡
function artBubbles(list) {
  return list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="rgba(255,255,255,0.45)" stroke="#8ECFE8" stroke-width="1.4"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.25}" fill="#FFFFFF"/>`).join('');
}

// 星形の角の座標（n：角の数、outer・inner：外と内の半径）
function artStarPoints(cx, cy, n, outer, inner) {
  const points = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + i * Math.PI / n;
    points.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return points.join(' ');
}

// 角の丸い星（太い線で角を丸める。ふちの線も付ける）
function artRoundStar(cx, cy, n, outer, inner, fill, round = 9) {
  const points = artStarPoints(cx, cy, n, outer, inner);
  return `<polygon points="${points}" fill="${fill}" stroke="rgba(0,0,0,0.2)" stroke-width="${round + 3}" stroke-linejoin="round"/>
    <polygon points="${points}" fill="${fill}" stroke="${fill}" stroke-width="${round}" stroke-linejoin="round"/>`;
}

// 体のつや（白い楕円）
function artShine(x, y, rx, ry, rotate = -20, opacity = 0.5) {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#FFFFFF" opacity="${opacity}" transform="rotate(${rotate} ${x} ${y})"/>`;
}

// ---- 目と口 ----

// 目（style でキャラごとに変える）。L・R：左右の目の x、y：高さ
function artEyes(style, x, y, gap, ink, glint) {
  const L = x - gap;
  const R = x + gap;
  const both = fn => fn(L, 1) + fn(R, -1);
  switch (style) {
    case 'dot':
      return both(ex => `<circle cx="${ex}" cy="${y}" r="3.8" fill="${ink}"/>`);
    case 'shine':
      return both(ex => `<ellipse cx="${ex}" cy="${y}" rx="4.6" ry="6" fill="${ink}"/><circle cx="${ex + 1.6}" cy="${y - 2.4}" r="1.8" fill="${glint}"/>`);
    case 'big':
      return both(ex => `<circle cx="${ex}" cy="${y}" r="6" fill="${ink}"/><circle cx="${ex + 2}" cy="${y - 2}" r="2.2" fill="${glint}"/><circle cx="${ex - 2}" cy="${y + 2.2}" r="1" fill="${glint}"/>`);
    case 'oval':
      return both(ex => `<ellipse cx="${ex}" cy="${y}" rx="3" ry="5" fill="${ink}"/>`);
    case 'happy':
      return both(ex => `<path d="M${ex - 5} ${y + 2} Q${ex} ${y - 5} ${ex + 5} ${y + 2}" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`);
    case 'sleepy':
      return both(ex => `<path d="M${ex - 5} ${y} Q${ex} ${y + 4} ${ex + 5} ${y}" stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`);
    case 'button':
      return both(ex => `<circle cx="${ex}" cy="${y}" r="4.4" fill="${ink}"/><circle cx="${ex + 1.4}" cy="${y - 1.4}" r="1.2" fill="#8C8F8D"/>`);
    case 'line':
      return both(ex => `<path d="M${ex} ${y - 4} V${y + 4}" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>`);
    case 'wink':
      return `<ellipse cx="${L}" cy="${y}" rx="4.6" ry="6" fill="${ink}"/><circle cx="${L + 1.6}" cy="${y - 2.4}" r="1.8" fill="${glint}"/>
        <path d="M${R - 5} ${y + 1} Q${R} ${y - 5} ${R + 5} ${y + 1}" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    case 'brow':
      return both((ex, dir) => `<circle cx="${ex}" cy="${y}" r="3.6" fill="${ink}"/><path d="M${ex - 5 * dir} ${y - 9} L${ex + 4 * dir} ${y - 6}" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`);
    case 'lashes':
      return both((ex, dir) => `<ellipse cx="${ex}" cy="${y}" rx="3.6" ry="5" fill="${ink}"/><circle cx="${ex + 1.2}" cy="${y - 2}" r="1.3" fill="${glint}"/><path d="M${ex - 3 * dir} ${y - 4} l${-3 * dir} -3 M${ex - 1 * dir} ${y - 5} l${-1.5 * dir} -3.5" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`);
    case 'mischief':
      return both(ex => `<path d="M${ex - 5} ${y - 1} L${ex + 5} ${y - 1} Q${ex + 4} ${y + 5} ${ex} ${y + 5} Q${ex - 4} ${y + 5} ${ex - 5} ${y - 1} Z" fill="${ink}"/>`);
    case 'sparkle':
      return both(ex => `<circle cx="${ex}" cy="${y}" r="6.5" fill="${ink}"/>${artSparkle(ex + 1.6, y - 1.8, 3.2, glint)}<circle cx="${ex - 2.4}" cy="${y + 2.6}" r="1.1" fill="${glint}"/>`);
    default:
      return both(ex => `<circle cx="${ex}" cy="${y}" r="3.8" fill="${ink}"/>`);
  }
}

// 口（style でキャラごとに変える）
function artMouth(style, x, y, ink, dark) {
  const fill = dark ? '#3A1518' : ART_MOUTH_FILL;
  const line = (d, w = 2.6) => `<path d="${d}" stroke="${ink}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  switch (style) {
    case 'smile': return line(`M${x - 6} ${y} Q${x} ${y + 6} ${x + 6} ${y}`);
    case 'open': return `<path d="M${x - 6} ${y - 1} Q${x} ${y + 10} ${x + 6} ${y - 1} Z" fill="${fill}"${dark ? ' stroke="#FFFFFF" stroke-width="1.2"' : ''}/><path d="M${x - 3} ${y + 4} Q${x} ${y + 2} ${x + 3} ${y + 4} Q${x} ${y + 7} ${x - 3} ${y + 4} Z" fill="#F08F8F"/>`;
    case 'o': return `<ellipse cx="${x}" cy="${y + 2}" rx="3" ry="3.6" fill="${fill}"${dark ? ' stroke="#FFFFFF" stroke-width="1.2"' : ''}/>`;
    case 'cat': return line(`M${x - 7} ${y} Q${x - 3.5} ${y + 4.5} ${x} ${y} Q${x + 3.5} ${y + 4.5} ${x + 7} ${y}`);
    case 'tongue': return line(`M${x - 6} ${y} Q${x} ${y + 5} ${x + 6} ${y}`) + `<path d="M${x - 1} ${y + 2.6} q2.5 6 5.5 0 Z" fill="#F07C8E"/>`;
    case 'fang': return line(`M${x - 6} ${y} Q${x} ${y + 6} ${x + 6} ${y}`) + `<path d="M${x + 1.5} ${y + 2.6} l1.8 3.6 l1.8 -4.2 Z" fill="#FFFFFF" stroke="${dark ? '#FFFFFF' : ART_INK}" stroke-width="0.8" stroke-linejoin="round"/>`;
    case 'grin': return `<path d="M${x - 8} ${y - 1} Q${x} ${y + 10} ${x + 8} ${y - 1} Z" fill="${fill}"${dark ? ' stroke="#FFFFFF" stroke-width="1.2"' : ''}/><path d="M${x - 7} ${y} H${x + 7}" stroke="#FFFFFF" stroke-width="2.4"/>`;
    case 'pout': return `<circle cx="${x}" cy="${y + 2}" r="3.4" fill="none" stroke="${ink}" stroke-width="2.4"/>`;
    default: return line(`M${x - 5} ${y + 1} H${x + 5}`);
  }
}

// 顔（様子で変える：元気・ふつうはキャラごとの顔、しんどい・瀕死は共通の顔）
function artFace(face, mood, dark) {
  const ink = dark ? '#FFFFFF' : ART_INK;
  const glint = dark ? ART_INK : '#FFFFFF';
  const { x, y, gap } = face;
  const my = y + 10;
  if (mood === 'dying') {
    const cross = ex => `<path d="M${ex - 4} ${y - 4} l8 8 M${ex + 4} ${y - 4} l-8 8" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`;
    return cross(x - gap) + cross(x + gap) + `<path d="M${x - 5} ${my + 1} H${x + 5}" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  if (mood === 'shindoi') {
    const eye = (ex, dir) => `<circle cx="${ex}" cy="${y + 1}" r="3" fill="${ink}"/><path d="M${ex - 5 * dir} ${y - 5} L${ex + 3 * dir} ${y - 8}" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`;
    return eye(x - gap, 1) + eye(x + gap, -1)
      + `<path d="M${x - 6} ${my + 2} q3 -3 6 0 q3 3 6 0" stroke="${ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
      + `<path class="pet-sweat" d="M${x + gap + 9} ${y - 10} q4 7 0 9 q-4 -2 0 -9 Z" fill="#8EC5F0"/>`;
  }
  const cheeks = dark || face.cheeks === false ? ''
    : `<ellipse cx="${x - gap - 6}" cy="${y + 7}" rx="5" ry="3" fill="#F4A3A3" opacity="0.55"/><ellipse cx="${x + gap + 6}" cy="${y + 7}" rx="5" ry="3" fill="#F4A3A3" opacity="0.55"/>`;
  return cheeks + artEyes(face.eyes, x, y, gap, ink, glint) + artMouth(face.mouth, x, my, ink, dark);
}

// ---- 30体の描き方 ----

const CHARACTER_ART = {
  // ===== 冷蔵庫・氷 =====

  // こおりん：四角い氷のキューブ。こどもで雪の結晶のピン、おとなで小さな氷がまわりに浮かぶ
  koorin: {
    face: { x: 60, y: 80, gap: 12, eyes: 'dot', mouth: 'o' },
    draw: t => ({
      back: t.lv >= 2 ? `<rect x="2" y="60" width="16" height="16" rx="4" fill="${t.color}" ${ART_OUTLINE} transform="rotate(-14 10 68)"/>
        <rect x="102" y="76" width="12" height="12" rx="3" fill="${t.color}" ${ART_OUTLINE} transform="rotate(12 108 82)"/>` : '',
      body: `<rect x="30" y="46" width="60" height="60" rx="13" fill="${t.color}" ${ART_OUTLINE}/>
        <rect x="37" y="53" width="46" height="46" rx="8" fill="none" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="2"/>
        <path d="M41 59 h12" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.85"/>`,
      front: (t.lv >= 1 ? artSnowflake(86, 48, 8) : '')
        + (t.lv >= 2 ? artSparkle(20, 44, 4, '#FFFFFF') + artSparkle(104, 58, 3.5, '#BFEFFF') : '')
    })
  },

  // ゆきだまる：まんまるの雪玉に赤いマフラー。こどもで小枝の腕、おとなでイヤーマフ
  yukidamaru: {
    face: { x: 60, y: 70, gap: 11, eyes: 'button', mouth: 'smile' },
    draw: t => ({
      back: t.lv >= 1 ? '<path d="M30 78 L12 64 M18 69 L13 60 M90 78 L108 64 M102 69 L107 60" stroke="#7A5232" stroke-width="3.2" stroke-linecap="round" fill="none"/>' : '',
      body: `<circle cx="60" cy="74" r="33" fill="${t.color}" ${ART_OUTLINE}/>${artShine(46, 58, 9, 6, -25, 0.9)}`,
      front: '<path d="M30 86 Q60 100 90 86 L90 95 Q60 109 30 95 Z" fill="#D9453B"/><path d="M72 96 L78 113 L87 110 L81 94 Z" fill="#C23A31"/><path d="M77 103 l7 -2 M79 108 l7 -2" stroke="#FFFFFF" stroke-width="1.6" opacity="0.8"/>'
        + (t.lv >= 2 ? '<path d="M31 62 Q60 20 89 62" stroke="#E86A92" stroke-width="4" fill="none"/><circle cx="30" cy="64" r="9" fill="#F7A8C4" stroke="#E86A92" stroke-width="1.5"/><circle cx="90" cy="64" r="9" fill="#F7A8C4" stroke="#E86A92" stroke-width="1.5"/>'
          + artSparkle(12, 40, 4, '#FFFFFF') + artSparkle(108, 44, 3.5, '#BFEFFF') : '')
    })
  },

  // ひやっしー：ひんやり空気の雲。ニット帽をかぶり、こどもで白い息、おとなで小さな雲の子分
  hiyasshi: {
    lift: -4,
    shadow: 26,
    face: { x: 62, y: 78, gap: 12, eyes: 'sleepy', mouth: 'o' },
    draw: t => ({
      back: t.lv >= 2 ? `<path d="M-2 66 C-8 66 -8 56 -2 55 C-2 48 8 46 10 52 C14 46 22 50 20 57 C26 58 24 67 18 66 Z" fill="${t.color}" ${ART_OUTLINE}/>` : '',
      body: `<path d="M30 98 C16 98 14 78 28 74 C24 58 42 50 52 58 C56 42 78 42 82 58 C94 52 106 66 98 78 C108 82 104 100 90 98 Z" fill="${t.color}" ${ART_OUTLINE}/>
        <path d="M38 68 q6 -6 14 -2" stroke="#FFFFFF" stroke-width="3.5" opacity="0.75" fill="none" stroke-linecap="round"/>`,
      front: '<path d="M50 52 C50 34 82 32 84 50 Z" fill="#34508C"/><rect x="47" y="47" width="40" height="9" rx="4.5" fill="#4A68A8"/><path d="M54 47 v-6 M62 47 v-9 M70 47 v-9 M78 47 v-6" stroke="#5E7EC0" stroke-width="2"/><circle cx="67" cy="32" r="6" fill="#FFFFFF" stroke="rgba(0,0,0,0.12)" stroke-width="1.2"/>'
        + (t.lv >= 1 ? '<circle cx="104" cy="66" r="4.5" fill="#FFFFFF" opacity="0.85"/><circle cx="113" cy="59" r="3.2" fill="#FFFFFF" opacity="0.75"/><circle cx="119" cy="52" r="2.2" fill="#FFFFFF" opacity="0.65"/>' : '')
        + (t.lv >= 2 ? artSnowflake(16, 34, 6) + artSnowflake(108, 30, 5) + artSparkle(26, 100, 3.5, '#FFFFFF') : '')
    })
  },

  // つららっこ（スーパーレア）：細長いつらら。雪の帽子、こどもで氷のかんむり、おとなで霜のマントと杖
  tsurara: {
    lift: -6,
    shadow: 20,
    face: { x: 60, y: 60, gap: 9, eyes: 'oval', mouth: 'smile' },
    draw: t => ({
      back: t.lv >= 2 ? '<path d="M44 50 Q16 72 20 106 Q40 96 60 104 Q80 96 100 106 Q104 72 76 50 Z" fill="#CFE9FF" opacity="0.8" stroke="#9CCBEB" stroke-width="1.5"/><path d="M98 34 L100 104" stroke="#8EC5F0" stroke-width="3.2" stroke-linecap="round"/>' : '',
      body: `<path d="M42 44 C42 28 78 28 78 44 L76 82 Q70 100 60 112 Q50 100 44 82 Z" fill="${t.color}" ${ART_OUTLINE}/>
        <path d="M50 48 L52 84" stroke="#FFFFFF" stroke-width="4" opacity="0.35" stroke-linecap="round"/>`,
      front: '<path d="M42 44 C42 28 78 28 78 44 Q73 49 68 44 Q64 51 60 44 Q56 51 52 44 Q47 49 42 44 Z" fill="#EAF6FF"/>'
        + (t.lv >= 1 ? '<path d="M47 34 L50 18 L54 32 Z M56 31 L60 10 L64 31 Z M66 32 L70 18 L73 34 Z" fill="#D6F0FF" stroke="#8EC5F0" stroke-width="1.5" stroke-linejoin="round"/>' : '')
        + (t.lv >= 2 ? artSnowflake(98, 32, 10) + artSparkle(14, 50, 4.5, '#FFFFFF') + artSparkle(30, 18, 3.5, '#BFEFFF') + artSparkle(112, 70, 3.5, '#FFFFFF') : '')
    })
  },

  // オーロラひめ（伝説）：オーロラ色の体と、すきとおった羽で浮かぶ。こどもでティアラ、おとなで大きな羽・光の輪・リボン
  aurora: {
    lift: -8,
    shadow: 22,
    face: { x: 60, y: 74, gap: 12, eyes: 'sparkle', mouth: 'smile' },
    draw: t => {
      const body = t.uid('aurora');
      const wing = t.uid('wing');
      t.def(`<linearGradient id="${body}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6DE0C8"/><stop offset="0.5" stop-color="#8B9CF0"/><stop offset="1" stop-color="#F59BD0"/></linearGradient>
        <linearGradient id="${wing}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.95"/><stop offset="1" stop-color="#BDEFFF" stop-opacity="0.7"/></linearGradient>`);
      const wingPair = d => `<path d="${d}" fill="url(#${wing})" stroke="#FFFFFF" stroke-width="1.5"/><path d="${d}" fill="url(#${wing})" stroke="#FFFFFF" stroke-width="1.5" transform="translate(120 0) scale(-1 1)"/>`;
      return {
        back: (t.lv >= 2 ? `<circle cx="60" cy="72" r="52" fill="none" stroke="url(#${body})" stroke-width="3" opacity="0.55"/>
            <path d="M42 98 C32 112 18 106 8 118" stroke="#F59BD0" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M78 98 C88 112 102 106 112 118" stroke="#6DE0C8" stroke-width="4" fill="none" stroke-linecap="round"/>` : '')
          + (t.lv >= 1 ? wingPair('M38 64 C24 28 -2 32 0 54 C2 70 22 72 38 72 Z') : '')
          + wingPair('M36 74 C18 56 4 62 8 76 C12 88 28 86 38 82 Z'),
        body: `<path d="M60 40 C80 40 92 56 92 74 C92 94 78 106 60 106 C42 106 28 94 28 74 C28 56 40 40 60 40 Z" fill="url(#${body})" ${ART_OUTLINE}/>${artShine(46, 54, 10, 6, -25, 0.45)}`,
        front: (t.lv >= 1 ? '<path d="M44 46 L47 32 L54 40 L60 25 L66 40 L73 32 L76 46 Q60 41 44 46 Z" fill="#F7E7A1" stroke="#C9A73E" stroke-width="1.6" stroke-linejoin="round"/><circle cx="60" cy="38" r="3.2" fill="#8BE3FF"/>' : '')
          + (t.lv >= 2 ? artSparkle(10, 30, 5, '#FFFFFF') + artSparkle(110, 26, 4.5, '#FFE3F3') + artSparkle(16, 100, 3.5, '#C9FFF3') + artSparkle(106, 96, 4, '#FFFFFF') + artSparkle(60, 8, 3.5, '#FFFFFF') : '')
      };
    }
  },

  // ===== 野菜・畑 =====

  // まめっち：おまめの形。頭にふたば、こどもで小さなおまめの仲間、おとなでふたばに花
  mamecchi: {
    face: { x: 62, y: 82, gap: 12, eyes: 'big', mouth: 'smile' },
    draw: t => ({
      back: '',
      body: `<path d="M24 82 C22 64 40 56 54 62 C62 66 68 64 76 60 C92 54 104 68 100 84 C96 100 80 106 62 106 C42 106 26 100 24 82 Z" fill="${t.color}" ${ART_OUTLINE}/>${artShine(42, 72, 8, 5, -15, 0.5)}`,
      front: '<path d="M64 62 Q63 52 64 46" stroke="#4C8A2A" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M64 48 C54 40 44 44 47 51 C53 55 60 53 64 48 Z" fill="#6DBB3C"/><path d="M64 46 C70 35 81 37 79 45 C75 50 68 50 64 46 Z" fill="#6DBB3C"/>'
        + (t.lv >= 1 ? `<circle cx="10" cy="100" r="6" fill="${t.color}" ${ART_OUTLINE}/><circle cx="110" cy="102" r="5" fill="${t.color}" ${ART_OUTLINE}/>` : '')
        + (t.lv >= 2 ? [[0, -5], [5, -1.5], [3, 4], [-3, 4], [-5, -1.5]].map(([dx, dy]) => `<circle cx="${64 + dx}" cy="${38 + dy}" r="3.4" fill="#F7A8C4"/>`).join('') + '<circle cx="64" cy="38" r="2.6" fill="#F2C94C"/>' + artSparkle(20, 56, 4) + artSparkle(104, 60, 3.5) : '')
    })
  },

  // にんじろう：下がとがった三角のにんじん。葉っぱの頭、こどもで小さな腕、おとなで背中に麦わら帽子
  ninjiro: {
    face: { x: 60, y: 58, gap: 11, eyes: 'brow', mouth: 'grin' },
    draw: t => ({
      back: t.lv >= 2 ? '<ellipse cx="92" cy="44" rx="17" ry="6" fill="#E9C46A" stroke="#B8902F" stroke-width="1.5" transform="rotate(18 92 44)"/><path d="M84 40 Q92 28 101 44 Z" fill="#E9C46A" stroke="#B8902F" stroke-width="1.5"/><path d="M85 41 Q93 37 100 45" stroke="#D9453B" stroke-width="2.5" fill="none"/>' : '',
      body: `<path d="M28 44 Q60 36 92 44 Q96 48 92 56 L66 104 Q60 112 54 104 L28 56 Q24 48 28 44 Z" fill="${t.color}" ${ART_OUTLINE}/>
        <path d="M40 74 h9 M70 80 h8 M52 92 h7" stroke="#C96A17" stroke-width="2.5" stroke-linecap="round"/>`,
      front: '<path d="M60 42 C52 30 47 22 51 14 C58 21 60 31 60 42 Z M60 42 C60 30 63 20 69 14 C71 24 66 34 60 42 Z M58 42 C48 36 40 34 36 28 C46 26 54 32 58 42 Z" fill="#4FAE5A"/>'
        + (t.lv >= 1 ? `<path d="M33 60 Q22 56 18 46 M87 60 Q98 56 102 46" stroke="${t.color}" stroke-width="6" fill="none" stroke-linecap="round"/>` : '')
        + (t.lv >= 2 ? artSparkle(16, 80, 4) + artSparkle(104, 84, 3.5) : '')
    })
  },

  // かぶらん（レア）：たまねぎ形の赤かぶ。大きな葉っぱ、こどもで黄色いリボン、おとなで葉っぱのかんむり
  kaburan: {
    face: { x: 60, y: 72, gap: 12, eyes: 'shine', mouth: 'cat' },
    draw: t => ({
      back: t.lv >= 2 ? '<path d="M60 44 C56 28 56 14 60 4 C64 14 64 28 60 44 Z" fill="#3F9A4B"/><path d="M58 44 C40 40 28 30 26 20 C40 22 52 30 58 44 Z M62 44 C80 40 92 30 94 20 C80 22 68 30 62 44 Z" fill="#5DBB66"/>' : '',
      body: `<path d="M60 40 C68 52 94 58 94 80 C94 98 78 106 60 106 C42 106 26 98 26 80 C26 58 52 52 60 40 Z" fill="${t.color}" ${ART_OUTLINE}/>
        <path d="M28 86 C34 104 86 104 92 86 C80 95 40 95 28 86 Z" fill="#F4E3EA"/>
        <path d="M60 106 q3 7 -1 12" stroke="#F4E3EA" stroke-width="3" fill="none" stroke-linecap="round"/>${artShine(44, 64, 7, 4, -30, 0.35)}`,
      front: '<path d="M60 44 C46 34 40 18 48 12 C56 18 60 30 60 44 Z" fill="#4FAE5A"/><path d="M60 44 C72 30 86 22 90 28 C86 38 72 42 60 44 Z" fill="#4FAE5A"/><path d="M60 44 C56 34 52 24 49 16 M60 44 C70 36 80 30 87 28" stroke="#2F7D3A" stroke-width="1.5" fill="none"/>'
        + (t.lv >= 1 ? '<path d="M60 42 L48 35 L49 48 Z M60 42 L72 35 L71 48 Z" fill="#F6C945" stroke="#C99A1E" stroke-width="1.2" stroke-linejoin="round"/><circle cx="60" cy="42" r="3.2" fill="#E6B325"/>' : '')
        + (t.lv >= 2 ? artSparkle(16, 60, 4) + artSparkle(104, 66, 4) + '<path d="M106 90 c-3 -4 -9 -1 -6 4 l6 5 l6 -5 c3 -5 -3 -8 -6 -4 Z" fill="#F28BA8"/>' : '')
    })
  },

  // きのこぼう（レア）：きのこの形。かさに水玉、こどもで小枝のつえ、おとなで小さなきのこの子分
  kinokobo: {
    face: { x: 60, y: 86, gap: 9, eyes: 'dot', mouth: 'smile' },
    draw: t => ({
      back: t.lv >= 2 ? `<path d="M6 100 L18 100 Q19 108 16 110 L8 110 Q5 108 6 100 Z" fill="#F3E3C3" ${ART_OUTLINE}/><path d="M0 100 C0 86 24 86 24 100 Z" fill="${t.color}" ${ART_OUTLINE}/><circle cx="9" cy="94" r="2.4" fill="#FFF6E8"/>` : '',
      body: `<path d="M42 70 L78 70 Q84 92 76 106 Q60 110 44 106 Q36 92 42 70 Z" fill="#F3E3C3" ${ART_OUTLINE}/>
        <path d="M20 68 C20 36 100 36 100 68 C100 76 20 76 20 68 Z" fill="${t.color}" ${ART_OUTLINE}/>
        <circle cx="40" cy="52" r="6.5" fill="#FFF6E8"/><circle cx="63" cy="45" r="5" fill="#FFF6E8"/><circle cx="82" cy="56" r="6" fill="#FFF6E8"/><circle cx="29" cy="64" r="3.5" fill="#FFF6E8"/><circle cx="92" cy="66" r="3" fill="#FFF6E8"/>`,
      front: (t.lv >= 1 ? '<path d="M94 76 L106 110" stroke="#7A5232" stroke-width="4" stroke-linecap="round"/><path d="M99 88 l7 -4" stroke="#7A5232" stroke-width="3" stroke-linecap="round"/><path d="M106 84 C110 78 116 80 114 85 C111 88 108 87 106 84 Z" fill="#6DBB3C"/>' : '')
        + (t.lv >= 2 ? '<path d="M66 42 C64 32 72 26 80 28 C78 36 72 40 66 42 Z" fill="#6DBB3C"/>' + artSparkle(110, 40, 4) + artSparkle(12, 50, 3.5) : '')
    })
  },

  // なすのとの（スーパーレア）：二本足で立つなす。ヘタのかんむり、こどもで金の扇子、おとなで赤いマントと金の冠
  nasutono: {
    face: { x: 60, y: 64, gap: 11, eyes: 'happy', mouth: 'smile' },
    draw: t => ({
      back: t.lv >= 2 ? '<path d="M36 56 Q14 88 20 106 L100 106 Q106 88 84 56 Z" fill="#C62828"/><path d="M20 106 L100 106" stroke="#F2C94C" stroke-width="4"/><path d="M36 56 Q14 88 20 106" stroke="#F2C94C" stroke-width="2.5" fill="none"/><path d="M84 56 Q106 88 100 106" stroke="#F2C94C" stroke-width="2.5" fill="none"/>' : '',
      body: `<path d="M50 96 V106 M70 96 V106" stroke="#4A2A73" stroke-width="6" stroke-linecap="round"/><ellipse cx="47" cy="108" rx="7" ry="3.5" fill="#4A2A73"/><ellipse cx="73" cy="108" rx="7" ry="3.5" fill="#4A2A73"/>
        <path d="M60 32 C78 32 88 50 88 66 C90 88 78 100 60 100 C42 100 30 88 32 66 C32 50 42 32 60 32 Z" fill="${t.color}" ${ART_OUTLINE}/>${artShine(44, 52, 7, 12, 20, 0.3)}`,
      front: '<path d="M60 28 V16" stroke="#3F8F3A" stroke-width="4.5" stroke-linecap="round"/><path d="M38 42 L46 30 L52 38 L60 26 L68 38 L74 30 L82 42 Q60 50 38 42 Z" fill="#3F8F3A" stroke="#2D6B29" stroke-width="1.2" stroke-linejoin="round"/>'
        + (t.lv >= 1 ? `<path d="M86 72 Q97 68 101 58" stroke="${t.color}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M101 60 L90 40 A22 22 0 0 1 116 46 Z" fill="#F2C94C" stroke="#C99A1E" stroke-width="1.5" stroke-linejoin="round"/><path d="M101 60 L96 42 M101 60 L103 40 M101 60 L110 43" stroke="#C99A1E" stroke-width="1"/>` : '')
        + (t.lv >= 2 ? '<path d="M50 18 L52 6 L56 12 L60 4 L64 12 L68 6 L70 18 Z" fill="#F2C94C" stroke="#C99A1E" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="13" r="2" fill="#E53935"/>' + artSparkle(12, 36, 4.5) + artSparkle(24, 16, 3.5) : '')
    })
  },

  // ===== 海・魚 =====

  // ぷかりん：つりがね形のくらげ。ゆらゆらの足、こどもで泡、おとなでいそぎんちゃくの髪かざり
  pukarin: {
    lift: -6,
    shadow: 22,
    face: { x: 60, y: 66, gap: 12, eyes: 'happy', mouth: 'o' },
    draw: t => {
      const legs = (t.lv >= 2 ? [32, 44, 56, 66, 78, 88] : [38, 52, 68, 82]).map((x, i) => `<path d="M${x} 80 q${i % 2 ? 4 : -4} 8 0 14 q${i % 2 ? -4 : 4} 7 0 14" stroke="#EE8FC2" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('');
      return {
        back: legs,
        body: `<path d="M24 76 C24 44 96 44 96 76 Q96 82 90 82 L30 82 Q24 82 24 76 Z" fill="${t.color}" ${ART_OUTLINE}/>
          <path d="M28 80 q4 6 8 0 q4 6 8 0 q4 6 8 0 q4 6 8 0 q4 6 8 0 q4 6 8 0 q4 6 8 0 q4 6 8 0" fill="${t.color}" stroke="rgba(0,0,0,0.12)" stroke-width="1.2"/>
          <path d="M36 58 q8 -10 20 -10" stroke="#FFFFFF" stroke-width="3.5" opacity="0.7" fill="none" stroke-linecap="round"/>`,
        front: (t.lv >= 1 ? artBubbles([[12, 50, 5], [106, 40, 4], [112, 58, 2.6]]) : '')
          + (t.lv >= 2 ? [0, 72, 144, 216, 288].map(deg => `<ellipse cx="86" cy="44" rx="2.6" ry="6" fill="#FF9F68" transform="rotate(${deg} 86 50)"/>`).join('') + '<circle cx="86" cy="50" r="3" fill="#FFD166"/>' + artSparkle(20, 30, 3.5, '#FFFFFF') : '')
      };
    }
  },

  // ちびうお：横向きのしずく形の魚。しっぽとせびれ、こどもでしま模様と泡、おとなで大きなむなびれ
  chibiuo: {
    face: { x: 46, y: 72, gap: 9, eyes: 'big', mouth: 'o' },
    draw: t => ({
      back: `<path d="M88 76 L112 58 Q105 76 112 94 Z" fill="#279483" ${ART_OUTLINE}/><path d="M44 54 Q58 34 74 54 Z" fill="#279483" ${ART_OUTLINE}/>`,
      body: `<path d="M22 76 C22 56 42 48 60 50 C78 52 90 64 94 76 C90 88 78 100 60 102 C42 104 22 96 22 76 Z" fill="${t.color}" ${ART_OUTLINE}/>
        <path d="M30 88 Q50 104 78 96 Q54 96 30 88 Z" fill="#A8E6DC"/>`,
      front: (t.lv >= 1 ? '<path d="M70 56 Q65 76 70 97 M80 62 Q76 76 80 92" stroke="#FFFFFF" stroke-width="3" opacity="0.5" fill="none" stroke-linecap="round"/>' + artBubbles([[8, 54, 4], [4, 40, 2.6]]) : '')
        + (t.lv >= 2 ? `<path d="M62 84 Q78 80 82 92 Q72 96 62 90 Z" fill="#279483"/>` + artSparkle(100, 40, 4, '#FFFFFF') + artSparkle(14, 100, 3.5, '#BFFFF3') : '')
    })
  },

  // ほたてん（レア）：おうぎ形の貝がら。頭に真珠、こどもで真珠のネックレス、おとなで海そうと真珠が増える
  hotaten: {
    face: { x: 60, y: 66, gap: 12, eyes: 'shine', mouth: 'smile' },
    draw: t => {
      const tops = [[32, 62], [38, 46], [50, 37], [70, 37], [82, 46], [88, 62]];
      const ribs = tops.map(([px, py]) => `M${(60 + (px - 60) * 0.72).toFixed(1)} ${(106 + (py - 106) * 0.72).toFixed(1)} L${(60 + (px - 60) * 0.96).toFixed(1)} ${(106 + (py - 106) * 0.96).toFixed(1)}`).join(' ');
      return {
        back: t.lv >= 2 ? '<path d="M14 108 C8 92 20 86 14 72 C10 62 18 56 16 48" stroke="#4FAE5A" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M106 108 C112 96 102 90 108 80" stroke="#3F9A4B" stroke-width="4.5" fill="none" stroke-linecap="round"/>' : '',
        body: `<path d="M50 100 L46 108 L74 108 L70 100 Z" fill="${t.color}" ${ART_OUTLINE}/>
          <path d="M60 104 L30 70 C22 48 40 34 60 34 C80 34 98 48 90 70 Z" fill="${t.color}" ${ART_OUTLINE} stroke-linejoin="round"/>
          <path d="${ribs}" stroke="#E0A07C" stroke-width="2.4" stroke-linecap="round"/>`,
        front: '<circle cx="60" cy="30" r="6.5" fill="#FFFFFF" stroke="#E5DCE8" stroke-width="1.5"/><circle cx="58" cy="28" r="2" fill="#F3EEF6"/>'
          + (t.lv >= 1 ? [40, 47, 54, 60, 66, 73, 80].map((x, i) => `<circle cx="${x}" cy="${87 + Math.abs(i - 3) * -1.4 + 4}" r="2.6" fill="#FFFFFF" stroke="rgba(0,0,0,0.14)" stroke-width="0.8"/>`).join('') : '')
          + (t.lv >= 2 ? '<circle cx="48" cy="32" r="4" fill="#FCE4EC" stroke="#E5DCE8" stroke-width="1.2"/><circle cx="72" cy="32" r="4" fill="#E3F2FD" stroke="#E5DCE8" stroke-width="1.2"/>' + artSparkle(28, 24, 4, '#FFFFFF') + artSparkle(96, 30, 4, '#FFF3B0') : '')
      };
    }
  },

  // たこまる（スーパーレア）：くるんとした6本の足。はちまき、こどもで吸ばんと泡、おとなで金色のはちまきと星
  takomaru: {
    face: { x: 60, y: 66, gap: 11, eyes: 'oval', mouth: 'pout' },
    draw: t => {
      const legs = [[34, -1], [45, -1], [55, -1], [65, 1], [75, 1], [86, 1]].map(([x, dir]) => `M${x} 76 Q${x - dir * 7} 96 ${x + dir * 3} 103 q${dir * 6} 4 ${dir * 9} -3`).join(' ');
      return {
        back: `<path d="${legs}" stroke="rgba(0,0,0,0.2)" stroke-width="11" fill="none" stroke-linecap="round"/><path d="${legs}" stroke="${t.color}" stroke-width="8.5" fill="none" stroke-linecap="round"/>`
          + (t.lv >= 1 ? [[30, 96], [43, 100], [77, 100], [90, 96]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#FFD3C9"/>`).join('') : ''),
        body: `<path d="M28 72 C28 36 92 36 92 72 C92 84 28 84 28 72 Z" fill="${t.color}" ${ART_OUTLINE}/>${artShine(44, 50, 8, 5, -25, 0.45)}`,
        front: `<path d="M29 54 Q60 44 91 54 L91 61 Q60 51 29 61 Z" fill="${t.lv >= 2 ? '#F2C94C' : '#FFFFFF'}" stroke="rgba(0,0,0,0.15)" stroke-width="1.2"/>`
          + `<path d="M91 56 L106 50 L103 58 Z M91 58 L104 64 L96 66 Z" fill="${t.lv >= 2 ? '#F2C94C' : '#FFFFFF'}" stroke="rgba(0,0,0,0.15)" stroke-width="1.2" stroke-linejoin="round"/>`
          + (t.lv >= 1 ? artBubbles([[14, 52, 4.5], [8, 40, 3], [110, 80, 3.5]]) : '')
          + (t.lv >= 2 ? artSparkle(60, 52, 4, '#E53935') + artSparkle(16, 76, 4) + artSparkle(110, 34, 4.5) + artSparkle(100, 104, 3.5) : '')
      };
    }
  },

  // しんかいのぬし（伝説）：深い海のひとで。頭から光るちょうちん、こどもで真珠のかんむり、おとなで光のオーラと小魚
  shinkai: {
    lift: -2,
    shadow: 34,
    face: { x: 60, y: 74, gap: 10, eyes: 'big', mouth: 'fang' },
    draw: t => {
      const glow = t.uid('glow');
      t.def(`<radialGradient id="${glow}"><stop offset="0" stop-color="#9FF3FF" stop-opacity="0.55"/><stop offset="1" stop-color="#9FF3FF" stop-opacity="0"/></radialGradient>`);
      const spots = (t.lv >= 1 ? [[60, 40], [32, 64], [88, 64], [42, 96], [78, 96], [60, 56]] : [[32, 64], [88, 64]])
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#7FE7FF" opacity="0.9"/>`).join('');
      return {
        back: t.lv >= 2 ? `<circle cx="60" cy="70" r="60" fill="url(#${glow})"/>` : '',
        body: artRoundStar(60, 72, 5, 46, 22, t.color, 10) + spots,
        front: `<path d="M60 30 Q58 8 80 4" stroke="#3D4E8A" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="82" cy="5" r="10" fill="url(#${glow})"/><circle cx="82" cy="5" r="5" fill="#BFFAFF" stroke="#7FE7FF" stroke-width="1.5"/>`
          + (t.lv >= 1 ? '<path d="M47 36 L50 24 L55 31 L60 20 L65 31 L70 24 L73 36 Z" fill="#E9ECF7" stroke="#AEB6D6" stroke-width="1.4" stroke-linejoin="round"/>' + [50, 60, 70].map(x => `<circle cx="${x}" cy="34" r="2.2" fill="#FFFFFF"/>`).join('') : '')
          + (t.lv >= 2 ? '<path d="M6 40 l8 -4 v8 Z M14 40 q4 -5 8 0 q-4 5 -8 0 Z" fill="#7FE7FF"/><path d="M104 100 l8 -4 v8 Z M112 100 q4 -5 8 0 q-4 5 -8 0 Z" fill="#FFD166"/>' + artSparkle(14, 20, 4.5, '#9FF3FF') + artSparkle(110, 40, 4, '#FFFFFF') + artSparkle(10, 104, 3.5, '#9FF3FF') : '')
      };
    }
  },

  // ===== パン・お菓子 =====

  // トーストン：四角い食パン。頭にバター、こどもではちみつがとろり、おとなで湯気ときらきら
  toaston: {
    face: { x: 60, y: 76, gap: 12, eyes: 'line', mouth: 'smile' },
    draw: t => ({
      back: '',
      body: `<path d="M30 60 C26 40 46 36 52 44 C56 34 66 34 70 44 C76 36 96 40 90 60 L88 104 Q88 106 86 106 L34 106 Q32 106 32 104 Z" fill="#B9804A" ${ART_OUTLINE}/>
        <path d="M37 62 C34 48 48 45 53 51 C57 43 65 43 68 51 C74 46 88 49 84 62 L82 100 L38 100 Z" fill="${t.color}"/>`,
      front: '<rect x="51" y="33" width="18" height="11" rx="2.5" fill="#FFE58A" stroke="#E6C65A" stroke-width="1.4" transform="rotate(-6 60 38)"/>'
        + (t.lv >= 1 ? '<path d="M56 43 q0 9 3 11 q3 -2 2 -11 Z" fill="#F5B731"/>' : '')
        + (t.lv >= 2 ? '<path d="M38 28 q-5 -6 0 -12 q5 -6 0 -12 M82 28 q-5 -6 0 -12 q5 -6 0 -12" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>' + artSparkle(14, 66, 4) + artSparkle(106, 72, 3.5) : '')
    })
  },

  // こんぺいとん：とげとげの星。こどもで砂糖のきらきら、おとなで色ちがいの小さな仲間
  konpeiton: {
    face: { x: 60, y: 74, gap: 10, eyes: 'dot', mouth: 'cat' },
    draw: t => ({
      back: t.lv >= 2 ? artRoundStar(10, 98, 8, 11, 8, '#FFE66B', 4) + artRoundStar(110, 96, 8, 10, 7.5, '#A6EBD0', 4) : '',
      body: artRoundStar(60, 74, 10, 36, 28, t.color, 8) + artShine(46, 60, 7, 4, -30, 0.55),
      front: (t.lv >= 1 ? artSparkle(22, 40, 4, '#FFFFFF') + artSparkle(98, 44, 3.5, '#FFFFFF') + artSparkle(60, 30, 3, '#FFFFFF') : '')
        + (t.lv >= 2 ? artSparkle(14, 66, 3.5) + artSparkle(106, 66, 3.5) : '')
    })
  },

  // ぷるりん（レア）：台形のプリン。カラメルの帽子、こどもでさくらんぼ、おとなでクリームとミントの葉
  pururin: {
    face: { x: 60, y: 82, gap: 12, eyes: 'big', mouth: 'tongue' },
    draw: t => ({
      back: '<ellipse cx="60" cy="104" rx="40" ry="6.5" fill="#FFFFFF" stroke="rgba(0,0,0,0.12)" stroke-width="1.5"/>',
      body: `<path d="M38 54 Q60 48 82 54 L92 98 Q60 106 28 98 Z" fill="${t.color}" ${ART_OUTLINE} stroke-linejoin="round"/>
        <path d="M38 54 Q60 48 82 54 L84 62 Q78 70 72 63 Q66 72 60 63 Q54 72 48 63 Q42 70 36 62 Z" fill="#9A5B2B"/>`,
      front: (t.lv >= 1 ? '<path d="M60 48 Q62 38 70 34" stroke="#4C8A2A" stroke-width="2" fill="none"/><circle cx="58" cy="47" r="6" fill="#D7263D"/><circle cx="56" cy="45" r="1.6" fill="#FFFFFF" opacity="0.8"/>' : '')
        + (t.lv >= 2 ? '<path d="M18 102 C14 94 24 90 26 96 C30 90 38 96 34 102 Z M86 102 C82 94 92 90 94 96 C98 90 106 96 102 102 Z" fill="#FFFDF7" stroke="rgba(0,0,0,0.12)" stroke-width="1.2"/><path d="M66 46 C70 40 78 40 78 44 C74 48 70 48 66 46 Z" fill="#5DBB66"/>' + artSparkle(16, 54, 4) + artSparkle(106, 60, 3.5) : '')
    })
  },

  // ドーナりん（レア）：まんなかに穴のあいたドーナツ。こどもでカラースプレー、おとなでリボンとチョコがけ
  donarin: {
    face: { x: 60, y: 89, gap: 11, eyes: 'wink', mouth: 'smile' },
    draw: t => {
      const hole = 'M50 62 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 Z';
      const sprinkles = [[38, 64, 30, '#F28BA8'], [46, 54, -20, '#FFD166'], [76, 54, 40, '#6FB3F2'], [84, 66, -30, '#F28BA8'], [40, 76, 60, '#6FB3F2'], [80, 76, 10, '#FFD166'], [60, 48, 80, '#F28BA8']];
      return {
        back: '',
        body: `<path d="M26 74 a34 34 0 1 0 68 0 a34 34 0 1 0 -68 0 Z ${hole}" fill="#D9A066" fill-rule="evenodd" ${ART_OUTLINE}/>
          <path d="M30 72 C28 46 92 46 90 72 Q88 80 84 76 Q80 86 74 78 Q68 84 62 80 Q56 88 50 80 Q42 86 38 78 Q32 82 30 72 Z ${hole}" fill="${t.color}" fill-rule="evenodd"/>
          <circle cx="60" cy="62" r="10" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="1.5"/>`,
        front: (t.lv >= 1 ? sprinkles.map(([x, y, r, c]) => `<rect x="${x - 3}" y="${y - 1.2}" width="6" height="2.4" rx="1.2" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('') : '')
          + (t.lv >= 2 ? '<path d="M34 60 q8 6 14 -4 M72 56 q8 8 14 2" stroke="#6B3E26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M92 50 L82 43 L82 57 Z M92 50 L102 43 L102 57 Z" fill="#F28BA8" stroke="#D9667F" stroke-width="1.2" stroke-linejoin="round"/><circle cx="92" cy="50" r="3" fill="#D9667F"/>' + artSparkle(14, 44, 4) + artSparkle(14, 96, 3.5) : '')
      };
    }
  },

  // いちごショーテ（スーパーレア）：三角のショートケーキ。いちご、こどもでクリームとリボン、おとなで金のティアラ
  shortcake: {
    face: { x: 60, y: 80, gap: 10, eyes: 'lashes', mouth: 'smile' },
    draw: t => ({
      back: t.lv >= 2 ? '<ellipse cx="60" cy="106" rx="46" ry="7" fill="#FFFFFF" stroke="#F2C1CF" stroke-width="2" stroke-dasharray="3 3"/>' : '',
      body: `<path d="M60 34 L94 100 Q95 106 88 106 L32 106 Q25 106 26 100 Z" fill="${t.color}" ${ART_OUTLINE} stroke-linejoin="round"/>
        <path d="M44.7 63.5 L75.3 63.5 L77.1 67 L42.9 67 Z M31.6 94 L88.4 94 L90.3 97.6 L29.7 97.6 Z" fill="#F28BA8"/>`,
      front: '<path d="M60 42 C49 36 49 22 60 24 C71 22 71 36 60 42 Z" fill="#E53950"/><path d="M54 24 L60 18 L66 24 L60 27 Z" fill="#4FAE5A"/>'
        + [[56, 30], [64, 30], [60, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#FFE58A"/>`).join('')
        + (t.lv >= 1 ? '<path d="M24 102 C20 94 30 90 32 96 C36 90 44 96 40 102 Z M80 102 C76 94 86 90 88 96 C92 90 100 96 96 102 Z" fill="#FFFDF7" stroke="rgba(0,0,0,0.12)" stroke-width="1.2"/><path d="M82 72 L92 66 L92 78 Z M82 72 L72 66 L72 78 Z" fill="#F28BA8" stroke="#D9667F" stroke-width="1" stroke-linejoin="round"/>' : '')
        + (t.lv >= 2 ? '<path d="M44 22 L46 8 L53 15 L60 4 L67 15 L74 8 L76 22 Q60 18 44 22 Z" fill="#F2C94C" stroke="#C99A1E" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="12" r="2.4" fill="#E53950"/>'
          + artSparkle(18, 50, 4.5) + artSparkle(102, 46, 4) + '<path d="M16 80 c-2.5 -3.5 -7.5 -1 -5 3.5 l5 4.5 l5 -4.5 c2.5 -4.5 -2.5 -7 -5 -3.5 Z M106 84 c-2 -3 -6 -1 -4 3 l4 3.5 l4 -3.5 c2 -4 -2 -6 -4 -3 Z" fill="#F28BA8"/>' : '')
    })
  },

  // ===== 調味料・スパイス =====

  // からしん：細長いチューブ。こどもで小さな腕、おとなで「ぴりっ」のいなずま
  karashin: {
    face: { x: 60, y: 62, gap: 10, eyes: 'dot', mouth: 'fang' },
    draw: t => ({
      back: '',
      body: `<rect x="50" y="26" width="20" height="16" rx="4" fill="#F4EFE0" ${ART_OUTLINE}/><path d="M53 30 v8 M58 30 v8 M63 30 v8 M68 30 v8" stroke="rgba(0,0,0,0.12)" stroke-width="1.4"/>
        <path d="M40 46 Q40 40 46 40 L74 40 Q80 40 80 46 L82 94 L88 106 L32 106 L38 94 Z" fill="${t.color}" ${ART_OUTLINE} stroke-linejoin="round"/>
        <rect x="41" y="80" width="38" height="8" rx="2" fill="#FFFFFF" opacity="0.6"/><path d="M36 101 h48" stroke="rgba(0,0,0,0.2)" stroke-width="1.6"/>
        <path d="M45 46 V74" stroke="#FFFFFF" stroke-width="3" opacity="0.4" stroke-linecap="round"/>`,
      front: (t.lv >= 1 ? `<path d="M39 66 Q29 62 26 53 M81 66 Q91 62 94 53" stroke="${t.color}" stroke-width="5" fill="none" stroke-linecap="round"/>` : '')
        + (t.lv >= 2 ? '<path d="M16 34 l6 6 l-4 2 l6 7 M104 34 l-6 6 l4 2 l-6 7" stroke="#F2A900" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' + artSparkle(20, 92, 3.5) + artSparkle(102, 90, 4) : '')
    })
  },

  // こしょまる：二本足で立つ、こしょうのつぶ。赤いくつ、こどもでくしゃみのけむり、おとなでシルクハット
  koshomaru: {
    face: { x: 60, y: 66, gap: 10, eyes: 'shine', mouth: 'grin' },
    draw: t => ({
      back: '',
      body: `<path d="M50 90 V102 M70 90 V102" stroke="#3E3B37" stroke-width="6" stroke-linecap="round"/><ellipse cx="47" cy="105" rx="8" ry="4" fill="#C0392B"/><ellipse cx="73" cy="105" rx="8" ry="4" fill="#C0392B"/>
        <circle cx="60" cy="68" r="28" fill="${t.color}" ${ART_OUTLINE}/>
        ${[[42, 54], [76, 50], [80, 80], [40, 84], [66, 88], [52, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#8C877F"/>`).join('')}
        <rect x="53" y="36" width="14" height="6" rx="3" fill="#8C877F"/><circle cx="60" cy="33" r="3.2" fill="#8C877F"/>`,
      front: (t.lv >= 1 ? '<circle cx="96" cy="72" r="4" fill="#D8D4CC" opacity="0.85"/><circle cx="104" cy="66" r="3" fill="#D8D4CC" opacity="0.7"/><circle cx="110" cy="60" r="2" fill="#D8D4CC" opacity="0.6"/>' : '')
        + (t.lv >= 2 ? '<rect x="46" y="24" width="28" height="4" rx="2" fill="#1E1E1E"/><rect x="51" y="6" width="18" height="19" rx="2" fill="#1E1E1E"/><rect x="51" y="19" width="18" height="4" fill="#D9453B"/>' + artSparkle(18, 44, 4) + artSparkle(100, 36, 3.5) : '')
    })
  },

  // わさびん（レア）：しずく形。でこぼこの肌とハートの葉っぱ、こどもで葉っぱが2枚、おとなで「つーん」の線
  wasabin: {
    face: { x: 60, y: 80, gap: 11, eyes: 'mischief', mouth: 'tongue' },
    draw: t => {
      const leaf = (x, y, r) => `<path d="M${x} ${y + r} C${x - r * 1.4} ${y} ${x - r * 0.6} ${y - r * 1.1} ${x} ${y - r * 0.3} C${x + r * 0.6} ${y - r * 1.1} ${x + r * 1.4} ${y} ${x} ${y + r} Z" fill="#4FAE5A" stroke="#2F7D3A" stroke-width="1.2"/>`;
      return {
        back: t.lv >= 2 ? '<path d="M60 36 Q60 22 60 12" stroke="#3F8F3A" stroke-width="2.5" fill="none"/>' + leaf(60, 8, 7) : '',
        body: `<path d="M60 34 C70 52 90 64 90 82 C90 98 76 106 60 106 C44 106 30 98 30 82 C30 64 50 52 60 34 Z" fill="${t.color}" ${ART_OUTLINE}/>
          <path d="M42 94 q3 -3 6 0 M68 98 q3 -3 6 0 M76 74 q3 -3 6 0 M38 72 q3 -3 6 0 M50 58 q3 -3 6 0" stroke="#4E8F3E" stroke-width="2" fill="none" stroke-linecap="round"/>`,
        front: '<path d="M58 38 Q54 26 44 20" stroke="#3F8F3A" stroke-width="2.5" fill="none"/>' + leaf(42, 17, 8)
          + (t.lv >= 1 ? '<path d="M62 38 Q68 26 78 22" stroke="#3F8F3A" stroke-width="2.5" fill="none"/>' + leaf(80, 19, 7) : '')
          + (t.lv >= 2 ? '<path d="M18 58 l-8 -4 M16 68 h-9 M18 78 l-8 4 M102 58 l8 -4 M104 68 h9 M102 78 l8 4" stroke="#6FB35A" stroke-width="2.6" stroke-linecap="round"/>' + artSparkle(24, 32, 4) + artSparkle(100, 96, 3.5) : '')
      };
    }
  },

  // ソースケ（レア）：ソースのびん。顔はラベルの上、こどもで蝶ネクタイ、おとなで片めがね
  sosuke: {
    face: { x: 60, y: 79, gap: 10, eyes: 'oval', mouth: 'grin' },
    draw: t => ({
      back: '',
      body: `<rect x="50" y="22" width="20" height="13" rx="3" fill="#C0392B" ${ART_OUTLINE}/>
        <path d="M52 34 L68 34 L68 46 Q86 54 86 68 L86 100 Q86 106 80 106 L40 106 Q34 106 34 100 L34 68 Q34 54 52 46 Z" fill="${t.color}" ${ART_OUTLINE} stroke-linejoin="round"/>
        <rect x="38" y="66" width="44" height="30" rx="6" fill="#FFF4DE" stroke="rgba(0,0,0,0.1)" stroke-width="1"/>
        <path d="M40 72 V62 Q40 56 46 52" stroke="#FFFFFF" stroke-width="3" opacity="0.3" fill="none" stroke-linecap="round"/>`,
      front: (t.lv >= 1 ? '<path d="M60 47 L49 41 L49 53 Z M60 47 L71 41 L71 53 Z" fill="#E9C46A" stroke="#B8902F" stroke-width="1.2" stroke-linejoin="round"/><circle cx="60" cy="47" r="2.8" fill="#B8902F"/>' : '')
        + (t.lv >= 2 ? '<circle cx="70" cy="79" r="7.5" fill="none" stroke="#C99A1E" stroke-width="2"/><path d="M77 81 Q82 92 78 100" stroke="#C99A1E" stroke-width="1.2" fill="none"/><path d="M66 35 q3 4 1 9 q-3 -2 -1 -9 Z" fill="#6E3A20"/>' + artSparkle(18, 60, 4) + artSparkle(102, 56, 3.5) : '')
    })
  },

  // とうがらしん（スーパーレア）：くるんと曲がった三日月形。ヘタの帽子、こどもでほのお、おとなで大きなほのおのオーラ
  togarashin: {
    face: { x: 56, y: 58, gap: 9, eyes: 'brow', mouth: 'fang' },
    draw: t => ({
      back: (t.lv >= 2 ? '<path d="M14 100 C2 70 18 40 36 28 C34 44 44 46 48 34 C58 48 52 58 62 50 C80 62 96 76 104 100 Z" fill="#FFB347" opacity="0.85"/><path d="M30 98 C22 78 32 60 42 52 C42 62 50 64 54 58 C62 70 76 80 82 98 Z" fill="#FFE066" opacity="0.8"/>' : '')
        + (t.lv >= 1 ? '<path d="M26 72 C16 58 22 44 30 38 C30 48 36 50 38 44 C42 52 40 62 36 72 Z" fill="#FF9F43"/><path d="M84 60 C94 50 92 38 86 32 C86 40 82 42 80 38 C76 44 78 52 80 60 Z" fill="#FF9F43"/>' : ''),
      body: `<path d="M38 38 C60 32 78 44 78 62 C78 80 74 92 96 106 C72 112 44 102 36 84 C28 66 26 42 38 38 Z" fill="${t.color}" ${ART_OUTLINE}/>${artShine(44, 50, 6, 4, -30, 0.4)}`,
      front: '<path d="M52 32 Q50 20 58 14" stroke="#3F8F3A" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M36 42 C38 30 60 28 66 38 C58 35 46 37 36 42 Z" fill="#3F8F3A"/>'
        + (t.lv >= 2 ? artSparkle(16, 30, 4.5, '#FFD166') + artSparkle(104, 40, 4, '#FFD166') + artSparkle(110, 88, 3.5, '#FFB347') : '')
    })
  },

  // ===== キッチン道具 =====

  // スプーンすけ：細長いスプーン。こどもで小さな腕、おとなで青いリボンときらきら
  spoonsuke: {
    face: { x: 60, y: 54, gap: 10, eyes: 'happy', mouth: 'grin' },
    draw: t => ({
      back: '',
      body: `<ellipse cx="60" cy="105" rx="12" ry="4" fill="${t.color}" ${ART_OUTLINE}/><rect x="54" y="74" width="12" height="32" rx="6" fill="${t.color}" ${ART_OUTLINE}/>
        <ellipse cx="60" cy="52" rx="24" ry="28" fill="${t.color}" ${ART_OUTLINE}/>
        <ellipse cx="60" cy="54" rx="18" ry="22" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="2"/>${artShine(49, 40, 4, 9, 20, 0.65)}`,
      front: (t.lv >= 1 ? `<path d="M55 86 Q45 82 40 74 M65 86 Q75 82 80 74" stroke="${t.color}" stroke-width="4" fill="none" stroke-linecap="round"/>` : '')
        + (t.lv >= 2 ? '<path d="M60 92 L50 86 L50 98 Z M60 92 L70 86 L70 98 Z" fill="#5C8FD6" stroke="#3E6DB0" stroke-width="1.2" stroke-linejoin="round"/><circle cx="60" cy="92" r="2.6" fill="#3E6DB0"/>' + artSparkle(24, 30, 4.5, '#FFFFFF') + artSparkle(96, 36, 4) + artSparkle(98, 80, 3.5, '#FFFFFF') : '')
    })
  },

  // ミトンちゃん：ギンガムチェックのミトン。こどもでつり下げの輪とハートのワッペン、おとなで星のワッペンと湯気
  mitten: {
    face: { x: 66, y: 62, gap: 9, eyes: 'oval', mouth: 'open' },
    draw: t => {
      const check = t.uid('check');
      t.def(`<pattern id="${check}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#FFF5F3"/><rect width="5" height="10" fill="${t.color}" opacity="0.4"/><rect width="10" height="5" fill="${t.color}" opacity="0.4"/></pattern>`);
      return {
        back: '',
        body: `<path d="M42 74 C28 72 20 60 26 52 C32 46 40 52 44 60 Z" fill="url(#${check})" ${ART_OUTLINE}/>
          <path d="M42 106 L40 60 C40 40 52 30 66 30 C80 30 88 42 88 60 L86 106 Z" fill="url(#${check})" ${ART_OUTLINE}/>
          <rect x="37" y="92" width="54" height="15" rx="5" fill="#FFF8F2" ${ART_OUTLINE}/>`,
        front: (t.lv >= 1 ? `<path d="M88 98 q12 0 12 -12" stroke="${t.color}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M50 84 c-2.5 -3.5 -7.5 -1 -5 3.5 l5 4 l5 -4 c2.5 -4.5 -2.5 -7 -5 -3.5 Z" fill="#E86A92"/>` : '')
          + (t.lv >= 2 ? artSparkle(80, 84, 5, '#F2C94C') + '<path d="M60 22 q-5 -5 0 -10 q5 -5 0 -10 M74 22 q-5 -5 0 -10 q5 -5 0 -10" stroke="#C9CED2" stroke-width="3" fill="none" stroke-linecap="round"/>' + artSparkle(16, 36, 4) + artSparkle(104, 50, 3.5) : '')
      };
    }
  },

  // やかんぼう（レア）：丸いやかん。持ち手と注ぎ口、湯気。こどもで花もよう、おとなで湯気が増える
  yakanbo: {
    face: { x: 58, y: 80, gap: 11, eyes: 'dot', mouth: 'open' },
    draw: t => ({
      back: `<path d="M36 62 C36 28 84 28 84 62" stroke="#2B2F2C" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M86 84 L108 62 L113 67 L94 94 Z" fill="${t.color}" ${ART_OUTLINE} stroke-linejoin="round"/>`,
      body: `<path d="M28 94 C24 70 40 54 60 54 C80 54 96 70 92 94 Q92 104 82 104 L38 104 Q28 104 28 94 Z" fill="${t.color}" ${ART_OUTLINE}/>
        <ellipse cx="60" cy="55" rx="21" ry="5" fill="#3E8A66"/><circle cx="60" cy="48" r="4.5" fill="#2B2F2C"/>${artShine(40, 70, 5, 8, 25, 0.3)}`,
      front: '<circle cx="114" cy="56" r="4.5" fill="#FFFFFF" opacity="0.85"/><circle cx="118" cy="47" r="3.2" fill="#FFFFFF" opacity="0.7"/>'
        + (t.lv >= 1 ? [[38, 90], [82, 88], [70, 98]].map(([x, y]) => [0, 72, 144, 216, 288].map(deg => `<ellipse cx="${x}" cy="${y - 3}" rx="1.6" ry="3" fill="#FFFFFF" opacity="0.85" transform="rotate(${deg} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.6" fill="#F2C94C"/>`).join('') : '')
        + (t.lv >= 2 ? '<circle cx="110" cy="36" r="5" fill="#FFFFFF" opacity="0.6"/><circle cx="102" cy="28" r="3.5" fill="#FFFFFF" opacity="0.5"/>' + artSparkle(16, 46, 4) + artSparkle(14, 96, 3.5) : '')
    })
  },

  // なべだいしょう（スーパーレア）：四角いおなべ。ふたと取っ手、こどもでおたまと湯気、おとなで高いコック帽と金の取っ手
  onabe: {
    face: { x: 60, y: 82, gap: 13, eyes: 'line', mouth: 'grin' },
    draw: t => {
      const handle = t.lv >= 2 ? '#E0B437' : '#8A4B1F';
      return {
        back: `<path d="M26 68 h-9 q-5 0 -5 5 v6 q0 5 5 5 h9 M94 68 h9 q5 0 5 5 v6 q0 5 -5 5 h-9" stroke="${handle}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`
          + (t.lv >= 1 ? '<path d="M78 50 L100 18" stroke="#9AA7B1" stroke-width="4" stroke-linecap="round"/><path d="M100 18 q4 -6 -2 -8" stroke="#9AA7B1" stroke-width="4" fill="none" stroke-linecap="round"/>' : ''),
        body: `<path d="M28 62 L92 62 L88 100 Q87 106 80 106 L40 106 Q33 106 32 100 Z" fill="${t.color}" ${ART_OUTLINE} stroke-linejoin="round"/>
          <rect x="24" y="58" width="72" height="9" rx="4.5" fill="#A85F27"/>
          <path d="M30 58 C34 40 86 40 90 58 Z" fill="#D9894A" ${ART_OUTLINE}/><rect x="53" y="35" width="14" height="8" rx="3" fill="#8A4B1F"/>${artShine(40, 80, 4, 10, 10, 0.25)}`,
        front: (t.lv >= 1 ? '<path d="M22 50 q-5 -6 0 -12 q5 -6 0 -12" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>' : '')
          + (t.lv >= 2 ? '<path d="M44 36 C34 20 48 8 58 14 C64 4 82 10 78 24 C86 26 84 36 76 36 Z" fill="#FFFFFF" stroke="rgba(0,0,0,0.15)" stroke-width="1.5"/><rect x="44" y="32" width="33" height="8" rx="2" fill="#FFFFFF" stroke="rgba(0,0,0,0.15)" stroke-width="1.5"/>'
            + artSparkle(14, 100, 4) + artSparkle(108, 100, 4) + artSparkle(100, 40, 3.5) : '')
      };
    }
  },

  // ルミナパン（伝説）：金色のフライパン。小さな羽で浮かぶ。こどもで王冠、おとなで大きな羽と光の輪
  luminapan: {
    lift: -6,
    shadow: 26,
    face: { x: 56, y: 74, gap: 11, eyes: 'sparkle', mouth: 'open' },
    draw: t => {
      const gold = t.uid('gold');
      t.def(`<radialGradient id="${gold}" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#FFF6C7"/><stop offset="0.55" stop-color="#F2C94C"/><stop offset="1" stop-color="#D9A520"/></radialGradient>`);
      const wing = (d) => `<path d="${d}" fill="#FFFFFF" stroke="#E0B437" stroke-width="1.6"/>`;
      return {
        back: (t.lv >= 2 ? '<circle cx="56" cy="72" r="54" fill="none" stroke="#F2C94C" stroke-width="3" opacity="0.5"/>'
            + [0, 45, 90, 135, 180, 225, 270, 315].map(deg => `<path d="M56 10 V0" stroke="#F2C94C" stroke-width="3" stroke-linecap="round" opacity="0.6" transform="rotate(${deg} 56 72)"/>`).join('') : '')
          + (t.lv >= 1 ? wing('M30 58 C14 26 -6 34 -4 52 C-2 66 16 68 30 66 Z') + wing('M82 58 C98 26 118 34 116 52 C114 66 96 68 82 66 Z') : '')
          + wing('M28 70 C12 56 2 62 6 74 C10 84 24 82 32 78 Z') + wing('M84 70 C100 56 110 62 106 74 C102 84 88 82 80 78 Z')
          + '<rect x="84" y="70" width="34" height="10" rx="5" fill="#7A4A1E" transform="rotate(24 84 75)"/>',
        body: `<circle cx="56" cy="72" r="32" fill="#3A3F45" ${ART_OUTLINE}/><circle cx="56" cy="72" r="26" fill="url(#${gold})"/>`,
        front: (t.lv >= 1 ? '<path d="M42 44 L45 30 L51 38 L56 26 L61 38 L67 30 L70 44 Z" fill="#FFD54F" stroke="#C99A1E" stroke-width="1.6" stroke-linejoin="round"/><circle cx="56" cy="37" r="2.6" fill="#E53935"/><circle cx="47" cy="40" r="1.8" fill="#64B5F6"/><circle cx="65" cy="40" r="1.8" fill="#64B5F6"/>' : '')
          + (t.lv >= 2 ? artSparkle(8, 20, 5) + artSparkle(110, 18, 4.5) + artSparkle(4, 104, 4) + artSparkle(112, 104, 4.5) + artSparkle(56, 2, 3.5, '#FFFFFF') : '')
      };
    }
  }
};

// ---- キャラクターを描く ----

// キャラクターの SVG
//   options.stage：成長段階（'chibi'／'kodomo'／'otona'。なければおとな）
//   options.mood：様子（'genki'／'futsuu'／'shindoi'／'dying'。なければ元気）
//   options.size：表示の大きさ（px）／options.label：読み上げの文字（図鑑の影では名前を出さないため）
function renderCharacterSvg(charId, options = {}) {
  const character = CHARACTERS.find(c => c.id === charId);
  const art = CHARACTER_ART[charId];
  const size = options.size || 120;
  if (!character || !art) return renderLegacyPetSvg(size, options.label);
  const stage = PET_STAGES.find(s => s.key === options.stage) || PET_STAGES[PET_STAGES.length - 1];
  const lv = PET_STAGES.indexOf(stage);
  const mood = options.mood || 'genki';
  const label = options.label || `${character.name}（${stage.label}）`;
  const defs = [];
  const parts = art.draw({ color: character.color, dark: Boolean(character.dark), lv, def: s => defs.push(s), uid: name => `ca-${name}-${++charSvgSeq}` });
  // しんどい・瀕死のときは、体の色をくすませる
  const tint = mood === 'dying' ? 'filter:saturate(0.25) brightness(0.92)' : mood === 'shindoi' ? 'filter:saturate(0.55)' : '';
  const scale = stage.scale;
  return `<svg class="pet-svg char-svg" viewBox="-10 -14 140 140" width="${size}" height="${size}" role="img" aria-label="${escapeHtml(label)}">`
    + (defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '')
    + `<ellipse cx="60" cy="110" rx="${((art.shadow || 30) * scale).toFixed(1)}" ry="${(5 * scale).toFixed(1)}" fill="rgba(0,0,0,0.12)"/>`
    + `<g class="pet-body" transform="translate(60 108) scale(${scale}) translate(-60 -108)"><g transform="translate(0 ${art.lift || 0})"${tint ? ` style="${tint}"` : ''}>`
    + `${parts.back || ''}${parts.body}${artFace(art.face, mood, Boolean(character.dark))}${parts.front || ''}`
    + '</g></g></svg>';
}

// 前の版の住人（今はいないキャラ）の絵：思い出アルバムに残っている前の版の子に使う
function renderLegacyPetSvg(size = 72, label = '前の版の住人') {
  return `<svg class="pet-svg char-svg" viewBox="-10 -14 140 140" width="${size}" height="${size}" role="img" aria-label="${escapeHtml(label)}">
    <ellipse cx="60" cy="110" rx="30" ry="5" fill="rgba(0,0,0,0.12)"/>
    <path d="M22 96 C14 66 32 36 60 36 C88 36 106 66 98 96 C86 106 34 106 22 96 Z" fill="#CFE6D8" ${ART_OUTLINE}/>
    ${artEyes('dot', 60, 68, 12, ART_INK, '#FFFFFF')}${artMouth('smile', 60, 78, ART_INK, false)}</svg>`;
}

// ---- ガチャマシンとカプセル ----

// ガチャマシン（オリジナルのデザイン）。ハンドルは class="gacha-handle" で、演出のときに回す
function renderGachaMachineSvg(size = 180) {
  const capsules = [[72, 78, '#F28BA8'], [100, 70, '#6FB3F2'], [128, 80, '#FFD166'], [84, 104, '#7ED9A6'], [114, 102, '#B79CF0'], [98, 122, '#FF9F68'], [70, 124, '#6FB3F2'], [128, 120, '#F28BA8']];
  return `<svg class="gacha-machine-svg" viewBox="0 0 200 250" width="${size}" height="${size * 1.25}" aria-hidden="true">
    <rect x="86" y="10" width="28" height="12" rx="6" fill="#C9473F"/>
    <circle cx="100" cy="94" r="70" fill="rgba(210,236,245,0.45)" stroke="#9DB8C4" stroke-width="4"/>
    ${capsules.map(([x, y, c]) => `<g transform="translate(${x} ${y})"><circle r="13" fill="#FFFFFF" stroke="rgba(0,0,0,0.15)" stroke-width="1.5"/><path d="M-13 0 A13 13 0 0 1 13 0 Z" fill="${c}"/></g>`).join('')}
    <ellipse cx="74" cy="58" rx="14" ry="22" fill="#FFFFFF" opacity="0.45" transform="rotate(30 74 58)"/>
    <path d="M38 150 Q38 140 48 140 L152 140 Q162 140 162 150 L166 232 Q166 242 156 242 L44 242 Q34 242 34 232 Z" fill="#E4574F"/>
    <rect x="30" y="136" width="140" height="12" rx="6" fill="#C9473F"/>
    <rect x="52" y="160" width="40" height="22" rx="6" fill="#FFF3E0"/><text x="72" y="176" text-anchor="middle" font-size="13" font-weight="800" fill="#C9473F">1回</text>
    <g class="gacha-handle"><circle cx="72" cy="208" r="17" fill="#FFFFFF" stroke="#C9473F" stroke-width="3"/><rect x="58" y="204" width="28" height="8" rx="4" fill="#C9473F"/></g>
    <rect x="112" y="190" width="38" height="34" rx="8" fill="#5A1F1B"/><rect x="116" y="194" width="30" height="8" rx="3" fill="#7A2D27"/>
  </svg>`;
}

// カプセル（上と下に分かれて開く）。color：上半分の色
function renderCapsuleSvg(color, size = 88) {
  return `<svg class="gacha-capsule-svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
    <g class="capsule-top"><path d="M10 50 A40 40 0 0 1 90 50 Z" fill="${color}" stroke="rgba(0,0,0,0.18)" stroke-width="2"/><ellipse cx="34" cy="30" rx="10" ry="6" fill="#FFFFFF" opacity="0.55" transform="rotate(-30 34 30)"/></g>
    <g class="capsule-bottom"><path d="M10 50 A40 40 0 0 0 90 50 Z" fill="#FFFFFF" stroke="rgba(0,0,0,0.18)" stroke-width="2"/></g>
    <rect x="8" y="47" width="84" height="6" rx="3" fill="rgba(0,0,0,0.12)"/>
  </svg>`;
}
