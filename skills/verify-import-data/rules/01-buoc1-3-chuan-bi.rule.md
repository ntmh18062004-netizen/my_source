# Rule 01 - Bước 1→3: Parse XML, Xác định Endpoint, Chuẩn bị Batch

## Bước 1 — Parse XML & Trích xuất Dữ liệu

**Đầu vào**: Tên loại dữ liệu (VD: `AccountObject`, `Bank`, `Employee`, `CAReceipt`, `Unit`, ...) — xem danh sách đầy đủ ở `00-nguyen-tac-danh-sach.rule.md`.

**Thực hiện**:

```powershell
# Đọc file XML
[xml]$xml = Get-Content "c:\Users\sasuco-tuan\Source\Sasuco\sasuco-accounting\KetoanApi\Docs\Tai-lieu-goc\full-sample-data.xml"

# Trích xuất tất cả record của loại dữ liệu
$dataType = "AccountObject"  # ← thay đổi theo yêu cầu
$records = $xml.DataSetImportExport.$dataType

# Hiển thị số lượng và cấu trúc
Write-Host "Tìm thấy $($records.Count) bản ghi loại $dataType"
$records[0] | Format-List *  # hiển thị cấu trúc field của bản ghi đầu tiên
```

**Quy tắc trích xuất:**
- Lấy **tối đa 5 bản ghi** đầu tiên (có thể điều chỉnh)
- Hiển thị cấu trúc field của bản ghi đầu tiên để user nắm được
- Nếu loại dữ liệu **không tồn tại** trong XML → báo lỗi, liệt kê các loại có sẵn
- Nếu loại dữ liệu có **0 bản ghi** → báo lỗi

---

## Bước 2 — Xác định Endpoint

**Mục tiêu**: Tìm Controller và Route tương ứng với loại dữ liệu.

**Cách thực hiện**:

1. Dùng `search_graph` (MCP) để tìm Controller theo tên loại dữ liệu:
   ```
   search_graph project="sasuco-accounting" query="{dataType}Controller"
   ```

2. Nếu không tìm thấy Controller → tìm trong `sasuco-core`:
   ```
   search_graph project="sasuco-core" query="{dataType}"
   ```

3. Dùng `mcp_doc-search-api-docs` để tìm endpoint POST tương ứng:
   ```
   mcp_doc-search-api-docs query="tạo {dataType}" projectCode="KETOAN_API"
   ```

4. Dùng `get_code_snippet` để đọc Controller, xác nhận route chính xác.

**Output cho user** (format bắt buộc):

```markdown
## 🔍 Xác định Endpoint cho `{DataTypeName}`

<!-- Trường hợp 1 controller cho tất cả record: -->
| Mục | Giá trị |
|-----|--------|
| **Controller** | `{DataTypename}Controller` |
| **Route Create** | `POST /api/accounting/v1/{path}` |
| **Route GetById** | `GET /api/accounting/v1/{path}/{id}` |
| **Route Delete** | `DELETE /api/accounting/v1/{path}/{id}` |
| **Request DTO** | `Create{DataTypename}Request` |
| **Response DTO** | `{DataTypename}Response` / `{DataTypename}Dto` |
| **File Controller** | `Controllers/Business/{DataTypename}Controller.cs` |
| **File Service** | `Services/.../{DataTypename}Service.cs` |
| **File DTO** | `DTOs/Response/.../{DataTypename}Dtos.cs` |

<!-- Trường hợp nhiều controller theo loại (VD: AccountObject → Customer/Supplier/Employee): -->
| Loại | Điều kiện | Controller | Route Create |
|------|-----------|------------|-------------|
| **Loại A** | `FieldX=true` | `AController` | `POST .../a` |
| **Loại B** | `FieldY=true` | `BController` | `POST .../b` |

**N bản ghi đầu tiên sẽ import:**

| # | Code | Tên | Loại | Endpoint |
|---|------|-----|------|----------|
| 1 | `...` | ... | A | `POST .../a` |
| 2 | `...` | ... | B | `POST .../b` |

**Mapping XML → Request DTO (dự kiến):**

| XML Field | Request DTO Field | Ghi chú |
|-----------|-------------------|---------|
| `XmlField1` | `DtoField1` | |
| `XmlField2` | `DtoField2` | ⚠️ tên khác |
| `XmlField3` | *(bỏ qua)* | không có trong DTO |
| `CreatedDate/By` | *(bỏ qua)* | hệ thống tự sinh |
| `ModifiedDate/By` | *(bỏ qua)* | hệ thống tự sinh |
| `Selected` | *(bỏ qua)* | field UI |

> **XIN XÁC NHẬN ENDPOINT** — Vui lòng xác nhận để tiến hành import.
```

---

## Bước 3 — Chuẩn bị Batch Request

**Mục tiêu**: Transform từng record XML thành JSON request hợp lệ để gọi API Create.

**Quy tắc transform**:

| XML Field | Xử lý |
|-----------|-------|
| `{Type}ID` (GUID 36 ký tự) | Cắt 24 ký tự cuối → ObjectId. VD: `196c5f42-52c9-4271-8673-0bda375f912e` → `52c9427186730bda375f912e` |
| `{Type}ID` (GUID 32 hex) | Cắt 24 ký tự cuối → ObjectId |
| `BranchID` (GUID) | Cắt 24 ký tự cuối → ObjectId |
| `ParentID` (GUID) | Cắt 24 ký tự cuối → ObjectId (nếu có) |
| `CreatedDate` | Bỏ qua — hệ thống tự sinh |
| `ModifiedDate` | Bỏ qua — hệ thống tự sinh |
| `CreatedBy` | Bỏ qua — hệ thống tự sinh |
| `ModifiedBy` | Bỏ qua — hệ thống tự sinh |
| `Selected` | Bỏ qua — field UI |
| `SortMISACodeID` | Bỏ qua nếu không có trong DTO |
| `{Name}Chinese` / `{Name}Korean` | Bỏ qua nếu không có trong DTO |
| `float` value (VD: `0.0000`) | Parse thành `decimal` hoặc `double` |
| `bool` value (`true`/`false`) | Giữ nguyên kiểu boolean |

**Thuật toán chuyển GUID → ObjectId**:

```powershell
function Convert-GuidToObjectId {
    param([string]$guid)
    if (-not $guid) { return $null }
    # Loại bỏ dấu -
    $hex = $guid.Replace("-", "")
    # Lấy 24 ký tự cuối
    if ($hex.Length -ge 24) {
        return $hex.Substring($hex.Length - 24, 24)
    }
    return $hex
}
```

**Output cho user**:

```markdown
## 📦 Batch Request đã Chuẩn bị — `{dataType}`

**Số lượng**: 5 bản ghi

### Record #1
```json
{
  "accountObjectCode": "NCC006",
  "accountObjectName": "Công ty Cổ phần Phú Thái",
  "address": "35 Hoàng Long, Hà Nội",
  "isVendor": true,
  "isCustomer": false,
  "isEmployee": false,
  "inactive": false,
  "branchId": "c90344f58dd375fb08755b38",
  "accountObjectType": 0,
  ...
}
```

> Kiểm tra JSON trên. Nếu OK → gõ "OK" để bắt đầu import.
```

> Sau khi nhận "OK" của bước này → nạp `02-buoc4-6-create-compare.rule.md` (chưa nạp trước khi tới bước 4).
