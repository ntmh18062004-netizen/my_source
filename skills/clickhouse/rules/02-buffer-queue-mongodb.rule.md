# Rule 02 - MongoDB Buffer Queue trước khi sync ClickHouse

> Dùng khi dữ liệu ghi vào ClickHouse **không thể tái tạo** và ClickHouse có thể down.
> Tạo bảng/Repository trước → xem [`01-tao-bang-va-repository.rule.md`](01-tao-bang-va-repository.rule.md).

## Khi nào cần Buffer Queue

- Dữ liệu **không thể tái tạo** cần ghi vào ClickHouse (hóa đơn, trạng thái giao dịch)
- ClickHouse có thể down → cần đảm bảo dữ liệu không mất
- Tạo `{EntityName}SyncQueueDocument` + Repository + Background Worker

| Loại dữ liệu | Buffer? | Lý do |
|--------------|---------|-------|
| Thay đổi trạng thái hóa đơn (→ sasuco_statistic) | ✅ BẮT BUỘC | Không thể tái tạo |
| Hóa đơn raw từ CQT (→ sasuco_data) | ✅ BẮT BUỘC | Không thể lấy lại từ CQT |
| File upload CDN events (→ sasuco_cdn) | ✅ Nên dùng | Ảnh hưởng billing |
| Request tracing stats (→ sasuco_logs) | ❌ Không cần | Log mất được, hiệu suất ưu tiên |

---

## Cơ chế MongoDB Buffer Queue

### Sơ đồ luồng buffer

```
Nghiệp vụ xảy ra
    ↓
1. Service ghi vào MongoDB Buffer Queue (sync, ngay lập tức)
    ↓ (nếu ClickHouse down → dữ liệu vẫn an toàn ở đây)
2. Background Service (InvoiceStatusStatsWorker...)
    ↓
3. Dequeue batch từ MongoDB (FindUnlockedIdsAsync → LockAsync)
    ↓
4. Insert batch vào ClickHouse (InsertBatchAsync)
    ↓
   ✅ Thành công → xóa khỏi MongoDB queue (DeleteManyAsync)
   ❌ Thất bại   → unlock, thử lại sau BackgroundService loop
```

### Cấu trúc MongoDB Buffer Document

```csharp
// Infrastructure/MongoDb/Documents/{Domain}/{EntityName}SyncQueueDocument.cs

/// <summary>
/// Queue trung gian lưu {mô tả sự kiện} chờ sync sang ClickHouse.
/// Records sync thành công bị xóa cứng — collection luôn gọn.
/// </summary>
[BsonIgnoreExtraElements]
public class {EntityName}SyncQueueDocument : BaseDocument
{
    // --- Dữ liệu nghiệp vụ ---

    /// <summary>DomainId của tenant</summary>
    [BsonElement("domainId")]
    public string DomainId { get; set; }

    // ... các trường nghiệp vụ cần lưu vào ClickHouse

    // --- Distributed lock fields (BẮT BUỘC) ---

    /// <summary>Node đang giữ lock (null = chưa lock)</summary>
    [BsonElement("lockedBy")]
    public string? LockedBy { get; set; }

    /// <summary>Thời điểm lock hết hạn (null = chưa lock)</summary>
    [BsonElement("lockExpiresAt")]
    public DateTime? LockExpiresAt { get; set; }

    /// <summary>Số lần đã thử xử lý</summary>
    [BsonElement("retryCount")]
    public int RetryCount { get; set; }
}
```

### Cấu trúc MongoDB Buffer Repository

```csharp
/// <summary>
/// Repository cho queue trung gian — Distributed lock 3-step an toàn.
/// </summary>
public class {EntityName}SyncQueueRepository : BaseRepository<{EntityName}SyncQueueDocument>
{
    public {EntityName}SyncQueueRepository(MongoDbContext context)
        : base(context, CollectionNames.{Domain}.{EntityName}SyncQueue) { }

    /// <summary>Bước 1 — Tìm IDs chưa lock hoặc lock hết hạn</summary>
    public async Task<List<string>> FindUnlockedIdsAsync(int limit)
    {
        var now = DateTime.Now;
        var filter = Builders<{EntityName}SyncQueueDocument>.Filter.Or(
            Builders<{EntityName}SyncQueueDocument>.Filter.Exists(x => x.LockedBy, false),
            Builders<{EntityName}SyncQueueDocument>.Filter.Eq(x => x.LockedBy, null),
            Builders<{EntityName}SyncQueueDocument>.Filter.Lt(x => x.LockExpiresAt, now)
        );
        var projection = Builders<{EntityName}SyncQueueDocument>.Projection.Include(x => x.Id);
        var docs = await _collection.Find(filter)
            .Sort(Builders<{EntityName}SyncQueueDocument>.Sort.Ascending(x => x.CreatedDate))
            .Limit(limit)
            .Project<{EntityName}SyncQueueDocument>(projection)
            .ToListAsync();
        return docs.Select(x => x.Id).ToList();
    }

    /// <summary>Bước 2 — Lock theo IDs (atomic UpdateMany)</summary>
    public async Task<List<{EntityName}SyncQueueDocument>> LockAndFetchAsync(
        List<string> ids, string nodeId, DateTime lockExpiresAt)
    {
        var filter = Builders<{EntityName}SyncQueueDocument>.Filter.In(x => x.Id, ids);
        var update = Builders<{EntityName}SyncQueueDocument>.Update
            .Set(x => x.LockedBy, nodeId)
            .Set(x => x.LockExpiresAt, lockExpiresAt)
            .Inc(x => x.RetryCount, 1);
        await _collection.UpdateManyAsync(filter, update);
        return await _collection.Find(
            Builders<{EntityName}SyncQueueDocument>.Filter.In(x => x.Id, ids))
            .ToListAsync();
    }

    /// <summary>Bước 3a — Xóa cứng sau sync thành công</summary>
    public async Task DeleteByIdsAsync(List<string> ids)
    {
        var filter = Builders<{EntityName}SyncQueueDocument>.Filter.In(x => x.Id, ids);
        await _collection.DeleteManyAsync(filter);
    }

    /// <summary>Bước 3b — Unlock khi thất bại để thử lại</summary>
    public async Task UnlockAsync(List<string> ids)
    {
        var filter = Builders<{EntityName}SyncQueueDocument>.Filter.In(x => x.Id, ids);
        var update = Builders<{EntityName}SyncQueueDocument>.Update
            .Unset(x => x.LockedBy)
            .Unset(x => x.LockExpiresAt);
        await _collection.UpdateManyAsync(filter, update);
    }
}
```

