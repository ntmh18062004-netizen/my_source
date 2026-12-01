---
name: create-tltk-from-spec
description: "Sinh bộ tài liệu phân tích thiết kế (TLTK) từ Đặc tả người dùng (URD) + Mockup API types (FE) + DTOs đề xuất (FE). Dùng khi: tạo tài liệu phân tích, sinh data model, sinh DTO, sinh endpoint list, sinh integration specs, tạo bộ tài liệu phân hệ mới, viết tài liệu thiết kế."
---

# Sinh Bộ Tài Liệu Phân Tích Thiết Kế từ URD + Mockup FE

## Khi nào dùng
- Tạo mới bộ TLTK cho phân hệ/module chưa có tài liệu
- Mở rộng module đã có: thêm tài liệu cho tính năng mới
- Chuẩn hoá lại tài liệu đang thiếu theo pipeline đầy đủ

## Nguyên tắc UI-Driven (P3)

> **Mockup giao diện (đã chốt tại CP1) là nguồn dẫn xuất chính cho TLTK.**
> URD là nguồn tham chiếu phụ để hiểu ngữ cảnh nghiệp vụ.
> DTOs do FE đề xuất là input cho DTO Specs.

---

## Pipeline tổng thể (UI-Driven)

```
Đặc tả người dùng (URD)     +     Mockup API types (FE)     +     DTOs đề xuất (FE)
        │                              │                              │
        └──────────────────────────────┼──────────────────────────────┘
                                       │
                                       ▼
                            [Bước 1] Phân tích → extract Entities, Relations, States, Actors
                                       │
                                       ▼
                            [Bước 2] Enum Specs  →  {module}/Enum-Specs/{N}-{module}.md
                                       │
                                       ▼
                            [Bước 3] Data Model   →  {module}/Data-model/{N}-{module}.md
                                       │
                                       ▼
                            [Bước 4] DTO Specs    →  {module}/DTO-Specifications/{N}-{module}.md
                                       │
                                       ▼
                            [Bước 5] Endpoint List → {module}/Api-Endpoint-List/{N}-{module}.md
                                       │
                                       ▼
                            [Bước 6] Integration Specs (chỉ tạo/cập nhật 1 lần)
                                              →  integration-specs.md
```

> **Không còn bước Glossary / Business Rules** — đó là trách nhiệm của Kỹ sư/PM trong giai đoạn viết URD, không thuộc phạm vi skill này.

---

## Bước 0 — Xác định Project

Xác định `{repo}` và `{ApiFolder}` từ input của user:

| Repo | ApiFolder |
|------|-----------|
| sasuco-crm | CrmApi |
| sasuco-invoice | InvoiceApi |
| sasuco-admin | AdminApi |
| sasuco-sso | SsoApi |
| ~~sasuco-baseindex~~ | BaseIndexApi | ⛔ DEPRECATED — danh mục đã phân tán |
| sasuco-bhxh | BhxhApi |
| sasuco-accounting | KetoanHKDApi |
| sasuco-partner | PartnerApi |
| sasuco-taisan | TaiSanApi |
| sasuco-kiemthu | KiemThuApi |

**Đường dẫn gốc tài liệu:** `{repo}/{ApiFolder}/docs/phan-tich-thiet-ke/`

Đọc các file nguồn sau trước khi sinh bất kỳ tài liệu nào:

### Nguồn 1 — Đặc tả người dùng (URD)
- `{repo}/{ApiFolder}/docs/phan-tich-thiet-ke/Dac-ta-nguoi-dung/` — file URD đã được PM/Kỹ sư viết & review

### Nguồn 2 — Mockup API types (FE)
- Các type/interface do FE định nghĩa trong tầng Mock API (sau CP1)
- Đây là **nguồn chính** để dẫn xuất Enum, Data Model, DTO
- FE cung cấp dưới dạng: TypeScript interfaces, JSON Schema, hoặc file markdown mô tả

### Nguồn 3 — DTOs đề xuất (FE)
- Request/Response shapes FE mong đợi từ API
- Dùng làm input cho Bước 4 (DTO Specs)

