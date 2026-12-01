---
name: enum-definition
description: "Quy tắc tạo, đặt tên và sử dụng Enum trong Sasuco. Dùng khi: tạo enum mới, kiểm tra enum có sẵn, đặt enum vào đúng thư mục, serialize enum trong DTO, submit tài liệu API có enum."
---

# Enum Definition — Quy tắc tạo và sử dụng Enum

## 1. Vị trí đặt file

Tất cả enum dùng chung đặt trong `Share`, theo cấu trúc:

```
Share/
└── Enums/
    └── {ProjectZone}/
        └── {FunctionName}.cs
```

| Thành phần | Quy tắc | Ví dụ |
|------------|---------|-------|
| `ProjectZone` | Tên dự án sử dụng enum, viết PascalCase | `Ketoan`, `Invoice`, `TaiSan`, `Sso` |
| `FunctionName` | Nhóm chức năng chứa enum, viết PascalCase, hậu tố `Enums` | `ChungTuEnums`, `KhoEnums`, `PhieuEnums` |

**Enum dùng chung nhiều dự án** → `ProjectZone = Shared`

```
```
Share/Enums/Shared/SystemEnums.cs
Share/Enums/Invoice/InvoiceEnums.cs
Share/Enums/Ketoan/ChungTuEnums.cs
Share/Enums/Ketoan/KhoEnums.cs
```
```

> ⚠️ **Các enum cũ** hiện nằm trực tiếp trong `Share/Enums/` (không có subfolder) — đây là legacy. Khi tạo enum **mới** phải tuân thủ cấu trúc subfolder ở trên. Không di chuyển file cũ khi chưa được yêu cầu.

---

## 2. Quy tắc định nghĩa giá trị số nguyên

**Bắt buộc** khai báo giá trị số nguyên tường minh cho mọi thành viên enum, bắt đầu từ `0`:

```csharp
// ✅ ĐÚNG
public enum LoaiChungTu
{
    ThuTienMat = 0,
    ThuTienGui = 1,
    ChiTienMat = 2,
    ChiTienGui = 3,
    NghiepVuKhac = 4
}

// ❌ SAI — thiếu giá trị tường minh
public enum LoaiChungTu
{
    ThuTienMat,
    ThuTienGui,
    ChiTienMat
}
```

**Lý do:** C# mặc định gán 0, 1, 2... nhưng khi thêm/xóa thành viên ở giữa, thứ tự có thể dịch chuyển, gây lỗi nghiêm trọng với dữ liệu đã lưu trong MongoDB.

---

## 3. Namespace

Namespace phải phản ánh cấu trúc thư mục:

```csharp
```csharp
// Share/Enums/Ketoan/ChungTuEnums.cs
namespace Share.Enums.Ketoan
{
    public enum LoaiChungTu { ... }
    public enum LoaiDoiTuong { ... }
}
```

---

## 4. Serialize enum trong DTO — quy tắc bắt buộc

**DTO gửi/nhận về FE phải serialize enum dạng số nguyên**, KHÔNG dùng `JsonStringEnumConverter`.

```csharp
// Program.cs — KHÔNG thêm JsonStringEnumConverter
builder.Services.AddControllers();  // ✅ mặc định serialize số

// ✅ DTO đúng — FE nhận: { "loaiChungTu": 0 }
public class CreateDinhKhoanRequest
{
    public LoaiChungTu LoaiChungTu { get; set; }
}

// ❌ Không được làm — FE nhận: { "loaiChungTu": "ThuTienMat" }
[JsonConverter(typeof(JsonStringEnumConverter))]
public LoaiChungTu LoaiChungTu { get; set; }
```

**FE phải truyền số nguyên, không truyền chuỗi:**

```json
// ✅ Đúng
{ "loaiChungTu": 0 }

// ❌ Sai — backend không parse được
{ "loaiChungTu": "ThuTienMat" }
```

---

## 5. Tài liệu API khi có enum

Khi submit tài liệu lên KiemThu (skill `submit-api-doc`), **bắt buộc** kèm bảng giá trị enum:

```markdown
**Enum LoaiChungTu:**

