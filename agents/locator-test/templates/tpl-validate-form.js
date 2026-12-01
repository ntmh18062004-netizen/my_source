// Template: Validate form đầy đủ — 3 bước trong 1 evaluate
// Thứ tự BUỘC: submit rỗng → format error → fill đúng → xác nhận lỗi biến mất
// Bước happy path (submit thực) thực hiện ở evaluate TIẾP THEO sau khi chọn xong dropdown

const nativeSet = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const set = (sel, val) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  nativeSet.call(el, val);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('blur', { bubbles: true }));
  return true;
};

// === BƯỚC 1: Submit rỗng → kiểm tra required errors ===
document.querySelector('[data-qa="btn-submit"]').click();
await new Promise(r => setTimeout(r, 200));
const requiredErrors = [...document.querySelectorAll('[data-qa^="error-"]')]
  .map(el => ({ field: el.getAttribute('data-qa'), msg: el.textContent.trim() }))
  .filter(e => e.msg !== '');
// Kỳ vọng: requiredErrors.length > 0

// === BƯỚC 2: Nhập sai định dạng → kiểm tra format error (bỏ qua nếu không có field format) ===
set('[data-qa="input-email"]', 'not-an-email');
await new Promise(r => setTimeout(r, 150));
const formatError = document.querySelector('[data-qa="error-email"]')?.textContent?.trim();

// === BƯỚC 3: Fill đúng → kiểm tra lỗi biến mất ===
set('[data-qa="input-name"]', 'Tên hợp lệ');
set('[data-qa="input-email"]', 'test@example.com');
// ...fill các text field khác...
// Select/Dropdown dùng browser_click ở ngoài evaluate này
await new Promise(r => setTimeout(r, 150));
const errorsAfterFill = [...document.querySelectorAll('[data-qa^="error-"]')]
  .filter(el => el.textContent.trim() !== '');
// Kỳ vọng: errorsAfterFill.length === 0

return { requiredErrors, formatError, errorsAfterFill };
