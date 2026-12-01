---
name: clickhouse
description: "Toàn bộ quy tắc ClickHouse trong Sasuco: quy hoạch database/engine, tạo bảng + Repository, MongoDB Buffer Queue trước khi sync, và DateTime/timezone. Dùng khi: tạo bảng ClickHouse mới, tạo repository ClickHouse, thêm schema initializer, thiết kế lưu trữ analytics/thống kê, tích hợp MongoDB buffer queue, sync ClickHouse, tạo SyncQueueDocument, distributed lock queue, dữ liệu quan trọng không thể mất, query ClickHouse theo thời gian, filter event_time, lỗi query trả về 0 mặc dù có dữ liệu, InvalidCastException UInt64."
---

# ClickHouse — Sasuco

> Gộp từ 3 skill cũ (`clickhouse-data-layer`, `clickhouse-buffer-queue`, `clickhouse-datetime-timezone`) thành 1 điểm vào duy nhất — mỗi mảng quy tắc vẫn tách file độc lập trong `rules/`, chỉ nạp đúng phần đang cần.

## 📂 Nạp file rule theo nhu cầu

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [`rules/00-quy-hoach-database-engine.rule.md`](rules/00-quy-hoach-database-engine.rule.md) | 6 database bắt buộc, quy tắc chọn Replicated* engine (TUYỆT ĐỐI không dùng engine local) | Trước khi thiết kế bảng mới / chọn database |
| [`rules/01-tao-bang-va-repository.rule.md`](rules/01-tao-bang-va-repository.rule.md) | Cấu trúc file Infrastructure, template Schema Initializer partial class, template Repository (ColumnWriter), checklist tạo bảng mới | Khi tạo bảng ClickHouse mới hoặc Repository mới |
| [`rules/02-buffer-queue-mongodb.rule.md`](rules/02-buffer-queue-mongodb.rule.md) | Cơ chế MongoDB Buffer Queue (distributed lock 3-bước) khi dữ liệu không thể mất, connection string theo môi trường, đăng ký DI | Khi dữ liệu ghi ClickHouse không thể tái tạo (hóa đơn, trạng thái giao dịch) |
| [`rules/03-datetime-timezone.rule.md`](rules/03-datetime-timezone.rule.md) | 5 root cause DateTime/timezone (NormalizeToUtc, `parseDateTimeBestEffort` thiếu timezone, UInt64 cast, biến `sql` scope, JSON case-insensitive) | Khi viết/sửa Repository có `WHERE event_time`, hoặc query ClickHouse trả về 0 dù có dữ liệu |

## ✅ Bước đầu tiên khi nhận lệnh

1. Xác định việc cần làm thuộc mảng nào trong bảng trên → chỉ nạp đúng 1-2 file rule liên quan (không nạp cả 4).
2. Tạo bảng/Repository mới → nạp `00` rồi `01`. Nếu dữ liệu không thể mất → nạp thêm `02`.
3. Sửa/viết query theo thời gian → nạp `03`.
4. Trước khi báo cáo hoàn thành 1 Repository ClickHouse mới → chạy script kiểm tra tuân thủ (xem bên dưới).

## Công cụ / Script liên quan

| Khi cần | Dùng |
|---------|------|
| Kiểm tra tuân thủ 1 file/thư mục Repository hoặc Schema Initializer ClickHouse (engine local cấm dùng, `parseDateTimeBestEffort` thiếu timezone, cast UInt64 sai) — chạy trước khi báo cáo hoàn thành hoặc trước commit | `node .claude/skills/clickhouse/scripts/check-skill-clickhouse.mjs --dir <path>` (hoặc `--file <path>`) |

> 3 skill cũ (`clickhouse-data-layer`, `clickhouse-buffer-queue`, `clickhouse-datetime-timezone`) đã bị xóa — mọi trigger/nội dung đã chuyển vào skill này.
