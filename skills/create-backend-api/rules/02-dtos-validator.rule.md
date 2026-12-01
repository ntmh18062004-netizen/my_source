# Rule 02 - Khai báo DTOs & Validator

## Vị trí file

- **Request:** `{Project}/DTOs/{groupname}/Requests/` — groupname = module (KhachHang, PhieuThu...)
- **Query:** `{Project}/DTOs/{groupname}/Queries/`
- **Response:** dùng Document từ `Infrastructure` (xem [`rules/05-document.rule.md`](05-document.rule.md)) hoặc DTO riêng

## Quy tắc nội dung DTO

- Field name **PascalCase** (mặc định C#) — không dùng `snake_case`
- **Enum trong DTO PHẢI serialize về int** — cấm `[JsonConverter(typeof(JsonStringEnumConverter))]`/`StringEnumConverter` (mọi hướng, cả Newtonsoft lẫn System.Text.Json). Chi tiết khai báo Enum → [`rules/06-enum.rule.md`](06-enum.rule.md).
  ```json
  { "status": 1, "type": 2 }   // ✅ đúng — số nguyên
  { "status": "Active" }       // ❌ sai — cấm string
  ```
- **Cấm dùng inline validation attribute** (`[Required]`, `[StringLength]`, `[Range]`, `[MinLength]`, `[MaxLength]`, `[RegularExpression]`, `[EmailAddress]`, `[Phone]`, `[Url]`, `[Compare]`, `[CreditCard]`, `[Length]`) trực tiếp trên property DTO — validate input **bắt buộc** qua FluentValidation.

## Validator

- Tạo class `{TênDTO}Validator : AbstractValidator<{TênDTO}>` trong thư mục `Validations/` (hoặc `{groupname}/Validators/` tùy project)
- Dùng FluentValidation (`AbstractValidator<TRequest>`), dùng `MessageCodes` + `MessageResources` cho thông báo lỗi
- Validate tại Validator — **không nhồi logic validate vào Controller**

## Sau khi tạo/sửa DTO/Validator

Chạy `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --dto <path> --validator <path>` để soát các rule DK-01..DK-05, VK-01..VK-03 trước khi báo hoàn thành.
