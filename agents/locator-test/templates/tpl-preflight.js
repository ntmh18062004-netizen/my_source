// Template: Pre-flight selector check — kiểm tra tất cả selectors tồn tại trước khi test
// Thay danh sách key bằng data-qa selectors thực tế từ locator file của màn hình
const checks = {
  'btn-submit':  !!document.querySelector('[data-qa="btn-submit"]'),
  'input-name':  !!document.querySelector('[data-qa="input-name"]'),
  // ... thêm các selectors từ locator file
};
const missing = Object.entries(checks).filter(([,v]) => !v).map(([k]) => k);
return { allOk: missing.length === 0, missing };
// allOk: true  → tiến hành test ngay, KHÔNG snapshot
// missing có phần tử → cập nhật locator file, snapshot 1 lần để tìm selector mới