### Nguồn 4 — Tài liệu nền tảng (cố định)
- `{repo}/.github/system-rules/architecture.md` — route prefix, collection prefix, controller map
- `{repo}/.github/system-rules/glossary.md` — thuật ngữ chuẩn
- `.claude/instructions/architecture.instructions.md` — quy tắc nền tảng Sasuco

### Nguồn 5 — Kiến trúc hệ thống (bắt buộc)
> **Mọi bước sinh tài liệu PHẢI tuân thủ các quy định trong `.github/Kien-truc-he-thong/`.**
> Đây là kiến trúc chuẩn hóa v3.2 cho toàn nền tảng Sasuco.

| # | File | Áp dụng cho bước | Nội dung chính cần nắm |
|---|------|-----------------|----------------------|
| 1 | `01-kien-truc-tong-the.md` | Bước 1, 6 | Sơ đồ microservices, Kafka Event Bus, Redis shared, API Gateway HAProxy |
| 2 | `02-database-per-service.md` | Bước 3 | Database per Service, collection prefix, data ownership, phân vùng dữ liệu |
| 3 | `03-event-driven-communication.md` | Bước 6 | Kafka topic design (`sasuco.{entity}.{action}`), Data Contract, partition key = DomainId |
| 4 | `04-luong-dong-bo-du-lieu.md` | Bước 6 | 3 lớp bảo vệ consumer (Kafka → Retry+DLQ → Reconciliation Job), sequence diagram đồng bộ |
| 5 | `05-lo-trinh-migration.md` | Bước 1, 3 | Tiến độ tách DB (6/9 done), Dual-Run Strategy |
| 6 | `06-cau-truc-service-chuan.md` | Bước 3, 4, 5 | Cấu trúc thư mục chuẩn: Documents/, Repositories/, Controllers/ (Business/Partner/Admin), DTOs/, Services/ |
| 7 | `07-luong-dong-bo-audit-clickhouse.md` | Bước 6 | Outbox Gate → ClickHouse, DataType routing, SyncQueueClickHouseProcessor |
| 8 | `08-kiem-soat-http-request-log.md` | Bước 5, 6 | RequestTracingMiddleware → Channel → Worker → MongoDB + ClickHouse |
| 9 | `09-Quy-chuan-giao-tiep-noi-bo-http.md` | Bước 5, 6 | Internal HTTP: API Key + VPN, circuit breaker, retry, CorrelationId, AdminApi↔DomainService |
| 10 | `10-Quy-hoach-port-va-subdomain.md` | Bước 5 | Port bất biến, subdomain convention, InternalApi Clients mapping |

> **Nguyên tắc:** Trước mỗi bước sinh tài liệu, đọc lại file kiến trúc tương ứng trong cột "Áp dụng cho bước".

---

## Bước 1 — Phân tích Input (3 nguồn)

**Input:** 
1. File URD trong `Dac-ta-nguoi-dung/`
2. Mockup API types từ FE (TypeScript interfaces / JSON Schema)
3. DTOs đề xuất từ FE

**Checklist phân tích:**

- [ ] Từ **Mockup types**: liệt kê tất cả **Entity** (danh từ nghiệp vụ chính) và field của chúng
- [ ] Từ **URD**: xác định **quan hệ** giữa các entity: 1-N, N-N, embedded, reference
- [ ] Từ **URD**: liệt kê **trạng thái** (state machine) của từng entity có workflow
- [ ] Từ **URD**: liệt kê **Actor** (ai thực hiện): NVKD, Manager, Admin, Hệ thống, NPP
- [ ] Từ **URD + Mockup**: xác định **business rule** bất biến
- [ ] Từ **URD**: xác định **tích hợp** cần thiết: SsoApi, AdminApi, InvoiceApi, CDN, SMS...
- [ ] Từ **Mockup types**: đối chiếu field với glossary — phát hiện thuật ngữ mới
- [ ] Xác định số thứ tự file (N) để đặt tên đúng vị trí trong danh sách module

---

## Bước 2 — Sinh Enum Specs

**Output file:** `{repo}/{ApiFolder}/docs/phan-tich-thiet-ke/Enum-Specs/{N}-{ten-module}.md`

