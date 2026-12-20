// Service worker: nhận các TODO từ todo.js rồi thêm vào Todo của m-workplace qua Todo API của glukus (signal-api).
// Làm giống hook save-todo.py của plugin mw-todo (Claude Code): mỗi việc một lần POST, nhóm `claude` và nhóm tên project;
// server tự tạo id và không thêm việc trùng tên với một việc đang mở (unique).
// Đây là chỗ web m-workplace đọc; không ghi key cũ m-workplace-todo qua /get, /set nữa vì web không đọc ở đó.
// Gọi từ đây chứ không từ content script: ở trang claude.ai thì bị CORS chặn, và API key không phải nằm trong trang.
const API = 'https://glukus.io.vn/redisorj32hro32h/todo';
const TAG = 'claude';
const PROJECT_RE = /^\[([^\]]+)\]/; // "[project] ..." ở đầu tên việc
// chrome.storage.local: API key (nhập ở popup, bấm vào icon extension) và các việc chưa đẩy được.
const KEY = 'mcwTodoKey';
const PENDING = 'mcwTodoPending';

// Mặc định content script đọc được chrome.storage.local; chặn lại để API key chỉ ở service worker và popup.
chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

// Nhóm của một việc: claude và tên project ở đầu tên việc.
function tagsOf(text) {
  const m = text.match(PROJECT_RE);
  return m ? [TAG, m[1].trim()] : [TAG];
}

// Thêm một việc. Trả về true nếu server tạo mới, false nếu đã có việc đang mở trùng tên.
async function add(todo, key) {
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'X-Api-Key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text: todo.text, tags: tagsOf(todo.text), desc: todo.desc, unique: true }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`glukus trả ${r.status}`);
  return (await r.json()).data.created;
}

// Đẩy việc còn chờ cùng việc mới, theo thứ tự. Lỗi (mạng, key) thì giữ lại các việc chưa lên để lần sau đẩy tiếp.
async function save(todos) {
  const { [KEY]: key, [PENDING]: pending = [] } = await chrome.storage.local.get([KEY, PENDING]);
  const all = [...pending, ...todos];
  if (!all.length) return { n: 0, total: 0 };
  let sent = 0;
  let n = 0;
  try {
    if (!key) throw new Error('chưa nhập API key, bấm vào icon extension để nhập');
    for (const t of all) {
      if (await add(t, key)) n++;
      sent++;
    }
    await chrome.storage.local.remove(PENDING);
    return { n, total: all.length };
  } catch (e) {
    await chrome.storage.local.set({ [PENDING]: all.slice(sent) });
    return { error: `Chưa lưu được ${all.length - sent} TODO (${e.message}), sẽ thử lại ở lượt sau` };
  }
}

// Xử lý lần lượt, để hai tab trả lời xong cùng lúc không ghi đè danh sách việc chờ của nhau.
let queue = Promise.resolve();

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== 'mcw-todo') return;
  queue = queue.then(() => save(msg.todos)).catch((e) => ({ error: `Chưa lưu được TODO (${e.message})` }));
  queue.then(sendResponse);
  return true; // trả lời sau khi lưu xong
});
