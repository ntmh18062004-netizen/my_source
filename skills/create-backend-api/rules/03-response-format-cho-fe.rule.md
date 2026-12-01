# Rule 03 - Chuẩn hóa Response trả về cho FE

> Gộp từ skill `validation-response` cũ (đã xoá) — áp dụng khi viết action method trong Controller hoặc method trong Service quyết định lỗi/thành công trả về FE.

## Nguyên tắc cốt lõi

| Loại lỗi | Trả về | HTTP Status |
|----------|--------|-------------|
| Validation Error (đầu vào sai) | `ValidationErrorResult(errors)` — helper của `BaseController`, tự wrap `BadRequest(ApiResponse<object>.ValidationErrorResponse(...))` | **400** |
| Business Error (nghiệp vụ) | `OkResult(result)` — BaseController tự map ErrorCode → HTTP Status | 401/403/404/409/500 |
| Thành công | `OkResult(result)` | **200** |
| Tạo mới thành công | `CreatedAtAction(...)` | **201** |
| File download | `FileResult(bytes, contentType, fileName)` | **200** |

> ⚠️ Controller **không được gọi trực tiếp** `Ok()`/`BadRequest()`/`NotFound()`/... của ASP.NET — luôn qua helper `OkResult`/`OkPaginatedResult`/`ValidationErrorResult` đã định nghĩa trong `BaseController` (xem [`rules/00-controller.rule.md`](00-controller.rule.md), rule code `CK-07`). `ValidationErrorResult(errors)` nội bộ gọi `BadRequest(...)` — đây là nơi DUY NHẤT `BadRequest` được gọi trong toàn bộ codebase.

## Với dữ liệu trả về dạng Enum

- Luôn trả về dạng số nguyên (int) trong response body
- Không trả về string để tránh lỗi parsing ở client:
  ```json
  {
    "status": 1, // Thay vì "Active"
    "type": 2    // Thay vì "Admin"
  }
  ```
  (chi tiết khai báo Enum → [`rules/06-enum.rule.md`](06-enum.rule.md), quy tắc DTO → `DK-04` ở [`rules/02-dtos-validator.rule.md`](02-dtos-validator.rule.md))

## Validation Error — Bắt buộc dùng ValidationErrorResult()

Kiểm tra TRƯỚC khi gọi service. Các trường hợp phải validate:

1. **ModelState** — luôn kiểm tra đầu tiên nếu có `[FromBody]`
2. **DomainId từ JWT** — `GetDomainId()` không được rỗng
3. **Route/Query params** — `id` không rỗng, `page >= 1`, `limit 1-100`
4. **Date format** — `TryParseExact("yyyy-MM-dd")`
5. **Enum value** — `Enum.IsDefined(typeof(TEnum), value)`
6. **File upload** — kích thước, extension cho phép

Pattern chuẩn:
```csharp
return ValidationErrorResult(new List<object> { "Thông báo lỗi cụ thể" });
```

## Business Error — Dùng OkResult()

Service trả `ApiResponse<T>`, controller chỉ cần:
```csharp
var result = await _service.DoSomethingAsync(...);
return OkResult(result);
```

BaseController tự map `ErrorCode → HTTP Status` qua `ApiResponseHttpMapper`.

## ErrorCode → HTTP Status Mapping

| ErrorCode (MessageCodes) | HTTP Status |
|--------------------------|-------------|
| *(Success = true)* | 200 |
| `ValidationError` | 400 |
| `Unauthorized` | 401 |
| `Forbidden` | 403 |
| `NotFound` | 404 |
| `Conflict` | 409 |
| `SystemError` / `DatabaseError` | 500 |

## Quy tắc Service Layer

- Luôn trả `ApiResponse<T>` — không throw exception cho business error
- Dùng `MessageCodes.*` cho error code — không hard-code string
- Wrap toàn bộ trong `try/catch`, catch trả `MessageCodes.SystemError`

## Anti-patterns — Tuyệt đối không làm

```
❌ return Ok(...)                              → phải dùng OkResult(...) (helper BaseController)
❌ return BadRequest(...)                      → phải dùng ValidationErrorResult(...) (helper BaseController)
❌ ErrorResponse("NOT_FOUND", "...")           → dùng MessageCodes.NotFound
❌ Service throw exception cho business error  → return ApiResponse với error
❌ [JsonConverter(typeof(JsonStringEnumConverter))] trên DTO → enum phải serialize int
```

## Checklist review Controller/Service

- [ ] Validation errors → `ValidationErrorResult(...)` (không gọi thẳng `BadRequest`/`Ok`)
- [ ] DomainId được validate trước khi dùng
- [ ] Business logic → `OkResult()` / `OkPaginatedResult()`
- [ ] Dùng `MessageCodes.*` không hard-code
- [ ] Có đủ `[ProducesResponseType]` cho tất cả HTTP status có thể xảy ra
- [ ] Service không throw exception cho business error
- [ ] POST tạo mới thành công → cân nhắc `CreatedAtAction`

## Sau khi sửa Controller/Service liên quan đến response

Chạy `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --controller <path> --service <path>` — các rule liên quan trực tiếp tới rule này: `CK-07`, `CK-10`, `CK-11`, `CK-12`, `SK-09`, `SK-10`, `DK-04`.
