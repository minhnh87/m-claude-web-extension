// Popup khi bấm vào icon extension: nhập API key để background.js lưu TODO lên m-workplace. Chỉ nằm trong chrome.storage.local của máy này, không đồng bộ.
// Key đã lưu chỉ hiện đầu và đuôi (abcd…wxyz), không hiện lại cả key; muốn đổi thì dán key mới vào ô rồi Lưu.
const KEY = 'mcwTodoKey';
const key = document.getElementById('key');
const save = document.getElementById('save');
const del = document.getElementById('del');
const stateText = document.getElementById('stateText');
const cut = document.getElementById('cut');

// Giữ tối đa 4 ký tự mỗi đầu và không quá nửa key, để key ngắn không lộ hết.
function cutMiddle(k) {
  const n = Math.min(4, Math.floor(k.length / 4));
  return `${k.slice(0, n)}…${k.slice(k.length - n)}`;
}

function render(k) {
  stateText.textContent = k ? 'Key đã lưu' : 'Chưa có key';
  cut.textContent = k ? cutMiddle(k) : '';
  cut.hidden = del.hidden = !k;
  key.placeholder = k ? 'Dán key mới để thay' : 'Dán API key';
}

chrome.storage.local.get(KEY).then((r) => render(r[KEY]));

// Ô trống thì nút Lưu tắt, nên Enter cũng không gửi form.
key.addEventListener('input', () => {
  save.disabled = !key.value.trim();
  save.textContent = 'Lưu';
});

document.getElementById('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const k = key.value.trim();
  await chrome.storage.local.set({ [KEY]: k });
  key.value = '';
  save.disabled = true;
  save.textContent = 'Đã lưu';
  render(k);
});

del.addEventListener('click', async () => {
  await chrome.storage.local.remove(KEY);
  save.textContent = 'Lưu';
  render('');
  key.focus();
});
