---
name: quy-tac-call-http-internal
description: "Quy tắc tổng hợp dữ liệu nội bộ giữa các service Sasuco: service nào sở hữu nghiệp vụ thì chủ động tổng hợp dữ liệu. V2: FE gọi trực tiếp DomainService qua JWT+UserType, không relay qua AdminApi/PartnerApi. Internal HTTP chỉ dùng cho service-to-service (DomainService gọi SsoApi/AdminApi/PartnerApi để lấy dữ liệu bổ trợ). Dùng khi: thiết kế luồng dữ liệu cross-service, DomainService cần gọi service khác nội bộ, quyết định ai tổng hợp dữ liệu, cấu hình InternalApi:Clients."
---

# Quy tắc tổng hợp dữ liệu nội bộ (Internal Data Federation)

> **V2 — 31/07/2026:** Tài liệu này đã được cập nhật theo [09-Quy-chuan-giao-tiep-noi-bo-http_V2.md](../../Kien-truc-he-thong/09-Quy-chuan-giao-tiep-noi-bo-http_V2.md).
> **Thay đổi chính:** FE Admin/Partner gọi trực tiếp DomainService qua JWT+UserType — không còn relay qua AdminApi/PartnerApi.
> Internal HTTP (InternalApiKey) chỉ dùng cho service-to-service khi DomainService cần gọi service khác nội bộ để tổng hợp dữ liệu.

## Khi nào dùng

- Thiết kế luồng tổng hợp dữ liệu: DomainService cần ghép dữ liệu từ nhiều service trước khi trả về
- DomainService cần gọi SsoApi/AdminApi/PartnerApi nội bộ để lấy dữ liệu bổ trợ
- Quyết định service nào chịu trách nhiệm tổng hợp dữ liệu (ai gọi ai)
- Cấu hình `InternalApi:Clients` cho HTTP service-to-service
- Review code IntegrationService: đúng chuẩn gọi HTTP internal, log, error handling

> **Phân biệt với "đồng bộ dữ liệu":** Skill này nói về **tổng hợp dữ liệu online** (request-response đồng bộ HTTP) — Domain Service tự gọi service khác để ghép dữ liệu trước khi trả về. Khác với **đồng bộ dữ liệu nền** qua Kafka Events (xem [03-event-driven-communication](../../Kien-truc-he-thong/03-event-driven-communication.md)).
>
> **Phân biệt với "FE gọi DomainService":** FE Admin/Partner/Business gọi trực tiếp DomainService qua JWT+UserType — **không** dùng InternalApiKey. Xem [09-Quy-chuan-giao-tiep-noi-bo-http_V2.md](../../Kien-truc-he-thong/09-Quy-chuan-giao-tiep-noi-bo-http_V2.md). Internal HTTP (skill này) chỉ dùng cho **service gọi service** nội bộ.

---

## 1. Nguyên tắc cốt lõi

> **Hệ thống nào sở hữu nghiệp vụ, hệ thống đó phải chủ động tổng hợp dữ liệu.**

| # | Nguyên tắc | Giải thích |
|---|-----------|------------|
| **P1** | **Chủ sở hữu dữ liệu chịu trách nhiệm tổng hợp** | Domain Service sở hữu nghiệp vụ → Domain Service gọi sang service khác để lấy dữ liệu bổ trợ → tự ghép → trả kết quả hoàn chỉnh |
| **P2** | **FE gọi trực tiếp DomainService (V2)** | FE Admin/Partner/Business gọi thẳng DomainService qua JWT+UserType. Không relay qua AdminApi/PartnerApi. Xem [09-V2](../../Kien-truc-he-thong/09-Quy-chuan-giao-tiep-noi-bo-http_V2.md). |
| **P3** | **Internal HTTP chỉ dùng service-to-service** | InternalApiKey + InternalAuthHandler chỉ dùng khi **DomainService gọi service khác nội bộ** (vd: InvoiceApi gọi SsoApi lấy thông tin người dùng). KHÔNG dùng cho FE→Domain. |
| **P4** | **Mỗi DomainService có 3 vùng Controller (V2)** | `Controllers/Business/` (JWT), `Controllers/Admin/` ([RequireAdmin]), `Controllers/Partner/` ([RequirePartner]). Cả 3 đều phục vụ FE trực tiếp, không cần InternalApiOnly. |

---

