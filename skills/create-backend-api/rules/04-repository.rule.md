# Rule 04 - Khai báo Repository (trong bối cảnh Controller/Service)

> Chi tiết đầy đủ về khai báo Repository (kế thừa `BaseRepository<T>`, filter `DomainId`, pagination, transaction, aggregation...) thuộc về skill [`mongodb`](../../mongodb/SKILL.md) — xem [`mongodb/rules/01-query-patterns.rule.md`](../../mongodb/rules/01-query-patterns.rule.md). Rule này chỉ nêu phần liên quan trực tiếp tới luồng tạo API.

## Quy tắc khi tạo API cần Repository mới

1. Xác định dữ liệu là **local** (thuộc project này) → cần Document + Repository mới → đọc [`mongodb`](../../mongodb/SKILL.md) để tạo đúng chuẩn (Document kế thừa `BaseDocument`, Repository kế thừa `BaseRepository<T>`)
2. **Chỉ Service được inject Repository** — Controller tuyệt đối không inject Repository trực tiếp (rule `CK-05` ở [`rules/00-controller.rule.md`](00-controller.rule.md))
3. Service gọi Repository qua method có sẵn (`GetByIdAsync`, `FindWithPagingAsync`...) — không tự dựng `Builders<T>`/`FilterDefinition<T>` trong Service (rule `SK-07` ở [`rules/01-service.rule.md`](01-service.rule.md)) — logic filter phức tạp phải nằm trong Repository
4. Trước khi tạo Repository mới, kiểm tra `Share`/project đã có Repository tương tự chưa → tái sử dụng

## Sau khi tạo/sửa Repository

Chạy `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --repository <path>` (script thuộc skill `mongodb`, không trùng với script của skill này).
