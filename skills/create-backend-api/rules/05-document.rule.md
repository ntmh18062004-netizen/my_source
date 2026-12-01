# Rule 05 - Khai báo Document (trong bối cảnh Controller/Service)

> Chi tiết đầy đủ về khai báo Document (kế thừa `BaseDocument`, `[BsonDateTimeOptions(Kind = DateTimeKind.Local)]`, `[BsonRepresentation(BsonType.Int32)]` cho enum, đặt tên property/BsonElement...) thuộc về skill [`mongodb`](../../mongodb/SKILL.md) — xem [`mongodb/rules/00-infrastructure-data-layer.rule.md`](../../mongodb/rules/00-infrastructure-data-layer.rule.md). Rule này chỉ nêu phần liên quan trực tiếp tới luồng tạo API.

## Quy tắc khi tạo API

- **Response DTO có thể tái dùng trực tiếp Document** từ `Infrastructure` thay vì tạo Response DTO riêng, khi cấu trúc trả về giống hệt Document lưu trữ (xem [`rules/02-dtos-validator.rule.md`](02-dtos-validator.rule.md) mục "Response")
- Nếu Response cần khác cấu trúc Document (ẩn field nội bộ, gộp từ nhiều Document, thêm field tính toán) → tạo DTO riêng trong `DTOs/{groupname}/`, **không sửa Document** để ép cấu trúc theo API
- Enum trong Document dùng `[BsonRepresentation(BsonType.Int32)]` để lưu số nguyên trong MongoDB — khi serialize ra response JSON vẫn phải là số nguyên (đồng nhất với rule `DK-04` — xem [`rules/03-response-format-cho-fe.rule.md`](03-response-format-cho-fe.rule.md))

## Sau khi tạo/sửa Document

Chạy `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --document <path>` (script thuộc skill `mongodb`, không trùng với script của skill này).
