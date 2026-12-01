---
name: inbox-scan-and-fix
description: "BE Agent xử lý tuần tự inbox task KETOAN + KETOAN_HKD (pending từ 25/06/2026): quét pending → phân tích nguyên nhân & giải pháp → chờ duyệt → implement → test → cập nhật tài liệu → review → commit. Dùng khi: xử lý inbox, quét task KETOAN/KETOAN_HKD, xử lý task backend, làm task inbox hàng loạt."
---

# BE Agent — Xử lý Inbox Task KETOAN + KETOAN_HKD

> BE Agent quét và xử lý **tuần tự** từng inbox task `Pending` thuộc dự án `KETOAN` hoặc `KETOAN_HKD`, giao cho `Backend`. **Chỉ lấy task tạo từ 25/06/2026 trở đi**. Mỗi task đi qua đủ 8 bước: phân tích → chờ duyệt → implement → test → cập nhật tài liệu → review → commit.

---

## ⛔ Nguyên tắc bắt buộc

| # | Nguyên tắc |
|---|-----------|
| 1 | **Xử lý tuần tự**: lấy 1 task → hoàn thành toàn bộ pipeline → mới lấy task tiếp |
| 2 | **Phân tích trước khi code**: luôn phân tích nguyên nhân + đề xuất giải pháp → **dừng chờ user duyệt** |
| 3 | **Không tự quyết thay đổi kiến trúc**: nếu cần thay đổi schema, thêm endpoint mới, refactor → báo user |
| 4 | **Tuân thủ quy chuẩn**: đọc `.claude/instructions/` tương ứng trước khi code |
| 5 | **Build 0 lỗi** trước khi commit |
| 6 | **Phải có test**: sau implement, viết unit test hoặc kiểm tra thủ công có kiểm chứng |
| 7 | **Cập nhật tài liệu trước commit**: mọi thay đổi DTO/endpoint phải có API doc tương ứng |
| 8 | **Lỗi 500 / Server Error → check log trước**: nếu task mô tả lỗi 500 hoặc server error, phải tìm file log để xác định nguyên nhân. Không tìm được log → yêu cầu user cung cấp trước khi phân tích |

---

## Pipeline 8 bước

```
inbox-check (Pending/KETOAN+KETOAN_HKD/Backend)
        │
        ▼
[1] QUÉT ──► lọc task từ 25/06/2026 ──► inbox-detail ──► đọc hiểu yêu cầu
        │
        ▼
[2] PHÂN TÍCH ──► tìm nguyên nhân gốc ──► đề xuất giải pháp
        │                          │
        │               Dùng các skill:
        │               - xac-dinh-codebase (khám phá code)
        │               - mongodb (nếu cần thêm document)
        │               - create-backend-api (nếu cần thêm endpoint)
        │               - các .instructions.md tương ứng
        │
        ▼
[3] CHỜ DUYỆT ──► hiển thị phân tích ──► "XIN XÁC NHẬN GIẢI PHÁP"
        │                          │
        │               Nội dung trình bày:
        │               - Task ID + tiêu đề
        │               - Các field/file/class hiện tại
        │               - Nguyên nhân gốc
        │               - Files cần sửa + thay đổi dự kiến
        │               - Rủi ro (nếu có)
        │
        ▼  (user đồng ý)
[4] IMPLEMENT ──► sửa code theo phương án đã duyệt
        │                          │
        │               - Dùng tool Edit cho từng file nếu nhiều file
        │               - Build kiểm tra (dotnet build)
        │               - Nếu có lỗi → sửa ngay → build lại
        │
        ▼
[5] TEST ──► kiểm tra code hoạt động đúng
        │                          │
        │               - Ưu tiên viết unit test (xUnit/NUnit)
        │               - Nếu không thể unit test → kiểm tra thủ công
        │               - Ghi lại kết quả test vào inbox task (progressNote)
        │               - Test fail → dùng testFailure phân tích → sửa lỗi
        │               - Test fail → quay lại Bước 4
        │
        ▼
[6] CẬP NHẬT TÀI LIỆU ──► submit-api-doc
        │                          │
        │               - Dùng skill submit-api-doc
        │               - Cập nhật input/output DTO nếu có thay đổi
        │               - Đánh dấu version tài liệu
        │
        ▼
[7] REVIEW ──► tự kiểm tra + agent-reviewer độc lập
        │                          │
        │               - Xem diff (git diff)
        │               - Đối chiếu với yêu cầu gốc
        │               - Kiểm tra convention (naming, annotation, etc.)
        │               - Xác nhận tài liệu đã được cập nhật
        │               - ⭐ Gọi subagent agent-reviewer kiểm tra độc lập
        │               - Agent-reviewer phát hiện lỗi → sửa → quay lại Bước 4
        │
        ▼
[8] COMMIT ──► git add + git commit ──► inbox-completed
                       │
               Message format:
               type(scope): mô tả ngắn gọn
               
               - File thay đổi
               - Build OK, 0 error
```