> Tạo trước Data Model vì Data Model sẽ tham chiếu enum type từ file này.

### ⚠️ BẮT BUỘC: Phân tích toàn bộ trạng thái từ URD Workflow

> **Đây là bước quan trọng nhất của Enum Specs. Thiếu trạng thái = thiếu logic nghiệp vụ = bug.**

**Quy trình xác định enum trạng thái:**

1. **Đọc TOÀN BỘ file URD** trong `Dac-ta-nguoi-dung/` của module — không bỏ sót file nào
2. Với mỗi entity có vòng đời, **truy vết workflow** qua TẤT CẢ usecase:
   - Entity được tạo ra ở usecase nào? Trạng thái khởi tạo là gì?
   - Entity trải qua những bước chuyển trạng thái nào? Ai thực hiện? Điều kiện gì?
   - Entity kết thúc ở đâu? Có trạng thái kết thúc (terminal state) không?
   - Có trạng thái trung gian (intermediate state) nào không?
   - Có trạng thái hủy/thất bại/từ chối nào không?
3. **Vẽ sơ đồ state machine** (dạng text hoặc mermaid) cho từng entity có workflow
4. **Đối chiếu với Mockup FE**: mockup có hiển thị trạng thái nào không có trong URD? → báo thiếu
5. **Đối chiếu ngược**: URD mô tả trạng thái nào không có trong mockup? → báo thừa/thiếu

**Ví dụ truy vết workflow cho entity BaoGia (Báo giá):**

```
Usecase "Tạo báo giá"       → trạng thái: Draft (Bản nháp)
Usecase "Gửi báo giá"       → trạng thái: Sent (Đã gửi)
Usecase "Khách duyệt"       → trạng thái: Approved (Đã duyệt)
Usecase "Từ chối báo giá"   → trạng thái: Rejected (Từ chối)
Usecase "Chuyển thành HĐ"   → trạng thái: Converted (Đã chuyển HĐ)
Usecase "Hủy báo giá"       → trạng thái: Cancelled (Đã hủy)

→ Enum: Draft=0, Sent=1, Approved=2, Rejected=3, Converted=4, Cancelled=5
```

**Checklist trước khi viết Enum:**

- [ ] Đã đọc **tất cả** file URD trong `Dac-ta-nguoi-dung/` của module
- [ ] Đã liệt kê **mọi** usecase có thay đổi trạng thái của entity
- [ ] Đã vẽ sơ đồ state machine cho entity có workflow
- [ ] Đã đối chiếu trạng thái giữa URD và Mockup FE
- [ ] Không bỏ sót trạng thái: khởi tạo, trung gian, kết thúc, hủy/từ chối
- [ ] Đã xác định actor cho từng bước chuyển trạng thái

### Header bắt buộc
```markdown
# Enum Specs: {TenModule}

**Phiên bản:** 1.0
**Ngày tạo:** YYYY-MM-DD
**Tham chiếu URD:** `../Dac-ta-nguoi-dung/{file-usecase}.md`
**Tham chiếu Data Model:** `../Data-model/{N}-{ten-module}.md`
```

### Quy tắc bắt buộc

- Mọi enum phải khai báo **giá trị số nguyên tường minh**, bắt đầu từ `0`
- **KHÔNG** thêm, xóa, hoặc đổi thứ tự giá trị đã release (gây lỗi dữ liệu MongoDB)
- Thêm thành viên mới → **chỉ append** vào cuối, không chèn giữa
- Tên enum C#: `{TenEntity}{TenTruong}` (PascalCase), đặt trong `Share/Enums/{ProjectZone}/`
- **DTO trả về FE: serialize dạng số nguyên** — KHÔNG dùng `JsonStringEnumConverter`
- Tài liệu API (submit KiemThu): bắt buộc kèm bảng giá trị enum

