---
name: create-background-service
description: "Tạo mới Background Service theo chuẩn Sasuco. Dùng khi: tạo tiến trình nền, tạo background service, tạo background job, thêm worker, thêm scheduled task, tạo queue processor."
---

# Tạo Background Service — Sasuco

## Khi nào dùng skill này
- Tạo mới Background Service trong bất kỳ project nghiệp vụ nào (InvoiceApi, SsoApi, KetoanApi, TaiSanApi, ...)
- Tạo Scheduled Job (chạy định kỳ theo giờ/ngày)
- Tạo Queue Processor (xử lý hàng đợi liên tục)
- Tạo Connection Manager (quản lý kết nối MQTT, WebSocket, ...)
- Tạo Detector / Monitor (giám sát hệ thống)

---

## Kiến trúc phân tầng Background Services

```
Infrastructure
└── Background/
    ├── Base/
    │   └── ManagedBackgroundService.cs   ← Base class DUY NHẤT, tất cả kế thừa từ đây
    └── Helpers/
        ├── NodeIdentifier.cs
        └── PublicIpNodeIdentifier.cs     ← Generate NodeId phân tán

{ProjectNghiepVu} (InvoiceApi, SsoApi, TaiSanApi, ...)
└── Background/
    ├── Base/
    │   └── ManagedBackgroundService.cs   ← backward compat alias, KHÔNG viết lại
    ├── {Nhom1}/
    │   ├── {ServiceName}Background.cs    ← Concrete service
    │   └── (Detectors/, Models/, Services/ nếu phức tạp)
    └── {Nhom2}/
        └── {ServiceName}Background.cs
```

> **TUYỆT ĐỐI KHÔNG** tự viết `BackgroundService` trực tiếp thay vì kế thừa `ManagedBackgroundService`.
> **TUYỆT ĐỐI KHÔNG** viết lại `ManagedBackgroundService` trong project nghiệp vụ — đã có sẵn trong `Infrastructure`.

---

## Checklist trước khi bắt đầu

1. [ ] Xác định project tác động → đọc `cau-truc-*.md` tương ứng
2. [ ] Xác định loại background: Queue Processor / Scheduled Job / Connection Manager / Monitor
3. [ ] Xác định subfolder đặt file (theo nhóm chức năng)
4. [ ] Hỏi xác nhận trước khi tạo file mới

---

## ManagedBackgroundService — Base Class

**Namespace:** `Infrastructure.Background.Base`

### Tính năng có sẵn trong base class

| Tính năng | Cách dùng |
|-----------|----------|
| Heartbeat tự động | `HeartbeatIntervalMs` (default 30s) — override để chỉnh |
| Pause/Resume | `IsPaused()` — kiểm tra trước mỗi chu kỳ xử lý |
| Command handling | Tự xử lý lệnh Start/Stop/Restart từ Admin |
| Error tracking | Gọi `await UpdateErrorAsync(ex)` khi có lỗi |
| Metrics | `ProcessedCount++`, `ErrorCount++` |
| Node identity | `NodeId` — auto-generated qua `PublicIpNodeIdentifier` |
| State persistence | MongoDB via `BackgroundServiceStateRepository` |
| Logging đồng bộ | `Logger` (protected) — sẵn sàng dùng |
| Service scope | `ServiceProvider` (protected) — dùng để `CreateScope()` |

### Properties override (tuỳ chọn)

```csharp
protected override int HeartbeatIntervalMs => 30_000;    // Heartbeat mỗi 30s (default)
protected override int CommandCheckIntervalMs => 5_000;  // Check command mỗi 5s (default)
protected override string SourceProject => "InvoiceApi"; // Hiển thị trong Admin
protected override string ServiceDescription => "...";   // Mô tả ngắn
protected override string OperationSummary => "...";     // Tóm tắt nghiệp vụ
```

---

## Template chuẩn — Queue Processor (phổ biến nhất)

