# Scripts — create-backend-api

## check-skill-create-backend-api.mjs

Kiểm tra các file Controller/Service/DTO/Validator `.cs` có tuân thủ đúng quy tắc trong `rules/*.rule.md` của skill `create-backend-api` hay không — bao gồm cả quy tắc chuẩn hóa response cho FE (gộp từ skill `validation-response` cũ, xem [`rules/03-response-format-cho-fe.rule.md`](../rules/03-response-format-cho-fe.rule.md)).

`check-skill-create-backend-api.mjs` chỉ orchestrate (CLI, phân loại file, gọi lib, in output). Logic từng loại file nằm riêng trong `libs/`:

| Lib | Áp dụng cho | Rule code |
|-----|-------------|-----------|
| `libs/000-shared-helpers.mjs` | Helper dùng chung (không phải detector) | — |
| `libs/001-controller.mjs` | `*Controller.cs` | CK-01..CK-12 |
| `libs/002-service.mjs` | `*Service.cs` | SK-01..SK-10 |
| `libs/003-dto.mjs` | `*Request/Response/Query/Document/DTO.cs` | DK-01..DK-05 |
| `libs/004-validator.mjs` | `*Validator.cs` | VK-01..VK-03 |
| `libs/005-integration-service.mjs` | `*IntegrationService.cs` | IK-01, IK-02 |
| `libs/006-internal-service.mjs` | `*InternalService.cs` | ISK-01, ISK-02 |

### Cách dùng

```bash
# Kiểm tra 1 file controller
node check-skill-create-backend-api.mjs --controller path/to/MyController.cs

# Kiểm tra 1 file service
node check-skill-create-backend-api.mjs --service path/to/MyService.cs

# Kiểm tra nhiều loại file cùng lúc
node check-skill-create-backend-api.mjs --controller MyController.cs --service MyService.cs --dto MyRequest.cs

# Quét cả thư mục project
node check-skill-create-backend-api.mjs --dir sasuco-invoice/InvoiceApi

# Quét tất cả file .cs trong project (kể cả file không phải controller/service)
node check-skill-create-backend-api.mjs --all --dir sasuco-invoice/InvoiceApi
```

### Bảng RULE_CODE

| Rule | Loại file | Mô tả | Chi tiết |
|------|-----------|-------|----------|
| CK-01 | Controller | Kế thừa `BaseController` | [`rules/00-controller.rule.md`](../rules/00-controller.rule.md) |
| CK-02 | Controller | Có `[ApiController]` | |
| CK-03 | Controller | Có `[Route("...")]` bắt đầu `api/` | |
| CK-04 | Controller | Có attribute xác thực (`[JwtAuthorize]`/`[AllowAnonymous]`/`[InternalApiOnly]`/`[InternalApiAuthorize]`/`[AgentTokenAuthorize]`) | |
| CK-05 | Controller | Chỉ inject Service (không Repository) | |
| CK-06 | Controller | Không try-catch | |
| CK-07 | Controller | Không gọi trực tiếp `Ok()`/`BadRequest()`/`NotFound()`/... — phải qua helper `OkResult`/`OkPaginatedResult`/`ValidationErrorResult` | [`rules/03-response-format-cho-fe.rule.md`](../rules/03-response-format-cho-fe.rule.md) |
| CK-08 | Controller | Method < 30 dòng | |
| CK-09 | Controller | XML summary tiếng Việt | |
| CK-10 | Controller | Cấm `ErrorResponse("...")` hard-code — dùng `MessageCodes.*` | rules/03 |
| CK-11 | Controller | POST nên dùng `CreatedAtAction` khi tạo mới thành công | rules/03 |
| CK-12 | Controller | Nên có `[ProducesResponseType]` | rules/03 |
| SK-01 | Service | Kế thừa `BaseService` | [`rules/01-service.rule.md`](../rules/01-service.rule.md) |
| SK-02 | Service | Return `async Task<ApiResponse<T>>` | |
| SK-03 | Service | Method kết thúc `Async` | |
| SK-04 | Service | Try-catch + `Success=false` | |
| SK-05 | Service | Dùng `_logger` | |
| SK-06 | Service | XML summary tiếng Việt | |
| SK-07 | Service | Không truy cập MongoDB trực tiếp — phải qua Repository | |
| SK-08 | Service | Interface phải đăng ký DI dạng `AddScoped<IX, X>()` | |
| SK-09 | Service | Không throw exception cho business error | [`rules/03-response-format-cho-fe.rule.md`](../rules/03-response-format-cho-fe.rule.md) |
| SK-10 | Service | Dùng `MessageCodes` thay vì hard-code string error code | rules/03 |
| DK-01 | DTO | Request trong `DTOs/Requests/` | [`rules/02-dtos-validator.rule.md`](../rules/02-dtos-validator.rule.md) |
| DK-02 | DTO | Query trong `DTOs/Queries/` | |
| DK-03 | DTO | Field name PascalCase (không snake_case) | |
| DK-04 | DTO | Enum serialize về **int** — cấm `JsonStringEnumConverter`/`StringEnumConverter` | |
| DK-05 | DTO | Cấm inline validation attribute (`[Required]`, `[StringLength]`, ...) — phải dùng FluentValidation | |
| VK-01 | Validator | Kế thừa `AbstractValidator<T>` | [`rules/02-dtos-validator.rule.md`](../rules/02-dtos-validator.rule.md) |
| VK-02 | Validator | Dùng `MessageCodes`/`MessageResources` | |
| VK-03 | Validator | Dùng `FluentValidation` | |
| IK-01 | IntegrationService | Inject `IHttpClientFactory` | [`rules/07-cross-service-integration.rule.md`](../rules/07-cross-service-integration.rule.md) |
| IK-02 | IntegrationService | Không throw, return `ApiResponse` | |
| ISK-01 | InternalService | Kế thừa `BaseService` | |
| ISK-02 | InternalService | Inject `Repository` | |

Script chỉ là **detector**, không tự sửa code. Đọc output → sửa bằng Edit tool → chạy lại script để verify.
