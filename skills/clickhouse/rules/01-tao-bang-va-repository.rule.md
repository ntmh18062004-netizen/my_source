# Rule 01 - Tạo bảng mới + Repository ClickHouse

> Cần chọn database/engine trước → xem [`00-quy-hoach-database-engine.rule.md`](00-quy-hoach-database-engine.rule.md).
> Dữ liệu không thể mất → cần thêm MongoDB Buffer Queue → xem [`02-buffer-queue-mongodb.rule.md`](02-buffer-queue-mongodb.rule.md).

## Cấu trúc file trong Infrastructure

```
Infrastructure/ClickHouse/
├── ClickHouseConnectionHelper.cs          ← Parse Hosts= (multi-host) → Host= (single)
├── Initialization/
│   ├── ClickHouseSchemaInitializer.cs     ← Orchestrator (partial): gọi tất cả Init*Async()
│   ├── ClickHouseSchemaInitializer.CDN.cs     ← sasuco_cdn tables
│   ├── ClickHouseSchemaInitializer.Invoice.cs ← sasuco_statistic tables
│   ├── ClickHouseSchemaInitializer.Tracing.cs ← sasuco_logs tables
│   ├── ClickHouseSchemaInitializer.Cqt.cs     ← sasuco_data.cqt_invoices
│   └── ClickHouseSchemaInitializer.{Domain}.cs ← TẠO MỚI theo domain
├── Models/
│   └── Invoice/
│       └── CqtInvoiceRow.cs               ← POCO model cho ColumnWriter
└── Repositories/
    ├── Hoadon/
    │   └── CqtInvoiceClickHouseRepository.cs
    └── {Domain}/
        └── {TableName}ClickHouseRepository.cs  ← TẠO MỚI
```

---

## Tạo bảng mới — Schema Initializer

### Bước 1: Tạo partial class mới

```csharp
// Infrastructure/ClickHouse/Initialization/ClickHouseSchemaInitializer.{Domain}.cs

using Microsoft.Extensions.Logging;
using Octonica.ClickHouseClient;

namespace Infrastructure.ClickHouse.Initialization
{
    /// <summary>
    /// Partial class khởi tạo schema ClickHouse cho {mô tả domain}.
    /// Table: {database}.{table_name}.
    /// BẮT BUỘC dùng ReplicatedMergeTree ON CLUSTER — đồng bộ giữa tất cả node.
    /// </summary>
    public partial class ClickHouseSchemaInitializer
    {
        private const string {Domain}Database = "{sasuco_xxx}";
        private const string {Domain}Table    = "{table_name}";

        private async Task Initialize{Domain}TableAsync()
        {
            try
            {
                await using var connection = await OpenConnectionAsync();

                // Bước 0: Tạo database nếu chưa có
                await using (var cmd = connection.CreateCommand($"CREATE DATABASE IF NOT EXISTS {{_{Domain}Database}}"))
                    await cmd.ExecuteNonQueryAsync();

                // Bước 1: Tạo bảng nếu chưa có (idempotent)
                // LUÔN dùng ReplicatedMergeTree + ON CLUSTER
                var createSql = $@"CREATE TABLE IF NOT EXISTS {{_{Domain}Database}}.{{_{Domain}Table}} ON CLUSTER {TracingClusterName}
                    (
                        event_date   Date,
                        domain_id    String,
                        -- ... các cột nghiệp vụ
                        created_at   DateTime DEFAULT now()
                    )
                    ENGINE = ReplicatedMergeTree('/clickhouse/tables/{{{{shard}}}}/{{_{Domain}Table}}', '{{{{replica}}}}')
                    PARTITION BY (toYYYYMM(event_date), domain_id)
                    ORDER BY (domain_id, event_date)
                    TTL event_date + INTERVAL 2 YEAR
                    SETTINGS index_granularity = 8192";

                await using (var cmd = connection.CreateCommand(createSql))
                    await cmd.ExecuteNonQueryAsync();

                _logger.LogInformation("✅ [ClickHouse] Table {Database}.{Table} ready",
                    {Domain}Database, {Domain}Table);

                // Bước 2: Tạo Distributed table _all để đọc cross-shard
                var createAllSql = $@"CREATE TABLE IF NOT EXISTS {{_{Domain}Database}}.{{_{Domain}Table}}_all ON CLUSTER {TracingClusterName}
                    AS {{_{Domain}Database}}.{{_{Domain}Table}}
                    ENGINE = Distributed({TracingClusterName}, {{_{Domain}Database}}, {{_{Domain}Table}}, rand())";
                await using (var cmdAll = connection.CreateCommand(createAllSql))
                    await cmdAll.ExecuteNonQueryAsync();

                // Bước 3: Đảm bảo tất cả cột kỳ vọng tồn tại (hỗ trợ nâng cấp version)
                var expectedColumns = new[]
                {
                    ("event_date",  "Date",     "toDate('1970-01-01')"),
                    ("domain_id",   "String",   "''"),
                    ("created_at",  "DateTime", "now()"),
                };
                await EnsureColumnsAsync(connection, {Domain}Database, {Domain}Table, expectedColumns);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "⚠️ [ClickHouse] Failed to initialize {Database}.{Table}",
                    {Domain}Database, {Domain}Table);
                throw;
            }
        }
    }
}
```

### Bước 2: Đăng ký vào orchestrator

```csharp
// ClickHouseSchemaInitializer.cs — Thêm vào InitializeAllAsync()
public async Task InitializeAllAsync()
{
    // ... existing
    await Initialize{Domain}TableAsync();   // ← THÊM DÒNG NÀY
    // ...
}
```

