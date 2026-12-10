// =============================================
// toast.js
// 画面の下に数秒だけ出るお知らせ（「元に戻す」などのボタン付き）
// =============================================

const TOAST_SECONDS = 5; // 表示しておく秒数
let toastTimer = null;

// お知らせを出す
//   onUndo を渡すと「元に戻す」ボタンが付く
//   extra に { label: 'ボタンの文字', onClick: 関数 } を渡すと、もう1つボタンが付く
function showToast(message, onUndo, extra) {
  const toast = document.getElementById('toast');
  toast.innerHTML = '';

  const text = document.createElement('span');
  text.className = 'toast-text';
  text.textContent = message;
  toast.appendChild(text);

  const buttons = document.createElement('span');
  buttons.className = 'toast-buttons';
  if (extra) buttons.appendChild(createToastButton(extra.label, extra.onClick));
  if (onUndo) {
    const undoButton = createToastButton('元に戻す', onUndo);
    undoButton.classList.add('toast-undo');
    buttons.appendChild(undoButton);
  }
  toast.appendChild(buttons);

  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, TOAST_SECONDS * 1000);
}

// お知らせの中のボタンを作る（押したらお知らせを消してから onClick を呼ぶ）
function createToastButton(label, onClick) {
  const button = document.createElement('button');
  button.className = 'toast-button';
  button.textContent = label;
  button.addEventListener('click', () => {
    hideToast();
    onClick();
  });
  return button;
}

// お知らせを消す
function hideToast() {
  document.getElementById('toast').hidden = true;
  clearTimeout(toastTimer);
}
