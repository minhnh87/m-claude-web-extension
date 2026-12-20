// Claude trả lời xong → lấy các dòng `TODO: ...` trong câu trả lời đó, gửi cho background.js lưu vào Todo của m-workplace.
// Quy ước viết TODO giống plugin mw-todo của Claude Code: mỗi việc một dòng riêng, nằm ngoài code block.
{
  const TODO_RE = /^\s*(?:[-*]\s+|\d+[.)]\s+)?(?:\*\*)?TODO:(?:\*\*)?\s*(.+?)\s*$/;
  const FENCE_RE = /^\s*(```|~~~)/;
  const PROJECT_RE = /^\[([^\]]+)\]/; // "[project] ..." ở đầu tên việc

  // Các dòng TODO: nằm ngoài code block, giữ thứ tự, bỏ trùng.
  function findTodos(text) {
    const out = [];
    let inCode = false;
    for (const line of text.split(/\r?\n/)) {
      if (FENCE_RE.test(line)) {
        inCode = !inCode;
        continue;
      }
      const m = !inCode && line.match(TODO_RE);
      if (m && !out.includes(m[1])) out.push(m[1]);
    }
    return out;
  }

  const box = document.createElement('div');
  box.id = 'mcw-todo';
  box.hidden = true;
  fab.append(box);

  let on = true;
  let hideTimer = 0;

  // Kết quả từ background.js: {n, total} hoặc {error}. Lỗi thì hiện cả lý do và giữ trên màn hình tới lần lưu được.
  function show(res) {
    if (!res.error && !res.total) return; // không có việc nào để lưu
    clearTimeout(hideTimer);
    box.textContent = res.error ? `✗ ${res.error}` : res.n ? `✓ ${res.n} TODO` : 'TODO đã có';
    box.className = res.error ? 'mcw-high' : '';
    box.hidden = false;
    if (!res.error) hideTimer = setTimeout(() => (box.hidden = true), 10_000);
  }

  mcwConv(
    (replied) => on && replied,
    async (j, branch, replied) => {
      if (!on || !replied || !j) return;
      const last = branch[0];
      if (last?.sender !== 'assistant') return; // máy chủ chưa lưu xong câu trả lời
      const text = (last.content || [])
        .filter((c) => c.type === 'text')
        .map((c) => c.text)
        .join('\n');
      const now = new Date().toLocaleString('sv-SE').slice(0, 16); // 2026-12-19 21:30
      const where = `${j.name ? `Chat: ${j.name}\n` : ''}Link: ${location.origin}${location.pathname}\nLúc: ${now}`;
      // Dòng đã mở đầu bằng [tên project] thì giữ nguyên.
      const todos = findTodos(text).map((t) => ({
        text: PROJECT_RE.test(t) ? t : `[claude.ai] ${t}`,
        desc: `${t}\n\n${where}`,
      }));
      // Gửi cả khi không có việc mới, để background.js đẩy lại các việc còn chờ.
      show(
        await chrome.runtime
          .sendMessage({ type: 'mcw-todo', todos })
          .catch((e) => ({ error: `Chưa lưu được TODO (${e.message})` }))
      );
    }
  );

  mcwToggle('mcwTodo', 'Lưu TODO', (v) => {
    on = v;
    if (!v) box.hidden = true;
  });
}