```csharp
using {Project}.Background.Base;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace {Project}.Background.{Nhom};

/// <summary>
/// Background Service xử lý {mô tả ngắn nghiệp vụ}
/// </summary>
public class {ServiceName}Background : ManagedBackgroundService
{
    private {ServiceName}Background(
        IServiceProvider serviceProvider,
        ILogger<{ServiceName}Background> logger,
        string nodeId)
        : base(serviceProvider, logger, "{ServiceName}", nodeId) { }

    /// <summary>
    /// Static factory method — BẮT BUỘC dùng pattern này để generate NodeId async
    /// </summary>
    public static async Task<{ServiceName}Background> CreateAsync(
        IServiceProvider serviceProvider,
        ILogger<{ServiceName}Background> logger)
    {
        var nodeId = await GenerateNodeIdAsync("{ServiceName}");
        return new {ServiceName}Background(serviceProvider, logger, nodeId);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        Logger.LogInformation("[{ServiceName}] Service started on node {NodeId}", NodeId);

        // Startup delay: chờ app khởi động hoàn toàn
        await Task.Delay(5_000, stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                // ✅ BẮT BUỘC: kiểm tra pause flag đầu mỗi vòng
                if (IsPaused())
                {
                    await Task.Delay(1_000, stoppingToken);
                    continue;
                }

                using var scope = ServiceProvider.CreateScope();
                var repo = scope.ServiceProvider.GetRequiredService<{Repository}>();

                // --- Logic nghiệp vụ ---
                var item = await repo.AcquireNextAsync(NodeId);
                if (item == null)
                {
                    await Task.Delay(1_000, stoppingToken);
                    continue;
                }

                await ProcessItemAsync(item, scope, stoppingToken);
                ProcessedCount++;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                Logger.LogError(ex, "[{ServiceName}] Unexpected error in main loop");
                ErrorCount++;
                await UpdateErrorAsync(ex);
                await Task.Delay(5_000, stoppingToken); // back-off khi lỗi
            }
        }

        Logger.LogInformation("[{ServiceName}] Service stopped on node {NodeId}", NodeId);
    }

    private async Task ProcessItemAsync(/* params */)
    {
        // Logic xử lý từng item
    }
}
```

---

## Template — Scheduled Job (chạy theo giờ/ngày)

```csharp
public class {ServiceName}Background : ManagedBackgroundService
{
    // Override heartbeat khớp với chu kỳ nghiệp vụ
    protected override int HeartbeatIntervalMs => 3_600_000; // 1 giờ

    // ... constructor + CreateAsync như trên ...

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        Logger.LogInformation("[{ServiceName}] Service started on node {NodeId}", NodeId);

        // Tính delay đến thời điểm chạy đầu tiên (VD: 7:00 sáng)
        var now = DateTime.Now;
        var nextRun = now.Date.AddHours(7);
        if (now >= nextRun) nextRun = nextRun.AddDays(1);
        var initialDelay = nextRun - now;

        Logger.LogInformation("[{ServiceName}] Next run at {NextRun} (in {Delay:hh\\:mm\\:ss})", nextRun, initialDelay);
        await Task.Delay(initialDelay, stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (IsPaused()) { await Task.Delay(60_000, stoppingToken); continue; }

                Logger.LogInformation("[{ServiceName}] Starting scheduled cycle...");
                using var scope = ServiceProvider.CreateScope();
                // ... xử lý nghiệp vụ ...
                ProcessedCount++;

                // Chờ đến chu kỳ tiếp theo
                await Task.Delay(HeartbeatIntervalMs, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex)
            {
                Logger.LogError(ex, "[{ServiceName}] Error in scheduled cycle");
                ErrorCount++;
                await UpdateErrorAsync(ex);
                await Task.Delay(60_000, stoppingToken);
            }
        }
    }
}
```

---

## Template — Connection Manager (MQTT, WebSocket, ...)

