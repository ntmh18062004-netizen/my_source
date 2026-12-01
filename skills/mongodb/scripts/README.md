# scripts/check-skill-mongodb.mjs

Detector kiểm tra tuân thủ skill `mongodb` (tầng Infrastructure) — quét file `.cs` để phát hiện vi phạm Document/Repository/CollectionNames/IndexInitializer/Seeder mà không cần agent đọc lại toàn bộ code.

`check-skill-mongodb.mjs` chỉ orchestrate (CLI, phân loại file theo path, gọi lib, in output). Logic từng loại file nằm riêng trong `libs/`:

| Lib | Áp dụng cho | Rule code |
|-----|-------------|-----------|
| `libs/001-document.mjs` | File trong `Documents/` | MK-01..MK-05 |
| `libs/002-repository.mjs` | File trong `Repositories/` | MK-06..MK-08 |
| `libs/003-collection-names.mjs` | `.../Base/CollectionNames.cs` | MK-09, MK-10 |
| `libs/004-index-initializer.mjs` | File trong `Initialization/` | MK-11, MK-12 |
| `libs/005-seeder.mjs` | File trong `Seeders/` | MK-13, MK-14 |

## Cách dùng

```bash
node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --document <path/to/Document.cs>
node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --repository <path/to/Repository.cs>
node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --dir <path/to/Infrastructure/MongoDb>
node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --all --dir <project-root>
```

## Ví dụ output (có vi phạm)

```
[ERROR] {ProjectApi}/Infrastructure/MongoDb/Documents/Sales/FooDocument.cs:12 — MK-02: Property "RefDate" (DateTime) thiếu [BsonDateTimeOptions(Kind = DateTimeKind.Local)].
[WARN] {ProjectApi}/Infrastructure/MongoDb/Repositories/Sales/FooRepository.cs:20 — MK-08: Method "GetByStatusAsync" là query nhưng không filter DomainId. ...

──────────────────────────────────────────
📊 Tổng kết: 8 file đã kiểm tra
   ❌ ERROR: 1  |  ⚠️ WARN: 1  |  Quy tắc vi phạm: 2
──────────────────────────────────────────
```

Không có vi phạm → in đúng 1 dòng `✅ Tất cả file đều đạt quy tắc skill mongodb!` và `exit(0)`.

## Bảng RULE_CODE

| Rule code | Ý nghĩa | Chi tiết |
|-----------|---------|----------|
| `MK-01` | Document không kế thừa `BaseDocument` | [`rules/00-infrastructure-data-layer.rule.md`](../rules/00-infrastructure-data-layer.rule.md) mục 1 |
| `MK-02` | Property `DateTime` thiếu `[BsonDateTimeOptions(Kind = DateTimeKind.Local)]` | mục 1, "Quy tắc bắt buộc — DateTime" |
| `MK-03` | Property enum thiếu `[BsonRepresentation(BsonType.Int32)]` | mục 1, "Quy tắc bắt buộc — Enum" |
| `MK-04` | Tên class/property chứa tiếng Việt | mục 1, "Quy tắc nhanh" |
| `MK-05` | `BsonElement` value không phải camelCase tiếng Anh | mục 1, "Quy tắc nhanh" |
| `MK-06` | Repository không kế thừa `BaseRepository<T>`/`IBaseRepository<T>` | mục 3 |
| `MK-07` | Constructor Repository thiếu `IMongoDatabase`/`MongoDbContext` hoặc không truyền `CollectionNames` | mục 3 |
| `MK-08` | Method query trong Repository không filter `DomainId`/`IsDeleted` | [`rules/01-query-patterns.rule.md`](../rules/01-query-patterns.rule.md) mục 4 |
| `MK-09` | Tên collection thiếu prefix | mục 2, "Quy tắc đặt tên collection" |
| `MK-10` | Tên collection chứa tiếng Việt | mục 2 |
| `MK-11` | `IndexInitializer` thiếu cờ `_initialized`/`volatile` | mục 4, "Quy tắc nhanh" |
| `MK-12` | Compound index không để `DomainId` đứng đầu | mục 4 |
| `MK-13` | `Seeder` insert nhưng không kiểm tra tồn tại trước | mục 5, "Quy tắc nhanh" |
| `MK-14` | `Seeder` thiếu entry method `Seed*Async` rõ ràng | mục 5 |

Script chỉ là **detector**, không tự sửa code. Đọc output → sửa bằng Edit tool → chạy lại script để verify. Rule 02 (migration script `.js` chạy mongosh) không có detector tự động — tự rà theo checklist cuối [`rules/02-migration-script.rule.md`](../rules/02-migration-script.rule.md).
