# Rule 01 - Khai báo Service

## Quy tắc bắt buộc

- Kế thừa `BaseService`, signature `async Task<ApiResponse<T>>`, naming `[Action][Entity]Async`
- Catch exception → trả `ApiResponse<T>` với `Success=false` — **không throw exception cho business error** (chi tiết mapping lỗi → HTTP status ở [`rules/03-response-format-cho-fe.rule.md`](03-response-format-cho-fe.rule.md))
- Dùng `MessageCodes.*` cho error code — không hard-code string
- Log: Info (thành công) / Warning (lỗi nghiệp vụ) / Error (lỗi hệ thống)
- Summary tiếng Việt cho mỗi method public
- **Không tự truy cập MongoDB trực tiếp** (`Builders<T>`, `IMongoCollection`, `IMongoDatabase`, `_collection`, `_database`...) — luôn qua Repository. Chi tiết Repository/Document → [`rules/04-repository.rule.md`](04-repository.rule.md), [`rules/05-document.rule.md`](05-document.rule.md).

## Data Access — 2 đường dẫn

Service layer có **2 đường dẫn truy xuất dữ liệu**, tùy vào dữ liệu đó thuộc sở hữu của project nào:

| Dữ liệu | Cơ chế | Ví dụ |
|---------|--------|-------|
| **Local** — DB của chính project này | Gọi Repository trực tiếp (MongoDB) | InvoiceApi.Service lấy hóa đơn → `_invoiceRepo.GetByIdAsync()` |
| **Cross-service** — thuộc project khác trong hệ sinh thái | Gọi IntegrationService (HTTP nội bộ) | AdminApi.Service cần thông tin user → `_ssoIntegrationService.GetUserByIdAsync()` |

> **Nguyên tắc:** Không truy cập MongoDB trực tiếp từ Service (luôn qua Repository). Không gọi HTTP trực tiếp từ Service (luôn qua IntegrationService — xem [`rules/07-cross-service-integration.rule.md`](07-cross-service-integration.rule.md)).

> **Domain APIs KHÔNG gọi lẫn nhau** — trừ khi có ADR phê duyệt rõ ràng. Nếu 2 Domain API cần chia sẻ dữ liệu → dùng Kafka Events để đồng bộ.

> **2-Layer Permission:** nếu project có Layer 2 (data scope) → Service gọi `_scopeRepo.HasAccessAsync(userId, resourceId)` trước xử lý.

## Đăng ký DI — BẮT BUỘC khi Service có interface

Xem chi tiết pattern + hệ quả khi thiếu registration ở [`rules/00-controller.rule.md`](00-controller.rule.md) mục "Đăng ký DI".

## Sau khi tạo/sửa Service

Chạy `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --service <path>` để soát các rule SK-01..SK-10 trước khi báo hoàn thành.
