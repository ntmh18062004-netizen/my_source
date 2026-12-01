---
name: review-sau-code
description: "Review sau khi code xong 1 tính năng/module theo tài liệu nâng cấp nc_*.md: kiểm tra checklist, build, submit API doc, tạo inbox task FE nếu response schema đổi, commit-push, xử lý bug/inbox task liên quan. Dùng khi: review sau code, hoàn thiện theo tài liệu nâng cấp, kiểm tra lại code theo nc_. Đây là Phase 3 của skill ppt-nc-toan-trinh — có thể chạy standalone hoặc trong toàn trình."
---

# Review sau code - Hoàn thiện theo tài liệu nâng cấp

> Dùng **sau khi code xong** một tính năng/module theo tài liệu nâng cấp (`nc_*.md`).
> Kiểm tra toàn bộ checklist trong tài liệu, thực hiện các tác vụ hoàn thiện (build, submit doc, inbox FE, commit-push) và xử lý nốt các việc liên quan đến bug/inbox task.
> Skill này là **Phase 3** của [`ppt-nc-toan-trinh`](../ppt-nc-toan-trinh/SKILL.md). Chạy standalone (phiên riêng) hoặc trong toàn trình (đã qua Phase 1+2). Review **inline, không gọi subagent riêng** — giữ ngữ cảnh liền mạch.

---

## ⚠️ QUY TẮC BẮT BUỘC — ÁP DỤNG CHO MỌI AGENT, MỌI PHIÊN

> **Agent không được phép bỏ qua bất kỳ bước nào.**
> Bước không áp dụng → ghi `[x] N/A` kèm lý do ngắn gọn.

### 📋 Checklist tiến trình (đánh dấu `[x]` theo thời gian thực)

| # | Bước | Trạng thái |
|---|------|------------|
| 1 | Bước 1: Đọc & phân tích tài liệu nc_ | ⬜ |
| 2 | Bước 2: Kiểm tra Section 4 — file thiếu | ⬜ |
| 3 | Bước 2.0: Xác minh vi phạm từ script | ⬜ |
| 4 | Bước 2.5: Kiểm tra hiệu năng + DI (lặp vô hạn / duplicate / leak RAM / DI registration) | ⬜ |
| 5 | Bước 2.6: Kiểm tra tuân thủ kiến trúc & quy ước (checklist reviewer) | ⬜ |
| 6 | Bước 3.1: Code & Build | ⬜ |
| 7 | Bước 3.2.1: Submit API doc | ⬜ |
| 8 | Bước 3.2.2: Inbox FE (bắt buộc nếu response schema thay đổi) | ⬜ |
| 9 | Bước 3.2.3: Commit & push | ⬜ |
| 10 | Bước 3.2.4: Ghi lịch sử nâng cấp (MCP tool `upgrade-history-save`) | ⬜ |
| 11 | Bước 3.3: Bug (nếu phát sinh từ Bug) | ⬜ |
| 12 | Bước 3.4: Inbox Task (nếu phát sinh từ Inbox) | ⬜ |
| 13 | Bước 4: Tổng hợp & Báo cáo | ⬜ |

> **🚨 KHI KẾT THÚC PHIÊN:** Nếu còn ⬜ → **phiên CHƯA HOÀN THÀNH**. Agent phải tiếp tục hoặc giải thích lý do.

### � Đồng bộ Todo List (chống quên khi compact)

> **Bắt buộc:** Đầu phiên, đồng bộ checklist tiến trình ở trên vào tool `TodoWrite` (tool todo của Claude Code — bản gốc Copilot dùng `manage_todo_list`).
> Todo list tồn tại xuyên turn và hiển thị trên UI. Nếu context bị compact/truncate giữa phiên, todo vẫn còn → agent KHÔNG được quên việc.
> Quy tắc: 1 mục checklist = 1 todo. Hoàn thành mục nào → đánh dấu `[x]` cả checklist lẫn todo.

### �🔒 3 nguyên tắc thực thi

1. **Không bỏ bước.** Mỗi bước phải có output hiển thị cho user — không làm ngầm.
2. **Bước 2.0, 2.5 và 2.6 là bắt buộc** với mọi lần review — kể cả khi script không có violation, vẫn phải chạy script và báo cáo kết quả.
3. **Bước 2.5 và 2.6: kiểm tra thực tế, không suy đoán** — phải đọc code nguồn / `git diff`, không kết luận theo mô tả trong nc_.

---

## Input

- Tài liệu nâng cấp (`ncDocPath`): lấy từ `$ARGUMENTS` — đường dẫn tương đối đến file `nc_*.md` (ví dụ: `sasuco-invoice/Docs/Nâng-cấp/nc_fix-abc_02072026.md`). Nếu `$ARGUMENTS` trống → agent tự tìm file `nc_*.md` gần nhất.

