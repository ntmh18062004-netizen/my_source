---
name: skill-kiem-soat-http-request-log
description: "Quy chuẩn kiểm soát HTTP Request Log qua TraceActionRequestLib + ClickHouse. Dùng khi: thêm service mới vào hệ thống tracing, tích hợp TraceActionRequestLib, kiểm tra tuân thủ middleware tracing, cấu hình RequestTracing, migrate từ mô hình AdminApi relay cũ sang Lib, kiểm tra pipeline giám sát HTTP."
---

# Quy chuẩn kiểm soát HTTP Request Log (TraceActionRequestLib — Ghi thẳng ClickHouse)

> Skill này rút gọn từ tài liệu [08-kiem-soat-http-request-log.md](../../Kien-truc-he-thong/08-kiem-soat-http-request-log.md). Tham khảo tài liệu gốc để có giải thích chi tiết và ví dụ đầy đủ.
>
> **🎯 Từ 29/07/2026:** Mọi service dùng chung **NuGet `TraceActionRequestLib` v1.1.1**. Không còn code thủ công, không còn AdminApi relay.

---

## 1. Nguyên tắc cốt lõi

| # | Nguyên tắc | Mô tả |
|---|-----------|-------|
| **Dùng chung Lib** | Mọi service dùng **NuGet `TraceActionRequestLib`** — Middleware, Channel, Worker, Repository đều có sẵn trong Lib. Không code lại. |
| **Ghi thẳng ClickHouse** | Mỗi service tự ghi trace vào ClickHouse cluster (database `sasuco_logs`) — không qua trung gian. |
| **Fire-and-forget** | Trace log là dữ liệu phụ trợ — không được làm gián đoạn nghiệp vụ chính. |
| **ClickHouse-only** | ClickHouse là storage DUY NHẤT cho trace data. Đã bỏ MongoDB. |
| **TTL tự động** | Mọi bảng ClickHouse trace đều có TTL clause — không cần cron job dọn dẹp. |
| **Middleware ĐẦU TIÊN** | `UseTraceActionRequest()` phải đặt trước Authentication trong pipeline. |

---

## 2. Phân vai Service

| Service | Vai trò | Tích hợp | Storage |
|---------|---------|----------|---------|
| **Tất cả service** | 📤📥 Capture + Ghi | Cài Lib + 3 dòng code | Ghi ClickHouse cluster chung (`sasuco_logs`) |
| **AdminApi** | 📤📥 + 📊 Hiển thị | Cài Lib + MonitorController | Đọc ClickHouse hiển thị dashboard |
| Health check endpoints | ❌ Bỏ qua | — | `/health`, `/metrics`, `/favicon.ico` |

> **Không còn phân biệt AdminApi vs Service khác về tracing.** Tất cả service đều bình đẳng — tự ghi thẳng ClickHouse qua Lib.

---

## 3. Cách tích hợp — 3 bước (ÁP DỤNG CHO MỌI SERVICE)

### Bước 1: Cài NuGet package

```powershell
dotnet add package TraceActionRequestLib --version 1.1.1
```

### Bước 2: Cấu hình `appsettings.json`

```json
{
  "TraceActionRequest": {
    "Project": "InvoiceApi",
    "ClickHouseConnectionString": "Host=clickhouse-node;Port=9000;Database=sasuco_logs;User=trace_writer;Password=***;Compress=True;",
    "SlowRequestThresholdMs": 3000,
    "BackgroundSlowThresholdMs": 5000
  }
}
```

| Key | Bắt buộc | Mặc định | Mô tả |
|-----|----------|----------|-------|
| `Project` | ✅ | — | Tên service hiển thị trong ClickHouse |
| `ClickHouseConnectionString` | ✅ | — | Native protocol (port 9000) |
| `SlowRequestThresholdMs` | ❌ | `3000` | Ngưỡng request HTTP chậm (ms) |
| `BatchSize` | ❌ | `200` | Số item tối đa / batch |
| `FlushIntervalMs` | ❌ | `3000` | Chu kỳ flush (ms) |
| `IgnoredPaths` | ❌ | `["/health","/swagger","/favicon.ico"]` | Path bỏ qua |

### Bước 3: Đăng ký DI trong `Program.cs`

```csharp
using TraceActionRequestLib.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Đăng ký tất cả services: Channel, Worker, Repositories, BackgroundTraceService
builder.Services.AddTraceActionRequest(builder.Configuration);

var app = builder.Build();

// ⚠️ PHẢI đặt TRƯỚC Authentication
app.UseTraceActionRequest();

app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
```

> **Chỉ 3 dòng code là đủ.** Toàn bộ Middleware, Channel, Worker, ClickHouse schema init đều do Lib xử lý.

### 3.1 Tích hợp cho tiến trình nền (BackgroundService)

Inject `BackgroundTraceService` từ DI:

```csharp
public class EmailWorker : BackgroundService
{
    private readonly BackgroundTraceService _bgTrace;

    public EmailWorker(BackgroundTraceService bgTrace)
    {
        _bgTrace = bgTrace;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var sw = Stopwatch.StartNew();
            string error = null;
            try
            {
                await DoWorkAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                error = ex.Message;
                _bgTrace.TraceException("EmailWorker", nodeId, "AdminApi", ex, "ExecuteAsync");
            }
            finally
            {
                _bgTrace.TraceIteration("EmailWorker", nodeId, "AdminApi",
                    sw.ElapsedMilliseconds, error, "ExecuteAsync");
            }
        }
    }
}
```

---

## 4. Cấu hình Channel (trong Lib)

