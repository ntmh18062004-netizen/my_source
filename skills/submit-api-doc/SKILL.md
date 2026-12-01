---
name: submit-api-doc
description: "Submit tài liệu API lên KiemThu qua MCP. Agent dùng create-input-submit.mjs để sinh JSON tự động, chỉnh sửa mô tả, dùng validate-submit.mjs kiểm tra, rồi gọi MCP tool. Dùng khi: submit doc, cập nhật tài liệu API, batch submit endpoint."
---

# Submit Tài Liệu API Endpoint

> **Quy trình bắt buộc: Sinh → Chỉnh sửa → Validate → Submit.**
> Dùng script `create-input-submit.mjs` để tự động sinh JSON từ source code, sau đó agent bổ sung mô tả nghiệp vụ, rồi dùng `validate-submit.mjs` kiểm tra trước khi gọi MCP.

## Danh sách project

| Code | Tên |
|------|-----|
| SSO | SSO |
| ADMIN | Admin |
| PARTNER | Đối tác |
| INVOICE | INVOICE |
| CRM | Phần mềm CRM |
| TAI_SAN | Quản lý tài sản |
| KETOAN | Kế toán doanh nghiệp |
| BASE_INDEX | BASE_INDEX |
| KIEMTHU_API | KIEMTHU_API |

---

## Quy trình 4 bước

### Bước 1 — Sinh JSON tự động với `create-input-submit.mjs`

**Bắt buộc chạy script trước**, không tự tay gõ field/enum:

```bash
node .claude/skills/submit-api-doc/scripts/create-input-submit.mjs \
  --controller <path-to-Controller.cs> \
  --project <PROJECT_CODE> \
  --group <GROUP_CODE> \
  --out result.json
```

Script sẽ tự động:
- Parse Controller → lấy route, HTTP method, XML summary, params
- Trace sang Service → lấy return type
- Tìm & parse DTO Response/Request → liệt kê tất cả field (camelCase)
- Tìm & parse Enum → liệt kê tất cả giá trị + comment
- Dựng description markdown chuẩn (Input → Output → Enum tables → Bảng mã lỗi)
- Tự đếm `inputFieldCount` / `outputFieldCount`
- Sinh `tags`, `keywords`, `title`, `summary` từ XML comment

**Output:** File JSON chứa tất cả endpoint, agent chỉ cần bổ sung mô tả.

#### Tham số

| Tham số | Bắt buộc | Mô tả |
|---------|----------|-------|
| `--controller <path>` | Có | Đường dẫn file Controller.cs (tương đối từ workspace root) |
| `--project <CODE>` | Có | Mã project HOA (`INVOICE`, `TAI_SAN`, `KETOAN`...) |
| `--group <CODE>` | Có | Mã nhóm chức năng HOA (`AUDIT`, `APPROVAL`, `DASHBOARD`...) |
| `--out <path>` | Không | Ghi ra file JSON (mặc định: stdout) |
| `--dry-run` | Không | Chỉ hiển thị summary, không tạo output |

---

### Bước 2 — Đọc & chỉnh sửa mô tả

Mở file JSON vừa sinh, với mỗi endpoint cần bổ sung:

1. **Mô tả input** — thay `TODO: mô tả` bằng mô tả tiếng Việt từ XML comment hoặc suy luận nghiệp vụ
2. **Mô tả output** — thay `TODO: mô tả` cho từng field, đọc XML comment từ DTO
3. **Mô tả enum** — thay `TODO: mô tả` bằng ý nghĩa nghiệp vụ từng giá trị
4. **Bảng mã lỗi** — bổ sung thêm các mã lỗi đặc thù của endpoint (400, 409...)
5. **keywords** — bổ sung từ khóa tiếng Việt sát nghiệp vụ (≥5 từ)
6. **title / summary** — chỉnh sửa nếu cần, đảm bảo title ≠ summary

> **Quan trọng:** Nếu file JSON quá dài, có thể ghi ra file tạm `temp-{controller}-submit.json` để dễ chỉnh sửa.

---

### Bước 3 — Validate với `validate-submit.mjs`

**Bắt buộc kiểm tra trước khi submit:**

```bash
node .claude/skills/submit-api-doc/scripts/validate-submit.mjs --file result.json
```