> **Không cần nhập thêm** — agent tự xác định project, tự tìm file nếu không chỉ định.

---

## Pre-flight: Xác định tài liệu cần review

### Nếu `ncDocPath` được cung cấp

Kiểm tra file tồn tại. Không tồn tại → hỏi lại user.

### Nếu `ncDocPath` bỏ trống

Tìm file `nc_*.md` mới nhất (theo ngày trong tên file) trên toàn workspace:

```
Tìm theo pattern: **/Docs/Nâng-cấp/nc_*.md
```

Nếu tìm thấy nhiều file → ưu tiên file có ngày gần nhất (theo `_ddMMyyyy.md`).

> Không tìm thấy file nc_ nào → dừng, báo: "Không tìm thấy tài liệu nâng cấp nc_*.md nào. Vui lòng chỉ định đường dẫn cụ thể."

---

## Bước 1: Đọc & phân tích tài liệu nâng cấp

### 1.1 Đọc tài liệu nâng cấp

> ⚠️ **Tối ưu ngữ cảnh:** Nếu `nc_*.md` **đã nằm trong context** (đang chạy Phase 3 của `ppt-nc-toan-trinh.prompt.md`) → **KHÔNG đọc lại**, dùng ngay nội dung đang có. Chỉ đọc file khi chạy **standalone** (phiên mới, doc chưa trong context).

Đọc/ghi nhận:

- **Project chính** (từ Section 1.1)
- **Loại tác động:** feat / fix / refactor
- **Phát sinh từ Bug:** Có / Không (dựa trên Section 5 checklist)
- **Phát sinh từ Inbox Task:** Có / Không (dựa trên Section 5 checklist)
- **Có liên quan Kafka/đồng bộ:** Có / Không (nếu nc_ đề cập Kafka, Outbox, Topic, Producer, Consumer, CDC, đồng bộ dữ liệu)

### 1.2 Trích xuất Section 4 — Trình tự thực hiện

Liệt kê từng bước trong Section 4, mỗi bước gồm:
- Tên bước
- File cần tạo/sửa
- Skill áp dụng (nếu có)

Đây là danh sách đối chiếu để kiểm tra code đã làm đúng và đủ.

### 1.3 Trích xuất Section 5 — Checklist

Tách checklist thành 4 nhóm:

| Nhóm | Mô tả |
|------|-------|
| **Code & Build** | Các bước code cụ thể + lệnh build |
| **Hoàn thiện sau code** | submit-api-doc, inbox FE, commit-push |
| **Bug** (nếu có) | Quy trình bug-fix-auto, cập nhật bug |
| **Inbox Task** (nếu có) | Quy trình inbox-task, inbox-completed |

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #1 trong checklist.

---

## Bước 2: Kiểm tra Section 4 — Đối chiếu code đã thực hiện

> **Mục đích:** xác nhận tất cả file trong kế hoạch đã được tạo/sửa đúng.

Duyệt từng bước trong Section 4:

1. Với mỗi file trong `File cần tạo/sửa` → kiểm tra file có tồn tại không
2. Với mỗi `Skill áp dụng` → chạy script kiểm tra tự động tương ứng:
   - `create-backend-api` → `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --controller <path> | --service <path> | --dto <path> | --validator <path> | --dir <dir>` (đã gộp quy tắc response cho FE)
   - `mongodb` → `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --document <path> | --repository <path> | --collection-names <path> | --index-init <path> | --seeder <path> | --dir <dir>`
   - `quy-chuan-dong-bo-kafka` → `node .claude/skills/quy-chuan-dong-bo-kafka/scripts/validate-kafka-implementation.mjs --servicePath <path> --serviceName <name>` — **chỉ chạy nếu Có liên quan Kafka/đồng bộ** (từ Bước 1.1)
   - `skill-kiem-soat-http-request-log` → `node .claude/skills/skill-kiem-soat-http-request-log/scripts/check-kiem-soat-http-request-log.mjs --servicePath <path> --serviceType admin|domain`

Kết quả:

| Bước | File | Trạng thái | Ghi chú |
|------|------|------------|---------|
| Bước 1 | [tên file] | ✅ Đã tạo / ⚠️ Thiếu / ❌ Không tìm thấy | [nếu thiếu: lý do] |

> Nếu phát hiện file thiếu → **dừng, báo user** kèm danh sách file còn thiếu. Không tự tạo file mới khi chưa được xác nhận.

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #2 trong checklist.

---

## Bước 2.0: Xác minh vi phạm từ script — Đọc code thực tế

> **Mục đích:** Script kiểm tra tuân thủ có thể báo false positive do:
> - Quét sai phạm vi (VD: quét cả project phụ như `*Gate`, `*Gateway`)
> - Pattern regex khớp nhầm với comment/tài liệu thay vì code thực thi
> - Quy tắc trong skill là target architecture, code hiện tại đang ở trạng thái trung gian hợp lệ
>
> **Nguyên tắc:** Mỗi vi phạm từ script PHẢI được xác minh bằng cách đọc code nguồn thực tế trước khi kết luận.