### Template
```markdown
## {TenEnum}

**C# type:** `{TenEnum}` (trong `Share/Enums/{ProjectZone}/{File}.cs`)
**Dùng trong:** `{TenEntity}Document.{TenField}`
**Sơ đồ state machine:** (chỉ với enum trạng thái)

| Giá trị | Tên C# | Nhãn hiển thị | Ý nghĩa |
|---------|--------|---------------|---------|
| `0` | `{TenTrangThai1}` | {Nhãn FE} | {Mô tả} |
| `1` | `{TenTrangThai2}` | {Nhãn FE} | {Mô tả} |

> ⚠️ Không thay đổi giá trị số đã release.
```

---

## Bước 3 — Sinh Data Model

**Output file:** `{repo}/{ApiFolder}/docs/phan-tich-thiet-ke/Data-model/{N}-{ten-module}.md`

> **Tham chiếu kiến trúc bắt buộc:**
> - `02-database-per-service.md` — Database per Service, collection prefix, data ownership
> - `06-cau-truc-service-chuan.md` — Document đặt tại `Infrastructure/MongoDb/Documents/`, Repository đặt tại `Infrastructure/MongoDb/Repositories/`

### Header bắt buộc
```markdown
# Data Model: {EntityA}Document / {EntityB}Document

**Phiên bản:** 1.0
**Ngày tạo:** YYYY-MM-DD
**Tham chiếu URD:** `../Dac-ta-nguoi-dung/{file-usecase}.md`
**Tham chiếu Mockup:** (FE Mockup API types)
**Tham chiếu Kiến trúc:** `.github/Kien-truc-he-thong/02-database-per-service.md`
```

### Quy tắc bắt buộc

**Kế thừa và Base:**
- Mọi Document class PHẢI kế thừa `BaseDocument`
- `BaseDocument` đã có: `Id` (ObjectId), `DomainId` (string), `IsDeleted` (bool), `CreatedDate` (DateTime), `UpdatedDate` (DateTime)
- Embedded class KHÔNG kế thừa `BaseDocument`

**Vị trí code (theo `06-cau-truc-service-chuan.md`):**
- Document class: `{Service}Api/Infrastructure/MongoDb/Documents/{TenEntity}Document.cs`
- Repository class: `{Service}Api/Infrastructure/MongoDb/Repositories/{TenEntity}Repository.cs`
- Kế thừa `BaseRepository<T>` từ `Infrastructure/MongoDb/Base/`

**DateTime:**
- Mọi `DateTime` / `DateTime?` PHẢI có `[BsonDateTimeOptions(Kind = DateTimeKind.Local)]`
- Không dùng `DateTimeOffset`

**BsonElement:**
- Mọi field PHẢI có `[BsonElement("camelCase")]`
- ObjectId reference: thêm `[BsonRepresentation(BsonType.ObjectId)]`

**Collection (theo `02-database-per-service.md`):**
- Tên collection: `{prefix}_{entity_plural_snake_case}` — đọc prefix từ `architecture.md`
- Mỗi service có MongoDB database riêng (vd: `sasuco_crm`, `sasuco_invoice`)
- Data Ownership: mỗi entity có DUY NHẤT 1 service là Owner được phép ghi
- Luôn khai báo `[BsonCollection("tên_collection")]` hoặc đặt trong `CollectionNames` class

**Kiểu dữ liệu:**
- Tiền tệ: `decimal` (không dùng `double`)
- Phần trăm: `decimal`
- Enum: dùng kiểu enum C# (khai báo tại `Share` hoặc trong project)
- ObjectId: `string` với `[BsonRepresentation(BsonType.ObjectId)]`

**Denormalization:**
- Khi reference entity khác: lưu cả `{entity}Id` lẫn `{entity}Name` để tránh JOIN

**Embedded vs Reference:**
- Embedded khi: dữ liệu nhỏ, luôn query cùng parent, không thay đổi độc lập
- Reference (chỉ lưu Id) khi: dữ liệu lớn, thay đổi độc lập, array không bounded