| Giá trị | Tên | Ý nghĩa |
|---------|-----|---------|
| 0 | ThuTienMat | Thu tiền mặt |
| 1 | ThuTienGui | Thu tiền gửi ngân hàng |
| 2 | ChiTienMat | Chi tiền mặt |
| 3 | ChiTienGui | Chi tiền gửi ngân hàng |
| 4 | NghiepVuKhac | Nghiệp vụ khác |
```

Đồng thời tạo inbox task cho FrontendWeb thông báo giá trị enum khi có thay đổi.

---

## 6. Checklist trước khi tạo enum mới

- [ ] Tìm trong `Share/Enums/` xem enum tương tự đã tồn tại chưa — ưu tiên tái sử dụng
- [ ] Xác định đúng `ProjectZone` (dự án nào sở hữu) và `FunctionName` (nhóm chức năng)
- [ ] Đặt file đúng thư mục: `Share/Enums/{ProjectZone}/{FunctionName}.cs`
- [ ] Khai báo đủ giá trị số nguyên tường minh, bắt đầu từ `0`
- [ ] Namespace khớp với thư mục
- [ ] KHÔNG thêm `JsonStringEnumConverter` vào DTO
- [ ] Nếu enum được dùng trong MongoDB Document → thêm `[BsonRepresentation(BsonType.Int32)]` trên property
- [ ] Cập nhật tài liệu API trên KiemThu kèm bảng giá trị enum
- [ ] Tạo inbox task FE nếu enum mới/thay đổi ảnh hưởng request/response

---

## 7. Anti-patterns — Tuyệt đối không làm

```
❌ Không khai báo số nguyên tường minh
❌ Đặt enum trực tiếp trong project (InvoiceApi/Enums, KetoanHKDApi/Enums) — phải đặt trong Share
❌ Dùng JsonStringEnumConverter trong DTO giao tiếp với FE
❌ Xóa hoặc đổi giá trị số nguyên của thành viên enum đã có dữ liệu trong DB
❌ Thêm thành viên mới vào giữa dãy số đã có (phải thêm vào cuối)
❌ Lưu enum dạng string trong MongoDB Document — PHẢI dùng [BsonRepresentation(BsonType.Int32)]
❌ Thiếu [BsonRepresentation(BsonType.Int32)] trên property enum trong Document class
```

---

## 8. Quy tắc lưu Enum vào MongoDB Document

**BẮT BUỘC:** Mọi property kiểu `enum` trong MongoDB Document class phải có attribute `[BsonRepresentation(BsonType.Int32)]`. **Cấm lưu enum dạng string trong DB.**

```csharp
// ✅ ĐÚNG — MongoDB lưu: { "status": 0 }
[BsonElement("status")]
[BsonRepresentation(BsonType.Int32)]
public InvoiceStatus Status { get; set; }

// ❌ SAI — MongoDB lưu: { "status": "Draft" } → lỗi khi đổi tên enum member
[BsonElement("status")]
public InvoiceStatus Status { get; set; }
```

> **Lý do:** Mặc định MongoDB C# driver serialize enum thành string (tên member, VD: `"Draft"`). Khi refactor đổi tên member (VD: `Draft` → `Nhap`):
> - Dữ liệu cũ trong DB vẫn là string `"Draft"` → query `Status == InvoiceStatus.Nhap` không match
> - Cần script migrate toàn bộ collection → tốn công, rủi ro
> 
> Lưu số nguyên (`0`, `1`, `2`) tránh hoàn toàn vấn đề này — chỉ cần giữ nguyên giá trị số.

**Checklist khi tạo Document có enum:**
- [ ] Mọi property enum trong Document đều có `[BsonRepresentation(BsonType.Int32)]`
- [ ] Giá trị số nguyên của enum member không thay đổi sau khi có dữ liệu trong DB
- [ ] Enum member mới chỉ được thêm vào cuối (giá trị tăng dần)
