---
name: verify-import-data
description: "Import hàng loạt dữ liệu từ XML sample → kiểm thử API end-to-end hàng loạt. Nhận loại dữ liệu (VD: AccountObject) → xác định endpoint → tạo batch request → gọi Create → Get đối chiếu → thu thập lỗi → xóa record lỗi → đề xuất sửa → chờ duyệt → implement → retry → commit. Dùng khi: import dữ liệu hàng loạt, kiểm thử toàn bộ endpoint với sample data XML, verify batch API, phát hiện lỗi hệ thống."
---

# BE Agent — Import & Kiểm thử Hàng loạt từ Sample XML (Batch Data Import & Verify)

> BE Agent import hàng loạt dữ liệu từ file `full-sample-data.xml`: parse XML → xác định endpoint → tạo batch request → gọi Create → Get đối chiếu → thu thập lỗi → xóa record lỗi → đề xuất sửa → chờ duyệt → implement → retry → commit.

---

## ⛔ Nguyên tắc bắt buộc

| # | Nguyên tắc |
|---|-----------|
| 0 | **DomainId**: sử dụng domainId: `68e37f4c19478124076a337e` |
| 1 | **Tuần tự từng bước**: hoàn thành từng bước → xác nhận → mới qua bước tiếp |
| 2 | **Phân tích trước khi code**: luôn phân tích nguyên nhân + đề xuất giải pháp → **dừng chờ user duyệt** |
| 3 | **Không tự quyết thay đổi kiến trúc**: nếu cần thay đổi schema, logic nghiệp vụ → báo user |
| 4 | **Tuân thủ quy chuẩn**: đọc `.claude/instructions/` tương ứng trước khi code |
| 5 | **Build 0 lỗi** trước khi commit |
| 6 | **Xóa record lỗi trước khi retry**: tránh duplicate data. Dùng API Delete (nếu có) hoặc xóa trực tiếp MongoDB |
| 7 | **Xử lý từng record**: mỗi record độc lập — 1 record fail không chặn các record khác |
| 8 | **So sánh từng cột**: không bỏ sót bất kỳ field nào giữa sample và response |
| 9 | **Cập nhật tài liệu sau cùng**: mọi thay đổi DTO/endpoint phải submit API doc |
| 10 | **GUID → ObjectId**: Khi sample XML có GUID (32 hex không dấu `-`), cắt **24 ký tự CUỐI** làm ObjectId. VD: `196c5f42-52c9-4271-8673-0bda375f912e` → `52c9427186730bda375f912e` |
| 11 | **Nguồn XML cố định**: `sasuco-accounting/KetoanApi/Docs/Tai-lieu-goc/full-sample-data.xml` |
| 12 | **Batch size**: mặc định tối đa 5 bản ghi/batch. Có thể điều chỉnh theo yêu cầu user |

---

## Pipeline 10 bước

```
[1] PARSE XML ──► nhận loại dữ liệu (VD: AccountObject) ──► trích xuất N bản ghi từ XML
        │
        ▼
[2] IDENTIFY ENDPOINT ──► xác định Controller + Route ──► "XIN XÁC NHẬN ENDPOINT"
        │
        ▼
[3] PREPARE BATCH ──► transform XML → Request DTO (GUID→ObjectId, map field, strip system fields)
        │
        ▼
[4] BATCH CREATE ──► gọi POST lần lượt từng record ──► ghi nhận kết quả (thành công / thất bại)
        │
        ▼
[5] BATCH GET & COMPARE ──► GET từng record đã tạo ──► so sánh với sample gốc
        │
        ▼
[6] AGGREGATE ERRORS ──► phân loại lỗi (MISSING_FIELD, TYPE_MISMATCH, VALUE_MISMATCH, MAPPING_ERROR, EXTRA_FIELD)
        │                          │
        │               Phân loại:
        │               - CREATE_FAILED: API Create trả lỗi
        │               - MISSING_FIELD: field có trong sample nhưng thiếu trong response
        │               - TYPE_MISMATCH: kiểu dữ liệu không khớp
        │               - VALUE_MISMATCH: giá trị khác nhau
        │               - MAPPING_ERROR: mapping DTO/document sai
        │               - EXTRA_FIELD: field có trong response nhưng không có trong sample
        │
        ▼
[7] CLEANUP FAILURES ──► DELETE record lỗi (qua API Delete hoặc MongoDB) ──► tránh duplicate
        │
        ▼
[8] PROPOSE FIX ──► bảng tổng hợp lỗi + phương án sửa ──► "XIN XÁC NHẬN GIẢI PHÁP"
        │                          │
        │               Nội dung trình bày:
        │               - Danh sách record đã test (thành công / thất bại)
        │               - Bảng so sánh từng cột cho record lỗi
        │               - Files cần sửa + thay đổi dự kiến
        │               - Rủi ro (nếu có)
        │
        ▼  (user đồng ý)
[9] IMPLEMENT & RETRY ──► sửa code → build → retry batch create → verify lại toàn bộ
        │
        ▼
[10] COMMIT & UPDATE DOCS ──► git commit ──► submit API doc
```

