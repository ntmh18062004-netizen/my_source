---
name: refactor-safe
description: "Quy tắc refactor an toàn: khi thay logic mới, code cũ PHẢI được giữ lại bằng #if false ... #endif để có thể xem lại, truy vết. Chỉ xóa hẳn khi có lệnh xóa rõ ràng. Dùng khi: refactor code cũ, thay thế logic, migrate service, đổi implementation."
---

# Refactor Safe — Quy tắc giữ code cũ khi refactor

## Nguyên tắc cốt lõi

> **Không xóa code cũ ngay. Bọc lại bằng `#if false ... #endif`.**

Khi refactor (thay logic cũ bằng logic mới), code cũ là tài liệu sống — nó giải thích cách hệ thống từng hoạt động, giúp truy vết lịch sử và phục hồi nhanh nếu logic mới có vấn đề.

---

## Cú pháp bắt buộc

```csharp
#if false // TODO E<taskId>: <lý do refactor ngắn gọn>
// Code cũ — giữ nguyên, không sửa
// ... toàn bộ method/class/block cũ ...
#endif // TODO E<taskId>
```

### Ví dụ thực tế

```csharp
#if false // TODO E61: Chờ migrate InvoiceTypeService sang IInvoiceIntegrationService
using AdminApi.DTOs.Requests;
using AdminApi.Controllers.Base;
// ... toàn bộ file cũ ...
#endif // TODO E61
```

---

## Quy tắc cứng

| # | Quy tắc |
|---|---------|
| 1 | **Luôn bọc `#if false`** — không xóa code cũ khi chưa có lệnh xóa rõ ràng |
| 2 | **Ghi rõ TODO + taskId** — `#if false // TODO Exx: mô tả ngắn` để truy vết được |
| 3 | **Đóng #endif có comment taskId** — `#endif // TODO Exx` để biết block kết thúc ở đâu |
| 4 | **Giữ nguyên code cũ** — không sửa, không format, không tối ưu code trong `#if false` |
| 5 | **Chỉ xóa hẳn khi có lệnh** — khi task hoàn tất, có lệnh "xóa code cũ" mới được xóa block `#if false` |

---

## Khi nào dùng

- Thay thế toàn bộ file cũ bằng file mới
- Refactor 1 method/phương thức bằng implementation khác
- Migrate từ service cũ sang service mới (VD: gọi trực tiếp → gọi qua integration service)
- Thay đổi logic nghiệp vụ phức tạp, cần giữ lại để đối chiếu
- Đổi thư viện/framework (VD: MongoDB driver cũ → mới)

## Khi nào KHÔNG dùng

- Sửa lỗi typo, renaming đơn giản
- Format code, cleanup using
- Thay đổi nhỏ không ảnh hưởng logic (VD: đổi tên biến cục bộ)