## 2. Mô hình tổng hợp dữ liệu

### 2.1 Ai tổng hợp dữ liệu?

```mermaid
flowchart TB
    subgraph "❌ SAI — DomainService tự gọi nhiều nguồn rồi ghép sai chỗ"
        FE1[FE Admin] -->|"1. JWT /api/admin/dashboard"| DS1[InvoiceApi<br/>Controller/Admin/]
        DS1 -->|2. Gọi lấy hóa đơn| MONGO1[(MongoDB local)]
        DS1 -->|3. Gọi lấy người ký| SSO1[SsoApi]
        DS1 -->|4. Gọi lấy cấu hình| ADM1[AdminApi]
        DS1 -->|5. Tự ghép lung tung| MERGE1[InvoiceService tự merge<br/>không rõ trách nhiệm]
        MERGE1 -->|6. Trả| FE1
    end

    subgraph "✅ ĐÚNG — InvoiceApi chủ động tổng hợp có cấu trúc"
        FE2[FE Admin] -->|"1. JWT /api/admin/invoices/with-signers"| DS2[InvoiceApi<br/>Controllers/Admin/Invoices/]
        DS2 -->|2. Đọc local| MONGO2[(MongoDB local)]
        DS2 -->|3. Gọi SsoApi lấy signers| SSO2[SsoApi<br/>InternalApiKey]
        SSO2 -->|4. Trả signer info| DS2
        DS2 -->|5. Ghép Invoice+Signer<br/>trong AdminInvoiceService| MERGE2[InvoiceApi tự merge]
        MERGE2 -->|6. Trả ApiResponse hoàn chỉnh| FE2
    end
```

> **Khác biệt chính với V1:** FE gọi trực tiếp DomainService (bước 1) — không qua AdminApi. DomainService tự gọi service khác nội bộ (bước 3-4) qua InternalApiKey.

### 2.2 Ví dụ cụ thể

**Yêu cầu:** Admin FE muốn hiển thị danh sách hóa đơn kèm thông tin người ký.

**Dữ liệu cần:**
- Danh sách hóa đơn → thuộc **InvoiceApi** (chủ sở hữu nghiệp vụ hóa đơn)
- Thông tin người ký (họ tên, chức danh) → thuộc **SsoApi** (quản lý tài khoản)

#### ❌ Cách làm SAI

```
FE Admin gọi InvoiceApi
  → InvoiceApi trả danh sách hóa đơn (chỉ có SignerId)
  → FE Admin phải gọi thêm SsoApi để lấy tên người ký
  → FE Admin tự ghép 2 nguồn dữ liệu
  → Hiển thị
```

**Vấn đề:**
- FE Admin không nên biết logic ghép dữ liệu — tăng complexity phía FE
- Tăng số lượng HTTP call: FE gọi N+1 lần (1 lần lấy hóa đơn + N lần lấy người ký)
- Lộ thông tin nội bộ (FE biết SsoApi endpoint)

#### ✅ Cách làm ĐÚNG

```
FE Admin gọi InvoiceApi: GET /api/admin/invoices/with-signers (JWT)
  → InvoiceApi gọi SsoApi lấy thông tin người ký (nội bộ, InternalApiKey)
  → InvoiceApi ghép thông tin người ký vào từng bản ghi hóa đơn
  → InvoiceApi trả kết quả hoàn chỉnh (DTO đã bao gồm SignerName, SignerTitle)
  → FE Admin hiển thị trực tiếp, không cần gọi thêm API nào
```

**Lợi ích:**
- InvoiceApi sở hữu nghiệp vụ hóa đơn → biết chính xác cách ghép
- FE Admin chỉ gọi 1 API — giảm network, giảm complexity
- Internal call (InvoiceApi→SsoApi) được bảo vệ bởi InternalApiKey, không lộ ra ngoài

---

## 3. Tổ chức DomainService theo V2 — 3 vùng Controller

> **V2:** Mỗi DomainService có 3 vùng Controller phục vụ trực tiếp 3 loại FE. Không còn relay qua AdminApi/PartnerApi.
> Chi tiết: [09-Quy-chuan-giao-tiep-noi-bo-http_V2.md](../../Kien-truc-he-thong/09-Quy-chuan-giao-tiep-noi-bo-http_V2.md) Section 4.

### 3.1 Cấu trúc 3 vùng

