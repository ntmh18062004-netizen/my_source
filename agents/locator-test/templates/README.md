# templates/ — Scripts thực thi testing

> Dùng trong `browser_evaluate`. Mỗi script phục vụ 1 bước cụ thể trong quá trình test UI.
> Thứ tự sử dụng điển hình theo từng màn hình: **inject-auth → debug-inject → preflight → validate-form → capture-toast → setup-data**

---

## Tra cứu nhanh

| Khi cần... | Dùng script |
|-----------|-------------|
| Đăng nhập + chuyển portal | `tpl-inject-auth.js` |
| Bắt lỗi console + network ngay đầu màn hình | `tpl-debug-inject.js` |
| Đọc lỗi sau khi test case fail | `tpl-debug-read.js` |
| Kiểm tra selectors trước khi test | `tpl-preflight.js` |
| Test validate form (rỗng → sai → đúng) | `tpl-validate-form.js` |
| Bắt toast success/error sau submit | `tpl-capture-toast.js` |
| Tạo / xóa dữ liệu test qua API | `tpl-setup-data.js` |

---

## Chi tiết từng script

### `tpl-inject-auth.js`
**Mục đích:** Đăng nhập qua form UI + tự động chuyển đến portal đích.  
**Khi dùng:** Bắt đầu phiên test hoặc khi token hết hạn.  
**Cấu hình bắt buộc:** Sửa `TARGET_APP` = `'ketoan-hkd'` | `'business'` | `'kiem-thu'` | `'admin'`  
**Trả về:** `{ ok, skipped, portal, hash }` — `ok: false` → kiểm tra console, chạy lại.

---

### `tpl-debug-inject.js`
**Mục đích:** Inject interceptors để bắt `console.error/warn` và toàn bộ `fetch` request/response.  
**Khi dùng:** Chạy **1 lần ngay sau khi navigate đến màn hình** — trước mọi thao tác test.  
**Lưu dữ liệu tại:** `window.__debug.logs` (console) và `window.__debug.network` (network).  
**Trả về:** `{ injected, existingLogs, existingRequests }`

---

### `tpl-debug-read.js`
**Mục đích:** Đọc toàn bộ console errors + failed API requests (payload + response).  
**Khi dùng:** **Ngay lập tức** sau khi test case fail — trước khi phân tích hoặc tạo bug.  
**Trả về:**
```
{
  errors[],          // console.error gần nhất
  failedRequests[],  // status>=400 hoặc success===false
    → .payload       // client đã gửi gì
    → .response      // server trả về gì (errorCode, errorDetails)
  summary[]          // 1 dòng tóm tắt mỗi request lỗi
}
```
**Lưu ý:** Tự reset `window.__debug` sau khi đọc — inject lại nếu cần tiếp tục.

---

### `tpl-preflight.js`
**Mục đích:** Kiểm tra tất cả `data-qa` selectors có tồn tại trên DOM không.  
**Khi dùng:** Thay thế cho snapshot — chạy sau inject-auth, trước khi test.  
**Trả về:** `{ allOk, missing[] }` — `allOk: true` → test ngay, không cần snapshot.

---

### `tpl-validate-form.js`
**Mục đích:** Test validate form đầy đủ 3 bước trong 1 evaluate.  
**Thứ tự:** Submit rỗng → kiểm tra required errors → nhập sai → kiểm tra format error → fill đúng → lỗi biến mất.  
**Khi dùng:** Bước validate bắt buộc trước happy path.  
**Trả về:** `{ requiredErrors[], formatError, errorsAfterFill[] }`

---

### `tpl-capture-toast.js`
**Mục đích:** Bắt toast notification (Sonner) sau khi submit.  
**Khi dùng:** Trong evaluate sau bước submit happy path.  
**Trả về:** `{ toast: { text, variant } }` — `null` nếu không có toast sau 3s.

---

### `tpl-setup-data.js`
**Mục đích:** Tạo / xóa dữ liệu test qua API (không qua UI).  
**Khi dùng:** Khi màn hình cần dữ liệu tiên quyết (vd. cần có record để test Sửa/Xóa).  
**Token key:** `vtn_access_token`  
**Lưu ý:** Teardown (DELETE) sau khi test xong để tránh ô nhiễm dữ liệu.
