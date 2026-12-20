// Ước lượng độ dài hội thoại đang mở, hiện dưới nút ↔. Đổi màu khi vượt ngưỡng để nhắc mở chat mới.
// Tính trên cả hội thoại do conv.js lấy từ API nội bộ của claude.ai, vì trang không giữ đủ tin nhắn.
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

  const reload = mcwConv(
    () => on,
    (j, branch) => {
      if (!on || !j) {
        box.hidden = true;
        return;
      }
      try {
        // Chỉ tính nhánh đang hiển thị. Không lần ra được thì tính tất cả.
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
  );

  mcwToggle('mcwLen', 'Độ dài chat', (v) => {
    on = v;
    reload();
  });
}