```csharp
public class {ServiceName}Background : ManagedBackgroundService
{
    private readonly {ConnectionService} _connectionService;
    private readonly {Settings} _settings;

    // Constructor nhận thêm dependency (inject trực tiếp, không qua scope)
    private {ServiceName}Background(
        {ConnectionService} connectionService,
        IServiceProvider serviceProvider,
        ILogger<{ServiceName}Background> logger,
        string nodeId)
        : base(serviceProvider, logger, "{ServiceName}", nodeId)
    {
        _connectionService = connectionService;
    }

    public static async Task<{ServiceName}Background> CreateAsync(
        {ConnectionService} connectionService,
        IServiceProvider serviceProvider,
        ILogger<{ServiceName}Background> logger)
    {
        var nodeId = await GenerateNodeIdAsync("{ServiceName}");
        return new {ServiceName}Background(connectionService, serviceProvider, logger, nodeId);
    }

    // Override StartAsync nếu cần connect khi start
    public override async Task StartAsync(CancellationToken cancellationToken)
    {
        await _connectionService.ConnectAsync();
        await base.StartAsync(cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        Logger.LogInformation("[{ServiceName}] Service started on node {NodeId}", NodeId);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (IsPaused()) { await Task.Delay(1_000, stoppingToken); continue; }

                // Reconnect logic nếu mất kết nối
                if (!_connectionService.IsConnected)
                {
                    Logger.LogWarning("[{ServiceName}] Connection lost, reconnecting...");
                    await _connectionService.ReconnectAsync();
                }

                await Task.Delay(5_000, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex)
            {
                Logger.LogError(ex, "[{ServiceName}] Connection error");
                await UpdateErrorAsync(ex);
                await Task.Delay(10_000, stoppingToken);
            }
        }
    }
}
```

---

## Quy tắc quan trọng

### 1. Constructor luôn là private — dùng static factory
```csharp
// ✅ ĐÚNG
private MyBackground(...) : base(...) { }
public static async Task<MyBackground> CreateAsync(...) { }

// ❌ SAI — không dùng public constructor
public MyBackground(...) : base(...) { }
```

### 2. Luôn kiểm tra IsPaused() đầu mỗi vòng lặp
```csharp
// ✅ BẮT BUỘC
if (IsPaused()) { await Task.Delay(1_000, stoppingToken); continue; }
```

### 3. Luôn dùng CreateScope() để lấy scoped services
```csharp
// ✅ ĐÚNG
using var scope = ServiceProvider.CreateScope();
var repo = scope.ServiceProvider.GetRequiredService<MyRepository>();

// ❌ SAI — không inject trực tiếp scoped service vào constructor
```

### 4. Xử lý lỗi phải gọi UpdateErrorAsync
```csharp
catch (Exception ex)
{
    Logger.LogError(ex, "[MyBG] Error");
    ErrorCount++;
    await UpdateErrorAsync(ex);  // ✅ BẮT BUỘC để tracking
    await Task.Delay(5_000, stoppingToken);
}
```

### 5. Không throw exception ra ngoài ExecuteAsync
- Mọi exception phải được catch trong `ExecuteAsync`
- Log + UpdateErrorAsync + back-off delay

### 6. Startup delay bắt buộc
```csharp
// Luôn có startup delay để chờ app khởi động xong
await Task.Delay(5_000, stoppingToken);   // Queue processor: 3–5s
await Task.Delay(30_000, stoppingToken);  // Detector/Monitor: 30s
```

### 7. Đặt tên service nhất quán
- Class name: `{Chức năng}Background` (VD: `AutoSignBackground`, `EmailBackgroundWorker`)
- ServiceName trong constructor: không có khoảng trắng, dùng PascalCase (VD: `"AutoSignBackground"`)
- Prefix log: `[TênNgắn]` (VD: `[AutoSign]`, `[EmailBG]`)

---

## Đăng ký DI trong Program.cs / Extension

### Cách đăng ký với async factory (BẮT BUỘC cho ManagedBackgroundService)
```csharp
// ✅ ĐÚNG — AddHostedService với async factory
builder.Services.AddSingleton<IHostedService>(sp =>
{
    var logger = sp.GetRequiredService<ILogger<MyBackground>>();
    return MyBackground.CreateAsync(sp, logger).GetAwaiter().GetResult();
});

// Hoặc dùng helper extension nếu project đã có sẵn
services.AddManagedBackground<MyBackground>((sp, logger) =>
    MyBackground.CreateAsync(sp, logger));
```