### Template Document class
```csharp
/// <summary>Document mô tả {TenNghiepVu}</summary>
[BsonCollection("{prefix}_{ten_collection}")]
public class {TenEntity}Document : BaseDocument
{
    // === THÔNG TIN CƠ BẢN ===
    [BsonElement("code")] public string Code { get; set; }
    [BsonElement("name")] public string Name { get; set; }

    // === TRẠNG THÁI ===
    [BsonElement("status")] public {TenEntity}Status Status { get; set; }

    // === TIMESTAMP WORKFLOW ===
    [BsonElement("approvedAt")] [BsonDateTimeOptions(Kind = DateTimeKind.Local)]
    public DateTime? ApprovedAt { get; set; }

    // === QUAN HỆ ===
    [BsonElement("customerId")] [BsonRepresentation(BsonType.ObjectId)]
    public string CustomerId { get; set; }
    [BsonElement("customerName")] public string CustomerName { get; set; }

    // === METADATA ===
    [BsonElement("ownerUserId")] public string OwnerUserId { get; set; }
    [BsonElement("ownerUserName")] public string OwnerUserName { get; set; }
}
```

---

## Bước 4 — Sinh DTO Specifications

**Output file:** `{repo}/{ApiFolder}/docs/phan-tich-thiet-ke/DTO-Specifications/{N}-{ten-module}.md`

> **Input chính cho bước này:** DTOs đề xuất từ FE + Mockup API types.
> Nếu FE chưa đề xuất DTO → tự dẫn xuất từ Mockup types và Data Model.

### Header bắt buộc
```markdown
# DTO Specifications: {TenModule}

**Tham chiếu Data Model:** `../Data-model/{N}-{ten-module}.md`
**Tham chiếu Endpoint:** `../Api-Endpoint-List/{N}-{ten-module}.md`
**Tham chiếu Mockup:** (FE DTO proposals)
**Ngày thiết kế:** YYYY-MM-DD
```

### Quy tắc bắt buộc

**Request DTO:**
- KHÔNG có: `DomainId`, `IsDeleted`, `CreatedDate`, `UpdatedDate`, `Id` (trừ khi PUT/PATCH dùng `id` từ route)
- Field bắt buộc đánh dấu `*` trong tên cột
- Kiểu dữ liệu: `string` cho ObjectId, `decimal` cho tiền, `DateTime` cho ngày giờ
- Enum field: FE truyền **số nguyên**, ghi type là `integer (enum {TenEnum})` trong bảng

**Response DTO:**
- Có thể có `id`, `code`, `createdDate`, `updatedDate`
- Không expose field internal: `domainId`, `isDeleted`
- List response: `id`, `code`, `name` + các field hiển thị cột chính
- Detail response: đầy đủ hơn list
- Enum field: trả về **số nguyên**, ghi type là `integer (enum {TenEnum})`

### Template DTO section
```markdown
## {N}. {TenNghiepVu} — {HTTP Method} `{route}`

### {TenEntity}CreateRequest
| Field | Type | Bắt buộc | Mô tả |
|-------|------|----------|-------|
| `name` | string | * | Tên {entity} |
| `customerId` | string (ObjectId) | * | Id khách hàng |
| `note` | string | | Ghi chú |

### {TenEntity}ListItemResponse
| Field | Type | Mô tả |
|-------|------|-------|
| `id` | string | Id |
| `code` | string | Mã |
| `name` | string | Tên |
| `status` | integer (enum {TenEntity}Status) | Trạng thái |

### {TenEntity}DetailResponse
*(bao gồm ListItemResponse + các field bổ sung)*
```

---

## Bước 5 — Sinh Api Endpoint List

**Output file:** `{repo}/{ApiFolder}/docs/phan-tich-thiet-ke/Api-Endpoint-List/{N}-{ten-module}.md`

> **Tham chiếu kiến trúc bắt buộc:**
> - `06-cau-truc-service-chuan.md` — Controller tổ chức theo: `Controllers/Business/` (FE gọi), `Controllers/Partner/` (PartnerApi nội bộ), `Controllers/Admin/` (AdminApi nội bộ)
> - `09-Quy-chuan-giao-tiep-noi-bo-http.md` — Internal API: API Key + VPN, circuit breaker, retry
> - `10-Quy-hoach-port-va-subdomain.md` — Port bất biến, subdomain convention

