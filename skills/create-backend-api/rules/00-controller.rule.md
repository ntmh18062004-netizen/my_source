# Rule 00 - Khai báo Controller

## Quy tắc bắt buộc

- Kế thừa `BaseController`, route `api/{zone}/{resource}` (zone ví dụ `invoice/v1`, `admin/v1`, `ketoan/v1`...)
- Attributes bắt buộc: `[ApiController]`, `[Route("api/...")]`, và 1 attribute xác thực: `[JwtAuthorize]` / `[AllowAnonymous]` / `[InternalApiOnly]` / `[InternalApiAuthorize]` / `[AgentTokenAuthorize]`
- Constructor **chỉ inject Service** — không inject Repository trực tiếp
- Method action **không dùng try-catch** — lỗi để Service xử lý và trả `ApiResponse<T>`
- Method action **< 30 dòng** — logic dài phải tách vào Service
- Mỗi endpoint có `/// <summary>` mô tả **tiếng Việt**
- **Return type**: dùng `OkResult` / `OkPaginatedResult` / `ValidationErrorResult` (helper của `BaseController`) — **cấm gọi trực tiếp** `Ok()` / `BadRequest()` / `NotFound()` / `Unauthorized()` / `Forbid()` / `StatusCode()`. Chi tiết format response + khi nào dùng helper nào → xem [`rules/03-response-format-cho-fe.rule.md`](03-response-format-cho-fe.rule.md).

> **AgentToken (không JWT):** endpoint từ thiết bị ngoài → route `/api/agent/v1/...`, dùng `[AgentTokenAuthorize]`. Không tự thiết kế khi chưa có middleware.

> **InternalController** (phục vụ project khác gọi sang qua HTTP nội bộ): route `api/internal/{resource}`, dùng `[InternalApiAuthorize]` thay vì `[JwtAuthorize]` — xem chi tiết ở [`rules/07-cross-service-integration.rule.md`](07-cross-service-integration.rule.md) mục B.

## Đăng ký DI (Service inject vào Controller)

Sau khi tạo Service mới:
- ✅ `services.AddScoped<IX, X>()` (interface + implementation) — KHÔNG dùng `services.AddScoped<X>()` khi consumer (Controller/MCP Tool) inject interface
- ✅ Mọi interface inject trong Controller / MCP Tool / Service khác PHẢI có dòng đăng ký tương ứng trong `ServiceRegistrationExtensions.cs` (hoặc `Program.cs`)
- ❌ Thiếu registration → app crash lúc startup: `Unable to resolve service for type 'IX'` (compile vẫn pass, DI validation chạy lúc start)

## Sau khi tạo/sửa Controller

Chạy `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --controller <path>` để soát các rule CK-01..CK-12 trước khi báo hoàn thành.