| Service | Capacity | Lý do |
|---------|----------|-------|
| **AdminApi** | 5000 | Nhận trace từ chính nó + nhiều request admin |
| **Domain API** | 2000 | Mặc định của Lib — đủ cho hầu hết service |

> Lib tự động chọn capacity dựa trên `Project` name: nếu `Project = "AdminApi"` → 5000, ngược lại → 2000.

---

## 5. Phân loại TraceType (trong Lib)

| Điều kiện | TraceType | Ghi History | Ghi Logs |
|-----------|-----------|-------------|----------|
| Status < 400, Duration < `SlowRequestThresholdMs` | **Normal** | Có | Không |
| Status >= 400, không exception | **Error** | Có | Có |
| Có unhandled exception | **Exception** | Có | Có |
| Duration >= ngưỡng | **Slow** | Có | Có |
| Status >= 400 + Duration >= ngưỡng | **ErrorSlow** | Có | Có |
| Exception + Duration >= ngưỡng | **ExceptionSlow** | Có | Có |

---

## 6. ClickHouse Data Model

> **Database:** `sasuco_logs` — dùng chung. Lib tự động tạo bảng khi service start.

### 6.1 Bốn bảng

| Bảng | Engine | Mục đích | TTL |
|------|--------|---------|-----|
| `request_trace_history` | MergeTree | MỌI request (metadata + parameters + payload) | 30d |
| `request_trace_slow_exception` | MergeTree | Chi tiết lỗi/chậm/exception | 180d |
| `request_trace_issues` | ReplacingMergeTree(`_version`) | Gom lỗi theo fingerprint | Không TTL |
| `request_trace_stats` | AggregatingMergeTree | Thống kê tự động từ MV | 1y |

### 6.2 View FINAL bắt buộc

```sql
CREATE VIEW sasuco_logs.request_trace_issues_final AS
SELECT * FROM sasuco_logs.request_trace_issues FINAL;
```

> **Luôn SELECT từ View FINAL** khi query issues.

### 6.3 Materialized View stats

Stats TỰ ĐỘNG qua MV từ `request_trace_history` — KHÔNG code C# insert.

---

## 7. ErrorFingerprint — SHA256 (trong Lib)

```csharp
// ĐÚNG
fingerprint = ComputeSha256(exception.Message).Substring(0, 8);

// SAI
fingerprint = ComputeMD5(exception.Message);  // ← MD5 đã bị loại bỏ
```

---

## 8. AdminApi — MonitorController

AdminApi cung cấp API đọc dữ liệu cho Admin Dashboard:

| Method | Path | Mô tả |
|--------|------|-------|
| `GET` | `/api/admin/monitor/dashboard` | Tổng quan |
| `GET` | `/api/admin/monitor/issues` | Danh sách issues |
| `GET` | `/api/admin/monitor/issues/{fingerprint}` | Chi tiết issue |
| `PATCH` | `/api/admin/monitor/issues/{fingerprint}/status` | Cập nhật status |
| `GET` | `/api/admin/monitor/logs` | Danh sách log |
| `GET` | `/api/admin/monitor/logs/export` | Export CSV/JSON |
| `GET` | `/api/admin/monitor/stats` | Thống kê từ MV |
| `GET` | `/api/admin/monitor/history` | Lịch sử MỌI request |

> Authorization: `[JwtAuthorize]` + `[RequireAdmin]`.

---

## 9. Quy định về code cũ — ĐÃ XÓA

> **Từ 29/07/2026**, các thành phần sau **KHÔNG ĐƯỢC tồn tại** trong codebase:

| Thành phần cũ | Trạng thái |
|--------------|-----------|
| `RequestTracingMiddleware.cs` (code thủ công) | ❌ Đã thay bằng Lib |
| `RequestTracingChannel.cs` (code thủ công) | ❌ Đã thay bằng Lib |
| `RemoteTracingWorker.cs` | ❌ Đã xóa |
| `RequestTracingWorker.cs` (code thủ công) | ❌ Đã thay bằng Lib |
| `TracingExtensions.cs` | ❌ Đã thay bằng `AddTraceActionRequest()` |
| HttpClient `AdminApiInternal` | ❌ Đã xóa |
| `POST /api/internal/tracing/submit` | ❌ Đã xóa |
| MongoDB tracing collections | ❌ Đã xóa |

---

## 10. Script kiểm tra tự động

```bash
node .claude/skills/skill-kiem-soat-http-request-log/scripts/check-kiem-soat-http-request-log.mjs \
    --servicePath sasuco-invoice
```

Script kiểm tra tuân thủ quy định trên. Xem chi tiết tại `scripts/check-kiem-soat-http-request-log.mjs`.

---

## 11. Migration từ mô hình cũ

| Bước | Thao tác |
|------|---------|
| 1 | Cài NuGet `TraceActionRequestLib` v1.1.1 |
| 2 | Thêm config `TraceActionRequest` vào `appsettings.json` |
| 3 | Thêm `builder.Services.AddTraceActionRequest(builder.Configuration)` |
| 4 | Thay `app.UseRequestTracing()` → `app.UseTraceActionRequest()` |
| 5 | **Xóa** code cũ: Middleware, Channel, Worker, Extensions, HttpClient AdminApiInternal |
| 6 | **Xóa** MongoDB tracing collections |
| 7 | Build & test — verify trace xuất hiện trong ClickHouse |

> **Rollback:** Revert code về commit trước. Lib và code cũ không xung đột.

---

> **Tài liệu gốc:** [08-kiem-soat-http-request-log.md](../../Kien-truc-he-thong/08-kiem-soat-http-request-log.md) — cập nhật 29/07/2026
