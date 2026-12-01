# Rule 04 - Phase 2: Code theo tài liệu (đến GATE 2)

> Nạp khi bắt đầu Phase 2 (sau khi user xác nhận "OK" ở GATE 1). Sau khi nạp -> gọi bằng tên, không đọc lại.
> Đồng bộ checklist #8->#13 vào `TodoWrite` trước khi bắt đầu.

## 2.1 Trích xuất Section 4 & Section 5

- Liệt kê từng bước trong Section 4: tên bước + file cần tạo/sửa + skill áp dụng
- Tách checklist Section 5 thành 4 nhóm: Code & Build / Hoàn thiện sau code / Bug / Inbox Task
- Ghi nhận: phát sinh từ Bug? phát sinh từ Inbox Task? liên quan Kafka/đồng bộ?

## 2.2 Code từng bước theo Section 4

> Thực hiện đúng thứ tự. Mỗi bước:
> - Làm theo chi tiết bước + đúng skill áp dụng
> - Tuân thủ quy chuẩn code (naming, response, DI...) đã xác định ở Phase 1

> ✅ Đánh dấu `[x]` mục #8 khi code xong toàn bộ Section 4.

## 2.3 Kiểm tra file đủ theo Section 4

Duyệt từng bước Section 4:
1. Mỗi file trong `File cần tạo/sửa` -> kiểm tra tồn tại
2. Mỗi `Skill áp dụng` -> chạy script kiểm tra tương ứng:
   - `create-backend-api` -> `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --controller <path> | --service <path> | --dto <path> | --validator <path> | --dir <dir>` (đã gộp cả quy tắc response cho FE, xem skill `create-backend-api`)
   - `mongodb` -> `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --document <path> | --repository <path> | --collection-names <path> | --index-init <path> | --seeder <path> | --dir <dir>`
   - `quy-chuan-dong-bo-kafka` -> `node .claude/skills/quy-chuan-dong-bo-kafka/scripts/validate-kafka-implementation.mjs --servicePath <path> --serviceName <name>` - **chỉ nếu liên quan Kafka/đồng bộ**
   - `skill-kiem-soat-http-request-log` -> `node .claude/skills/skill-kiem-soat-http-request-log/scripts/check-kiem-soat-http-request-log.mjs --servicePath <path> --serviceType admin|domain`

Kết quả:

| Bước | File | Trạng thái | Ghi chú |
|------|------|------------|---------|
| Bước 1 | [tên file] | ✅ Đã tạo / ⚠️ Thiếu / ❌ Không tìm thấy | [lý do nếu thiếu] |

> File thiếu -> **dừng, báo user** kèm danh sách. Không tự tạo file mới khi chưa xác nhận.

> ✅ Đánh dấu `[x]` mục #9.

## 2.4 Xác minh vi phạm từ script - Đọc code thực tế (Bước 2.0)

> **Nguyên tắc:** Mỗi vi phạm từ script PHẢI được xác minh bằng cách đọc code nguồn thực tế trước khi kết luận (script có thể báo false positive: quét sai phạm vi, regex khớp comment, gap vs target).

### Với mỗi vi phạm:
1. Đọc file trong `location` -> xác nhận code có thực sự vi phạm không
2. Phân loại:

| Phân loại | Mô tả | Hành động |
|-----------|-------|-----------|
| **🟢 False positive** | Script báo sai | Bỏ qua trong kết luận |
| **🔵 Gap vs target** | Code đúng hiện trạng, skill mô tả target tương lai | Báo user: không phải bug cần sửa gấp |
| **🔴 Vi phạm thật** | Code thực sự sai quy chuẩn | Đưa vào danh sách cần sửa |

### Nếu phát hiện script chạy sai:
- Dấu hiệu: quét nhầm thư mục, regex khớp comment, kiểm tra sai điều kiện
- -> **Dừng, báo user:** "Script `[tên]` có vẻ báo false positive. Nguyên nhân: `[mô tả]`. Đề xuất sửa: `[cách sửa]`." -> **Không tự sửa script** khi chưa xác nhận.