### 2.0.1 Với mỗi vi phạm — đọc code, phân loại

Với từng violation từ kết quả script, thực hiện:

1. **Đọc file được chỉ trong `location`** của violation — xác nhận code có thực sự vi phạm không
2. **Phân loại vào 1 trong 3 nhóm:**

| Phân loại | Mô tả | Hành động |
|-----------|-------|-----------|
| **🟢 False positive** | Script báo sai — code không vi phạm thật | Ghi nhận, bỏ qua vi phạm này trong kết luận |
| **🔵 Gap vs target** | Code đúng với hiện trạng, skill mô tả target tương lai chưa triển khai | Báo user: "Đây là gap giữa hiện trạng và target, không phải bug cần sửa gấp" |
| **🔴 Vi phạm thật** | Code thực sự sai quy chuẩn | Đưa vào danh sách cần sửa |

### 2.0.2 Nếu phát hiện script chạy sai

Các dấu hiệu script sai:
- Quét nhầm thư mục/thư mục con không liên quan (VD: quét cả `*Gate` khi chỉ quan tâm `*Api`)
- Regex khớp với comment thay vì code thực thi
- Kiểm tra sai điều kiện (VD: báo lỗi MongoDB collection trong project chưa từng triển khai tracing)

→ **Dừng, báo user:** "Script `[tên script]` có vẻ báo false positive. Nguyên nhân: `[mô tả]`. Đề xuất sửa script: `[cách sửa]`."
→ **Không tự sửa script** khi chưa được user xác nhận.
→ Nếu user đồng ý → sửa script, chạy lại để xác nhận fix.

### 2.0.3 Báo cáo kết quả xác minh

Sau khi xác minh tất cả vi phạm, tổng hợp bảng:

| Rule | File | Script báo | Xác minh thực tế | Kết luận |
|------|------|-----------|-------------------|----------|
| MON-02 | InvoiceGate/CollectionNames.cs | Tham chiếu monitor_trace_log | InvoiceGate chưa triển khai tracing | 🟢 False positive |
| WKR-03 | InvoiceApi/ | Thiếu RemoteTracingWorker | Đúng — chưa có, nhưng là target architecture | 🔵 Gap vs target |
| DI-03 | InvoiceApi/Program.cs | Đăng ký sai Worker | Code đang dùng RequestTracingWorker ghi thẳng CH | 🔴 Vi phạm thật |

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #3 trong checklist.

---

## Bước 2.5: Kiểm tra hiệu năng — Phát hiện sớm lỗi runtime

> **Mục đích:** review code để phát hiện các lỗi tiềm ẩn về hiệu năng trước khi deploy.
> Agent đọc toàn bộ code mới/sửa trong phạm vi nc_, phân tích theo 4 nhóm dưới đây.

### 2.5.1 Lỗi vòng lặp vô hạn

Kiểm tra các pattern nguy hiểm trong BackgroundService, Service, Repository:

| Pattern | Nguy cơ | Cách kiểm tra |
|---------|---------|---------------|
| `while (true)` / `while (!ct.IsCancellationRequested)` không có `await Task.Delay()` | CPU 100%, treo thread pool | Tìm vòng lặp không có delay hoặc delay quá ngắn (< 10ms) |
| Retry không có max attempt | Lặp mãi khi logic luôn fail | Tìm retry loop không có `RetryCount >= Max` |
| State machine stuck | Message ở trạng thái trung gian không bao giờ thoát | Tìm `ReleaseStaleLocks` / recovery không check `RetryCount` để chuyển `Failed` |
| Backoff không có cap | Poll interval tăng vô hạn hoặc reset sai | Tìm `Math.Min(delay * multiplier, max)` — xác nhận có `PollMaxMs` |
| Atomic lock không có TTL | Node crash → message bị lock vĩnh viễn | Tìm `LockExpiresAt` — xác nhận có set + có heartbeat renew |

**Cách thực hiện:** Dùng tool `Grep` tìm pattern `while` trong tất cả file `.cs` thuộc phạm vi nc_. Đọc từng vòng lặp, kiểm tra điều kiện thoát.

### 2.5.2 Lỗi lặp dữ liệu (duplicate)

Kiểm tra các tình huống có thể gây duplicate record/event:

| Pattern | Nguy cơ | Cách kiểm tra |
|---------|---------|---------------|
| Publish event không idempotency | Consumer nhận duplicate event → xử lý trùng | Tìm `PublishInvoiceIssuedAsync` / `ProduceAsync` — xác nhận có `messageId` unique |
| BackgroundService nhiều node cùng claim | Nhiều node xử lý cùng 1 message | Tìm `ClaimAndGetNextAsync` / `FindOneAndUpdate` — xác nhận atomic + lock |
| Insert không unique constraint | Trùng bản ghi | Tìm `InsertOneAsync` — xác nhận có unique index trong seeder/collection setup |
| Heartbeat rỗng / không chạy | Lock hết hạn → node khác claim duplicate | Tìm `HeartbeatCurrentMessagesAsync` — xác nhận có gọi `RenewLockAsync` / `UpdateManyAsync` thực sự |

