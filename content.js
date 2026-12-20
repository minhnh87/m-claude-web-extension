// Mở rộng cột nội dung giữa của claude.ai theo mốc chọn từ nút nổi.

// Các mốc. null = độ rộng mặc định của Claude (tắt), 'full' = hết chiều ngang.
const WIDTHS = [null, 896, 1024, 1280, 'full'];
const KEY = 'mcwWidth';

// Tin nhắn và ô nhập. Từ đây đi ngược lên cha để tìm các thẻ đang giới hạn max-width.
// Không dựa vào tên class Tailwind (max-w-3xl...) vì Claude hay đổi.
const MSG = '[data-test-render-count], [data-testid="user-message"], .font-claude-response, .font-claude-message';
const ANCHORS = `${MSG}, :is(${MSG}) :is(p, li, pre), [contenteditable="true"]`;

let current = null;
let seen = new WeakSet(); // phần tử đã xét max-width

// Gắn data-mcw cho anchor và các thẻ cha có max-width cố định (px).
function markUp(anchor) {
  if (anchor.closest('[role="dialog"]')) return;
  for (let el = anchor; el && el !== document.body; el = el.parentElement) {
    if (seen.has(el)) return;
    seen.add(el);
    if (el.hasAttribute('data-mcw')) continue;
    const mw = getComputedStyle(el).maxWidth;
    if (mw.endsWith('px')) {
      el.setAttribute('data-mcw', '');
      el.style.setProperty('--mcw-orig', mw);
    }
  }
}

function scan(root) {
  if (root.matches(ANCHORS)) markUp(root);
  for (const a of root.querySelectorAll(ANCHORS)) markUp(a);
}

// --- Nút nổi ---
const label = (w) => (w === null ? 'Mặc định' : w === 'full' ? 'Full' : String(w));

const fab = document.createElement('div');
fab.id = 'mcw-fab';
const menu = document.createElement('div');
menu.id = 'mcw-menu';
menu.hidden = true;
const toggle = document.createElement('button');
toggle.id = 'mcw-toggle';
toggle.type = 'button';
toggle.title = 'Độ rộng cột nội dung';
toggle.addEventListener('click', () => {
  menu.hidden = !menu.hidden;
});

for (const w of WIDTHS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label(w);
  b.addEventListener('click', () => {
    menu.hidden = true;
    current = w;
    render();
    chrome.storage.sync.set({ [KEY]: w });
  });
  menu.append(b);
}

// --- Usage: mức dùng gói (giống Settings → Usage), hiện dưới nút ↔ ---
const USAGE_KEY = 'mcwUsage';
let showUsage = true;
const usage = document.createElement('div');
usage.id = 'mcw-usage';
usage.hidden = true;

const usageBtn = document.createElement('button');
usageBtn.type = 'button';
usageBtn.className = 'mcw-sep';
usageBtn.addEventListener('click', () => {
  menu.hidden = true;
  chrome.storage.sync.set({ [USAGE_KEY]: !showUsage });
});
menu.append(usageBtn);

function setShowUsage(v) {
  showUsage = v !== false; // chưa lưu = bật
  usageBtn.textContent = `${showUsage ? '✓' : '\u2003'} Hiện usage`;
  usage.hidden = true;
  loadUsage();
}

const LABELS = { session: 'Phiên', weekly_all: 'Tuần' };
// Ngưỡng % để đổi màu một dòng usage: vàng, đỏ.
const USAGE_WARN = 70;
const USAGE_HIGH = 90;

// Thời gian còn lại tới lúc reset: 2g14, 45p.
function left(iso) {
  const m = Math.max(0, Math.round((new Date(iso) - Date.now()) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}g${String(m % 60).padStart(2, '0')}` : `${m}p`;
}

async function loadUsage() {
  if (!showUsage || document.hidden) return;
  try {
    const org = document.cookie.match(/(?:^|; )lastActiveOrg=([^;]+)/)?.[1];
    const r = await fetch(`${location.origin}/api/organizations/${org}/usage`);
    if (!r.ok) throw new Error(r.status);
    const { limits } = await r.json();
    usage.replaceChildren(
      ...limits.flatMap((l) => {
        const name = document.createElement('span');
        const val = document.createElement('span');
        name.textContent = LABELS[l.kind] ?? l.scope?.model?.display_name ?? l.scope_key;
        val.textContent = `${l.percent}%`;
        if (l.kind === 'session' && l.percent >= USAGE_WARN && l.resets_at) val.textContent += ` · ${left(l.resets_at)}`;
        name.className = val.className =
          l.percent >= USAGE_HIGH ? 'mcw-high' : l.percent >= USAGE_WARN ? 'mcw-warn' : '';
        return [name, val];
      })
    );
    usage.hidden = !showUsage; // có thể vừa bị tắt trong lúc chờ
  } catch {
    usage.hidden = true; // hết phiên đăng nhập, API đổi... → ẩn, nút ↔ vẫn chạy
  }
}

setInterval(loadUsage, 60_000);
document.addEventListener('visibilitychange', loadUsage);

fab.append(menu, toggle, usage);

document.addEventListener(
  'click',
  (e) => {
    if (!fab.contains(e.target)) menu.hidden = true;
  },
  true
);

// Mục bật/tắt trong menu, cho các file tính năng (length.js) đăng ký. Mặc định bật.
function mcwToggle(key, text, apply) {
  let on = true;
  const b = document.createElement('button');
  b.type = 'button';
  const show = () => {
    b.textContent = `${on ? '✓' : '\u2003'} ${text}`;
    apply(on);
  };
  b.addEventListener('click', () => {
    menu.hidden = true;
    chrome.storage.sync.set({ [key]: !on });
  });
  chrome.storage.sync.get(key).then((r) => {
    on = r[key] ?? true;
    show();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && key in changes) {
      on = changes[key].newValue ?? true;
      show();
    }
  });
  menu.append(b);
}

function render() {
  const root = document.documentElement;
  root.toggleAttribute('data-mcw-on', current !== null);
  if (current !== null) root.style.setProperty('--mcw-w', current === 'full' ? '100%' : `${current}px`);
  toggle.textContent = current === null ? '↔' : `↔ ${label(current)}`;
  [...menu.children].forEach((b, i) => b.classList.toggle('mcw-active', WIDTHS[i] === current));
}

// --- Lưu trữ: đồng bộ giữa các tab và các lần mở trình duyệt ---
chrome.storage.sync.get([KEY, USAGE_KEY]).then((r) => {
  current = r[KEY] ?? null;
  render();
  setShowUsage(r[USAGE_KEY]);
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && KEY in changes) {
    current = changes[KEY].newValue ?? null;
    render();
  }
  if (area === 'sync' && USAGE_KEY in changes) setShowUsage(changes[USAGE_KEY].newValue);
});

// --- Theo dõi DOM (Claude là SPA): chỉ quét phần mới thêm, gom theo từng khung hình ---
const queue = new Set();
let raf = 0;
function schedule(node) {
  queue.add(node);
  raf ||= requestAnimationFrame(() => {
    raf = 0;
    for (const n of queue) if (n.isConnected) scan(n);
    queue.clear();
    if (!fab.isConnected) document.body.append(fab);
  });
}

new MutationObserver((records) => {
  for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) schedule(n);
}).observe(document.body, { childList: true, subtree: true });

// Đổi kích thước cửa sổ có thể làm Tailwind đổi breakpoint → xét lại.
let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    seen = new WeakSet();
    schedule(document.body);
  }, 200);
});

document.body.append(fab);
render();
schedule(document.body);