### Quy tắc `EnsureColumnsAsync`

Mọi cột khai báo trong CREATE phải có trong `expectedColumns` — để khi deploy version mới, ALTER TABLE ADD COLUMN IF NOT EXISTS tự chạy:

```csharp
var expectedColumns = new[]
{
    // (tên_cột, kiểu_ClickHouse, default_expression)
    ("event_date",  "Date",        "toDate('1970-01-01')"),
    ("domain_id",   "String",      "''"),
    ("count",       "Int64",       "0"),
    ("amount",      "Decimal(18,4)","0"),
    ("created_at",  "DateTime",    "now()"),
};
```

---

## Tạo ClickHouse Repository

### Template chuẩn

```csharp
// Infrastructure/ClickHouse/Repositories/{Domain}/{TableName}ClickHouseRepository.cs

using Octonica.ClickHouseClient;
using Infrastructure.ClickHouse;

namespace Infrastructure.ClickHouse.Repositories.{Domain}
{
    /// <summary>
    /// Repository đọc/ghi {mô tả} vào ClickHouse.
    /// Table: {database}.{table_name}.
    /// Dùng ColumnWriter (typed binary) cho InsertBatch — an toàn SQL injection.
    /// </summary>
    public class {TableName}ClickHouseRepository
    {
        private const string Database  = "{sasuco_xxx}";
        private const string TableName = "{table_name}";

        private readonly string _connectionString;

        /// <summary>
        /// Khởi tạo repository với connection string ClickHouse
        /// </summary>
        public {TableName}ClickHouseRepository(string connectionString)
        {
            _connectionString = ClickHouseConnectionHelper.ParseSingleHost(
                connectionString ?? string.Empty);
        }

        /// <summary>
        /// Bulk insert batch {mô tả} vào ClickHouse.
        /// Dùng ColumnWriter binary — hiệu suất cao.
        /// </summary>
        public async Task<bool> InsertBatchAsync(List<{RowModel}> rows)
        {
            if (rows == null || rows.Count == 0) return true;
            if (string.IsNullOrEmpty(_connectionString)) return false;

            try
            {
                await using var connection = new ClickHouseConnection(_connectionString);
                await connection.OpenAsync();

                var sql = $"INSERT INTO {Database}.{TableName} " +
                    "(col1, col2, ...) VALUES";

                await using var writer = await connection.CreateColumnWriterAsync(
                    sql, CancellationToken.None);

                await writer.WriteTableAsync(new object[]
                {
                    rows.Select(r => r.Col1).ToList(),
                    rows.Select(r => r.Col2).ToList(),
                    // ...
                }, rows.Count, CancellationToken.None);

                await writer.EndWriteAsync(CancellationToken.None);
                return true;
            }
            catch (Exception)
            {
                return false;
            }
        }
    }
}
```

### Quy tắc ColumnWriter (KHÔNG dùng string SQL thuần)

```csharp
// ✅ ĐÚNG — ColumnWriter binary
await writer.WriteTableAsync(new object[]
{
    rows.Select(r => r.DomainId).ToList(),
    rows.Select(r => r.Amount).ToList(),
}, rows.Count, CancellationToken.None);
await writer.EndWriteAsync(CancellationToken.None);

// ❌ SAI — SQL string concatenation → SQL injection, không type-safe
var sql = $"INSERT INTO ... VALUES ('{row.DomainId}', {row.Amount})";
```

---

## Ví dụ thực tế đang có trong codebase

| File | Database | Table | Engine | Buffer? |
|------|----------|-------|--------|---------|
| `ClickHouseSchemaInitializer.Tracing.cs` | sasuco_logs | request_trace_stats | ReplicatedSummingMergeTree | ❌ (real-time ok) |
| `ClickHouseSchemaInitializer.CDN.cs` | sasuco_cdn | cdn_file_events | ReplicatedMergeTree | ❌ |
| `ClickHouseSchemaInitializer.Invoice.cs` | sasuco_statistic | invoice_status_stats | ReplicatedSummingMergeTree | ✅ InvoiceStatusChangeQueueDocument |
| `ClickHouseSchemaInitializer.Cqt.cs` | sasuco_data | cqt_invoices | ReplicatedReplacingMergeTree | ✅ trực tiếp từ SyncBot (batch submit) |

---

## Checklist khi tạo bảng mới

```
[ ] 1. Xác định database đúng (logs/cdn/statistic/data) — xem rule 00
[ ] 2. Chọn Replicated* engine phù hợp — xem rule 00 (KHÔNG dùng engine local)
[ ] 3. Thiết kế cột, ORDER BY key, PARTITION BY, TTL
[ ] 4. Tạo partial class ClickHouseSchemaInitializer.{Domain}.cs — ReplicatedMergeTree + ON CLUSTER
[ ] 5. Đăng ký Initialize{Domain}TableAsync() vào InitializeAllAsync()
[ ] 6. Tạo POCO Row model (Infrastructure/ClickHouse/Models/{Domain}/)
[ ] 7. Tạo Repository với ColumnWriter binary
[ ] 8. Tạo Distributed _all table để query cross-shard
[ ] 9. Cần MongoDB Buffer Queue? → xem rule 02-buffer-queue-mongodb.rule.md
[ ] 10. Verify: chạy SELECT engine FROM system.tables WHERE database='...' → tất cả là Replicated*
[ ] 11. Chạy `node .claude/skills/clickhouse/scripts/check-skill-clickhouse.mjs --dir <path>` — không còn ERROR
```