### 2.5.3 Lỗi leak RAM

Kiểm tra các pattern gây tích lũy bộ nhớ:

| Pattern | Nguy cơ | Cách kiểm tra |
|---------|---------|---------------|
| `List<T>` không giới hạn trong vòng lặp | RAM tăng không kiểm soát | Tìm `.Add()` trong vòng lặp — xác nhận có `LIMIT` / `MaxPageSize` / batch size |
| Query không `LIMIT` | Load toàn bộ bảng vào RAM | Tìm SQL/MongoDB query — xác nhận có `.Limit()` hoặc `LIMIT n` |
| `IServiceScope` không dispose | Scope leak, GC pressure | Tìm `CreateScope()` — xác nhận có `using` |
| Cache / Dictionary không TTL | RAM tăng đều theo thời gian | Tìm `Dictionary<` / `ConcurrentDictionary<` static — xác nhận có eviction hoặc không dùng static |
| `JsonSerializer.Serialize` lặp trong hot path | Allocation lớn, GC pause | Tìm serialize trong vòng lặp — cân nhắc dùng `Utf8JsonWriter` hoặc batch |
| BackgroundService scope không dispose | MongoDB connection leak | Tìm `ServiceProvider.CreateScope()` trong `ExecuteAsync` — xác nhận dispose sau mỗi lần dùng |

**Cách thực hiện:** Dùng tool `Grep` tìm pattern `while`, `.Add(`, `LIMIT`, `CreateScope`, `Dictionary<`, `Serialize` trong tất cả file `.cs` thuộc phạm vi nc_. Đọc từng vị trí và đối chiếu với bảng trên.

### 2.5.4 Lỗi DI configuration — Interface service không được đăng ký

> Lỗi "Unable to resolve service for type 'IX'" xảy ra lúc startup khi Controller/MCP Tool inject interface
> nhưng DI chỉ đăng ký class concrete — **compile vẫn pass** (interface tồn tại), DI validation chạy lúc start mới crash.

| Pattern | Nguy cơ | Cách kiểm tra |
|---------|---------|---------------|
| Controller/Tool inject `IX` nhưng chỉ `AddScoped<X>()` | App crash lúc startup (ValidateOnBuild) | Chạy script: `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --service <path>` — rule **SK-08** báo ERROR nếu interface không được đăng ký `AddScoped<IX, X>()` |
| Service mới tạo quên đăng ký DI | Consumer inject → resolve fail | Chạy script với `--service` trên TỪNG service mới trong nc_ (script tự tìm file DI `ServiceRegistrationExtensions.cs`/`Program.cs` của project) |
| Đăng ký nhầm lifetime (Scoped vs Singleton) | Race condition / lỗi scope | Xem lại registration phải khớp lifetime các service cùng nhóm |

**Cách thực hiện:** Với mỗi Service mới trong Section 4, chạy:
```bash
node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --service <path-service-mới>
```
- Có ERROR `SK-08` → **dừng, báo user** kèm interface thiếu + đề xuất `AddScoped<IX, X>()` trong `ServiceRegistrationExtensions.cs` (hoặc `Program.cs`)
- Không có SK-08 → ✅ tiếp tục

> **Lưu ý:** Rule SK-08 bỏ qua service class-only (không có interface) và service nằm ngoài project có Program.cs.

> Nếu phát hiện vấn đề → **dừng, báo user kèm phân tích chi tiết:** file, dòng, nguy cơ, đề xuất fix. Không tự sửa khi chưa được xác nhận.

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #4 trong checklist.

---

## Bước 2.6: Kiểm tra tuân thủ kiến trúc & quy ước (checklist reviewer)

> **Mục đích:** dev tự kiểm trước đúng các mục mà reviewer sẽ soát ở bước gộp code
> ([`merge-code-from-devs-rebase`](.claude/skills/merge-code-from-devs-rebase/SKILL.md) — B2).
> Đây là các mục **không có script tự động** — phải đọc code thực tế trong phạm vi nc_ rồi kết luận.
> Bắt được sớm ở đây → reviewer không phải trả code về, tiết kiệm 1 vòng lặp.

### 2.6.1 Gọi skill lấy quy tắc chi tiết

Với mỗi loại file mới/sửa trong Section 4, gọi Skill tool tương ứng để lấy quy tắc đầy đủ — **không dùng checklist tóm tắt ở 2.6.2 làm căn cứ duy nhất**:

