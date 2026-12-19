// Ước lượng độ dài hội thoại đang mở, hiện dưới nút ↔. Đổi màu khi vượt ngưỡng để nhắc mở chat mới.
// Lấy cả hội thoại từ API nội bộ của claude.ai vì trang không giữ đủ tin nhắn. API đổi thì chỉ sửa refresh().
{
  // Ngưỡng theo token ước lượng (số ký tự ÷ 3).
  const WARN = 100_000;
  const HIGH = 150_000;

  const box = document.createElement('div');
  box.id = 'mcw-len';
  box.title = 'Độ dài hội thoại (ước lượng: số ký tự ÷ 3, không tính ảnh và PDF)';
  box.hidden = true;
  fab.append(box);

  let on = true;
  let path = location.pathname;
  let timer = 0;

  const convId = () => location.pathname.match(/\/chat\/([0-9a-f-]+)/)?.[1];

  // Số ký tự của một khối nội dung. Bỏ qua thinking và ảnh.
  function chars(c) {
    if (c.type === 'text') return c.text?.length || 0;
    if (c.type === 'tool_use') return JSON.stringify(c.input ?? '').length;
    if (c.type === 'tool_result') {
      return Array.isArray(c.content)
        ? c.content.reduce((s, x) => s + (x.text?.length || 0), 0)
        : String(c.content ?? '').length;
    }
    return 0;
  }

  async function refresh() {
    const id = convId();
    const org = document.cookie.match(/lastActiveOrg=([^;]+)/)?.[1];
    if (!on || !id || !org) {
      box.hidden = true;
      return;
    }
    try {
      const r = await fetch(
        `/api/organizations/${org}/chat_conversations/${id}?tree=True&rendering_mode=messages&render_all_tools=true`
      );
      const j = await r.json();
      if (id !== convId()) return; // đã chuyển chat trong lúc chờ

      // Chỉ tính nhánh đang hiển thị: đi ngược từ tin cuối lên. Không lần ra được thì tính tất cả.
      const by = new Map(j.chat_messages.map((m) => [m.uuid, m]));
      const branch = [];
      for (let m = by.get(j.current_leaf_message_uuid); m; m = by.get(m.parent_message_uuid)) branch.push(m);

      let n = 0;
      for (const m of branch.length ? branch : j.chat_messages) {
        for (const c of m.content || []) n += chars(c);
        for (const a of m.attachments || []) n += a.extracted_content?.length || 0;
      }
      const tokens = n / 3;
      box.textContent = `Chat ~${Math.round(tokens / 1000)}k`;
      box.className = tokens >= HIGH ? 'mcw-high' : tokens >= WARN ? 'mcw-warn' : '';
      box.hidden = false;
    } catch {
      box.hidden = true;
    }
  }

  function kick(ms) {
    clearTimeout(timer);
    timer = setTimeout(refresh, ms);
  }

  // Claude trả lời xong → tính lại (chờ một nhịp để máy chủ lưu xong tin nhắn).
  new MutationObserver((records) => {
    if (records.some((r) => r.target.getAttribute('data-is-streaming') === 'false')) kick(1500);
  }).observe(document.body, { attributes: true, attributeFilter: ['data-is-streaming'], subtree: true });

  // Chuyển chat: Claude là SPA nên không có sự kiện, so đường dẫn mỗi 2 giây.
  setInterval(() => {
    if (!document.hidden && location.pathname !== path) {
      path = location.pathname;
      kick(0);
    }
  }, 2000);

  mcwToggle('mcwLen', 'Độ dài chat', (v) => {
    on = v;
    kick(0);
  });
}