### Header bắt buộc
```markdown
# API Endpoint List: {TenModule}

**Project:** {ApiFolder}
**Route prefix:** `{route-prefix}` ← đọc từ architecture.md
**Tham chiếu Data Model:** `../Data-model/{N}-{ten-module}.md`
**Tham chiếu Mockup:** (FE API Mockup routes)
**Tham chiếu Kiến trúc:** `.github/Kien-truc-he-thong/06-cau-truc-service-chuan.md`
**Ngày thiết kế:** YYYY-MM-DD
```

### Quy tắc bắt buộc

**Tổ chức Controller (theo `06-cau-truc-service-chuan.md`):**
- `Controllers/Business/{Entity}Controller.cs` — endpoint chính cho FE gọi (cần JWT)
- `Controllers/Partner/{Entity}Controller.cs` — endpoint nội bộ cho PartnerApi gọi (`[InternalApiOnly]`)
- `Controllers/Admin/{Entity}Controller.cs` — endpoint nội bộ cho AdminApi gọi (`[InternalApiOnly]`)

**HTTP Method ngữ nghĩa:**
- `GET` — đọc, không thay đổi state
- `POST` — tạo mới hoặc action (confirm, cancel, send...)
- `PUT` — cập nhật toàn bộ entity
- `PATCH` — cập nhật 1 field hoặc action nhỏ
- `DELETE` — xóa mềm (`IsDeleted=true`)

**Auth column:**
- `JWT` — user đã đăng nhập
- `JWT+Mgr` — cần quyền Manager trở lên
- `JWT+Admin` — chỉ Admin
- `Internal` — chỉ service nội bộ gọi qua API Key + VPN (theo `09-Quy-chuan-giao-tiep-noi-bo-http.md`)
- `Public` — không cần auth

**Format bảng:**
```markdown
| # | Method | Route | Tên API | Auth | Gói | Mô tả |
|---|--------|-------|---------|------|-----|-------|
| 1 | GET | `/{resource}` | Danh sách | JWT | `*` | Phân trang, filter, search. |
| 2 | POST | `/{resource}` | Tạo mới | JWT | `*` | ... |
| 3 | GET | `/{resource}/{id}` | Chi tiết | JWT | `*` | ... |
| 4 | PUT | `/{resource}/{id}` | Cập nhật | JWT | `*` | ... |
| 5 | DELETE | `/{resource}/{id}` | Xóa | JWT+Mgr | `*` | Xóa mềm. |
```

---

## Bước 6 — Sinh Integration Specs

**Output file:** `{repo}/{ApiFolder}/docs/phan-tich-thiet-ke/integration-specs.md`

> Chỉ tạo nếu chưa tồn tại. Nếu đã có — cập nhật thêm section liên quan.
>
> **Tham chiếu kiến trúc bắt buộc:**
> - `03-event-driven-communication.md` — Kafka topic design, Data Contract, Data Ownership
> - `04-luong-dong-bo-du-lieu.md` — 3 lớp bảo vệ consumer, sequence diagram đồng bộ
> - `07-luong-dong-bo-audit-clickhouse.md` — Outbox Gate → ClickHouse cho Audit Log
> - `08-kiem-soat-http-request-log.md` — RequestTracingMiddleware bắt buộc cho mọi service
> - `09-Quy-chuan-giao-tiep-noi-bo-http.md` — Internal HTTP: API Key + VPN, circuit breaker

### Các section bắt buộc (nếu project có tích hợp tương ứng)

**SsoApi (luôn có):**
- JWT claims cần thiết: `DomainId`, `UserId`, `UserName`, `AppType`, `PackageCode`

**~~BaseIndexApi~~ (đã loại bỏ — thay bằng AdminApi):**
- ⛔ BaseIndexApi không còn tồn tại. Danh mục đã phân tán về AdminApi, PartnerApi và các Domain Service.

**InvoiceApi (nếu project tạo hóa đơn):**
- Endpoint tạo HĐ, retry 1 lần, circuit breaker

**CDN (nếu project có upload file):**
- Luồng 2 bước: FE upload trực tiếp → BE gọi `LinkAsync`

**SMS/ZNS (nếu project gửi tin nhắn):**
- Background queue, retry policy 3 lần

