# Rule 02 - Bước 4→6: Batch Create, Batch Get & Compare, Tổng hợp Lỗi

## Bước 4 — Batch Create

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

## Bước 5 — Batch Get & Compare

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

## Bước 6 — Tổng hợp Lỗi

**Phân loại lỗi toàn batch**: `CREATE_FAILED`, `MISSING_FIELD`, `TYPE_MISMATCH`, `VALUE_MISMATCH`, `MAPPING_ERROR`, `EXTRA_FIELD`.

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

> ⚠️ **Điểm cắt ngữ cảnh**: nếu batch KHÔNG có lỗi (100% MATCH ngay từ Bước 5) → bỏ qua nhóm bước 7-9, đi thẳng tới Bước 10 (`03-buoc7-10-fix-retry-commit.rule.md`) và gợi ý user `/compact` trước khi chuyển sang loại dữ liệu tiếp theo — không cần giữ lại chi tiết batch Create/Compare đã xong trong context.
> Nếu có lỗi → nạp `03-buoc7-10-fix-retry-commit.rule.md` để tiếp tục Bước 7.
