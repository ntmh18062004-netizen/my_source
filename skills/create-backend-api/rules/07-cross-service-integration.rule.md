# Rule 07 - Tích hợp Cross-Service (IntegrationService / InternalService)

Khi Service cần dữ liệu từ project khác trong hệ sinh thái Sasuco, dùng IntegrationService pattern — **không gọi HTTP trực tiếp** từ Service nghiệp vụ.

## Luồng tổng quan

```
FE Request → Controller → Service (nghiệp vụ)
                              ├── Dữ liệu local → Repository (MongoDB) — xem rules/04-repository.rule.md
                              └── Dữ liệu cross-service → IntegrationService (HTTP)
                                                            └── InternalController của project đích
                                                                  └── InternalService → Repository
```

## A. Outbound: Tạo IntegrationService (gọi đi)

**Vị trí:** `Services/Integrations/{TargetProject}/`

**Cấu trúc file:**
```
Services/Integrations/{TargetProject}/
├── I{Target}IntegrationService.cs   ← Interface
└── {Target}IntegrationService.cs    ← Implementation (có thể partial class)
```

**Quy tắc:**
- Inject `IHttpClientFactory` — tạo named HttpClient (vd: `"SsoApiInternal"`)
- Đăng ký HttpClient trong `Program.cs` với `InternalAuthHandler`:
  ```csharp
  builder.Services.AddHttpClient("SsoApiInternal")
      .AddHttpMessageHandler<InternalAuthHandler>();
  ```
- Gọi HTTP với **7 headers chuẩn nội bộ**:
  | # | Header | Ý nghĩa |
  |---|--------|---------|
  | 1 | `X-Internal-Api-Key` | API key xác thực internal |
  | 2 | `X-Caller-Service-ID` | Tên service gọi (vd: `AdminApi`) |
  | 3 | `X-Correlation-Id` | Trace ID xuyên suốt |
  | 4 | `X-Timestamp` | Unix timestamp ms (chống replay) |
  | 5 | `X-Domain-Id` | Phân vùng tenant |
  | 6 | `X-User-Id` | User đang thao tác |
  | 7 | `User-Agent` | `SasucoInternal/1.0 ({ServiceName})` |

- **Không throw exception** — mọi lỗi HTTP/network trả về `ApiResponse<T>` với `Success=false`
- Log lỗi internal ở **Warning** level (không phải Error — vì là lỗi từ service khác)
- Parse response JSON thành `ApiResponse<T>` bằng `System.Text.Json`

> **Tham khảo:** `AdminApi/Services/Integrations/SsoService/SsoIntegrationService.cs` — pattern chuẩn.
> Rule kiểm tra tự động: `IK-01`, `IK-02` (xem `scripts/README.md`)

## B. Inbound: Tạo InternalService + InternalController (phục vụ dữ liệu)

Khi project của bạn **cần cung cấp dữ liệu** cho project khác gọi sang:

**Service:** `Services/Internal/{Entity}InternalService.cs`
- Kế thừa `BaseService`
- Inject trực tiếp các Repository cần thiết
- Không cần `ApiResponse<T>` wrapper — trả về DTO/data trực tiếp
- Có toàn quyền truy cập dữ liệu local (đây là project sở hữu dữ liệu)

**Controller:** `Controllers/Internal/{Entity}InternalController.cs`
- Route: `api/internal/{resource}`
- Attribute: `[InternalApiAuthorize]` (xác thực bằng API key, không JWT)
- Kế thừa `BaseController`
- Return: `OkResult` / `OkPaginatedResult` (chuẩn Sasuco — xem [`rules/03-response-format-cho-fe.rule.md`](03-response-format-cho-fe.rule.md))

> **Tham khảo:** `InvoiceApi/Services/Internal/PartnerInternalService.cs` + `InvoiceApi/Controllers/Internal/PartnerInternalController.cs`
> Rule kiểm tra tự động: `ISK-01`, `ISK-02` (xem `scripts/README.md`)

## C. Quy tắc gọi chéo

| Bên gọi | Được gọi | Cơ chế |
|---------|----------|--------|
| **AdminApi** → Domain APIs | ✅ Hợp lệ | HTTP internal |
| **PartnerApi** → Domain APIs | ✅ Hợp lệ | HTTP internal |
| **Domain API → Domain API** | ❌ Cấm | Dùng Kafka Events đồng bộ danh mục |
| **Domain API → AdminApi** | ✅ Hợp lệ (cấu hình) | HTTP internal |
| **Bất kỳ → SsoApi** | ✅ Hợp lệ (xác thực) | HTTP internal |

> Ngoại lệ Domain API ↔ Domain API: chỉ được phép khi có **ADR phê duyệt rõ ràng**.

## D. Quy tắc tổng hợp dữ liệu (Data Federation)

Khi AdminApi/PartnerApi cần relay dữ liệu từ Domain Service về FE, hoặc khi Domain Service cần tổng hợp dữ liệu từ nhiều nguồn:

> **Nguyên tắc cốt lõi:** Hệ thống nào sở hữu nghiệp vụ, hệ thống đó chủ động tổng hợp dữ liệu. AdminApi/PartnerApi là cầu nối pass-through.

| Tình huống | Ai tổng hợp? |
|-----------|:-----------:|
| Admin FE cần dữ liệu từ 1 Domain Service | Domain Service tự lo — AdminApi relay pass-through |
| Admin FE cần dữ liệu cần ghép từ nhiều nguồn | Domain Service gọi service khác + tự ghép → trả hoàn chỉnh |
| AdminApi/PartnerApi tạo endpoint relay | Relay 1:1, không gộp API, không lọc API, không sửa DTO |

> Xem chi tiết: [`quy-tac-call-http-internal`](../../quy-tac-call-http-internal/SKILL.md)