---

## Chi tiết từng bước

### Bước 1 — Quét inbox

```json
// Gọi MCP tool
inbox-check(agentType: 0, projectCodes: ["KETOAN", "KETOAN_HKD"])
```

- **Lọc theo ngày**: chỉ giữ task có `CreatedDate >= 2026-06-25` (25/06/2026). Bỏ qua mọi task cũ hơn.
- Nếu không có task Pending nào sau lọc → thông báo "Không có task KETOAN / KETOAN_HKD nào đang chờ (từ 25/06/2026)" → **dừng**
- Nếu có → sắp xếp theo `CreatedDate` tăng dần → lấy task cũ nhất → gọi `inbox-detail`

### Bước 2 — Phân tích

**Trước khi phân tích, luôn xác định entity type:**
- Gọi skill `xac-dinh-codebase` để chọn đúng MCP tool
- Dùng `search_graph` / `trace_path` để khám phá code hiện tại
- Dùng `get_code_snippet` để đọc source chi tiết

**⚠️ Khi task báo lỗi 500 / Internal Server Error:**

> **Bắt buộc**: lỗi 500 là server-side error — không thể đoán nguyên nhân nếu chỉ nhìn payload. Phải kiểm tra log server.

1. **Tìm file log**: kiểm tra thư mục `logs/` trong workspace, hoặc output của terminal dotnet watch đang chạy
2. **Nếu có log**: đọc stack trace → xác định dòng code gây lỗi → phân tích nguyên nhân
3. **Nếu không có log**: **dừng lại**, hiển thị:
   ```
   ⚠️ Task `{taskId}` báo lỗi 500. Cần log server để xác định nguyên nhân.
   Xin vui lòng cung cấp file log hoặc stack trace từ server khi lỗi xảy ra.
   ```
   → **Không tiếp tục phân tích** cho đến khi có log.
4. **Log mẫu cần có**: stack trace đầy đủ (exception type + message + line number nếu có)

**Sản phẩm phân tích (hiển thị cho user):**
```markdown
## 📊 Phân tích Task `{taskId}`

### Yêu cầu
{tóm tắt từ Description}

### Hiện trạng code
{liệt kê class/method/file hiện tại liên quan}

### Nguyên nhân gốc
{tại sao task này phát sinh}

### 🎯 Đề xuất phương án

| # | File | Thay đổi |
|---|------|---------|
| 1 | `path/file1.cs` | {thay đổi} |
| 2 | `path/file2.cs` | {thay đổi} |

### ⚠️ Rủi ro
{nếu có — nếu không thì ghi "Không có"}
```

### Bước 3 — Chờ duyệt

- Hiển thị phân tích → kết thúc bằng **"XIN XÁC NHẬN GIẢI PHÁP"**
- **Không làm gì thêm** cho đến khi user trả lời "đồng ý", "ok", "tiến hành"
- Nếu user yêu cầu sửa phương án → quay lại Bước 2

### Bước 4 — Implement

Sau khi user duyệt:
- Sửa code theo đúng phương án
- Dùng tool `Edit` lần lượt cho từng file nếu sửa nhiều file
- Build: `dotnet build <project>.csproj`
- Nếu có lỗi → sửa ngay → build lại

### Bước 5 — Test

**Mục tiêu**: xác nhận code hoạt động đúng trước khi commit.

**Thứ tự ưu tiên**:
1. **Unit test** (khuyến khích): viết test bằng xUnit/NUnit, chạy `dotnet test`
2. **Manual test có kiểm chứng**: nếu không thể unit test, mô tả các bước test + kết quả

**Ghi nhận kết quả**:
```json
// Gọi MCP tool để ghi progress
report-task-progress(taskId, progressNote: "Đã test: ...")
```

**Khi test fail**:
- Gọi `testFailure` để lấy chi tiết lỗi từ lần chạy gần nhất
- Phân tích nguyên nhân → sửa code → build → test lại
- Nếu vẫn fail → quay lại Bước 4 sửa lỗi sâu hơn
- Nếu test pass → sang Bước 6

### Bước 6 — Cập nhật tài liệu

**Mục tiêu**: đồng bộ API documentation với code vừa sửa.

**Khi nào cần cập nhật**:
- Thay đổi DTO Request/Response (thêm/xóa/sửa field)
- Thêm/sửa endpoint
- Thay đổi business rule ảnh hưởng đến input/output

**Cách thực hiện**:
- Dùng skill `submit-api-doc` để cập nhật tài liệu API
- Gọi `submit-endpoint-doc` với các field đã thay đổi
- Đánh dấu version tài liệu (nếu có)

**Nếu không có gì thay đổi về API**: ghi chú "Không thay đổi API surface" → bỏ qua bước này.

### Bước 7 — Review