Script sẽ kiểm tra 20+ quy tắc:
- `routePath` bắt đầu bằng `/`
- `title` ≠ `summary`
- `keywords` ≥ 5 từ tiếng Việt
- `inputFieldCount` / `outputFieldCount` khớp với bảng description
- Không lộ `ApiResponse<T>`, `PagingInfo<T>`, `OkResult`
- Field name camelCase
- Enum table đúng format
- Bảng mã lỗi có 401/403

**Chỉ khi PASS hoặc chỉ còn warning → mới được chuyển sang Bước 4.**
**Nếu có lỗi → sửa file JSON → chạy lại validate.**

> **Tuyệt đối không skip bước này!** Submit không qua validate sẽ bị reject với lỗi field count sai.

---

### Bước 4 — Submit qua MCP

#### Chọn tool submit

| Dùng khi | MCP tool |
|----------|----------|
| 1 controller, ≤15 endpoint | `doc-submit-batch-endpoints` (1 lần gọi cho cả controller) |
| 1 endpoint lẻ (sửa/hiệu đính) | `doc-submit-endpoint-doc` |

> **Fallback:** Nếu `doc-submit-batch-endpoints` bị disabled hoặc trả lỗi → dùng `doc-submit-endpoint-doc` gọi từng endpoint một.

#### Cấu trúc gọi `doc-submit-batch-endpoints`

Đọc file JSON đã validate, truyền thẳng các trường đã có vào MCP tool:

```
projectCode: "TAI_SAN"
groupCode: "APPROVAL"
sourceFile: "sasuco-taisan/TaiSanApi/Controllers/ApprovalController.cs"
endpoints: [ ... ]  // copy nguyên mảng từ file JSON
```

---

## Cách script trace DTO/Enum (tham khảo khi debug)

Khi script không tìm thấy DTO/Enum, agent hiểu cơ chế trace:

- **Controller → Service:** Script đọc `I{Name}Service` hoặc class `{Name}Service`. Service method map với controller action theo tên method (có/không hậu tố `Async`).
- **Return type → DTO:** Script strip `ApiResponse<T>`, `PagingInfo<T>`, `Task<T>` để lấy inner DTO. Tìm file `.cs` chứa `class {DtoName}` trong thư mục `DTOs/`.
- **Enum:** Mỗi field có kiểu không phải primitive và không kết thúc bằng `Dto/Response/Request/Document/Model/Query/Command` → script tìm file `.cs` chứa `enum {EnumName}` trong `Share/Enums/`.
- **Fallback:** Nếu script không tìm thấy, agent tự trace thủ công theo convention: DTO ở `{Project}Api/DTOs/{Module}/Responses/`, Enum ở `{Project}Api/Share/Enums/`.

## Format description (script đã sinh, tham khảo khi chỉnh sửa)

Script tự động dựng description theo format chuẩn sau. Agent chỉ thay `TODO: mô tả`:

```markdown
## Input

| Tên | Kiểu | Vị trí | Bắt buộc | Mô tả |
|-----|------|--------|----------|-------|
| {paramName} | {type} | {location} | {Có/Không} | {mô tả} |

## Output

| Field | Kiểu | Mô tả |
|-------|------|-------|
| {fieldName} | {type} | {mô tả} |

**{EnumName}:**
| Giá trị | Tên | Mô tả |
|---------|-----|-------|
| {value} | {name} | {mô tả} |

## Bảng mã lỗi

| HTTP | Error Code | Mô tả |
|------|-----------|-------|
| 401 | UNAUTHORIZED | Chưa đăng nhập |
| 403 | FORBIDDEN | Không có quyền truy cập |
| 404 | NOT_FOUND | Không tìm thấy dữ liệu |
```

**Nguyên tắc đếm `inputFieldCount` / `outputFieldCount` (script đã tự đếm):**

| Vị trí | Cách đếm |
|--------|---------|
| Bảng chính đầu tiên | Chỉ đếm **data rows** (không đếm header, không đếm separator) |
| Mỗi bảng con (`**{Tên}:**`) | **Header bảng con = 1** + tất cả data rows |

Ví dụ: 3 field output + 2 enum mỗi enum 4 giá trị → outputFieldCount = 3 + (1+4) + (1+4) = 13.

## Trường bắt buộc trong mỗi endpoint