| Vùng | Thư mục | Route prefix | Attribute | Người gọi |
|------|---------|-------------|-----------|-----------|
| **Business** | `Controllers/Business/` | `/api/{resource}` | `[RequireBusiness]` | FE khách hàng |
| **Admin** | `Controllers/Admin/` | `/api/admin/{resource}` | `[RequireAdmin]` | FE Admin Portal |
| **Partner** | `Controllers/Partner/` | `/api/partner/{resource}` | `[RequirePartner]` | FE Partner Portal |

> **Không còn `Controllers/Internal/`** cho luồng FE→Domain. Internal controller (nếu có) chỉ dùng cho các endpoint service-to-service thuần túy (không liên quan FE).

### 3.2 Khi nào DomainService gọi internal HTTP?

DomainService gọi service khác qua InternalApiKey **chỉ trong các trường hợp**:

| Tình huống | DomainService gọi ai? | Mục đích |
|-----------|----------------------|----------|
| Cần thông tin người dùng (tên, email, chức danh) | **SsoApi** | Ghép thông tin người ký, người tạo vào DTO |
| Cần cấu hình tổ chức | **AdminApi** | Lấy license, feature flag, giới hạn |
| Cần thông tin đối tác | **PartnerApi** | Lấy partner name, pricing tier |
| Cần validate token / quyền | **SsoApi** | Kiểm tra token hợp lệ, quyền truy cập |

> **Nguyên tắc:** DomainService nhận JWT từ FE → parse UserType/DomainId → nếu cần thêm dữ liệu từ service khác → gọi internal HTTP qua `IntegrationService` → tự ghép → trả về FE.

### 3.3 Ví dụ Controller V2 trong DomainService

```csharp
/// <summary>
/// Dashboard quản trị — FE Admin Portal gọi trực tiếp endpoint này qua JWT.
/// </summary>
[ApiController]
[Route("api/admin/invoices")]
[RequireAdmin]                                          // ← Bắt buộc
public class AdminInvoiceController : BaseController
{
    private readonly IAdminInvoiceService _service;

    public AdminInvoiceController(IAdminInvoiceService service, ILogger<AdminInvoiceController> logger)
        : base(logger)
    {
        _service = service;
    }

    /// <summary>
    /// Lấy danh sách hóa đơn kèm thông tin người ký (từ SsoApi).
    /// FE Admin Portal gọi trực tiếp — không qua AdminApi relay.
    /// </summary>
    [HttpGet("with-signers")]
    public async Task<IActionResult> GetInvoicesWithSigners([FromQuery] InvoiceQuery query)
    {
        // Service tự gọi SsoApi nội bộ để lấy thông tin người ký
        var result = await _service.GetInvoicesWithSignersAsync(CurrentDomainId, query);
        return OkResult(result);
    }
}
```

> **Khác biệt với V1:** Controller không có `[InternalApiOnly]` — thay vào đó là `[RequireAdmin]`. FE gọi trực tiếp, không qua AdminApi.

### 3.4 AdminApi/PartnerApi trong V2 — chỉ còn chức năng gốc

AdminApi/PartnerApi **không còn relay** dữ liệu từ Domain Service. Chúng chỉ phục vụ các chức năng thuộc sở hữu của chính mình:

| Service | Chức năng còn lại trong V2 |
|---------|--------------------------|
| **AdminApi** | Quản lý tổ chức (organization), cấu hình nền tảng, license, feature flag, danh mục dùng chung toàn nền tảng |
| **PartnerApi** | Quản lý đối tác (partner profile), chính sách giá dùng chung, portal đối tác |

> **AdminApi/PartnerApi vẫn có thể gọi DomainService nội bộ** nếu cần (vd: AdminApi kiểm tra trạng thái hóa đơn) — nhưng đây là **internal call service-to-service**, không phải relay FE.

---

## 4. Luồng tổng hợp dữ liệu chuẩn (V2)

### 4.1 Sơ đồ tổng quát

```
FE Request (JWT + UserType)
    │
    ▼
DomainService Controller (Business/Admin/Partner)
    │
    ├── [RequireAdmin] / [RequirePartner] / [RequireBusiness] — kiểm tra UserType
    │
    ▼
DomainService (chủ sở hữu nghiệp vụ)
    │
    ├── Dữ liệu local → Repository (MongoDB)
    │
    └── Dữ liệu cần từ service khác → IntegrationService (HTTP internal)
        │
        ▼
    Service khác (SsoApi, AdminApi, PartnerApi)
        │
        └── Trả dữ liệu bổ trợ (qua InternalApiKey)
    │
    ▼
DomainService tự ghép dữ liệu → DTO hoàn chỉnh
    │
    ▼
Trả ApiResponse<T> về FE
```