**Kafka Event Bus (nếu project cần đồng bộ dữ liệu — theo `03`, `04`):**
- Topic naming: `sasuco.{entity}.{action}` (vd: `sasuco.customer.created`)
- Partition key: `DomainId` — đảm bảo ordering per tenant
- Data Contract: entity nào là Owner, entity nào là Consumer (cache read-only)
- 3 lớp bảo vệ consumer: Kafka Event → Retry+DLQ → Reconciliation Job

**ClickHouse Outbox Gate (bắt buộc với mọi service — theo `07`):**
- Audit Log: mọi CUD operation → OutboxClickHouseDocument → SyncQueueProcessor → ClickHouse
- DataType routing: mỗi loại dữ liệu → 1 bảng ClickHouse riêng
- Không ghi trực tiếp ClickHouse từ business code

**HTTP Request Log (bắt buộc với mọi service — theo `08`):**
- RequestTracingMiddleware đặt ĐẦU TIÊN trong pipeline
- BoundedChannel 5000 → RequestTracingWorker → MongoDB + ClickHouse
- Health check endpoints (`/health`, `/metrics`) được bỏ qua

---

## Quy ước đặt tên file

- File đánh số: `{N}-{ten-module-kebab-case}.md`
- N phải nhất quán giữa 3 thư mục: Data-model, DTO-Specifications, Api-Endpoint-List

---

## Checklist trước khi hoàn thành

### Đồng bộ & nhất quán
- [ ] Số thứ tự file (N) đồng bộ giữa Enum-Specs / Data-model / DTO / Endpoint
- [ ] Mọi Entity trong Data Model đều có DTO tương ứng
- [ ] Mọi DTO có endpoint tương ứng trong Endpoint List

### Enum
- [ ] Mọi enum có giá trị số nguyên tường minh, có nhãn hiển thị cho FE
- [ ] Đã đọc **toàn bộ** file URD để truy vết workflow → không thiếu trạng thái
- [ ] Đã vẽ sơ đồ state machine cho entity có vòng đời
- [ ] Đã đối chiếu trạng thái giữa URD và Mockup FE

### Data Model
- [ ] Mọi Document kế thừa `BaseDocument`, có `DomainId`
- [ ] Collection prefix đúng theo `architecture.md` của project
- [ ] Document đặt đúng vị trí: `Infrastructure/MongoDb/Documents/` (theo `06-cau-truc-service-chuan.md`)
- [ ] Repository đặt đúng vị trí: `Infrastructure/MongoDb/Repositories/`
- [ ] Mọi DateTime trong Document có `[BsonDateTimeOptions(Kind = DateTimeKind.Local)]`
- [ ] Mọi field có `[BsonElement("camelCase")]`

### DTO
- [ ] Không có `DomainId`, `IsDeleted` trong Request DTO
- [ ] DTOs đặt đúng vị trí: `{Service}Api/DTOs/Request/` và `{Service}Api/DTOs/Response/`

### Endpoint
- [ ] Route prefix đúng theo `architecture.md` của project
- [ ] Controller phân đúng thư mục: `Business/` (FE), `Partner/` (nội bộ), `Admin/` (nội bộ)
- [ ] Internal API có `[InternalApiOnly]` attribute + API Key auth (theo `09-Quy-chuan-giao-tiep-noi-bo-http.md`)
- [ ] Port & subdomain đúng theo `10-Quy-hoach-port-va-subdomain.md`

### Integration
- [ ] Integration Specs có đủ section cho các tích hợp project dùng
- [ ] Đã khai báo Kafka topic nếu project là Owner của entity cần đồng bộ
- [ ] Đã khai báo ClickHouse Outbox Gate cho Audit Log
- [ ] Đã khai báo RequestTracingMiddleware trong pipeline

### Tuân thủ kiến trúc hệ thống
- [ ] Đã đọc các file `.github/Kien-truc-he-thong/` tương ứng với từng bước
- [ ] Không vi phạm nguyên tắc nền tảng: Domain Services KHÔNG gọi lẫn nhau (trừ ADR)
- [ ] Không vi phạm Data Ownership: mỗi entity 1 Owner, Consumer chỉ cache read-only