| Trường | Ghi chú |
|--------|---------|
| `projectCode` | Mã project HOA (`TAI_SAN`, `INVOICE`, `KETOAN`...) |
| `groupCode` | Mã nhóm HOA (`APPROVAL`, `DASHBOARD`, `TAI_KHOAN`...) |
| `httpMethod` | `GET` / `POST` / `PUT` / `DELETE` / `PATCH` |
| `routePath` | Đường dẫn đầy đủ, bắt đầu bằng `/` |
| `controllerName` | Tên class controller |
| `actionName` | Tên method |
| `title` | Tên tiếng Việt ngắn gọn |
| `summary` | 1 câu mô tả đầy đủ hơn title (≠ title) |
| `description` | Markdown: Input → Output → Enum tables → Bảng mã lỗi |
| `inputFieldCount` | Số dòng dữ liệu trong bảng Input |
| `outputFieldCount` | Số dòng dữ liệu trong bảng Output |
| `requiresAuth` | `true` / `false` |
| `tags` | 2-5 tag tiếng Anh phân loại |
| `keywords` | ≥ 5 từ tiếng Việt nghiệp vụ |
| `sourceFile` | Đường dẫn tương đối từ workspace root |

---

## Keywords — nguyên tắc

Tối thiểu 5 từ, đúng ngôn ngữ người dùng thực tế:
- **Động từ đồng nghĩa:** "tạo phiếu thu", "nhận tiền", "thu tiền mặt"
- **Thuật ngữ nghiệp vụ:** "công nợ phải thu", "tồn quỹ", "sổ quỹ"
- **Viết tắt phổ biến:** "pt" = phiếu thu, "ck" = chuyển khoản
- **Liên kết nghiệp vụ:** endpoint tạo phiếu chi → thêm "thanh toán NCC", "chi trả lương"

**Không đưa:** title/summary lặp, tiếng Anh kỹ thuật, mã code, stop words.

---

## Tiêu chuẩn chất lượng (phải đạt)

Sau Bước 2 (chỉnh sửa JSON) và trước Bước 4 (submit), **bắt buộc** chạy `validate-submit.mjs`. Các quy tắc dưới đây đã được validate tự động:

- [ ] Input table đúng — đủ tham số, đúng vị trí (route/query/body), đúng kiểu
- [ ] Output table đúng — field name camelCase như code, đủ field lá, nullable đánh dấu `?`
- [ ] KHÔNG lộ `ApiResponse<T>`, `PagingInfo<T>`, `OkResult` trong Output
- [ ] Enum có bảng giá trị + mô tả tiếng Việt (từ XML comment)
- [ ] **Enum serialize số nguyên** — KHÔNG `.ToString()`, KHÔNG `[JsonConverter(typeof(JsonStringEnumConverter))]` trong DTO. Nếu phát hiện → báo agent phải sửa code trước khi submit doc
- [ ] Bảng mã lỗi có ít nhất 401, 403, 404 (nếu endpoint yêu cầu auth)
- [ ] `title` khác `summary`, không trùng với endpoint khác
- [ ] `keywords` ≥ 5 từ tiếng Việt, không trùng title
- [ ] `inputFieldCount` và `outputFieldCount` khớp với số dòng dữ liệu trong bảng
- [ ] **Nếu là relay endpoint:** đã trace sang domain service đích, đọc DTO thực tế, KHÔNG dùng `object`

> **Validate tự động:** Chạy `node .claude/skills/submit-api-doc/scripts/validate-submit.mjs --file result.json` — script kiểm tra 20+ quy tắc trên.

---

## Ví dụ tham chiếu

Endpoint chuẩn — `GET /api/taisan/v1/approvals/my-inbox` (Id: `6a1924115c26457e19c29f2b`):