---

## Chi tiết từng bước

### Bước 1 — Parse XML & Trích xuất Dữ liệu

**Đầu vào**: Tên loại dữ liệu (VD: `AccountObject`, `Bank`, `Employee`, `CAReceipt`, `Unit`, ...)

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

**Danh sách loại dữ liệu có trong XML** (để tham khảo):

| Nhóm | Loại dữ liệu |
|------|-------------|
| Danh mục gốc | `Account`, `AccountObject`, `Employee`, `Bank`, `BankAccount`, `Unit`, `Stock`, `FixedAsset`, `FixedAssetCategory`, `InventoryItem`, `InventoryItemCategory`, `BudgetItem`, `ExpenseItem`, `Job`, `ProjectWork`, `OrganizationUnit`, `ContractStatus`, `DebtPeriod`, `PaymentMethodType`, `VoucherType`, `CurrencyUnit` (CCY), `PurchasePurpose`, `ResourcesTaxTable`, `PersonalIncomeTaxRate`, `TimeSheetSign` |
| Mua hàng | `PUOrder`, `PUOrderDetail`, `PUInvoice`, `PUInvoiceDetail`, `PUContract`, `PUVoucher`, `PUVoucherDetail`, `PUDiscount`, `PUService`, `PUReturn` |
| Bán hàng | `SAOrder`, `SAOrderDetail`, `SAQuote`, `SAQuoteDetail`, `SAInvoice`, `SAInvoiceReference`, `SAVoucher`, `SAVoucherDetail`, `SAReturn`, `SAReturnDetail` |
| Quỹ (Cash) | `CAReceipt`, `CAReceiptDetail`, `CAPayment`, `CAPaymentDetail`, `CAAudit`, `CAAuditDetail` |
| Ngân hàng (Bank) | `BADeposit`, `BADepositDetail`, `BAWithDraw`, `BAWithDrawDetail`, `BAInternalTransfer`, `BAInternalTransferDetail` |
| TSCĐ (FixedAsset) | `FADecrement`, `FADecrementDetail`, `FADepreciation`, `FADepreciationDetail`, `FAAudit`, `FixedAssetOpening`, `FixedAssetDetailSource`, `FixedAssetDetailAllocation` |
| Kho (Inventory) | `INInward`, `INInwardDetail`, `INOutward`, `INOutwardDetail`, `INTransfer`, `INTransferDetail`, `OpeningInventoryEntry` |
| Tổng hợp (GL) | `GLVoucherAdvance`, `GLVoucherDetail`, `GLVoucherDetailTax`, `GLVoucherExpense`, `GLVoucherOther`, `GLVoucherProfitAndLoss` |
| Lương (PA) | `PATimeSheet`, `PATimeSheetDetail`, `PASalarySheet`, `PASalarySheetDetail`, `PASalaryExpense` |
| Hóa đơn | `InvTemplate`, `InvType`, `InvSeries`, `IPPublishAnnouncement`, `IPRegister` |
| Thuế (TA) | `TADeclaration`, `TADeclarationDetail`, `TADeclarationAppendix` |
| Khác | `AutoBusiness`, `AccountTransfer`, `AccountDefault`, `AccountObjectBankAccount`, `SUIncrement`, `SUDecrement`, `SUAudit`, `PrepaidExpenses`, `PrepaidExpensesDetail`, `OpeningAccountEntryBank`, `OpeningAccountEntryCustomer`, `OpeningAccountEntryVendor`, `OpeningAccountEntryOther` |