### 4.2 Phân biệt các loại endpoint trong DomainService

| Loại endpoint | Mô tả | Ví dụ | Cần gọi internal? |
|:-------------|-------|-------|:----------:|
| **Endpoint tự đủ** | DomainService chỉ cần dữ liệu local (MongoDB) | `GET /api/invoices/{id}` → đọc MongoDB | ❌ Không cần |
| **Endpoint cần tổng hợp** | DomainService cần ghép dữ liệu từ service khác | `GET /api/admin/invoices/with-signers` → gọi SsoApi | ✅ Gọi internal HTTP |
| **Endpoint relay (DEPRECATED)** | ~~AdminApi gọi DomainService rồi trả về FE~~ | Không còn dùng trong V2 | ❌ Không dùng nữa |

> **Quy tắc:** Endpoint tự đủ → xử lý local. Endpoint cần tổng hợp → gọi internal HTTP qua `IntegrationService`.

### 4.3 Quy trình thiết kế (V2)

Khi có yêu cầu dữ liệu mới từ FE Admin/Partner/Business:

| Bước | Hành động | Người thực hiện |
|:----:|-----------|----------------|
| 1 | Xác định dữ liệu thuộc domain nào | BE Agent |
| 2 | Xác định các nguồn dữ liệu cần tổng hợp | BE Agent |
| 3 | **DomainService** tạo endpoint trong đúng vùng: `Controllers/Admin/`, `Controllers/Partner/`, hoặc `Controllers/Business/` | DomainService |
| 4 | **DomainService** tạo Service trong đúng thư mục: `Services/Admin/{Nhom}/`, `Services/Partner/{Nhom}/`, hoặc `Services/Business/{Nhom}/` | DomainService |
| 5 | Nếu cần dữ liệu từ service khác → **DomainService** gọi internal HTTP qua `IntegrationService` + `InternalAuthHandler` | DomainService |
| 6 | DomainService tự ghép dữ liệu → trả DTO hoàn chỉnh | DomainService |
| 7 | FE gọi trực tiếp endpoint — không qua AdminApi/PartnerApi | FE |

> ⚠️ **Lưu ý:** Controller trong `Controllers/Admin/` dùng `[RequireAdmin]`, Controller trong `Controllers/Partner/` dùng `[RequirePartner]`, Controller trong `Controllers/Business/` dùng `[RequireBusiness]`. KHÔNG dùng `[InternalApiOnly]` cho các endpoint này.

### 4.4 Khi DomainService chưa có endpoint phù hợp

Nếu FE cần dữ liệu nhưng DomainService chưa có endpoint tương ứng:

- ❌ **SAI:** FE tự gọi nhiều API rồi ghép phía client
- ❌ **SAI:** AdminApi/PartnerApi tạo endpoint relay + tự tổng hợp
- ✅ **ĐÚNG:** DomainService tạo endpoint mới trong đúng vùng Controller → tự tổng hợp nếu cần → FE gọi trực tiếp

---

## 5. Cấu hình `InternalApi:Clients` — Chuẩn bắt buộc toàn nền tảng

> **Áp dụng cho TẤT CẢ các service** có gọi HTTP Internal đến service khác.
> Cấu trúc dưới đây là **bắt buộc**, không được thay đổi tên key.

### 5.1 Cấu trúc chuẩn

```json
"InternalApi": {
    "ApiKey": "<api-key-cua-service-minh>",
    "RateLimit": {
        "MaxRequestsPerMinute": 60,
        "MaxConcurrentRequests": 10
    },
    "Clients": [
        {
            "ProjectCode": "admin-api",
            "Note": "KHÔNG thay đổi ProjectCode — đây là hằng số định danh service AdminApi. Endpoint có thể thay đổi theo môi trường.",
            "Endpoint": "http://localhost:5900",
            "ApiKey": "<api-key-cua-service-dich>"
        },
        {
            "ProjectCode": "invoice-api",
            "Note": "KHÔNG thay đổi ProjectCode — đây là hằng số định danh service InvoiceApi. Endpoint có thể thay đổi theo môi trường.",
            "Endpoint": "http://localhost:7240",
            "ApiKey": "..."
        }
    ]
}
```

