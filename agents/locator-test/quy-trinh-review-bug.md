# Quy trình review bug

> Kết nối: đọc từ `test-accounts.md` (apiKey, runId) · Auth: `X-Api-Key` · Base URL: `https://kiemthu.vtax.id.vn`
> API nguồn chuẩn: `api-for-test-management/README.md`
> Agent chuẩn: `.claude/agents/tester-sasuco.agent.md`

---

## Quy định thư mục script

| Thư mục | Mục đích | Các script |
|---------|----------|------------|
| `templates/` | Thực thi test runtime (auth, debug, validate, capture) | `tpl-inject-auth.js` · `tpl-debug-inject.js` · `tpl-debug-read.js` · `tpl-preflight.js` · `tpl-validate-form.js` · `tpl-capture-toast.js` · `tpl-setup-data.js` |
| `scripts-test-management/` | Quản lý bug và replies (đọc chi tiết, tạo replies, cập nhật trạng thái) | `get-bug-by-id.js` · `get-bug-replies.js` · `client-retest-bug.js` · `fix-bug.js` · `verify-bug.js` · `get-bugs.js` · `submit-screen-results.js` |

---

## Nguyên tắc

- **BugID cụ thể** hoặc **tìm bugs BackendReplied** để review.
- Review toàn bộ nội dung bug + tất cả replies từ backend trước khi hành động.
- Bug client-side → sửa bằng code, test ngay, cập nhật `Fixed`; nếu OK → `verify`.
- Bug backend → tổng hợp thông tin thiếu + gửi reply; chuyển sang `Retest` đợi backend xử lý.
- Backend thông tin sai → `Reopen` + thêm reply giải thích, yêu cầu backend kiểm tra lại.
- Sau khi bug được xử lý → cập nhật kết quả test case tương ứng để đóng case.
- Khi tạo hoặc cập nhật nội dung bug/reply kỹ thuật: bắt buộc có đủ `title`, `description`, `source`, `endpoint`, `screenUrl`, `httpMethod`, `submitData`, `responseData`.

---

## Quy trình thực thi

### 1) Chuẩn bị phiên
1. Đọc `test-accounts.md` để lấy apiKey + runId.
2. Login bằng `templates/tpl-inject-auth.js`.
3. Inject `templates/tpl-debug-inject.js` để enable DOM query helpers.

### 2) Tìm & đọc bug
**Nếu có bugID cụ thể:**
- Dùng `scripts-test-management/get-bug-by-id.js` để lấy chi tiết bug.

**Nếu cần tìm bugs chờ review:**
- Dùng `scripts-test-management/get-bugs.js` với query `statuses=5` để lấy danh sách BackendReplied.
- Chọn 1-2 bugs ưu tiên từ cao xuống thấp (priority).

### 3) Đọc kỹ nội dung + thảo luận
1. Dùng `scripts-test-management/get-bug-replies.js` để lấy đầy đủ discussion thread.
2. Phân tích: 
   - Endpoint gọi sai không? Input/output đủ chi tiết không?
   - Backend yêu cầu thêm thông tin gì?
   - Có sai khác hành vi hay lỗi phía client không?
3. Ghi chú các điểm chính (lỗi, thiếu thông tin, xung đột).

### 4) Hành động theo loại bug

**Trường hợp A: Backend yêu cầu thêm thông tin**
1. Tổng hợp đầy đủ thông tin bị thiếu (endpoint, request/response, steps tái tạo).
2. Dùng `scripts-test-management/client-retest-bug.js` để tạo reply với thông tin mới.
3. Khi reply tạo thành công → result sẽ là `0` (Fixed) hoặc `1` (StillFailing); ghi nhận.
4. Chuyển bug sang `Retest` bằng bấm nút trong UI hoặc script tương ứng.

**Trường hợp B: Backend xác định lỗi phía client**
1. Định vị bug trong code (locator, UI logic, validation, API call).
2. Sửa lỗi trong session dev.
3. **Gọi agent `tester-sasuco`** để kiểm tra lại tính năng vừa sửa.
4. Nếu `tester-sasuco` xác nhận OK → tạo reply thông báo lỗi đã được sửa bằng `scripts-test-management/client-retest-bug.js` với result `0` (Fixed).
5. Dùng `scripts-test-management/fix-bug.js` để mark bug là `Fixed`.
6. Dùng `scripts-test-management/verify-bug.js` để xác nhận bug đã resolve.
7. Nếu `tester-sasuco` báo vẫn lỗi → tiếp tục phân tích, không mark Fixed.

**Trường hợp C: Backend thông tin sai / không xác thực được**
1. Phân tích vấn đề: backend bỏ chi tiết, sai hiểu, hay dữ liệu test không phù hợp?
2. Dùng `scripts-test-management/client-retest-bug.js` với result `1` (StillFailing) + `additionalInfo` giải thích chi tiết → script sẽ tự động **Reopen** bug và gửi reply.
3. Bắt buộc điền `additionalInfo` đầy đủ: mô tả vì sao backend sai + dữ liệu thực tế phía client, để backend hiểu và phân tích lại.

### 5) Cập nhật kết quả test
1. Sau khi bug được Fix/Verify → cập nhật test case result tương ứng.
2. Dùng `scripts-test-management/submit-screen-results.js` để confirm all cases đã được xử lý.
3. Mark case liên quan sang `Closed` nếu tất cả bugs đều resolved.

---

## Enum nhanh
- BugStatus: `0`=Open · `2`=Fixed · `3`=Verified · `4`=Closed · `5`=BackendReplied · `6`=Reopened
- ClientRetest result: `0`=Fixed · `1`=StillFailing
- BugPriority: `0`=Low · `1`=Medium · `2`=High · `3`=Critical
- BugSource: `1`=Agent

---

## Cấm và lưu ý
- **Không dùng Playwright/browser_evaluate để gọi scripts quản lý bug.** Tất cả scripts trong `scripts-test-management/` phải được chạy bằng terminal (`node script.js` hoặc PowerShell `Invoke-RestMethod`).
- **Nội dung reply/thảo luận bắt buộc viết bằng tiếng Việt có dấu**, đầy đủ thông tin, rõ ràng. Không viết tắt, không dùng tiếng Anh thay thế trừ tên kỹ thuật (endpoint, field name, HTTP status). Mục tiêu: backend đọc là hiểu ngay, không cần hỏi lại.
- Không skip việc đọc toàn bộ replies trước khi quyết định hành động; có thể backend đã reply thêm giải thích.
- Không đóng bug ngay nếu chỉ sửa được phía client mà backend chưa kiểm tra; chờ backend verify.
- Không reply nhiều lần liên tục; tổng hợp tất cả thông tin trong 1 reply.
- Không cài branch/feature mới khi đang review; chỉ fix bug hiện tại trong session dev hiện hành.
- Không gửi bug/reply thiếu dữ liệu phân tích; phải đảm bảo đủ 8 trường thông tin kỹ thuật bắt buộc.