---

### Bước 2 — Xác định Endpoint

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

3. Dùng `mcp__hub-mcp__doc-search-api-docs` để tìm endpoint POST tương ứng:
   ```
   mcp__hub-mcp__doc-search-api-docs query="tạo {dataType}" projectCode="KETOAN_API"
   ```

4. Dùng `get_code_snippet` để đọc Controller, xác nhận route chính xác.

**Output cho user**:

```markdown
## 🔍 Xác định Endpoint cho `{DataTypename}`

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

### Bước 3 — Chuẩn bị Batch Request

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

---

### Bước 4 — Batch Create

**Mục tiêu**: Gọi API POST cho từng record, ghi nhận kết quả.

**Cách thực hiện**:

```powershell
# Base URL — điều chỉnh theo môi trường
$baseUrl = "https://localhost:5001"
$endpoint = "/api/account-object"  # ← từ Bước 2

$results = @()
foreach ($i in 0..($batch.Count - 1)) {
    $body = $batch[$i] | ConvertTo-Json -Depth 10
    try {
        $response = Invoke-RestMethod -Uri "$baseUrl$endpoint" `
            -Method Post -Body $body -ContentType "application/json" `
            -Headers @{ "DomainId" = "68e37f4c19478124076a337e" }
        
        $results += [PSCustomObject]@{
            Index = $i
            Status = if ($response.success) { "SUCCESS" } else { "FAILED" }
            Id = $response.data.id
            Message = $response.message
            MessageCode = $response.messageCode
            Sample = $batch[$i]
            Response = $response.data
        }
        Write-Host "[$i] ✅ Thành công — ID: $($response.data.id)" -ForegroundColor Green
    }
    catch {
        $results += [PSCustomObject]@{
            Index = $i
            Status = "ERROR"
            Id = $null
            Message = $_.Exception.Message
            MessageCode = $null
            Sample = $batch[$i]
            Response = $null
        }
        Write-Host "[$i] ❌ Lỗi: $($_.Exception.Message)" -ForegroundColor Red
    }
}
```

**Xử lý kết quả**:
- Nếu `response.success == true` → lưu `id` để dùng ở Bước 5
- Nếu `response.success == false` → ghi nhận `MessageCode` + `Message`
- Nếu HTTP error (4xx, 5xx) → ghi nhận status code + message
- **1 record fail không dừng batch** — tiếp tục với record tiếp theo

**Bảng kết quả Create**:

```markdown
## 📤 Kết quả Batch Create — `{dataType}`

| # | Trạng thái | ID | Message |
|---|-----------|-----|---------|
| 0 | ✅ SUCCESS | `abc123...` | |
| 1 | ✅ SUCCESS | `def456...` | |
| 2 | ❌ FAILED | — | `Mã đối tượng đã tồn tại` |
| 3 | ✅ SUCCESS | `ghi789...` | |
| 4 | ❌ ERROR | — | `HTTP 400: Bad Request` |

