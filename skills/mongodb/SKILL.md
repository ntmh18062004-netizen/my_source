---
name: mongodb
description: "Toàn bộ quy tắc MongoDB trong Sasuco: Infrastructure Document/Repository/CollectionNames/Index/Seeder, quy chuẩn viết Query/Repository (filter DomainId, pagination, transaction, aggregation), và viết script migrate dữ liệu tương thích mongosh. Dùng khi: tạo document mới, tạo repository, khai báo collection, tạo index MongoDB, tạo seeder dữ liệu hệ thống, viết query filter, pagination, aggregation, transaction, thêm index, migrate enum string→int, sửa dữ liệu hàng loạt, chuyển đổi schema MongoDB, script chạy bằng mongosh/mongo."
---

# MongoDB — Sasuco

## 📂 Nạp rule theo nhu cầu

| Rule | Nội dung | Nạp khi |
|------|----------|---------|
| [`rules/00-infrastructure-data-layer.rule.md`](rules/00-infrastructure-data-layer.rule.md) | Cấu trúc Infrastructure/MongoDb, Document (BsonDateTimeOptions, BsonRepresentation), CollectionNames, Repository skeleton, IndexInitializer, Seeder | Tạo document/repository/collection/index/seeder mới |
| [`rules/01-query-patterns.rule.md`](rules/01-query-patterns.rule.md) | Quy chuẩn viết Query trong Repository: filter DomainId bắt buộc, pagination, sort, transaction, aggregation, TTL index, naming method | Viết/sửa method query trong Repository đã có |
| [`rules/02-migration-script.rule.md`](rules/02-migration-script.rule.md) | Chuẩn script migrate MongoDB tương thích mongosh (ASCII only, ES5, NumberInt, idempotent) | Viết script migrate dữ liệu (mongosh/mongo) |

## ✅ Bước đầu tiên khi nhận lệnh

1. Xác định việc đang làm thuộc nhóm nào: tạo mới tầng dữ liệu (00) / viết query trên repository có sẵn (01) / viết script migrate (02) — nạp đúng rule tương ứng, có thể nạp nhiều rule nếu task xuyên nhóm.
2. Áp dụng đúng template + quy tắc trong rule đã nạp, tái sử dụng `BaseDocument`/`BaseRepository<T>` sẵn có — không viết lại.
3. Sau khi sửa code Document/Repository/CollectionNames/IndexInitializer/Seeder → chạy `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --dir <path>` để soát tuân thủ trước khi báo hoàn thành.

## Công cụ / Script liên quan

| Khi cần | Dùng |
|---------|------|
| Kiểm tra tuân thủ 1 file Document/Repository/CollectionNames/IndexInitializer/Seeder | `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --file <path>` |
| Quét cả thư mục Infrastructure | `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --dir <path>` |

> Script chỉ kiểm tra tầng Infrastructure (rule 00/01: Document, Repository, CollectionNames, Index, Seeder). Rule 02 (migration script `.js` chạy mongosh) không có detector tự động — tự rà theo checklist cuối rule đó trước khi giao script.

---

> Skill này gộp từ 3 skill cũ: `mongo-infrastructure-layer`, `mongodb-query-patterns`, `mongodb-migration-script` (đã xoá). Toàn bộ nội dung + trigger keyword đã chuyển vào các rule ở trên.
