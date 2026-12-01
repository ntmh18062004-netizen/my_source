# Rule 00 - Quy hoạch Database & Engine ClickHouse

## 1. Quy hoạch 6 Database ClickHouse

> **TUYỆT ĐỐI** không tạo database ngoài 6 cái dưới đây. Mọi bảng mới phải vào đúng database tương ứng.

| Database | Mục đích | TTL gợi ý | Engine bắt buộc |
|----------|----------|-----------|-----------------|
| `sasuco_logs` | Logs giao dịch, request tracing, audit trail | 1–2 năm | ReplicatedSummingMergeTree, ReplicatedMergeTree |
| `sasuco_monitor` | Dữ liệu giám sát hệ thống: container metrics, CPU/RAM/disk/network, alert history | 3–6 tháng | ReplicatedMergeTree |
| `sasuco_cdn` | Thông tin file upload, CDN events, access logs | 2 năm | ReplicatedMergeTree |
| `sasuco_statistic` | Thống kê tổng hợp theo ngày/tháng/domain | Không giới hạn | ReplicatedSummingMergeTree, ReplicatedAggregatingMergeTree |
| `sasuco_invoice` | Dữ liệu đồng bộ quan trọng từ InvoiceApi: invoices, invoice_items | Không giới hạn | ReplicatedReplacingMergeTree |
| `sasuco_data` | Dữ liệu lâu dài: hóa đơn CQT, chứng từ gốc | Không giới hạn | ReplicatedReplacingMergeTree |

### Quy tắc chọn database

```
Dữ liệu có thể mất không quan trọng (log request) → sasuco_logs
Giám sát hệ thống (CPU/RAM/disk/network/alert)    → sasuco_monitor
File/CDN tracking                                  → sasuco_cdn
Tổng hợp theo thời gian, group by domain           → sasuco_statistic
Dữ liệu đồng bộ từ InvoiceApi (hóa đơn gốc)       → sasuco_invoice
Dữ liệu nghiệp vụ gốc khác cần tra cứu lâu dài    → sasuco_data
```

### Hằng số database trong code

```csharp
// Đã khai báo trong ClickHouseSchemaInitializer partial classes — dùng lại
private const string TracingDatabase     = "sasuco_logs";       // Tracing.cs
private const string MonitorDatabase     = "sasuco_monitor";    // Monitor.cs
private const string CdnDatabase         = "sasuco_cdn";        // CDN.cs
private const string InvoiceStatsDatabase = "sasuco_statistic"; // Invoice.cs
private const string InvoiceDatabase     = "sasuco_invoice";    // Invoice.cs (đồng bộ từ InvoiceApi)
private const string CqtDataDatabase     = "sasuco_data";       // Cqt.cs
```

---

## 2. Nguyên tắc BẮT BUỘC: LUÔN dùng Replicated Engine

> 🔴 **TUYỆT ĐỐI KHÔNG** tạo bảng với engine local (MergeTree, SummingMergeTree, ReplacingMergeTree).
> Mọi bảng ClickHouse trong Sasuco PHẢI dùng Replicated* engine để đồng bộ giữa các node.

**Lý do:**
- Sasuco luôn triển khai ClickHouse cluster (≥ 2 node) — kể cả môi trường dev
- Bảng local (MergeTree) chỉ tồn tại trên 1 node — khi node đó chết, mất dữ liệu
- Bảng Replicated tự động đồng bộ qua Keeper — node nào chết cũng không mất dữ liệu
- Không có lý do hợp lệ nào để dùng engine local trong hệ thống multi-node

**Quy tắc CREATE TABLE:**

```csharp
// ❌ TUYỆT ĐỐI CẤM — engine local, không đồng bộ giữa các node
var createSql = $"CREATE TABLE {database}.{table} (...) ENGINE = MergeTree() ...";

// ✅ BẮT BUỘC — Replicated engine + ON CLUSTER
var createSql = $@"CREATE TABLE IF NOT EXISTS {database}.{table} ON CLUSTER '{TracingClusterName}'
    (...) ENGINE = ReplicatedMergeTree('/clickhouse/tables/{{shard}}/{table}', '{{replica}}')
    PARTITION BY ... ORDER BY ...";
```

| Engine PHẢI dùng | Tương ứng local (cấm) | Mô tả |
|-------------------|----------------------|-------|
| `ReplicatedMergeTree(...)` | ~~MergeTree~~ | Append-only |
| `ReplicatedReplacingMergeTree(...)` | ~~ReplacingMergeTree~~ | Upsert/dedup |
| `ReplicatedSummingMergeTree(...)` | ~~SummingMergeTree~~ | Stats tổng hợp |
| `ReplicatedAggregatingMergeTree(...)` | ~~AggregatingMergeTree~~ | Aggregate phức tạp |

> **ZooKeeper path format:** `/clickhouse/tables/{shard}/{table}` — `{shard}` và `{replica}` là macro của ClickHouse, giữ nguyên bằng cách escape `{{shard}}` và `{{replica}}` trong C# string interpolation.

> **ON CLUSTER:** Mọi lệnh CREATE / ALTER phải có `ON CLUSTER '{TracingClusterName}'` để tự động áp dụng trên tất cả node.

> **Distributed table `_all`:** INSERT vào bảng local Replicated, SELECT tổng hợp cross-shard qua `_all`. Engine: `Distributed({cluster}, {database}, {table}, rand())`.

---

## 3. Quy tắc chọn Engine

Mọi schema initializer partial class **PHẢI** dùng Replicated engine — KHÔNG có ngoại lệ:

```csharp
// ✅ LUÔN dùng ON CLUSTER + ReplicatedMergeTree (không phân biệt môi trường)
var createSql = $@"CREATE TABLE IF NOT EXISTS {database}.{table} ON CLUSTER '{TracingClusterName}'
    (...) ENGINE = ReplicatedMergeTree('/clickhouse/tables/{{shard}}/{table}', '{{replica}}')
    PARTITION BY ... ORDER BY ...";
```

| Engine | Dùng khi |
|--------|----------|
| `ReplicatedMergeTree('/clickhouse/tables/{shard}/{table}', '{replica}')` | Dữ liệu append-only, không cần gộp |
| `ReplicatedReplacingMergeTree('/clickhouse/tables/{shard}/{table}', '{replica}')` | Upsert — dedup theo ORDER BY key (VD: cqt_invoices) |
| `ReplicatedSummingMergeTree('/clickhouse/tables/{shard}/{table}', '{replica}', (cols))` | Tự cộng dồn cột số theo key — dùng cho stats |
| `ReplicatedAggregatingMergeTree('/clickhouse/tables/{shard}/{table}', '{replica}')` | Aggregate phức tạp (min/max/avg) — ít dùng |

> **KHÔNG có ngoại lệ** — mọi bảng đều phải là Replicated*MergeTree, kể cả môi trường dev 1 node.
> Khi dev 1 node vẫn chạy bình thường với Replicated engine (tự bầu làm leader).

**Quy tắc partition:**
- Dữ liệu có `domain_id`: `PARTITION BY (toYYYYMM(date_col), domain_id)`
- Dữ liệu hệ thống (không theo domain): `PARTITION BY toYYYYMM(date_col)`

> Sau khi chọn xong database/engine → sang [`01-tao-bang-va-repository.rule.md`](01-tao-bang-va-repository.rule.md) để tạo Schema Initializer + Repository.