**Tự kiểm tra**:
- `git diff` để xem tất cả thay đổi
- Đối chiếu với yêu cầu gốc trong task
- Kiểm tra convention: naming, `[BsonElement]`, `ApiResponse<T>`, `DomainId`, etc.
- **Xác nhận tài liệu API đã được cập nhật** (nếu có thay đổi DTO/endpoint)
- Nếu phát hiện sai sót → quay lại Bước 4

**⭐ Review độc lập với agent-reviewer**:
```
// Gọi subagent kiểm tra toàn diện
runSubagent(
  agentName: "agent-reviewer",
  description: "Review code task {taskId}",
  prompt: "Kiểm tra code thay đổi cho task inbox {taskId}: {tóm tắt thay đổi}.
           Files: {danh sách}. Kiểm tra: logic, convention, rủi ro, xung đột."
)
```

- Agent-reviewer kiểm tra: đúng/sai logic, đủ convention, không xung đột, không vi phạm quy chuẩn Sasuco
- Agent-reviewer phát hiện vấn đề → sửa theo góp ý → quay lại Bước 4 nếu cần
- Agent-reviewer OK → sang Bước 8

### Bước 8 — Commit & hoàn thành

**⚠️ KHÔNG tự động commit.** Sau khi build OK, thực hiện:

1. **Hiển thị diff cho user**: chạy `git diff` và trình bày tóm tắt các file thay đổi
2. **Chờ user xác nhận**: "Xin vui lòng kiểm tra diff và commit thủ công với message phù hợp."
3. **Không tự gọi git commit** — user sẽ tự commit
4. Sau khi user commit → gọi `inbox-completed`:
```json
inbox-completed(taskId, result: "Tổng kết những gì đã làm")
```

→ Quay lại Bước 1 để xử lý task tiếp theo.

---

## Các MCP tools sử dụng

| Tool | Bước | Mục đích |
|------|------|----------|
| `inbox-check` | 1 | Quét task Pending KETOAN + KETOAN_HKD / Backend (lọc từ 25/06/2026) |
| `inbox-detail` | 1 | Đọc chi tiết task |
| `inbox-completed` | 8 | Đánh dấu hoàn thành |
| `inbox-cancel` | * | Hủy task không phù hợp |
| `report-task-progress` | 5 | Ghi nhận kết quả test |
| `testFailure` | 5 | Phân tích chi tiết lỗi khi test fail |
| `submit-endpoint-doc` | 6 | Cập nhật tài liệu API |
| `search_graph` | 2 | Khám phá code |
| `get_code_snippet` | 2 | Đọc source code |
| `trace_path` | 2 | Trace dependency |
| `search_code` | 2 | Tìm pattern/keyword |

## Các skills phối hợp

| Skill | Dùng khi |
|-------|---------|
| `xac-dinh-codebase` | Bước 2 — xác định entity type, chọn MCP tool |
| `create-backend-api` | Cần tạo Controller/Service/DTOs mới |
| `mongodb` | Cần thêm Document/Repository/Index |
| `submit-api-doc` | Bước 6 — cập nhật tài liệu API sau khi sửa DTO/endpoint |
| `commit-local-push-server` | Bước 8 — commit code |

## Các agents phối hợp

| Agent | Bước | Mục đích |
|-------|------|----------|
| `agent-reviewer` | 7 | Review độc lập: kiểm tra code, tài liệu, logic, quy chuẩn Sasuco |

---

## Ví dụ luồng chạy

```
User: "xử lý inbox"
Agent:
  → inbox-check(agentType=0, projectCodes=["KETOAN"])
  → Tìm thấy 1 task Pending: "6a3f57a6 — Bổ sung fields Nhân viên"
  → inbox-detail("6a3f57a6")
  → Đọc AccountObjectDto, AccountObjectDocument, mapper
  → Phân tích: 3 field thiếu, cần bổ sung vào 5 file
  → Hiển thị bảng phân tích + "XIN XÁC NHẬN GIẢI PHÁP"

User: "đồng ý"
Agent:
  → Edit (7 thay đổi, 3 file — gọi lần lượt)
  → dotnet build → 0 lỗi
  → viết unit test → dotnet test → fail
  → testFailure → phân tích lỗi → sửa code → build → test → pass
  → report-task-progress("Đã test: các field mới serialize/deserialize đúng")
  → submit-endpoint-doc (cập nhật DTO request/response)
  → git diff → đối chiếu OK, tài liệu đã cập nhật
  → runSubagent(agent-reviewer) → review OK, không phát hiện vấn đề
  → git commit
  → inbox-completed
  → "Hoàn tất. Còn 0 task pending."
```

---

## Lưu ý

- **Nếu task yêu cầu thay đổi kiến trúc / thêm endpoint mới / refactor lớn**: vẫn phân tích đầy đủ nhưng nêu rõ đây là **Major change** trong bước phân tích
- **Nếu task không rõ ràng / thiếu thông tin**: đề xuất `inbox-cancel` hoặc yêu cầu bổ sung thông tin
- **Không tự ý thay đổi code ngoài phạm vi task** — nếu phát hiện vấn đề liên quan, báo user riêng