```
title: "Inbox phiếu chờ tôi duyệt"
summary: "Lấy danh sách phiếu phê duyệt đang chờ user hiện tại xử lý"
inputFieldCount: 2
outputFieldCount: 8

Description:
## Input

| Tên | Kiểu | Vị trí | Bắt buộc | Mô tả |
|-----|------|--------|----------|-------|
| page | int | query | Không | Trang hiện tại (mặc định 1) |
| limit | int | query | Không | Số bản ghi mỗi trang (mặc định 20) |

## Output

Danh sách `ApprovalInboxItemResponse`:

| Field | Kiểu | Mô tả |
|-------|------|-------|
| id | string | ObjectId phiếu phê duyệt |
| requestType | WorkflowRequestType (int) | Loại yêu cầu |
| refRequestCode | string | Mã phiếu gốc |
| status | ApprovalStatus (int) | Trạng thái phê duyệt |
| currentStep | int | Bước duyệt hiện tại |
| totalSteps | int | Tổng số bước duyệt |
| requestedByName | string? | Người nộp phiếu |
| createdDate | DateTime | Ngày tạo |

**WorkflowRequestType:**
| Giá trị | Tên | Mô tả |
|---------|-----|-------|
| 0 | TRANSFER_REQUEST | Phiếu điều chuyển |
| 1 | LOAN_REQUEST | Phiếu mượn |
| 2 | DISPOSAL_REQUEST | Phiếu thanh lý |
| 3 | REPAIR_TICKET | Ticket sửa chữa |
| 4 | PROCUREMENT_PLAN | Kế hoạch mua sắm |
| 5 | PAYMENT_REQUEST | Đề xuất thanh toán |
| 6 | INSURANCE_CONTRACT | Hợp đồng bảo hiểm |
| 7 | AUDIT_PLAN | Kế hoạch kiểm kê |

**ApprovalStatus:**
| Giá trị | Tên | Mô tả |
|---------|-----|-------|
| 0 | PENDING | Chờ duyệt |
| 1 | IN_PROGRESS | Đang duyệt |
| 2 | APPROVED | Đã phê duyệt |
| 3 | REJECTED | Bị từ chối |
| 4 | REQUEST_CHANGE | Yêu cầu chỉnh sửa |
| 5 | CANCELLED | Đã huỷ |
| 6 | NEED_MORE_INFO | Cần bổ sung thông tin |

## Bảng mã lỗi

| HTTP | Error Code | Mô tả |
|------|-----------|-------|
| 401 | UNAUTHORIZED | Chưa đăng nhập |
```

---

## Tuyệt đối không

- ❌ **Skip bước validate (Bước 3)** — submit mà chưa qua `validate-submit.mjs` sẽ bị reject
- ❌ **Tự tay gõ field/enum list** — luôn dùng script `create-input-submit.mjs` sinh JSON
- ❌ Tự suy đoán field khi chưa đọc DTO
- ❌ Ghi `object` rồi bỏ qua nested fields
- ❌ Đưa `ApiResponse<T>`, `PagingInfo<T>`, `OkResult` vào Output table
- ❌ Copy `title`/`summary`/`keywords` cho nhiều endpoint khác hành vi
- ❌ Gộp nhiều controller vào 1 batch
- ❌ Submit khi chưa đọc hết DTO + Enum liên quan
- ❌ Field name PascalCase — luôn camelCase như trong code
- ❌ Submit doc khi enum trong response DTO bị serialize thành chuỗi (`.ToString()`, `JsonStringEnumConverter`) — **phải sửa code trước**
- ❌ Submit relay endpoint với `object` — **phải trace sang domain service đích để lấy DTO thực tế**
- ❌ Bỏ qua bước trace relay vì "nhiều endpoint quá" — mỗi endpoint relay đều phải trace đầy đủ

---

## Troubleshooting

### Tool bị disabled giữa phiên

Nếu `doc-submit-endpoint-doc` hoặc `doc-submit-batch-endpoints` báo tool không tồn tại:

1. Gọi `activate_api_documentation_tools`
2. Nếu dùng batch → gọi thêm `activate_batch_documentation_tools`
3. Thử submit lại

### outputFieldCount / inputFieldCount bị reject

Nếu server báo `Số trường Output khai báo (X) ≠ số trường thực tế trong bảng (Y)`:

1. Đếm lại theo quy tắc trên (mỗi bảng con `**Tên:**` có header tính 1)
2. Server luôn trả về số thực tế — dùng số đó để sửa
3. Header bảng chính đầu tiên (Input/Output) vẫn KHÔNG được tính

### Relay endpoint — không tìm thấy DTO

Nếu relay controller trả về `ApiResponse<object>` và không thể xác định domain service đích:

1. Tìm trong controller/service code — tìm `_httpClient`, `SendAsync`, URL internal (VD: `http://invoice-api/api/...`)
2. Từ URL → suy ra domain service (VD: `/api/invoice/` → `sasuco-invoice`)
3. Nếu URL pattern là `/api/{domain}/` → tìm controller trong `sasuco-{domain}/{Domain}Api/Controllers/`
4. Nếu vẫn không xác định được → báo cáo lại user, KHÔNG tự suy đoán DTO
