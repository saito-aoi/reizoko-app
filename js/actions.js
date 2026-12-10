// =============================================
// actions.js
// ボタンや入力欄の動きを登録する場所
//   HTML 側：<button data-action="名前" data-id="...">
//   JS 側  ：ACTIONS['名前'] = (data, element) => { ... }
// クリックと入力は app.js でまとめて受け取り、ここに登録された関数を呼ぶ
// =============================================

const ACTIONS = {};         // クリックされたとき（data-action）
const INPUT_HANDLERS = {};  // 1文字入力するごと（data-input）
const CHANGE_HANDLERS = {}; // 入力が確定したとき：日付を選んだ・メモ欄から離れた など（data-change）

// 画面を移動する（"#home" など）
function navigate(hash) {
  if (location.hash === hash) {
    renderApp();
  } else {
    location.hash = hash;
  }
}