**Thành công**: 3/5 | **Thất bại**: 2/5
```

---

### Bước 5 — Batch Get & Compare

**Mục tiêu**: Với mỗi record đã tạo thành công, gọi GET/{id} và so sánh với sample gốc.

**Cách thực hiện**:

```powershell
# Chỉ xử lý record có Status = "SUCCESS"
$compareResults = @()
foreach ($result in $results | Where-Object { $_.Status -eq "SUCCESS" }) {
    $getResponse = Invoke-RestMethod -Uri "$baseUrl$endpoint/$($result.Id)" -Method Get `
        -Headers @{ "DomainId" = "68e37f4c19478124076a337e" }
    
    # So sánh từng field
    $comparison = Compare-RecordFields -Sample $result.Sample -Response $getResponse.data
    $compareResults += $comparison
}
```

**Hàm so sánh**:

```powershell
function Compare-RecordFields {
    param($Sample, $Response)
    
    $fields = @()
    $sampleProps = $Sample.PSObject.Properties
    
    foreach ($prop in $sampleProps) {
        $sampleValue = $prop.Value
        $responseValue = $Response.$($prop.Name)
        
        $status = "MATCH"
        $note = ""
        
        if ($null -eq $responseValue -and $null -ne $sampleValue) {
            $status = "MISSING_FIELD"
            $note = "Field có trong sample nhưng thiếu trong response"
        }
        elseif ($null -ne $responseValue -and $null -eq $sampleValue) {
            $status = "EXTRA_FIELD"
            $note = "Field hệ thống tự sinh"
        }
        elseif ($sampleValue.ToString() -ne $responseValue.ToString()) {
            $status = "VALUE_MISMATCH"
            $note = "Sample: '$sampleValue' ≠ Response: '$responseValue'"
        }
        
        $fields += [PSCustomObject]@{
            Field = $prop.Name
            SampleValue = $sampleValue
            ResponseValue = $responseValue
            Status = $status
            Note = $note
        }
    }
    return $fields
}
```

**Output so sánh** (hiển thị cho record đầu tiên, các record khác chỉ hiển thị nếu có lỗi):

```markdown
## 🔍 So sánh Dữ liệu — Record #0

| # | Field | Sample | Response | Trạng thái |
|---|-------|--------|----------|-----------|
| 1 | `accountObjectCode` | "NCC006" | "NCC006" | ✅ MATCH |
| 2 | `accountObjectName` | "Công ty Cổ phần Phú Thái" | "Công ty Cổ phần Phú Thái" | ✅ MATCH |
| 3 | `address` | "35 Hoàng Long, Hà Nội" | null | ❌ MISSING_FIELD |
| 4 | `country` | "Việt Nam" | null | ❌ MISSING_FIELD |
| 5 | `gender` | 0 | "0" | ⚠️ TYPE_MISMATCH |
| 6 | `id` | — | "abc123..." | ✅ EXTRA_FIELD |

**Tỷ lệ khớp Record #0**: 4/6 (67%)
```

---

### Bước 6 — Tổng hợp Lỗi

**Phân loại lỗi toàn batch**:

```powershell
# Gom nhóm lỗi theo loại
$errorSummary = @{
    CREATE_FAILED = @()
    MISSING_FIELD = @{}
    TYPE_MISMATCH = @{}
    VALUE_MISMATCH = @{}
    MAPPING_ERROR = @{}
}
```

**Bảng tổng hợp**:

```markdown
## 📊 Tổng hợp Lỗi — `{dataType}`

### Lỗi Create
| # Record | MessageCode | Message | Nguyên nhân dự kiến |
|----------|-------------|---------|-------------------|
| 2 | `DuplicateCode` | Mã đối tượng đã tồn tại | Trùng mã với record đã import trước đó |

### Lỗi Thiếu Field (MISSING_FIELD)
| Field | Số record bị ảnh hưởng | Ghi chú |
|-------|----------------------|---------|
| `address` | 5/5 | Thiếu trong Response DTO |
| `country` | 5/5 | Thiếu trong Response DTO |
| `maximizeDebtAmount` | 5/5 | Thiếu trong Response DTO |

### Lỗi Kiểu Dữ liệu (TYPE_MISMATCH)
| Field | Sample Type | Response Type | Số record |
|-------|-------------|---------------|-----------|
| `gender` | int | string | 5/5 |
| `accountObjectType` | int | string | 5/5 |

### Lỗi Giá trị (VALUE_MISMATCH)
| Field | Sai khác | Số record |
|-------|---------|-----------|
| — | — | 0 |

**Tổng**: 3 loại lỗi, ảnh hưởng 5/5 record
```

---

### Bước 7 — Cleanup Failures (Xóa record lỗi)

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

**Nếu không có API Delete** → xóa trực tiếp qua MongoDB:

```powershell
# Dùng mcp__hub-mcp__db-get-record-detail để xác nhận record
# Sau đó dùng MongoDB shell hoặc code để xóa
```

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

### Bước 8 — Đề xuất Phương án Sửa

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

---

### Bước 9 — Implement & Retry

Sau khi user duyệt:

#### 9a. Implement

1. Đọc các file cần sửa bằng tool `Read` hoặc MCP `get_code_snippet`
2. Sửa code (ưu tiên tool `Edit`, gọi lần lượt cho từng file)
3. Build kiểm tra:
   ```powershell
   dotnet build c:\Users\sasuco-tuan\Source\Sasuco\sasuco-accounting\KetoanApi\KetoanApi.csproj
   ```
4. Nếu có lỗi compile → sửa ngay → build lại
5. **Xác nhận build OK** trước khi retry

#### 9b. Retry Batch

```powershell
# Restart service nếu cần (dùng dotnet watch hoặc build lại)
# Chạy lại Bước 4 → Bước 5 → Bước 6
```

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

### Bước 10 — Commit & Cập nhật Tài liệu

#### 10a. Commit Code

```markdown
Dùng skill `commit-local-push-server` để commit.
```

Message format:
```
fix(scope): sửa lỗi mapping API batch import {dataType}

- Thêm field Address, Country, MaximizeDebtAmount vào {Type}Response
- Sửa enum serialize Gender, AccountObjectType → JsonStringEnumConverter
- Sửa mapper profile cho đầy đủ field

Build OK, 0 error. Retry batch — 100% match (5/5 records).
```

#### 10b. Cập nhật Tài liệu API

```markdown
Dùng skill `submit-api-doc` để cập nhật tài liệu endpoint nếu DTO thay đổi.
```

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

---

## Công cụ & Skill liên quan

| Khi cần | Dùng |
|---------|------|
| Xác định entity type, chọn MCP tool | `xac-dinh-codebase` |
| Tìm Controller/Route | `search_graph` (MCP) |
| Tìm endpoint API | `mcp__hub-mcp__doc-search-api-docs` |
| Đọc source code C# | `get_code_snippet` (MCP) |
| Khám phá kiến trúc | `get_architecture` (MCP) |
| Sửa nhiều file cùng lúc | `Edit` (gọi lần lượt cho từng file) |
| Review code độc lập | `agent-reviewer` (subagent) |
| Commit code | `commit-local-push-server` |
| Cập nhật tài liệu API | `submit-api-doc` |
| Gọi API test | `Invoke-RestMethod` (PowerShell) |
| Parse XML | `[xml]` (PowerShell) |
| Xóa record trực tiếp MongoDB | `mcp__hub-mcp__db-get-record-detail` |
| Kiểm thử đơn lẻ 1 endpoint | `endpoint-verification-deepseek` |

---

## Khác biệt với `endpoint-verification-deepseek`

| Tiêu chí | endpoint-verification-deepseek | verify-import-data |
|----------|-------------------------------|-------------------------|
| Phạm vi | 1 record / 1 endpoint | N records / 1 loại dữ liệu |
| Nguồn dữ liệu | XML hoặc SQL Server | **Cố định**: `full-sample-data.xml` |
| Xử lý lỗi | Dừng pipeline | Tiếp tục với record khác |
| Cleanup | Không | Xóa record lỗi trước retry |
| Retry | Thủ công | Tự động sau khi implement |
| Đầu vào | Controller/Endpoint | **Tên loại dữ liệu** (VD: AccountObject) |
| Output | So sánh 1 record | So sánh toàn batch + tổng hợp |