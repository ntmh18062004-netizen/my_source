# scripts/check-skill-clickhouse.mjs

Detector kiểm tra tuân thủ skill `clickhouse` — quét file `.cs` để phát hiện 3 lỗi phổ biến nhất mà không cần agent đọc lại toàn bộ code.

`check-skill-clickhouse.mjs` chỉ orchestrate (CLI, thu thập file, in output). Logic từng vấn đề nằm riêng trong `libs/`:

| Lib | Rule code |
|-----|-----------|
| `libs/001-engine-local-cam.mjs` | CH-01 |
| `libs/002-parse-datetime-thieu-timezone.mjs` | CH-02 |
| `libs/003-uint-cast-tu-getdouble.mjs` | CH-03 |

## Cách dùng

```bash
node .claude/skills/clickhouse/scripts/check-skill-clickhouse.mjs --file <path/to/File.cs>
node .claude/skills/clickhouse/scripts/check-skill-clickhouse.mjs --dir <path/to/folder>
```

## Ví dụ output (có vi phạm)

```
[ERROR] Infrastructure/ClickHouse/Initialization/ClickHouseSchemaInitializer.Foo.cs:42 — CH-01: Dùng engine local ...
[ERROR] Infrastructure/ClickHouse/Repositories/Foo/FooClickHouseRepository.cs:88 — CH-02: parseDateTimeBestEffort thiếu tham số timezone thứ 2 ...

──────────────────────────────────────────
📊 Tổng kết: 12 file đã kiểm tra
   ❌ ERROR: 2  |  ⚠️ WARN: 0  |  Quy tắc vi phạm: 2
──────────────────────────────────────────
```

Không có vi phạm → in đúng 1 dòng `✅ Tất cả file đều đạt quy tắc skill clickhouse!` và `exit(0)`.

## Bảng RULE_CODE

| Rule code | Ý nghĩa | Chi tiết |
|-----------|---------|----------|
| `CH-01` | Dùng engine ClickHouse local (`MergeTree`/`ReplacingMergeTree`/`SummingMergeTree`/`AggregatingMergeTree`) thay vì `Replicated*` | [`rules/00-quy-hoach-database-engine.rule.md`](../rules/00-quy-hoach-database-engine.rule.md) |
| `CH-02` | `parseDateTimeBestEffort(...)` chỉ có 1 tham số, thiếu `'Asia/Ho_Chi_Minh'` | [`rules/03-datetime-timezone.rule.md`](../rules/03-datetime-timezone.rule.md) Root Cause #2 |
| `CH-03` | Cast trực tiếp `(ulong)`/`(uint)`/`(ushort)` từ `reader.GetDouble(...)` | [`rules/03-datetime-timezone.rule.md`](../rules/03-datetime-timezone.rule.md) Root Cause #3 |

Script chỉ là **detector**, không tự sửa code. Đọc output → sửa bằng Edit tool → chạy lại script để verify.
