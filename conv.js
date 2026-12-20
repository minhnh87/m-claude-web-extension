// Hội thoại đang mở, lấy từ API nội bộ của claude.ai, dùng chung cho các file tính năng (length.js, todo.js)
// để mỗi lần chỉ gọi API một lần. Tải lại khi Claude trả lời xong, khi chuyển chat, và khi một tính năng yêu cầu.
// API đổi thì chỉ sửa load().
//
// mcwConv(wants, got) đăng ký một tính năng, trả về hàm yêu cầu tải lại ngay:
//   wants(replied)           tính năng có cần lần tải này không. Không ai cần thì không gọi API.
//   got(j, branch, replied)  j = hội thoại (null nếu không ở trong chat, không ai cần, hoặc lỗi);
//                            branch = các tin của nhánh đang hiển thị, mới nhất trước (rỗng nếu không lần ra);
//                            replied = lần tải này là do Claude vừa trả lời xong ở chat này.
const mcwConv = (() => {
  const SETTLE = 1500; // Claude trả lời xong: chờ một nhịp để máy chủ lưu xong tin nhắn
  const subs = [];
  let timer = 0;
  let repliedId; // chat mà Claude vừa trả lời xong, chưa tải lại
  let path = location.pathname;

  const convId = () => location.pathname.match(/\/chat\/([0-9a-f-]+)/)?.[1];

  async function load() {
    const id = convId();
    const org = document.cookie.match(/lastActiveOrg=([^;]+)/)?.[1];
    const replied = !!id && id === repliedId; // đã sang chat khác trong lúc chờ thì không tính là vừa trả lời
    repliedId = undefined;
    let j = null;
    let branch = [];
    if (id && org && subs.some((s) => s.wants(replied))) {
      try {
        const r = await fetch(
          `/api/organizations/${org}/chat_conversations/${id}?tree=True&rendering_mode=messages&render_all_tools=true`
        );
        j = await r.json();
        if (id !== convId()) return; // đã chuyển chat trong lúc chờ
        // Nhánh đang hiển thị: đi ngược từ tin cuối lên.
        const by = new Map(j.chat_messages.map((m) => [m.uuid, m]));
        for (let m = by.get(j.current_leaf_message_uuid); m; m = by.get(m.parent_message_uuid)) branch.push(m);
      } catch {
        j = null; // hết phiên đăng nhập, API đổi...
        branch = [];
      }
    }
    for (const s of subs) s.got(j, branch, replied);
  }

  function kick(ms) {
    clearTimeout(timer);
    // Đang chờ tin vừa trả lời được lưu thì yêu cầu tải ngay chen vào cũng phải chờ đủ nhịp.
    timer = setTimeout(load, repliedId ? SETTLE : ms);
  }

  new MutationObserver((records) => {
    if (records.some((r) => r.target.getAttribute('data-is-streaming') === 'false')) {
      repliedId = convId();
      kick(SETTLE);
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['data-is-streaming'], subtree: true });

  // Chuyển chat: Claude là SPA nên không có sự kiện, so đường dẫn mỗi 2 giây.
  setInterval(() => {
    if (!document.hidden && location.pathname !== path) {
      path = location.pathname;
      kick(0);
    }
  }, 2000);

  return (wants, got) => {
    subs.push({ wants, got });
    return () => kick(0);
  };
})();