| Loại file thay đổi | Skill cần gọi |
|---|---|
| `Controllers/**/*.cs`, `Middlewares/**/*.cs`, `Extensions/**/*.cs` (DI auth) | `/authenticate-jwt` |
| `Share/Enums/**`, DTO có enum trả FE | `/enum-definition` |
| `Share/Constants/**` (MessageCodes), Service trả lỗi nghiệp vụ | `/error-code-management` |
| `Infrastructure/MongoDb/**` | `/mongodb-query-patterns` |

> `create-backend-api`, `validation-response`, `mongo-infrastructure-layer` đã có script chạy ở Bước 2 / 2.0 — **không lặp lại** ở đây.

### 2.6.2 Checklist đọc code (6 nhóm)

**Controller:**
- [ ] KHÔNG gọi Repository trực tiếp — phải qua Service
- [ ] Attribute phân quyền đúng: `[JwtAuthorize]`, `[RequireOwner]`, `[InternalApiOnly]`
- [ ] KHÔNG dùng `[Authorize]` thuần (ASP.NET) — chỉ dùng custom attribute của project
- [ ] Route theo chuẩn `api/<resource>` (lowercase, kebab-case)

**Service:**
- [ ] KHÔNG throw exception cho business error — trả `ApiResponse<T>` với `Error<T>(...)`
- [ ] KHÔNG gọi HTTP API bên ngoài trực tiếp — phải qua HttpClientService đã đăng ký
- [ ] `_logger.LogError(ex, "...", params)` — toàn bộ tham số trên 1 dòng

**DTOs:**
- [ ] Request DTO trong `DTOs/Requests/`, Response DTO trong `DTOs/Responses/`
- [ ] Enum trả FE dùng `[JsonConverter(typeof(JsonStringEnumConverter))]`
- [ ] Không dùng `dynamic` / `object` khi có thể đặt type cụ thể

**Infrastructure — Document & Repository:**
- [ ] Document kế thừa `BaseDocument` (có `DomainId`); Repository kế thừa `BaseRepository<T>`
- [ ] `CollectionNames` khai báo đúng file constants; index khai báo trong `DbIndexSetup`
- [ ] **Code mới KHÔNG dùng `PortalType`** — dùng `AppType` theo ADR-004

**Share — Enum & Constants:**
- [ ] Enum dùng chung đặt trong `Share/Enums/`
- [ ] `MessageCodes`: chỉ **THÊM**, KHÔNG sửa/xóa giá trị cũ
- [ ] Giá trị enum mới KHÔNG trùng giá trị cũ

**Kiến trúc chung:**
- [ ] Không tự build lại chức năng đã có trong `SsoApi`, `AdminApi` (⛔ `BaseIndexApi` không còn tồn tại)
- [ ] Không tạo endpoint auth riêng ở project mới — phải gọi `SsoApi`
- [ ] Không hardcode string URL/endpoint — dùng config/constants

### 2.6.3 Cách kiểm 2 mục bắt buộc dùng `git diff` (không đọc mắt thường)

```bash
# MessageCodes: xác nhận chỉ THÊM, không sửa/xóa giá trị cũ
git diff -- "**/MessageCodes*.cs"

# Enum: xác nhận giá trị số mới không trùng giá trị cũ
git diff -- "**/Share/Enums/**"
```

> Xuất hiện dòng `-` (xóa/sửa giá trị cũ) trong 2 vùng trên → 🔴 **vi phạm thật**, dừng báo user ngay.

### 2.6.4 Báo cáo kết quả

Phân loại theo đúng mẫu 🟢 / 🔵 / 🔴 đã dùng ở Bước 2.0:

| Nhóm | Mục vi phạm | File:dòng | Xác minh thực tế | Kết luận |
|------|-------------|-----------|------------------|----------|
| Controller | Dùng `[Authorize]` thuần | InvoiceController.cs:24 | Đúng — không có custom attribute | 🔴 Vi phạm thật |
| Share | MessageCodes sửa giá trị cũ | MessageCodes.cs:88 | `git diff` cho thấy dòng bị sửa | 🔴 Vi phạm thật |

> Có 🔴 → **dừng, báo user** kèm đề xuất fix. Không tự sửa khi chưa được xác nhận.
> Toàn 🟢 / 🔵 → ✅ tiếp tục Bước 3.

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #5 trong checklist.

---

## Bước 3: Kiểm tra Section 5 — Thực hiện checklist

Thực hiện từng nhóm checklist **theo đúng thứ tự**. Đánh dấu `[x]` sau khi hoàn thành mỗi mục.

### 3.1 Nhóm Code & Build

1. **Kiểm tra các bước code cụ thể:**
   - Đọc lại từng dòng checklist trong Section 5 → xác nhận code đã đúng như mô tả
   - Nếu có mục chưa hoàn thành → báo user, không tự code thêm