### Báo cáo xác minh:

| Rule | File | Script báo | Xác minh thực tế | Kết luận |
|------|------|-----------|-------------------|----------|
| [rule] | [file] | [mô tả] | [kết quả đọc code] | 🟢/🔵/🔴 |

> ✅ Đánh dấu `[x]` mục #10.

## 2.5 Kiểm tra hiệu năng + DI (Bước 2.5)

> Agent đọc code mới/sửa trong phạm vi nc_, phân tích 4 nhóm:

### 2.5.1 Vòng lặp vô hạn
- `while (true)` / `while (!ct.IsCancellationRequested)` không có `await Task.Delay()` -> CPU 100%
- Retry không max attempt / State machine stuck / Backoff không cap / Atomic lock không TTL

### 2.5.2 Lặp dữ liệu (duplicate)
- Publish event không idempotency (thiếu `messageId` unique)
- BackgroundService nhiều node cùng claim (thiếu atomic lock)
- Insert không unique constraint
- Heartbeat rỗng / không renew lock

### 2.5.3 Leak RAM
- `List<T>` không giới hạn trong vòng lặp / Query không `LIMIT`
- `IServiceScope` không dispose / Cache/Dictionary static không TTL
- `JsonSerializer.Serialize` lặp trong hot path

### 2.5.4 DI configuration - Interface không được đăng ký
- Controller/Tool inject `IX` nhưng chỉ `AddScoped<X>()` -> crash startup (ValidateOnBuild)
- Chạy: `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --service <path-service-mới>` với TỪNG service mới
- Có ERROR `SK-08` -> **dừng, báo user** kèm interface thiếu + đề xuất `AddScoped<IX, X>()`

> Phát hiện vấn đề -> **dừng, báo user kèm phân tích chi tiết** (file, dòng, nguy cơ, đề xuất fix). Không tự sửa khi chưa xác nhận.

> ✅ Đánh dấu `[x]` mục #11.

## 2.6 Build project

- Chạy: `dotnet build {ProjectChính}/{ProjectChính}.csproj`
- Compile error -> **dừng, báo user danh sách lỗi** (không tự sửa khi chưa xác nhận, trừ lỗi rõ ràng do chính code vừa viết - sửa và báo lại)
- Build thành công -> ✅

> ✅ Đánh dấu `[x]` mục #12.

## Báo cáo Phase 2 -> 🔴 GATE 2

    ## Kết quả Phase 2 - Code theo tài liệu

    ### Section 4 - Trình tự thực hiện
    - ✅ Tất cả file đã tạo/sửa đúng kế hoạch
    - ⚠️ [hoặc: danh sách file thiếu]

    ### Xác minh vi phạm script (Bước 2.0)
    > Chi tiết từng vi phạm đã trình bày ở mục 2.4.
    > Tổng: 🟢 N | 🔵 N | 🔴 N

    ### Kiểm tra hiệu năng (Bước 2.5)
    | Hạng mục | Kết quả | Ghi chú |
    |----------|---------|---------|
    | Vòng lặp vô hạn | ✅ / ⚠️ [n] | |
    | Lặp dữ liệu | ✅ / ⚠️ [n] | |
    | Leak RAM | ✅ / ⚠️ [n] | |
    | DI registration (SK-08) | ✅ / ⚠️ [n] | |

    ### Build
    - ✅ Build thành công / ❌ [lỗi]

    ### Vấn đề còn tồn đọng (nếu có)
    - [ ] ...

**🔴 GATE 2:** Báo cáo xong -> **DỪNG, chờ user gõ "OK"**.
**➡️ Gate tiếp theo: Phase 3 - Review sau code & hoàn thiện** (nạp `05-phase3-review-hoan-thien.rule.md` khi nhận "OK").

> ✅ Đánh dấu `[x]` mục #13 (sau khi user xác nhận).
