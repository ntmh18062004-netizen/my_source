# Rule 06 - Khai báo Enum (trong bối cảnh Controller/Service)

> Chi tiết đầy đủ về khai báo Enum (vị trí file `Share/Enums/{ProjectZone}/{FunctionName}.cs`, quy tắc đặt tên, quy tắc gán giá trị số nguyên...) thuộc về skill riêng [`enum-definition`](../../enum-definition/SKILL.md). Rule này chỉ nêu phần liên quan trực tiếp tới luồng tạo API.

## Quy tắc khi dùng Enum trong API

1. Trước khi tạo Enum mới cho DTO/Document, kiểm tra `Share/Enums/` đã có Enum tương tự chưa → tái sử dụng, không tạo trùng
2. **Enum trong DTO (Request/Response) và Document PHẢI serialize/lưu về số nguyên (int)** — cấm mọi hình thức string (JSON string converter ở DTO, BSON string ở Document). Đây là 1 quy tắc xuyên suốt 3 tầng:
   - DTO: rule `DK-04` ở [`rules/02-dtos-validator.rule.md`](02-dtos-validator.rule.md)
   - Response trả về FE: [`rules/03-response-format-cho-fe.rule.md`](03-response-format-cho-fe.rule.md)
   - Document lưu MongoDB: `[BsonRepresentation(BsonType.Int32)]` — xem [`rules/05-document.rule.md`](05-document.rule.md) + skill `mongodb`
3. Validate giá trị Enum truyền vào từ Request bằng `Enum.IsDefined(typeof(TEnum), value)` trong Validator (không phải Controller) — xem [`rules/02-dtos-validator.rule.md`](02-dtos-validator.rule.md)

## Sau khi tạo/sửa Enum

Enum không có script kiểm tra tuân thủ riêng trong skill này — quy tắc vị trí/đặt tên Enum tự nó không kiểm tra qua pattern code được (thuộc skill `enum-definition`). Việc Enum có serialize đúng int hay không được kiểm tra gián tiếp qua `DK-04` khi chạy `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --dto <path>`.
