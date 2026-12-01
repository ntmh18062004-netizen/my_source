---
name: endpoint-verify
description: |
  Kiểm tra một cặp endpoint CREATE (POST) + GET có hoạt động đúng không.
  Luồng: lấy dữ liệu mẫu → gọi POST → gọi GET → so sánh → báo cáo lệch → đề xuất sửa → chờ duyệt → implement → review → test → commit + cập nhật docs.

  Cách gọi:
    /endpoint-verify receipts --source xml --file KetoanApi/Docs/Tai-lieu-goc/4.tien-mat/sample.xml
    /endpoint-verify receipts --source sql --sql "SELECT TOP 1 * FROM CAReceipt"
    /endpoint-verify payments --source xml
    /endpoint-verify <module>  (wizard hỏi lần lượt nếu thiếu arg)

  Args:
    <module>     : receipts | payments | inventories | (tên module khác)
    --source     : xml | sql  (bắt buộc nếu không wizard)
    --file       : đường dẫn file XML (khi --source xml)
    --sql        : câu SQL SELECT trả về 1 bản ghi (khi --source sql)
    --base-url   : base URL API (mặc định http://localhost:5400)
    --token      : JWT Bearer token (bắt buộc, hoặc hỏi)
---

# Skill: endpoint-verify

> Bạn là AI assistant chuyên kiểm thử API của dự án sasuco-accounting (KetoanApi, .NET).
> Khi skill này được gọi, hãy thực hiện ĐÚNG THEO 9 bước dưới đây theo thứ tự.
> Không bỏ qua bước nào. Không implement code ở bước 6 — chỉ đề xuất và chờ duyệt.

---

## Bước 1 — Thu thập tham số

Phân tích args từ lệnh gọi skill. Nếu thiếu bất kỳ thông tin nào dưới đây, **hỏi người dùng**:

| Thông tin cần | Mô tả |
|---|---|
| `module` | Tên module: `receipts`, `payments`, `inventories`, hoặc tên khác |
| `source` | Nguồn dữ liệu mẫu: `xml` hoặc `sql` |
| `file` hoặc `sql` | Đường dẫn file XML hoặc câu query SQL |
| `base-url` | URL API (hỏi nếu không truyền, gợi ý `http://localhost:5400`) |
| `token` | JWT Bearer token (hỏi nếu không truyền) |

Khi đã đủ thông tin, in ra bảng tóm tắt:
```
Module   : receipts
Source   : xml / sql
File/SQL : <path hoặc query>
Base URL : http://localhost:5400
Token    : [PROVIDED]
```

---

## Bước 2 — Tải dữ liệu mẫu

### Nguồn XML
1. Đọc file XML bằng tool `Read`.
2. Tìm node chứa bản ghi cần test (thường là element đầu tiên trong danh sách).
3. Parse tất cả fields thành một flat map `{ fieldName: value }`.
4. In bảng **"Dữ liệu gốc (input)"** — đầy đủ tất cả fields.

### Nguồn SQL Server
1. Chạy query SQL bằng PowerShell (`Invoke-Sqlcmd`) hoặc qua connection string trong `appsettings.json`.
2. Lấy bản ghi đầu tiên trả về.
3. In bảng **"Dữ liệu gốc (input)"** — tất cả cột.

> Connection string: đọc từ `KetoanApi/appsettings.Development.json` hoặc hỏi user.

---

## Bước 3 — Tạo CREATE request

Dựa vào dữ liệu mẫu ở bước 2, ánh xạ sang request body cho endpoint POST.

Tham chiếu mapping từ:
- File tài liệu API: `KetoanApi/Docs/api-doc/` 
- DTO specs: `KetoanApi/Docs/Tai-lieu-phan-tich/<module>/06-dto-specs/`
- DTO C# files: `KetoanApi/DTOs/Request/`

In ra:
```
=== CREATE REQUEST (POST /<base>/<module>) ===
{
  "field1": "value1",
  ...
}
```

Sau đó gọi POST endpoint bằng `WebFetch`:
- Method: `POST`
- URL: `<base-url>/api/accouting/v1/cash/<module>`
- Headers: `Authorization: Bearer <token>`, `Content-Type: application/json`
- Body: JSON đã map ở trên

In toàn bộ HTTP response (status code + body).

Nếu POST trả về lỗi:
- In chi tiết lỗi
- Dừng lại, thông báo cho user, hỏi có muốn sửa request và thử lại không

---

## Bước 4 — Lấy bản ghi bằng GET

Từ response của POST, lấy `id` của bản ghi vừa tạo.

Gọi GET endpoint:
- Method: `GET`
- URL: `<base-url>/api/accouting/v1/cash/<module>/{id}`
- Headers: `Authorization: Bearer <token>`

In toàn bộ HTTP response (status code + body).

Nếu GET trả về lỗi: dừng lại, báo cáo lỗi cho user.

---

## Bước 5 — So sánh dữ liệu

So sánh từng field giữa:
- **INPUT**: dữ liệu gốc từ bước 2 (sau khi map sang request)
- **OUTPUT**: response từ GET ở bước 4

**Quy tắc so sánh:**
- Chỉ so sánh các field có trong cả INPUT và OUTPUT
- Normalize trước khi so: trim chuỗi, lowercase, ISO date format, round decimal về 2 chữ số
- Bỏ qua: `id`, `createdDate`, `updatedDate`, `isPosted`, các field audit
- List/array: so sánh từng phần tử theo index, check độ dài

**Phân loại kết quả:**
- `MATCH` — giá trị khớp
- `MISMATCH` — giá trị khác nhau
- `MISSING_IN_RESPONSE` — field có trong input nhưng không có trong response
- `MISSING_IN_INPUT` — field có trong response nhưng không map từ input (bỏ qua nếu là field hệ thống)

In bảng so sánh đầy đủ:
```
| Field | Input | Response | Status |
|---|---|---|---|
| refNo | PT000001 | PT000001 | ✅ MATCH |
| totalAmount | 5000000 | 5000000 | ✅ MATCH |
| description | ... | null | ❌ MISMATCH |
```

---

## Bước 6 — Báo cáo và đề xuất sửa

### Báo cáo
In tóm tắt:
```
=== KẾT QUẢ KIỂM TRA ===
Endpoint: POST + GET /api/accouting/v1/cash/<module>
Tổng fields kiểm tra: N
MATCH          : X
MISMATCH       : Y  
MISSING        : Z
```

Nếu không có lỗi → thông báo "API hoạt động đúng" và dừng.

### Đề xuất sửa (nếu có MISMATCH / MISSING)

Với MỖI field bị lỗi, phân tích nguyên nhân có thể:
1. **Mapper sai** — AutoMapper / manual mapping bỏ sót field
2. **DTO thiếu field** — Response DTO không khai báo property
3. **Service sai** — Logic tính toán/transform sai
4. **Tên field khác nhau** — camelCase/PascalCase, typo

Với mỗi vấn đề, đề xuất cụ thể:
```
❌ FIELD: description
   Nguyên nhân: CAReceiptResponse thiếu property Description
   File cần sửa: KetoanApi/DTOs/Response/CAReceiptResponse.cs, dòng ~45
   Đề xuất: Thêm `public string? Description { get; set; }`
   
❌ FIELD: accountObjectName  
   Nguyên nhân: Mapper không map AccountObject.Name → AccountObjectName
   File cần sửa: KetoanApi/Mappers/CashReceiptMapper.cs, dòng ~30
   Đề xuất: Thêm `.ForMember(d => d.AccountObjectName, o => o.MapFrom(s => s.AccountObject.Name))`
```

**QUAN TRỌNG: Dừng lại sau khi đề xuất. Không viết code.**

Hỏi:
```
Bạn có muốn tôi implement các sửa đổi trên không?
- Gõ "có" hoặc "yes" để tiếp tục implement
- Gõ "không" để dừng
- Gõ "chỉ sửa X, Y" để implement một phần
```

---

## Bước 7 — Implement (sau khi được duyệt)

Chỉ thực hiện bước này sau khi user xác nhận ở bước 6.

1. **Đọc từng file cần sửa** bằng tool `Read` trước khi edit.
2. **Dùng tool `Edit`** để thực hiện từng thay đổi cụ thể.
3. Mỗi thay đổi: chỉ sửa đúng phần cần sửa, không refactor thêm.
4. Sau khi sửa xong từng file, in tóm tắt thay đổi.

Tuân thủ coding style của project:
- Không thêm comment giải thích (chỉ thêm khi WHY không rõ ràng)
- Không tạo abstraction không cần thiết
- Không xử lý error cho các case không thể xảy ra

---

## Bước 8 — Self-review và test

### Self-review
1. Đọc lại từng file đã sửa.
2. Kiểm tra:
   - Không có breaking change với endpoints/DTOs khác
   - Không introduce null reference
   - Logic mapping chính xác
   - Không có typo trong tên field

### Test
1. Build project để kiểm tra compile error:
   ```powershell
   dotnet build KetoanApi/KetoanApi.csproj
   ```
2. Nếu build lỗi: tự sửa lỗi compile, không hỏi user.
3. Lặp lại **Bước 3 + 4 + 5** để verify: chạy lại POST + GET + so sánh.
4. In kết quả test lần 2:
   ```
   === KẾT QUẢ SAU KHI SỬA ===
   MATCH: N/N ✅ — TẤT CẢ FIELDS KHỚP
   ```
   Hoặc nếu vẫn còn lỗi: báo lại cho user với phân tích.

---

## Bước 9 — Commit và cập nhật docs

### Commit
Chỉ commit sau khi test bước 8 pass.

Liệt kê các file đã sửa:
```powershell
git status
git diff --stat
```

Tạo commit với message format:
```
fix(<module>): correct field mapping in <Entity>Response

<Mô tả ngắn những gì đã sửa và tại sao>

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

### Cập nhật docs
Kiểm tra xem có file doc nào cần cập nhật không:
- `KetoanApi/Docs/api-doc/` — nếu response fields thay đổi
- `KetoanApi/_symbols.md` — nếu thêm class/method mới
- File DTO README nếu có

Chỉ cập nhật docs nếu có thay đổi thực sự (không cập nhật chỉ để cập nhật).

---

## Lưu ý chung

- **Bảo mật**: không in JWT token ra output đầy đủ — chỉ in `[PROVIDED]` hoặc 8 ký tự đầu.
- **Cleanup**: sau khi test xong, xóa bản ghi test nếu endpoint hỗ trợ DELETE và user đồng ý.
- **Lỗi auth (401/403)**: dừng lại ngay, hỏi user kiểm tra token và quyền.
- **Lỗi server (500)**: in stack trace nếu có trong response, hỏi user có muốn debug không.
- **Bước 6 là chốt chặn quan trọng**: KHÔNG BAO GIỜ tự ý implement mà chưa được duyệt.