2. **Kiểm tra tuân thủ quy tắc code với script:**
   - Chạy `check-skill-create-backend-api.mjs` trên các file `.cs` thay đổi:
     ```bash
     node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --dir <thư-mục-project>
     ```
   - Chạy `check-skill-mongodb.mjs` trên các file Document/Repository/CollectionNames/Seeder thay đổi:
     ```bash
     node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --dir <thư-mục-project>
     ```
   - Nếu `--dir` quét quá nhiều file → chỉ định file cụ thể:
     - `create-backend-api`: `--controller` / `--service` / `--dto` / `--validator`
     - `mongodb`: `--document` / `--repository` / `--collection-names` / `--index-init` / `--seeder`
   - Có ERROR → dừng, sửa hết lỗi trước khi build. Xem chi tiết skill [`create-backend-api`](.claude/skills/create-backend-api/SKILL.md)
   - Chỉ còn WARN → ✅ tiếp tục
   - ⚠️ **Đã chạy script theo skill ở Bước 2** cho file mới trong Section 4. Nếu đang trong toàn trình và KHÔNG có file mới phát sinh sau Phase 2 → ghi `[x] N/A: đã kiểm tra ở Bước 2, không có file phát sinh mới`, không chạy lại.

3. **Build project:**
   - Chạy lệnh build từ checklist (thường là `dotnet build {ProjectChính}/{ProjectChính}.csproj`)
   - Có compile error → dừng, báo user danh sách lỗi. Không tự sửa khi chưa xác nhận.
   - Build thành công → ✅

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #6 trong checklist.

### 3.2 Nhóm Hoàn thiện sau code

> 3 mục dưới đây thực hiện tuần tự. Mục trước hoàn thành mới chuyển mục sau.

#### 3.2.1 Submit tài liệu API

- Kiểm tra Section 3.3 (API thay đổi) trong tài liệu nc_
- Nếu có endpoint mới/sửa → submit doc cho từng endpoint
- Sử dụng skill [`submit-api-doc`](.claude/skills/submit-api-doc/SKILL.md)
- Không có endpoint thay đổi → ghi nhận `✅ Không có API thay đổi, bỏ qua`

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #7 trong checklist.

#### 3.2.2 Tạo inbox task cho FrontendWeb (bắt buộc nếu response schema thay đổi)

> � **GATE CAM KẾT - Trước khi thực hiện inbox FE + commit, trình bày tóm tắt cho user:**
> - Danh sách endpoint thay đổi response schema (sẽ tạo inbox task FE)
> - Danh sách file sẽ commit + nội dung tóm tắt
>
> **Chạy standalone** (phiên riêng) → **DỪNG, chờ user xác nhận** trước khi tạo inbox/commit.
> **Chạy trong toàn trình** (đã qua GATE 2 của `ppt-nc-toan-trinh`) → user đã xác nhận kết quả code + build, chỉ cần trình bày tóm tắt rồi thực hiện tiếp (không dừng lại lần 2).

> �🚨 **CẤM tự suy luận.** Không được kết luận "chỉ thêm field (additive) nên không cần inbox FE", "không vỡ parse nên không cần", hay "FE không dùng field đó". Mọi kết luận phải dựa trên **kiểm tra thực tế code**.

- **Kiểm tra thực tế bằng code, không suy đoán:**
  1. Xác định endpoint `new` / `modified` / `removed` trong Section 3.3 của tài liệu nc_
  2. Với mỗi endpoint: đọc DTO Response **cũ** (trước nc_) và DTO Response **mới** (sau nc_) trong source code thực tế — so sánh field-by-field: field THÊM / SỬA kiểu / ĐỔI tên / XÓA
  3. KHÔNG dựa vào mô tả trong nc_ để kết luận "không thay đổi" — phải tự đọc code xác nhận
- **Quy tắc bắt buộc:** Nếu response schema của endpoint có **BẤT KỲ thay đổi nào** (thêm field / sửa kiểu / đổi tên / xóa field — kể cả chỉ THÊM field additive) → **BẮT BUỘC** tạo inbox task cho `FrontendWeb` qua MCP `mcp__hub-mcp__inbox-create`
  - Mô tả rõ: endpoint nào, field nào thay đổi (tên + kiểu + ý nghĩa), file nc_ tham chiếu
- **Chỉ khi KHÔNG có endpoint `new`/`modified`/`removed`** (đã đọc code xác nhận không có thay đổi response) → ghi nhận `✅ Không có endpoint thay đổi response schema, bỏ qua`

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #8 trong checklist.

#### 3.2.3 Commit & push

- Sử dụng skill [`commit-local-push-server`](.claude/skills/commit-local-push-server/SKILL.md)
- Commit message ghi rõ: `nc_{slug}: {tóm tắt}` + tham chiếu file nc_

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #9 trong checklist.

