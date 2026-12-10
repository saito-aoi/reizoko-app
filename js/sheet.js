// =============================================
// sheet.js
// 下から出てくるシート（登録・編集・捨てる前の確認で使う）
//   Esc キーでも閉じられる。開いた・閉じたことはチュートリアルにも知らせる（tutorial.js）
// =============================================

// シートを開いて中身を表示する
function openSheet(html) {
  const wasOpen = !document.getElementById('sheet-backdrop').hidden;
  document.getElementById('sheet').innerHTML = html;
  document.getElementById('sheet-backdrop').hidden = false;
  document.body.classList.add('no-scroll');
  if (!wasOpen && typeof tutorialNotify === 'function') tutorialNotify('sheet-opened');
}

// 開いているシートの中身だけを書きかえる
function setSheetContent(html) {
  document.getElementById('sheet').innerHTML = html;
}

// シートを閉じる
function closeSheet() {
  const wasOpen = !document.getElementById('sheet-backdrop').hidden;
  document.getElementById('sheet-backdrop').hidden = true;
  document.getElementById('sheet').innerHTML = '';
  document.body.classList.remove('no-scroll');
  if (wasOpen && typeof tutorialNotify === 'function') tutorialNotify('sheet-closed');
}

ACTIONS['close-sheet'] = () => closeSheet();

// Esc キー：開いているシートを閉じる（全画面の演出が出ているときは、演出のほうが受け取る）
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.getElementById('sheet-backdrop').hidden) return;
  if (document.querySelector('.effect-layer')) return;
  closeSheet();
});