### Nếu constructor nhận thêm dependencies (Connection Manager)
```csharp
builder.Services.AddSingleton<IHostedService>(sp =>
{
    var connectionSvc = sp.GetRequiredService<MyConnectionService>();
    var logger = sp.GetRequiredService<ILogger<MyBackground>>();
    return MyBackground.CreateAsync(connectionSvc, sp, logger).GetAwaiter().GetResult();
});
```

---

## Cấu trúc thư mục theo loại

### Đơn giản (1 file)
```
Background/
└── {Nhom}/
    └── {ServiceName}Background.cs
```

### Phức tạp (có sub-components)
```
Background/
└── Alert/
    ├── DetectAlertBackgroundService.cs
    ├── SendAlertBackgroundService.cs
    ├── Detectors/
    │   ├── IAlertDetector.cs     ← Interface (Strategy Pattern)
    │   ├── CpuDetector.cs
    │   └── ...
    ├── Models/
    │   └── AlertDetectResult.cs
    └── Services/
        └── TelegramAlertService.cs
```

### MQTT / Event-Driven
```
Background/
└── MqttService/
    ├── MqttConnectionBackground.cs      ← Quản lý kết nối
    ├── MqttMessageProcessorBackground.cs ← Xử lý message
    ├── Handlers/
    │   ├── IMqttActionHandler.cs
    │   └── {Action}ActionHandler.cs
    └── Services/
        ├── IMqttConfigLoader.cs
        └── MqttMessageQueueService.cs
```

---

## Distributed Lock Pattern (cho Queue Processor multi-node)

Khi nhiều node chạy song song, phải dùng atomic lock tại Repository:
```csharp
// Repository: FindOneAndUpdate atomic
var item = await repo.AcquireNextAsync(NodeId, timeoutMinutes: 5);
// - Tìm record chưa lock (status = Pending)
// - Set ProcessingNodeId = NodeId, ProcessingAt = now
// - Trả về record đã lock, hoặc null nếu không có

// Sau khi xử lý:
await repo.MarkSuccessAsync(item.Id);
// hoặc
await repo.MarkFailedAsync(item.Id, errorMessage);

// Cleanup expired locks định kỳ (mỗi 5 phút):
await repo.ReleaseExpiredLocksAsync(timeoutMinutes: 5);
```

---

## Quy tắc Build & Verify sau khi sửa code

> **Ưu tiên `dotnet build` (skill `build-dotnet`) để kiểm tra — KHÔNG kill process đang chạy.**

- Khi sửa file trong `Infrastructure` → bắt buộc rebuild project API tương ứng vì `dotnet watch` không hot-reload dependency project
- Khi sửa file trong project nghiệp vụ → `dotnet watch` sẽ tự reload

---

## Anti-patterns cần tránh

| Anti-pattern | Vấn đề | Cách đúng |
|-------------|--------|-----------|
| `public MyBG(...) : base(...)` | Không generate async NodeId | Dùng `private` ctor + `static async CreateAsync` |
| Inject scoped service vào constructor | Lifetime mismatch, memory leak | Dùng `CreateScope()` trong `ExecuteAsync` |
| `throw` trong `ExecuteAsync` | Crash toàn service | Catch + log + UpdateErrorAsync + back-off |
| Bỏ qua `IsPaused()` check | Admin không thể pause service | Check đầu mỗi vòng lặp |
| Kế thừa `BackgroundService` trực tiếp | Mất heartbeat, monitoring, command handling | Kế thừa `ManagedBackgroundService` |
| Viết lại `ManagedBackgroundService` trong project nghiệp vụ | Duplicate code | Dùng class trong `Infrastructure` |
| Đặt BaseDoc hoặc Document logic trong Background | Sai tầng | Logic dữ liệu thuộc Repository/Service |