#### 3.2.4 Ghi lịch sử nâng cấp (BẮT BUỘC — MCP tool `upgrade-history-save`)

> Thay thế việc tài liệu nc_ chỉ nằm dạng file trên máy dev — ghi tập trung vào KiemThuApi để toàn hệ thống tra cứu được. Thực hiện NGAY SAU khi đã có git commit hash thật (mục 3.2.3), TRƯỚC khi sang Bước 4. 🚨 KHÔNG bỏ qua dù nc_ chỉ tác động 1 project nhỏ.

1. Xác định `systemCode`: dùng đúng mã hệ thống của **Project chính** (Section 1.1 của nc_). Chưa chắc mã chuẩn → gọi MCP tool `doc-get-project-codes` (read-only) để tra trước — **KHÔNG đoán bừa**.
2. Đọc toàn bộ nội dung file nc_ vừa hoàn thiện để lấy `content` nguyên văn (không rút gọn, không paraphrase).
3. Gọi MCP tool `upgrade-history-save` với:
   - `systemCode`, `fileName`, `filePath` (đường dẫn vật lý đầy đủ file nc_)
   - `summary`: tóm tắt ngắn gọn nội dung nâng cấp (tối đa ~2000 ký tự)
   - `content`: toàn văn markdown đọc được ở bước 2
   - `modelName`: tên model AI đang chạy phiên này
   - `gitCommitHash`: hash commit chính vừa tạo ở mục 3.2.3. Nếu nc_ động tới **nhiều repo git** (VD BE + FE Portal khác repo) → lấy hash của repo trùng Project chính, các hash còn lại ghi kèm vào cuối `summary` — KHÔNG bỏ sót commit nào.
4. Gọi thất bại (401 do token chưa được cấp quyền tool này, hoặc lỗi khác) → **KHÔNG tự ý bỏ qua** — báo user rõ lý do lỗi, ghi vào "Vấn đề còn tồn đọng" ở Bước 4, đánh dấu `[x] Lỗi - xem vấn đề tồn đọng` (không đánh dấu hoàn thành giả).

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #9 trong checklist.

### 3.3 Nhóm Bug (nếu phát sinh từ Bug)

> Chỉ thực hiện nếu tài liệu nc_ được tạo từ bug report của KiemThu.

- Đọc skill [`bug-check`](.claude/skills/bug-check/SKILL.md) để nắm quy trình
- Reply bug với `conclusion=Fixed`:
  - Nội dung: tổng hợp những gì đã fix, danh sách file đã sửa
  - Dùng MCP `mcp__hub-mcp__bug-reply`
- **Lưu ý:** không tự đóng bug — để QA verify

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #10 trong checklist (hoặc `[x] N/A: không phát sinh từ Bug`).

### 3.4 Nhóm Inbox Task (nếu phát sinh từ Inbox Task)

> Chỉ thực hiện nếu tài liệu nc_ được tạo từ inbox task.

- Đọc skill [`inbox-check-manual`](.claude/skills/inbox-check-manual/SKILL.md) để nắm quy trình
- Đánh dấu `inbox-completed` với kết quả cụ thể qua MCP `mcp__hub-mcp__inbox-completed`
- **Lưu ý:** không tự đóng khi chưa verify — ghi rõ trạng thái và kết quả

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #11 trong checklist (hoặc `[x] N/A: không phát sinh từ Inbox Task`).

---

## Bước 4: Tổng hợp & Báo cáo

Tạo báo cáo tổng kết:

