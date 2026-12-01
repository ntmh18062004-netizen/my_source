---
name: authenticate-jwt
description: "Quy hoạch xác thực JWT và middleware trong Sasuco. Dùng khi: thêm middleware mới, đăng ký xác thực, kiểm tra JWT, thêm attribute phân quyền, chuẩn hóa auth pipeline, tích hợp InternalApiOnly."
---

# Xác thực JWT & Middleware Pipeline

## Khi nào dùng
- Thêm middleware xác thực/phân quyền vào project mới
- Thêm attribute `[JwtAuthorize]`, `[RequireAdmin]`, `[InternalApiOnly]` vào controller
- Chuẩn hóa thứ tự middleware trong `Program.cs`
- Debug vấn đề JWT không hợp lệ hoặc lỗi 401/403

---

## 1. Thứ tự Middleware Pipeline (bắt buộc)

```csharp
// Program.cs — KHÔNG được đảo thứ tự
builder.Services.AddRequestTracing(builder.Configuration, projectName: "InvoiceApi");
builder.Services.AddJwtAuth(builder.Configuration);   // DI từ Infrastructure

app.UseRequestTracing();       // 1. Trace log — trước tất cả (từ Infrastructure)
app.UseRouting();              // 2. Routing
app.UseJwtAuthentication();    // 3. Parse + validate JWT (từ Infrastructure)
app.UseAuthorization();        // 4. Authorization
app.MapControllers();          // 5. Controllers
```

---

## 2. Middleware từ Infrastructure (bản sao trong từng service, không viết lại)

### RequestTracingMiddleware — Trace log
- Đăng ký: `AddRequestTracing(config, projectName: "TênProject")` + `UseRequestTracing()`
- `projectName` fix cứng cho từng project (VD: `"InvoiceApi"`, `"AdminApi"`)
- `NodeHostname` tự lấy qua `Environment.MachineName` — không cần thêm env var compose
- Override `ExtractUserInfo()` nếu JWT có cấu trúc claim khác chuẩn (VD: InvoiceGate)
- Chi tiết: `Docs/TailieuGoc/CenterLogApi/giai-phap-trace-log.md`

### JwtAuthenticationMiddleware — Xác thực token
- Đăng ký: `AddJwtAuth(config)` + `UseJwtAuthentication()`
- Parse `Authorization: Bearer <token>`, validate signature/expiry/issuer/audience
- Token **invalid** → STOP pipeline, trả 401 ngay
- Token **vắng mặt** → cho qua (endpoint public tự bảo vệ bằng `[JwtAuthorize]`)
- Populate `HttpContext.Items`: `UserId`, `DomainId`, `Username`, `FullName`, `AppType`, `AdminLevel`

**appsettings.json:**
```json
{
  "JwtSettings": {
    "SecretKey": "...",
    "Issuer": "JdiTax",
    "Audience": "JdiTaxClients",
    "AccessTokenExpirationMinutes": 60
  }
}
```

### JwtAuthorizeAttribute — Kiểm tra đăng nhập + AppType
```csharp
[JwtAuthorize]                         // Đăng nhập + kiểm tra AppType theo URL
[JwtAuthorize(validateAppType: false)] // Chỉ kiểm tra đăng nhập
```

**Quy tắc AppType theo URL:**
| URL | AppType yêu cầu |
|---|---|
| `/api/admin/...` | `AppType.Admin` — chỉ dùng trong AdminApi |
| `/api/partner/...` | `AppType.Partner` — chỉ dùng trong InvoiceApi.Partners, InvoiceGate |
| Mọi URL khác | `AppType.Business` |

### RequireAdminAttribute — Yêu cầu Admin
```csharp
[RequireAdmin]                     // Bất kỳ Admin
[RequireAdmin(AdminLevel.System)]  // Chỉ System Admin
```
> ⚠️ Đang **tạm tắt**. Không dùng cho logic thực tế cho đến khi được bật lại.

### InternalApiOnlyAttribute — API nội bộ (service-to-service)
```csharp
[InternalApiOnly]  // Kiểm tra header X-Internal-Api-Key
```
- Chỉ cho phép gọi từ service nội bộ, chặn request từ ngoài
- Cấu hình: `appsettings["InternalApi:ApiKey"]`
- Chỉ dùng trên endpoint `/api/internal/...`

---

## 3. Checklist thêm auth vào project mới

- [ ] Đăng ký `AddRequestTracing()` + `AddJwtAuth()` trong DI
- [ ] Đăng ký `UseRequestTracing()` + `UseJwtAuthentication()` đúng thứ tự
- [ ] Thêm `JwtSettings` vào `appsettings.json`
- [ ] Đặt `[JwtAuthorize]` trên controller/action cần bảo vệ
- [ ] **Không** copy `JwtAuthenticationMiddleware` vào project — dùng từ Infrastructure

| Tình huống | Hành động |
|---|---|
| JWT chuẩn (claim UserId, DomainId, AppType) | Dùng thẳng từ Infrastructure, không override |
| JWT đặc thù (partner token, agent token) | Kế thừa và override `ExtractUserInfo()` |
| Endpoint không cần JWT | Không đặt `[JwtAuthorize]` |
| Endpoint service-to-service | Dùng `[InternalApiOnly]` |

---

## 4. Lấy thông tin User

```csharp
// Trong Controller — qua BaseController
var userId   = GetUserId();
var domainId = GetDomainId();

// Truyền xuống Service qua tham số — Service KHÔNG inject IHttpContextAccessor
public async Task<ApiResponse<T>> DoSomethingAsync(string domainId, RequestDto request)
```

---

## 5. Ngoại lệ — InvoiceGate
- JWT là partner token (khác cấu trúc user JWT)
- Override `ExtractUserInfo()` để parse `partnerId` thay `userId`
- Không dùng `PortalType` (⛔ DEPRECATED theo ADR-004) — dùng `AppType`
- Tham khảo: `InvoiceGate/Docs/cau-truc-invoicegate.md`
