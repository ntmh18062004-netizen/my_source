# Quy trình kiểm thử

> Kết nối: đọc từ `test-accounts.md` (apiKey, runId) · Auth: `X-Api-Key` · Base URL: `https://kiemthu.vtax.id.vn`
> API nguồn chuẩn: `api-for-test-management/README.md`
> Agent chuẩn: `.claude/agents/tester-sasuco.agent.md`

---

## Quy định thư mục script

| Thư mục | Mục đích | Các script |
|---------|----------|------------|
| `templates/` | Thực thi test runtime (auth, preflight, validate, debug) | `tpl-inject-auth.js` · `tpl-debug-inject.js` · `tpl-debug-read.js` · `tpl-preflight.js` · `tpl-validate-form.js` · `tpl-capture-toast.js` · `tpl-setup-data.js` |
| `scripts-test-management/` | Quản lý Test Management (testcase, result, task, bug, replies) | Xem đầy đủ tại `scripts-test-management/README.md` |

## Nguyên tắc

- Yêu cầu **TestRunID** cụ thể trước khi bắt đầu — không có → hỏi lại.
- Test toàn bộ chức năng theo checklist + các tính năng liên quan.
- Locator bị hỏng → cập nhật ngay, không để sai cho lần sau.
- Bug client-side → sửa trong session, retest, cập nhật bug bằng script phù hợp.
- Bug server-side → tạo bug đầy đủ endpoint/input/output, giữ Open hoặc Reopened theo quy trình.
- Khi tạo bug: bắt buộc có `title`, `description`, `source`, `endpoint`, `screenUrl`, `httpMethod`, `submitData`, `responseData`.

---

## Quy trình thực thi

### 1) Chuẩn bị phiên
1. Đọc `test-accounts.md` và `index-screen.md` đúng 1 lần.
2. Login bằng `templates/tpl-inject-auth.js`.
3. Với mỗi màn hình mới: inject `templates/tpl-debug-inject.js` và preflight `templates/tpl-preflight.js`.

### 2) Chạy test case UI
1. Bắt buộc validate UI trước happy path.
2. Ưu tiên thao tác bằng `evaluate`; chỉ dùng click/select cho dropdown/select.
3. Nếu có lỗi: chạy ngay `templates/tpl-debug-read.js` trước khi phân tích.

### 3) Ghi kết quả lên Test Management
1. Toàn màn hình: dùng `scripts-test-management/submit-screen-results.js`.
2. Đơn lẻ task: dùng `start-task.js` -> `submit-task-result.js` -> `close-task.js`.
3. Cần chạy lại task: dùng `task-retest.js`.

### 4) Quản lý bug và thảo luận
1. Tạo bug: `create-bug.js` hoặc `submit-bug.js`.
2. Tra cứu bug/replies: `get-bugs.js`, `get-bug-by-id.js`, `get-bug-replies.js`.
3. Frontend retest bug (tạo reply): `client-retest-bug.js`.
4. Báo fix client-side: `fix-bug.js`.
5. Xác nhận đã giải quyết: `verify-bug.js`.

---

## Enum nhanh
- TestCaseStatus: `3`=Passed · `4`=Failed · `5`=Blocked
- TestCasePriority: `0`=Low · `1`=Medium · `2`=High · `3`=Critical
- ClientRetest result: `0`=Fixed · `1`=StillFailing
- BugStatus: `0`=Open · `2`=Fixed · `3`=Verified · `4`=Closed · `5`=BackendReplied · `6`=Reopened
- BugSource: `1`=Agent

---

## Cấm và lưu ý
- Không bỏ qua validate UI bắt buộc trước happy path.
- Không dùng `browser_network_requests` để debug; dùng `tpl-debug-read.js`.
- Không dùng endpoint sai để đóng bug (`/close`); dùng `fix-bug.js` (`/fix`).
- Không gộp báo cáo nhiều màn hình thành một lần; kết thúc màn hình nào ghi kết quả màn hình đó.
- Không tạo bug thiếu dữ liệu phân tích; tối thiểu phải đủ 8 trường bắt buộc của bug payload.