### Background Service xử lý queue

Xem skill `create-background-service` để tạo worker. Cấu trúc vòng lặp:

```csharp
protected override async Task ExecuteAsync(CancellationToken stoppingToken)
{
    while (!stoppingToken.IsCancellationRequested)
    {
        try
        {
            var ids = await _queueRepo.FindUnlockedIdsAsync(batchSize: 100);
            if (ids.Count == 0) { await Task.Delay(5_000, stoppingToken); continue; }

            var lockExpires = DateTime.Now.AddMinutes(2);
            var rows = await _queueRepo.LockAndFetchAsync(ids, nodeId, lockExpires);

            // Map sang ClickHouse row model
            var chRows = rows.Select(MapToRow).ToList();
            var ok = await _chRepo.InsertBatchAsync(chRows);

            if (ok)
                await _queueRepo.DeleteByIdsAsync(ids);   // ✅ xóa sau khi sync xong
            else
                await _queueRepo.UnlockAsync(ids);        // ❌ unlock để thử lại
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{Worker}] Lỗi xử lý queue", GetType().Name);
            await Task.Delay(10_000, stoppingToken);
        }
    }
}
```

---

## Connection String & Cấu hình môi trường

### Format

```
# Single host (dev/staging)
Host=103.216.117.67;Port=19000;Database=sasuco_logs;User=admin;Password=xxx

# Multi-host HA (production) — dùng "Hosts=" (số nhiều, viết hoa S)
Hosts=ch1.vtax.id.vn,ch2.vtax.id.vn,ch3.vtax.id.vn;Port=9000;Database=sasuco_logs;User=admin;Password=xxx
```

> `ClickHouseConnectionHelper.ParseSingleHost()` tự parse `Hosts=` → `Host=` (host đầu tiên) để tương thích Octonica.

### Cấu hình override theo môi trường

```json
// appsettings.Development.json
"RequestTracing": {
  "ClickHouseConnectionString": "Host=103.216.117.67;Port=19000;Database=jditax_logs;User=admin;Password=xxx"
}

// appsettings.Production.json
"RequestTracing": {
  "ClickHouseConnectionString": "Hosts=ch1.vtax.id.vn,ch2.vtax.id.vn,ch3.vtax.id.vn;Port=9000;Database=jditax_logs;User=admin;Password=xxx"
}
```

> Project có `appsettings.Development.json`: InvoiceApi, AdminApi, PartnerApi, KetoanHKDApi.
> Project không có (dùng `appsettings.json`): SsoApi, ~~BaseIndexApi~~ (⛔ DEPRECATED).

---

## Đăng ký DI

### Đăng ký ClickHouseSchemaInitializer

```csharp
// Extensions/ServiceRegistrationExtensions.cs
services.AddSingleton(sp =>
{
    var cs = configuration["RequestTracing:ClickHouseConnectionString"] ?? "";
    var logger = sp.GetRequiredService<ILogger<ClickHouseSchemaInitializer>>();
    return new ClickHouseSchemaInitializer(cs, logger);
});
```

### Đăng ký ClickHouse Repository + MongoDB Queue Repository

```csharp
// Repository ClickHouse inject connection string trực tiếp
services.AddScoped<{TableName}ClickHouseRepository>(sp =>
{
    var cs = configuration["RequestTracing:ClickHouseConnectionString"] ?? "";
    return new {TableName}ClickHouseRepository(cs);
});

// MongoDB Queue Repository — Scoped qua MongoDbContext
services.AddScoped<{EntityName}SyncQueueRepository>();
```

### Gọi InitializeAllAsync trong Program.cs

```csharp
// Program.cs — sau app = builder.Build()
var chInit = app.Services.GetRequiredService<ClickHouseSchemaInitializer>();
await chInit.InitializeAllAsync();
```

---

## Checklist MongoDB Buffer Queue

```
[ ] 1. Đánh giá: dữ liệu có thể mất không? (xem bảng đầu file)
[ ] 2. Tạo {EntityName}SyncQueueDocument (BaseDocument + distributed lock fields)
[ ] 3. Tạo {EntityName}SyncQueueRepository (FindUnlockedIds, LockAndFetch, Delete, Unlock)
[ ] 4. Tạo Background Worker (xem skill create-background-service) — loop 5s idle, 10s error
[ ] 5. Đăng ký DI: ClickHouse repository + MongoDB queue repository + Worker
[ ] 6. Kiểm tra connection string theo môi trường (appsettings.Development.json / Production.json)
```
