// =============================================
// sheet.js
// 下から出てくるシート（登録・編集・捨てる前の確認で使う）
// =============================================

// シートを開いて中身を表示する
function openSheet(html) {
  document.getElementById('sheet').innerHTML = html;
  document.getElementById('sheet-backdrop').hidden = false;
  document.body.classList.add('no-scroll');
}

// 開いているシートの中身だけを書きかえる
function setSheetContent(html) {
  document.getElementById('sheet').innerHTML = html;
}

// シートを閉じる
function closeSheet() {
  document.getElementById('sheet-backdrop').hidden = true;
  document.getElementById('sheet').innerHTML = '';
  document.body.classList.remove('no-scroll');
}

ACTIONS['close-sheet'] = () => closeSheet();
