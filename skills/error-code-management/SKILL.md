---
name: error-code-management
description: "Quy tắc quản lý MessageCode và thông báo lỗi trong Sasuco. Dùng khi: thêm mã lỗi mới, kiểm tra code có sẵn, trả lỗi trong Service, map ErrorCode sang HTTP status, review MessageCodes."
---

# Error Code Management — Sasuco

## Khi nào dùng
- Cần trả lỗi từ Service
- Muốn thêm MessageCode mới
- Kiểm tra code nào phù hợp với lỗi đang xử lý
- Review service xem dùng đúng ErrorCode chưa

---

## 1. Nguồn chân lý duy nhất

| File | Vị trí | Vai trò |
|------|--------|---------|
| `MessageCodes.cs` | `Share/Constants/` | Hằng số string của mọi error code |
| `MessageResources.cs` | `Share/Resources/` | Map code → thông báo tiếng Việt |
| `ApiResponse.cs` | `Share/DTOs/` | Cấu trúc response, các static factory |

**Quy tắc cứng:** `MessageCodes.cs` chỉ được **bổ sung**, tuyệt đối không xóa hoặc sửa giá trị string đã có.

---

## 2. Cấu trúc phân nhóm MessageCode hiện có

| Prefix | Dùng cho |
|--------|---------|
| *(không prefix)* | Lỗi hệ thống: `SYSTEM_ERROR`, `VALIDATION_ERROR`, `NOT_FOUND`, `UNAUTHORIZED`, `FORBIDDEN`, `CONFLICT` |
| `AUTH_` | Xác thực, token, đăng nhập/đăng xuất |
| `VALIDATION_` | Dữ liệu đầu vào không hợp lệ (field required, format sai...) |
| `INVOICE_` | Nghiệp vụ hóa đơn |
| `USER_` | Người dùng, phân quyền, liên kết đối tác || `TAISAN_` | Nghiệp vụ quản lý tài sản (TaiSanApi) |
---

## 3. Trước khi tạo MessageCode mới — kiểm tra trước

**Bắt buộc** tìm trong `MessageCodes.cs` trước. Ưu tiên tái sử dụng:

```
VALIDATION_REQUIRED_FIELD  → field bắt buộc bị thiếu
VALIDATION_INVALID_FORMAT  → sai định dạng
VALIDATION_DUPLICATE_VALUE → trùng lặp
NOT_FOUND                  → entity không tìm thấy (generic)
CONFLICT                   → xung đột trạng thái
```

Chỉ tạo code mới khi **không có code nào đủ gần** với nghiệp vụ cần mô tả.

---

## 4. Quy tắc đặt tên MessageCode mới

```
{DOMAIN}_{VERB}_{NOUN}      → INVOICE_CANNOT_ADJUST
{DOMAIN}_{NOUN}_{STATE}     → INVOICE_SIGN_SUCCESS
{DOMAIN}_{NOUN}_NOT_FOUND   → CUSTOMER_NOT_FOUND
VALIDATION_{FIELD_TYPE}     → VALIDATION_INVALID_TAX_CODE
```

- Chữ **HOA**, cách nhau bằng `_`
- Prefix phải khớp với domain (nghiệp vụ mới → tạo prefix mới)
- Tên const C# = PascalCase tương ứng với giá trị string:
  ```csharp
  public const string InvoiceCannotAdjust = "INVOICE_CANNOT_ADJUST";
  ```

---

## 5. Cách dùng trong Service — 3 overload

### Trường hợp 1: Lỗi đơn giản, có sẵn trong MessageResources
```csharp
return Error<T>(MessageCodes.InvoiceNotFound);
```

### Trường hợp 2: Lỗi cần truyền tham số vào message template
```csharp
// MessageResources: "Trường '{0}' không được để trống"
return Error<T>(MessageCodes.ValidationRequiredField, "ID hóa đơn");
```

### Trường hợp 3: Lỗi nghiệp vụ cụ thể với message tùy chỉnh
```csharp
return Error<T>($"Hóa đơn số {invoiceNumber} đã tồn tại", MessageCodes.Conflict);
```

**Không được** dùng `new ApiResponse<T> { Success = false, ... }` trực tiếp — luôn dùng `Error<T>()` của BaseService.

---

## 6. Map ErrorCode → HTTP Status (tự động qua BaseController)

Không cần tự set HTTP status trong Controller — `OkResult(result)` sẽ tự map:

| ErrorCode | HTTP Status |
|-----------|------------|
| `VALIDATION_*` | 400 |
| `UNAUTHORIZED` | 401 |
| `FORBIDDEN` | 403 |
| `NOT_FOUND`, `*_NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| `SYSTEM_ERROR`, `INTERNAL_SERVER_ERROR` | 500 |
| *(Success = true)* | 200 |

---

## 7. Thêm MessageCode mới — quy trình 3 bước

**Bước 1** — Thêm const vào `MessageCodes.cs` (Share):
```csharp
// Nhóm CUSTOMER_ (ví dụ)
public const string CustomerDuplicate = "CUSTOMER_DUPLICATE";
```

**Bước 2** — Thêm message vào `MessageResources.cs`:
```csharp
{ MessageCodes.CustomerDuplicate, "Khách hàng với mã số thuế này đã tồn tại." },
```

**Bước 3** — Dùng trong Service:
```csharp
return Error<CustomerDocument>(MessageCodes.CustomerDuplicate);
```

---

## 8. Lỗi cần tránh

| Lỗi | Vấn đề |
|-----|--------|
| Tạo 2 const có giá trị string giống nhau | Nhầm lẫn khi dùng, khó tìm |
| Dùng string literal thay const | Không refactor được, typo không bị bắt |
| Hardcode message tiếng Việt trong Service | Không nhất quán, không thể i18n |
| Dùng `SYSTEM_ERROR` cho lỗi nghiệp vụ | Client không phân biệt được loại lỗi |
| Tạo code trong project con thay vì Share | Code bị cô lập, không dùng được ở project khác |

---

## 9. Quy tắc cho ValidationError từ Controller

Validation ở tầng Controller (ModelState) dùng riêng:
```csharp
return BadRequest(ApiResponse<object>.ValidationErrorResponse(errors));
```

**Không** trả `ValidationError` từ Service — Service chỉ trả lỗi nghiệp vụ sau khi đã qua được validation tầng Controller.