### 5.2 Quy tắc bắt buộc

| # | Quy tắc | Mô tả |
|---|---------|-------|
| **R1** | Dùng `ProjectCode` | **BẮT BUỘC** dùng `"ProjectCode"` — KHÔNG dùng `"Name"`, `"Id"`, `"Code"` hay bất kỳ tên nào khác |
| **R2** | Có `Note` giải thích | Mỗi client entry **phải** có `"Note"` với nội dung: *"KHÔNG thay đổi ProjectCode — đây là hằng số định danh service {TênService}. Endpoint có thể thay đổi theo môi trường."* |
| **R3** | `Endpoint` thay đổi theo môi trường | Development → `http://localhost:{port}` · Docker → `http://{service-name}` · Production → `http://{service-name}:{port}` |
| **R4** | `ApiKey` khớp service đích | `ApiKey` của client entry PHẢI bằng với `InternalApi:ApiKey` của service đích |
| **R5** | `ApiKey` production từ Docker secret | Trong `Program.cs`, production đọc `Clients:N:ApiKey` từ `/run/secrets/{service}_internal_api_key` — ghi đè giá trị trong `appsettings.json` |
| **R6** | Đọc config qua index | Code đọc client theo index: `builder.Configuration["InternalApi:Clients:0:Endpoint"]` — đảm bảo thứ tự client ổn định |

### 5.3 InternalAuthHandler & Program.cs (giải pháp chuẩn)

> **Dùng `InternalAuthHandler` (DelegatingHandler)** để tự động gắn toàn bộ headers cho mọi internal request — không gắn thủ công từng header.

**Bước 1: Tạo `InternalAuthHandler.cs`**

```csharp
public class InternalAuthHandler : DelegatingHandler
{
    private readonly IConfiguration _configuration;
    private readonly IHttpContextAccessor _httpContextAccessor;

    public InternalAuthHandler(IConfiguration configuration, IHttpContextAccessor httpContextAccessor)
    {
        _configuration = configuration;
        _httpContextAccessor = httpContextAccessor;
    }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        // H1: X-Internal-Api-Key
        request.Headers.Remove("X-Internal-Api-Key");
        request.Headers.Add("X-Internal-Api-Key", _configuration["InternalApi:ApiKey"] ?? "");

        // H2: X-Timestamp — BẮT BUỘC, chống replay ≤30s drift
        request.Headers.Remove("X-Timestamp");
        request.Headers.Add("X-Timestamp", DateTimeOffset.UtcNow.ToUnixTimeMilliseconds().ToString());

        // H3-H7: Service ID, Correlation, Domain, User, User-Agent
        var callerId = _configuration["ServiceInfo:Name"] ?? "UnknownService";
        request.Headers.Remove("X-Caller-Service-ID");
        request.Headers.Add("X-Caller-Service-ID", callerId);
        request.Headers.Remove("X-Correlation-Id");
        request.Headers.Add("X-Correlation-Id", Activity.Current?.Id ?? Guid.NewGuid().ToString());

        var userToken = _httpContextAccessor.HttpContext?.Items["UserToken"] as UserToken;
        request.Headers.Remove("X-Domain-Id");
        request.Headers.Add("X-Domain-Id", userToken?.DomainId ?? "");
        request.Headers.Remove("X-User-Id");
        request.Headers.Add("X-User-Id", userToken?.UserId ?? "");
        request.Headers.UserAgent.TryParseAdd($"SasucoInternal/1.0 ({callerId})");

        return await base.SendAsync(request, cancellationToken);
    }
}
```

> ✅ **AdminApi đã có sẵn** tại `AdminApi/Services/Integrations/InternalAuthHandler.cs` — copy sang service khác, sửa `ServiceInfo:Name`.

**Bước 2: Đăng ký trong `Program.cs`**

```csharp
builder.Services.AddHttpContextAccessor();
builder.Services.AddTransient<InternalAuthHandler>();

builder.Services.AddHttpClient("AdminApiInternal", client =>
{
    client.BaseAddress = new Uri(
        builder.Configuration["InternalApi:Clients:0:Endpoint"] ?? "http://sasuco-admin-api");
    client.Timeout = TimeSpan.FromSeconds(30);
})
.AddHttpMessageHandler<InternalAuthHandler>();  // ← Tự động gắn 7 headers
```