```
## Kết quả Review sau code

**Tài liệu:** `{đường dẫn nc_*.md}`
**Project:** [tên project]
**Ngày review:** {dd/MM/yyyy thực tế}

### Section 4 — Trình tự thực hiện
- ✅ Tất cả file đã tạo/sửa đúng kế hoạch
- ⚠️ [hoặc: danh sách file thiếu]

### Xác minh vi phạm từ script (Bước 2.0)

| Rule | File | Script báo | Xác minh thực tế | Kết luận |
|------|------|-----------|-------------------|----------|
| [rule] | [file] | [mô tả] | [kết quả đọc code] | 🟢/🔵/🔴 |

> Tổng: 🟢 False positive: N | 🔵 Gap vs target: N | 🔴 Vi phạm thật: N

### Kiểm tra hiệu năng (Bước 2.5)

| Hạng mục | Kết quả | Ghi chú |
|----------|---------|---------|
| Vòng lặp vô hạn | ✅ / ⚠️ [số vấn đề] | [liệt kê nếu có] |
| Lặp dữ liệu | ✅ / ⚠️ [số vấn đề] | [liệt kê nếu có] |
| Leak RAM | ✅ / ⚠️ [số vấn đề] | [liệt kê nếu có] |
| DI registration (SK-08) | ✅ / ⚠️ [số vấn đề] | [liệt kê interface thiếu — chạy script check create-backend-api] |

### Tuân thủ kiến trúc & quy ước (Bước 2.6)

| Nhóm | Kết quả | Ghi chú |
|------|---------|---------|
| Controller (auth attribute, route, không gọi Repository) | ✅ / 🔴 [số vấn đề] | [liệt kê nếu có] |
| Service (không throw business error, HttpClientService, log 1 dòng) | ✅ / 🔴 | |
| DTOs (vị trí thư mục, enum serialize) | ✅ / 🔴 | |
| Infrastructure (BaseDocument/BaseRepository, AppType — ADR-004) | ✅ / 🔴 | |
| Share (MessageCodes chỉ thêm, enum không trùng — đã `git diff`) | ✅ / 🔴 | |
| Kiến trúc chung (không trùng SsoApi/AdminApi, không hardcode URL) | ✅ / 🔴 | |

### Section 5 — Checklist

| Nhóm | Trạng thái |
|------|------------|
| Code & Build | ✅ / ❌ [lỗi: check-script / build] |
| Validate Kafka (nếu có) | ✅ / ⚠️ / N/A |
| Submit API doc | ✅ Đã submit N endpoint / ✅ Không có API thay đổi |
| Inbox FE | ✅ Đã tạo / ✅ Không có endpoint thay đổi response schema (đã xác minh code) |
| Commit & push | ✅ Đã push |
| Ghi lịch sử nâng cấp | ✅ Đã lưu, UpgradeCode: [NC-...] / ❌ Lỗi - xem vấn đề tồn đọng |
| Bug (nếu có) | ✅ Đã reply Fixed / N/A |
| Inbox Task (nếu có) | ✅ Đã completed / N/A |

### Vấn đề còn tồn đọng (nếu có)
- [ ] ...
```

> ✅ **CHECKPOINT:** Đánh dấu `[x]` mục #12 trong checklist.

---

## 🔒 GATE KIỂM TRA CUỐI — Trước khi kết thúc phiên

> **Agent PHẢI thực hiện gate này trước khi báo cáo hoàn thành cho user.**

1. **Đọc lại checklist tiến trình ở đầu prompt** — kiểm tra từng mục #1 đến #12
2. **Xác nhận TẤT CẢ các bước đã `[x]`** (hoặc `[x] N/A` với lý do)
3. **Nếu còn ⬜** → quay lại thực hiện bước đó NGAY, không được kết thúc
4. **Chỉ khi toàn bộ `[x]`** → mới được ghi: "✅ Review hoàn thành — tất cả các bước đã thực hiện đầy đủ"
5. **Điểm cắt ngữ cảnh:** kèm 1 dòng gợi ý cho user — nếu đây là điểm kết thúc `ppt-nc-toan-trinh` toàn trình, gợi ý `/clear` trước khi bắt đầu task tiếp theo (không còn gate nào sau Phase 3); nếu chạy standalone và user tiếp tục làm việc khác ngay, gợi ý tương tự.

---

## Tham chiếu

- **Skills index:** [`.claude/skills/README.md`](.claude/skills/README.md) — danh sách đầy đủ + trigger keywords
- **Script kiểm tra:**
  - [`check-skill-create-backend-api.mjs`](.claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs)
  - [`check-skill-mongodb.mjs`](.claude/skills/mongodb/scripts/check-skill-mongodb.mjs)
  - [`validate-kafka-implementation.mjs`](.claude/skills/quy-chuan-dong-bo-kafka/scripts/validate-kafka-implementation.mjs)
  - [`check-kiem-soat-http-request-log.mjs`](.claude/skills/skill-kiem-soat-http-request-log/scripts/check-kiem-soat-http-request-log.mjs)
- **Skill dùng ở Bước 2.6 (không có script, đọc code thủ công):**
  - [`authenticate-jwt`](.claude/skills/authenticate-jwt/SKILL.md) · [`enum-definition`](.claude/skills/enum-definition/SKILL.md) · [`error-code-management`](.claude/skills/error-code-management/SKILL.md) · [`mongodb-query-patterns`](.claude/skills/mongodb-query-patterns/SKILL.md)
  - Nguồn checklist: [`merge-code-from-devs-rebase`](.claude/skills/merge-code-from-devs-rebase/SKILL.md) — B2 (bản dành cho reviewer)
- **Prompt liên quan:**
  - [`prompt-tao-tai-lieu-review-nc-code.prompt.md`](.claude/skills/tao-tai-lieu-nc/SKILL.md) - Phase 1 (tạo tài liệu)
  - [`ppt-nc-toan-trinh.prompt.md`](.claude/skills/ppt-nc-toan-trinh/SKILL.md) - toàn trình 3 phase (prompt này là Phase 3)
  - [`.claude/quy-tac-vang-su-dung-prompt.md`](.claude/quy-tac-vang-su-dung-prompt.md) - quy tắc vàng sử dụng prompt (gắn 1 lần, giữ cache)
