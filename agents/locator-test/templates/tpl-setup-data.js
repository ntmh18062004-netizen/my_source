// Template: Setup/teardown dữ liệu test qua API (không qua UI)
// Dùng trước khi test màn hình cần dữ liệu tiên quyết

// --- SETUP: Tạo dữ liệu test ---
const token = localStorage.getItem('vtn_access_token');
const H = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

const created = await fetch('/api/{endpoint}', {
  method: 'POST', headers: H,
  body: JSON.stringify({ /* payload dữ liệu test, đặt tên có prefix __test__ để dễ nhận biết */ })
}).then(r => r.json());

return { id: created.data?.id }; // Nhớ id này để dùng trong test và teardown

// --- TEARDOWN: Xóa dữ liệu test sau khi hoàn thành ---
// await fetch(`/api/{endpoint}/${id}`, { method: 'DELETE', headers: H });
// return { deleted: true };