> ⚠️ Khi dùng `InternalAuthHandler`, **không** gắn `X-Internal-Api-Key` thủ công trong `DefaultRequestHeaders` — handler sẽ tự resolve ApiKey theo `InternalApi:ApiKey`.

### 5.4 Convention đặt tên `ProjectCode`

| Service | `ProjectCode` |
|---------|---------------|
| AdminApi | `admin-api` |
| SsoApi | `sso-api` |
| InvoiceApi | `invoice-api` |
| PartnerApi | `partner-api` |
| SyncMongoCHApi | `sync-mongoch-api` |
| BhxhApi | `bhxh-api` |
| CrmApi | `crm-api` |
| TaiSanApi | `taisan-api` |
| KiemThuApi | `kiemthu-api` |
| KetoanHKDApi | `ketoanhkd-api` |

### 5.5 Headers bắt buộc cho HTTP Internal Request

> Thiếu H1 hoặc H2 → **400 Bad Request**. Hai header này được `InternalApiOnlyAttribute` kiểm tra phía service đích.

| # | Header | Bắt buộc? | Mục đích | Cách tạo |
|---|--------|:---------:|----------|----------|
| **H1** | `X-Internal-Api-Key` | ✅ **BẮT BUỘC** | ApiKey service gọi, khớp `InternalApi:ApiKey` service đích | `InternalAuthHandler` tự gắn |
| **H2** | `X-Timestamp` | ✅ **BẮT BUỘC** | Unix timestamp ms, ≤30s drift (chống replay) | `InternalAuthHandler` tự gắn |
| **H3** | `X-Caller-Service-ID` | Khuyến nghị | Tên service gọi | `InternalAuthHandler` tự gắn |
| **H4** | `X-Correlation-Id` | Khuyến nghị | Trace ID xuyên suốt | `InternalAuthHandler` tự gắn |
| **H5** | `X-Domain-Id` | Theo nghiệp vụ | DomainId tổ chức (multi-tenant) | `InternalAuthHandler` tự gắn |
| **H6** | `X-User-Id` | Theo nghiệp vụ | UserId người thực hiện | `InternalAuthHandler` tự gắn |
| **H7** | `User-Agent` | Khuyến nghị | Định danh client | `InternalAuthHandler` tự gắn |

> Tất cả 7 headers đều được `InternalAuthHandler` tự động gắn (xem Section 5.3). Không cần gắn thủ công.

### 5.6 Quy định ghi log khi HTTP Internal thất bại

> **BẮT BUỘC** — Log đầy đủ để người khác fix được, không cần đoán mò.

#### 5.6.1 Nguyên tắc

```
❌ SAI: "[AdminIntegration] E38 HTTP error"
   → Thiếu: URL, status code, response body, header đã gửi

✅ ĐÚNG: 6 thành phần: Service gọi, Method, Endpoint, StatusCode (số),
   ResponseBody (đầy đủ), Headers (ApiKey đã mask), RequestBody (≤200 ký tự)
```

#### 5.6.2 Quy tắc cụ thể

| # | Quy tắc | Giải thích |
|---|---------|------------|
| **L1** | Đọc `response.Content` **trước** `EnsureSuccessStatusCode()` | `HttpRequestException` không chứa body — nếu throw trước, mất thông tin lỗi |
| **L2** | Log `StatusCode` dạng số | `400` không phải `BadRequest` |
| **L3** | Log `ResponseBody` đầy đủ | Body chứa `MessageCode` + message từ service đích |
| **L4** | Log tất cả header đã gửi | DomainId, Timestamp, ApiKey (mask), Caller-Service-ID |
| **L5** | **Mask ApiKey** — chỉ 4 ký tự cuối | `...XDP` — tuyệt đối không log full key |
| **L6** | Log RequestBody ≤200 ký tự | `JsonSerializer.Serialize(req).Truncate(200)` |
| **L7** | Phân biệt 3 loại lỗi | `TaskCanceledException` → timeout · `HttpRequestException` → HTTP error · `Exception` → unknown |

#### 5.6.3 Debug 400 Bad Request

Kiểm tra logs phía service đích với keyword `[InternalApiOnly] FAIL`:

| Log message | Nguyên nhân |
|-------------|-------------|
| `"Thiếu hoặc sai định dạng X-Timestamp"` | Thiếu H2 |
| `"X-Timestamp sai lệch quá 30s"` | Đồng hồ lệch hoặc timestamp sai đơn vị (cần ms) |
| `"X-Internal-Api-Key không hợp lệ"` | ApiKey sai hoặc thiếu H1 |
| `"InternalApi:ApiKey chưa được cấu hình"` | Service đích thiếu config |

#### 5.6.4 Code mẫu hoàn chỉnh

```csharp
public async Task<ApiResponse<TResponse>> CallInternalAsync<TRequest, TResponse>(
    TRequest request, string domainId, string endpoint)
{
    var client = _httpClientFactory.CreateClient("AdminApiInternal");
    var reqJson = JsonSerializer.Serialize(request);

    try
    {
        var httpRequest = new HttpRequestMessage(HttpMethod.Post, endpoint)
        {
            Content = JsonContent.Create(request)
        };
        httpRequest.Headers.Add("X-Domain-Id", domainId);

        var response = await client.SendAsync(httpRequest);

        if (!response.IsSuccessStatusCode)
        {
            var errorBody = await response.Content.ReadAsStringAsync();
            _logger.LogError(
                "[{Service}] POST {Endpoint} FAIL | StatusCode={StatusCode} | " +
                "ResponseBody={ResponseBody} | DomainId={DomainId} | " +
                "ApiKeyMask={ApiKeyMask} | ReqPreview={ReqPreview}",
                ServiceName, endpoint, (int)response.StatusCode, errorBody,
                domainId, MaskApiKey(_apiKey), reqJson.Truncate(200));

            return ErrorResponse<TResponse>(
                $"{(int)response.StatusCode}: {errorBody.Truncate(100)}",
                MessageCodes.SystemError);
        }

        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<ApiResponse<TResponse>>()
            ?? ErrorResponse<TResponse>("Empty response");
    }
    catch (TaskCanceledException ex)
    {
        _logger.LogError(ex,
            "[{Service}] POST {Endpoint} TIMEOUT | DomainId={DomainId}",
            ServiceName, endpoint, domainId);
        return ErrorResponse<TResponse>("Timeout", MessageCodes.SystemError);
    }
    catch (HttpRequestException ex)
    {
        _logger.LogError(ex,
            "[{Service}] POST {Endpoint} HTTP_ERROR | StatusCode={StatusCode} | DomainId={DomainId}",
            ServiceName, endpoint, (int?)ex.StatusCode, domainId);
        return ErrorResponse<TResponse>("Connection error", MessageCodes.SystemError);
    }
    catch (Exception ex)
    {
        _logger.LogError(ex,
            "[{Service}] POST {Endpoint} UNKNOWN_ERROR | DomainId={DomainId}",
            ServiceName, endpoint, domainId);
        return ErrorResponse<TResponse>("System error", MessageCodes.SystemError);
    }
}

private static string MaskApiKey(string? key)
    => string.IsNullOrEmpty(key) || key.Length <= 4 ? "***" : "..." + key[^4..];
```

### 5.7 Checklist review (config + headers + log)

- [ ] `ProjectCode` trong `Clients` đúng convention (Section 5.4)?
- [ ] `ApiKey` của client = `InternalApi:ApiKey` của service đích?
- [ ] Có `InternalAuthHandler` + đăng ký `.AddHttpMessageHandler<>()` trong `Program.cs`?
- [ ] Đọc `response.Content` trước `EnsureSuccessStatusCode()`?
- [ ] Log đủ: Service, Method, Endpoint, StatusCode, ResponseBody, Headers (ApiKey mask)?
- [ ] Phân biệt 3 loại lỗi: timeout / HTTP error / unknown?
- [ ] Có `MaskApiKey()` — không log full key?
- [ ] Có `Truncate(200)` cho body dài?

---

## 6. Ma trận trách nhiệm tổng hợp (V2)

