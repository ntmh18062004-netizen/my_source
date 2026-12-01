# Rule 03 - Bước 7→10: Cleanup, Đề xuất Sửa, Implement & Retry, Commit

## Bước 7 — Cleanup Failures (Xóa record lỗi)

**Mục tiêu**: Xóa các record đã tạo nhưng có lỗi để tránh duplicate khi retry.

**Cách thực hiện**:

```powershell
# Với mỗi record FAILED/ERROR đã tạo (có Id), gọi API Delete
foreach ($result in $results | Where-Object { $_.Id -and $_.Status -ne "SUCCESS" }) {
    try {
        Invoke-RestMethod -Uri "$baseUrl$endpoint/$($result.Id)" -Method Delete `
            -Headers @{ "DomainId" = "68e37f4c19478124076a337e" }
        Write-Host "🗑️ Đã xóa record $($result.Id)" -ForegroundColor Yellow
    }
    catch {
        Write-Host "⚠️ Không thể xóa record $($result.Id): $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "   → Cần xóa thủ công qua MongoDB"
    }
}
```

**Nếu không có API Delete** → xóa trực tiếp qua MongoDB (dùng `mcp_db-get-record-detail` để xác nhận record trước).

**Output**:

```markdown
## 🧹 Cleanup

| Record ID | Hành động | Kết quả |
|-----------|----------|---------|
| `abc123...` | DELETE /api/account-object/abc123 | ✅ Đã xóa |
| `ghi789...` | DELETE /api/account-object/ghi789 | ✅ Đã xóa |

**Đã xóa**: 2/2 record lỗi. Sẵn sàng retry.
```

---

## Bước 8 — Đề xuất Phương án Sửa

**Tổng hợp thành bảng đề xuất**:

```markdown
## 🎯 Đề xuất Phương án Sửa — `{dataType}`

### Files cần sửa

| # | File | Thay đổi | Phân loại | Ước lượng |
|---|------|---------|----------|----------|
| 1 | `DTOs/Response/AccountObjectResponse.cs` | Thêm property `Address`, `Country`, `MaximizeDebtAmount` | MISSING_FIELD | 5 phút |
| 2 | `Mappers/AccountObjectMapper.cs` | Thêm mapping `.ForMember(x => x.Address, ...)` | MISSING_FIELD | 5 phút |
| 3 | `DTOs/Response/AccountObjectResponse.cs` | Thêm `[JsonConverter(typeof(JsonStringEnumConverter))]` cho `Gender`, `AccountObjectType` | TYPE_MISMATCH | 5 phút |
| 4 | `DTOs/Request/CreateAccountObjectRequest.cs` | Thêm field `Country`, `MaximizeDebtAmount` nếu cần | MISSING_FIELD | 3 phút |

### Chi tiết thay đổi

#### File 1: `DTOs/Response/AccountObjectResponse.cs`
- Thêm: `public string? Address { get; set; }`
- Thêm: `public string? Country { get; set; }`
- Thêm: `public decimal? MaximizeDebtAmount { get; set; }`

#### File 2: `Mappers/AccountObjectMapper.cs`
- Thêm mapping: `.ForMember(dest => dest.Address, opt => opt.MapFrom(src => src.Address))`
- ...

### Rủi ro
- Thêm field vào Response DTO có thể thay đổi contract với FE
- Cần kiểm tra FE có đang dùng DTO này không

> **XIN XÁC NHẬN GIẢI PHÁP** — Vui lòng xác nhận để tiến hành implement.
```

> ⚠️ **Điểm cắt ngữ cảnh**: đây là GATE tự nhiên — sau khi user xác nhận giải pháp, có thể gợi ý `/compact` trước khi Implement, vì toàn bộ chi tiết Create/Compare/Aggregate (Bước 4-6) đã chốt vào bảng đề xuất trên, không cần giữ nguyên trong context nữa.

---

## Bước 9 — Implement & Retry

Sau khi user duyệt:

### 9a. Implement

1. Đọc các file cần sửa bằng `read_file` hoặc `get_code_snippet`
2. Sửa code (ưu tiên `multi_replace_string_in_file` nếu nhiều file)
3. Build kiểm tra:
   ```powershell
   dotnet build c:\Users\sasuco-tuan\Source\Sasuco\sasuco-accounting\KetoanApi\KetoanApi.csproj
   ```
4. Nếu có lỗi compile → sửa ngay → build lại
5. **Xác nhận build OK** trước khi retry

### 9b. Retry Batch

Chạy lại Bước 4 → Bước 5 → Bước 6 (`02-buoc4-6-create-compare.rule.md`).

**Output retry**:

```markdown
## 🔄 Kết quả Retry — `{dataType}`

### Create
| # | Trạng thái | ID |
|---|-----------|-----|
| 0 | ✅ SUCCESS | `abc123...` |
| 1 | ✅ SUCCESS | `def456...` |
| 2 | ✅ SUCCESS | `jkl012...` |
| 3 | ✅ SUCCESS | `mno345...` |
| 4 | ✅ SUCCESS | `pqr678...` |

**Thành công**: 5/5 🎉

### Compare — Tỷ lệ khớp
| Record | Matched/Total | Tỷ lệ |
|--------|--------------|-------|
| #0 | 10/10 | 100% ✅ |
| #1 | 10/10 | 100% ✅ |
| #2 | 10/10 | 100% ✅ |
| #3 | 10/10 | 100% ✅ |
| #4 | 10/10 | 100% ✅ |

**Tỷ lệ khớp toàn batch**: 100% 🎉
```

---

## Bước 10 — Commit & Cập nhật Tài liệu

### 10a. Commit Code

Dùng skill `commit-local-push-server` để commit.

Message format:
```
fix(scope): sửa lỗi mapping API batch import {dataType}

- Thêm field Address, Country, MaximizeDebtAmount vào {Type}Response
- Sửa enum serialize Gender, AccountObjectType → JsonStringEnumConverter
- Sửa mapper profile cho đầy đủ field

Build OK, 0 error. Retry batch — 100% match (5/5 records).
```

### 10b. Cập nhật Tài liệu API

Dùng skill `submit-api-doc` để cập nhật tài liệu endpoint nếu DTO thay đổi.

---

## Bảng Tổng kết Cuối cùng

```markdown
## 📋 Tổng kết Batch Import — `{dataType}`

| Mục | Trạng thái |
|-----|-----------|
| Loại dữ liệu | `AccountObject` |
| Endpoint | `POST/GET/DELETE /api/account-object` |
| Số record batch | 5 |
| Create lần 1 | 3/5 thành công |
| Lỗi phát hiện | MISSING_FIELD (3 fields), TYPE_MISMATCH (2 fields) |
| Cleanup | ✅ Đã xóa 2 record lỗi |
| Implement | ✅ Đã sửa 2 file |
| Retry Create | 5/5 thành công |
| Retry Compare | 100% match |
| Commit | ✅ `{commit-hash}` |
| Tài liệu API | ✅ Đã cập nhật |
```

> ⚠️ **Điểm cắt ngữ cảnh cuối**: sau khi commit xong 1 loại dữ liệu, gợi ý user `/compact` trước khi bắt đầu loại dữ liệu tiếp theo (nếu còn) — mỗi loại dữ liệu là 1 đơn vị công việc độc lập, không cần giữ chi tiết batch cũ khi sang loại mới.
