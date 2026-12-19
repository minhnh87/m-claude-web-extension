// Thu gọn code block, tin nhắn của người dùng và câu trả lời của Claude khi quá cao.
// Chỉ gắn thuộc tính data-mcw-fold ("open" | "shut") lên thẻ có sẵn, phần hiển thị nằm ở content.css.
// Không chèn thẻ vào trong tin nhắn để không va chạm với phần dựng trang của Claude.
{
  const SEL = '[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="assistant-message"] pre';
  // Cao hơn mức này (px) thì gập được.
  const LIMIT = { code: 480, user: 200, reply: 400 };
  // Vùng bấm ở đáy thẻ, khớp với ::after trong content.css.
  const BAR_H = 28;
  const PILL_W = 96;

  const kind = (el) => (el.tagName === 'PRE' ? 'code' : el.dataset.testid === 'user-message' ? 'user' : 'reply');

  function check(el) {
    const state = el.dataset.mcwFold;
    if (state === 'shut') return;
    const k = kind(el);
    if (el.offsetHeight <= LIMIT[k]) {
      if (state) el.removeAttribute('data-mcw-fold');
      return;
    }
    // Code và tin nhắn của người dùng tự gập lần đầu. Câu trả lời của Claude chỉ gập bằng tay.
    // Không tự gập trong câu đang được viết ra.
    if (!state) el.dataset.mcwFold = k !== 'reply' && !el.closest('[data-is-streaming="true"]') ? 'shut' : 'open';
  }

  // ResizeObserver báo ngay khi bắt đầu theo dõi và mỗi khi chiều cao đổi (đang viết, ảnh tải xong, đổi độ rộng).
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) check(e.target);
  });
  function watch(root) {
    if (root.matches(SEL)) ro.observe(root);
    for (const el of root.querySelectorAll(SEL)) ro.observe(el);
  }
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) watch(n);
  }).observe(document.body, { childList: true, subtree: true });
  watch(document.body);

  // Bấm vào thanh ở đáy: đang gập thì cả thanh, đang mở thì ô nhỏ góc phải.
  document.addEventListener(
    'click',
    (e) => {
      if (!document.documentElement.hasAttribute('data-mcw-fold-on')) return;
      for (let el = e.target.closest('[data-mcw-fold]'); el; el = el.parentElement.closest('[data-mcw-fold]')) {
        const r = el.getBoundingClientRect();
        const shut = el.dataset.mcwFold === 'shut';
        if (e.clientY < r.bottom - BAR_H || e.clientY > r.bottom) continue;
        if (!shut && e.clientX < r.right - PILL_W) continue;
        e.preventDefault();
        e.stopPropagation();
        el.dataset.mcwFold = shut ? 'open' : 'shut';
        if (!shut) el.scrollIntoView({ block: 'nearest' });
        return;
      }
    },
    true
  );

  mcwToggle('mcwFold', 'Thu gọn', (on) => document.documentElement.toggleAttribute('data-mcw-fold-on', on));
}