| Tình huống | Ai tổng hợp? | Giải thích |
|-----------|:-----------:|------------|
| Admin FE cần danh sách hóa đơn + thông tin người ký | **InvoiceApi** | InvoiceApi gọi SsoApi nội bộ, ghép signer vào DTO |
| Admin FE cần thống kê hóa đơn theo kỳ | **InvoiceApi** | InvoiceApi tự tính toán từ dữ liệu local |
| Admin FE cần báo cáo tổng hợp tài chính | **KetoanApi** | KetoanApi gọi các service khác nếu cần, tự tổng hợp |
| Business FE cần thông tin KH + dịch vụ đang dùng | **InvoiceApi** (nếu KH thuộc Invoice) hoặc **CrmApi** (nếu KH thuộc CRM) | Domain sở hữu KH gọi SsoApi + tự ghép |
| DomainService cần cấu hình tổ chức | **AdminApi** (internal HTTP) | AdminApi trả cấu hình — DomainService tự ghép vào response |
| DomainService cần thông tin đối tác | **PartnerApi** (internal HTTP) | PartnerApi trả thông tin đối tác — DomainService tự ghép |
| Admin FE cần dữ liệu thuần túy của AdminApi | **AdminApi** | AdminApi tự xử lý — FE gọi trực tiếp AdminApi qua JWT |
| DomainService cần validate token / lấy user info | **SsoApi** (internal HTTP) | SsoApi là nguồn chân lý về user — mọi service gọi SsoApi nội bộ |

---

## 7. Checklist triển khai (V2)

### Khi DomainService cần cung cấp dữ liệu tổng hợp

- [ ] Xác định tất cả nguồn dữ liệu cần thiết (local + cross-service)
- [ ] Tạo endpoint mới trong đúng vùng Controller: `Controllers/Admin/{Nhom}/`, `Controllers/Partner/{Nhom}/`, hoặc `Controllers/Business/{Nhom}/`
- [ ] Đặt attribute phân quyền tương ứng: `[RequireAdmin]` / `[RequirePartner]` / `[RequireBusiness]`
- [ ] Tạo Service trong đúng thư mục: `Services/{vung}/{Nhom}/` (song song với Controller)
- [ ] Gọi service khác qua `IntegrationService` + `InternalAuthHandler` — không gọi HTTP trực tiếp
- [ ] Tự ghép dữ liệu trong Service của mình
- [ ] Trả response hoàn chỉnh (DTO của chính domain mình)
- [ ] FE gọi trực tiếp — không qua AdminApi/PartnerApi
- [ ] **KHÔNG** dùng `[InternalApiOnly]` cho các endpoint phục vụ FE

### Khi DomainService cần gọi internal HTTP đến service khác

- [ ] Cấu hình `InternalApi:Clients` với `ProjectCode` đúng convention (Section 5.4)
- [ ] `ApiKey` của client = `InternalApi:ApiKey` của service đích
- [ ] Có `InternalAuthHandler` + đăng ký `.AddHttpMessageHandler<>()` trong `Program.cs`
- [ ] Đọc `response.Content` trước `EnsureSuccessStatusCode()`
- [ ] Log đủ: Service, Method, Endpoint, StatusCode, ResponseBody, Headers (ApiKey mask)
- [ ] Phân biệt 3 loại lỗi: timeout / HTTP error / unknown
- [ ] Có `MaskApiKey()` — không log full key
- [ ] Có `Truncate(200)` cho body dài

---

## 8. Tài liệu liên quan

- [09-Quy-chuan-giao-tiep-noi-bo-http_V2.md](../../Kien-truc-he-thong/09-Quy-chuan-giao-tiep-noi-bo-http_V2.md) — **Quy chuẩn V2:** FE gọi trực tiếp DomainService qua JWT+UserType (thay thế V1 relay)
- [09-Quy-chuan-giao-tiep-noi-bo-http.md](../../Kien-truc-he-thong/09-Quy-chuan-giao-tiep-noi-bo-http.md) — V1 (deprecated): mô hình relay qua AdminApi/PartnerApi + InternalApiKey
- [create-backend-api](../create-backend-api/SKILL.md) — Tạo Controller/Service/DTOs (mục Cross-Service Data Access)
- [authenticate-jwt](../authenticate-jwt/SKILL.md) — Xác thực JWT & `[RequireAdmin]`/`[RequirePartner]`
- [01-kien-truc-tong-the.md](../../Kien-truc-he-thong/01-kien-truc-tong-the.md) — Kiến trúc tổng thể
- [03-event-driven-communication.md](../../Kien-truc-he-thong/03-event-driven-communication.md) — Kafka Event Bus (phân biệt đồng bộ nền vs tổng hợp online)
