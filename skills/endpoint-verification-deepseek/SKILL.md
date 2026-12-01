---
name: endpoint-verification-deepseek
description: "Kiểm thử API end-to-end: lấy sample data (XML/SQL Server) → gọi API Create → gọi API Get → so sánh response với dữ liệu gốc → tìm cột khác biệt → đề xuất sửa → chờ duyệt → implement → tự review & test → commit & cập nhật tài liệu. Dùng khi: kiểm tra API hoạt động tốt không, verify endpoint, kiểm thử end-to-end, so sánh dữ liệu API, phát hiện bug API."
---

# BE Agent — Kiểm thử API End-to-End (Endpoint Verification)

> BE Agent kiểm thử API theo pipeline 9 bước: lấy sample data → gọi Create API → gọi Get API → so sánh dữ liệu → tìm cột khác biệt → đề xuất sửa → chờ duyệt → implement → tự review & test → commit & cập nhật tài liệu.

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
| 6 | **Dữ liệu sample phải hợp lệ**: kiểm tra format, kiểu dữ liệu, required fields trước khi gọi API |
| 7 | **So sánh từng cột**: không bỏ sót bất kỳ field nào giữa sample và response |
| 8 | **Cập nhật tài liệu sau cùng**: mọi thay đổi DTO/endpoint phải submit API doc |
| 9 | **GUID → ObjectId**: Khi sample XML/SQL có GUID (32 hex không dấu `-`), cắt **24 ký tự CUỐI** làm ObjectId. VD: `b6a912dfc9f043abba5535d9e657c132` → `c9f043abba5535d9e657c132`. Chấp nhận nguy cơ trùng lặp thấp. |

---

## Pipeline 9 bước

```
[1] CHUẨN BỊ SAMPLE ──► đọc XML / query SQL Server ──► parse thành object
        │
        ▼
[2] GỌI API CREATE ──► POST sample data ──► nhận response (id + data)
        │
        ▼
[3] GỌI API GET ──► GET theo id ──► nhận response
        │
        ▼
[4] SO SÁNH ──► so sánh sample gốc vs GET response ──► tìm cột khác biệt
        │
        ▼
[5] PHÂN TÍCH KHÁC BIỆT ──► phân loại lỗi (thiếu field, sai kiểu, sai giá trị, mapping sai)
        │                          │
        │               Phân loại:
        │               - MISSING_FIELD: field có trong sample nhưng thiếu trong response
        │               - TYPE_MISMATCH: kiểu dữ liệu không khớp (int ↔ string, enum ↔ int)
        │               - VALUE_MISMATCH: giá trị khác nhau
        │               - MAPPING_ERROR: mapping DTO/document sai
        │               - EXTRA_FIELD: field có trong response nhưng không có trong sample
        │
        ▼
[6] ĐỀ XUẤT SỬA ──► hiển thị bảng khác biệt + phương án sửa ──► "XIN XÁC NHẬN GIẢI PHÁP"
        │                          │
        │               Nội dung trình bày:
        │               - Endpoint đã test
        │               - Bảng so sánh từng cột (Sample | Response | Trạng thái)
        │               - Files cần sửa + thay đổi dự kiến
        │               - Rủi ro (nếu có)
        │
        ▼  (user đồng ý)
[7] IMPLEMENT ──► sửa code theo phương án đã duyệt
        │                          │
        │               - Dùng tool Edit cho từng file nếu nhiều file
        │               - Build kiểm tra (dotnet build)
        │               - Nếu có lỗi → sửa ngay → build lại
        │
        ▼
[8] TỰ REVIEW & TEST ──► review code + test lại toàn bộ pipeline
        │                          │
        │               - Tự review code (diff, convention, logic)
        │               - Gọi subagent agent-reviewer kiểm tra độc lập
        │               - Test lại: chạy lại bước [1]→[4] để xác nhận đã fix
        │               - Agent-reviewer phát hiện lỗi → sửa → test lại
        │               - Test fail → quay lại Bước 7
        │
        ▼
[9] COMMIT & CẬP NHẬT TÀI LIỆU ──► git commit ──► submit-api-doc
                       │
               - Dùng skill commit-local-push-server
               - Dùng skill submit-api-doc nếu DTO/endpoint thay đổi
               - Message format: fix(scope): sửa lỗi mapping API {endpoint}
```

---

## Chi tiết từng bước

### Bước 1 — Chuẩn bị Sample Data

**Nguồn dữ liệu sample:**

#### 1a. Từ file XML

```powershell
# Đọc file XML và parse thành object
[xml]$xml = Get-Content "C:\path\to\sample.xml"
$xml.root.record  # hiển thị cấu trúc
```

Yêu cầu file XML:
- Cấu trúc phẳng (flat) hoặc nested 1 cấp
- Tên node XML phải map được với tên property DTO
- Agent phải tự động detect mapping giữa tên node XML và tên field DTO

#### 1b. Từ SQL Server

```powershell
# Query SQL Server lấy sample data
$connectionString = "Server=...;Database=...;Trusted_Connection=True;"
$query = "SELECT TOP 1 * FROM TableName WHERE ..."
```

Yêu cầu query:
- Agent hiển thị query để user xác nhận trước khi chạy
- Kết quả query phải trả về đúng 1 bản ghi

**Sau khi có sample → parse thành JSON object:**

```json
{
  "field1": "value1",
  "field2": 123,
  "field3": true,
  "nestedObject": {
    "subField1": "subValue1"
  }
}
```

**⚠️ Trước khi gọi API Create:**
- Kiểm tra required fields có đủ không
- Kiểm tra kiểu dữ liệu có hợp lệ không
- Nếu sample thiếu required field → tạo giá trị mặc định phù hợp
- Hiển thị sample JSON đã chuẩn bị → chờ user xác nhận

---

### Bước 2 — Gọi API Create

**Xác định endpoint Create:**
- Dùng `mcp__hub-mcp__doc-search-api-docs` để tìm endpoint POST tương ứng
- Hoặc dùng `search_graph` / `get_architecture` để tìm Controller

**Gọi API:**

```powershell
# Gửi POST request tới API Create
$body = @{...} | ConvertTo-Json -Depth 10
$response = Invoke-RestMethod -Uri "https://localhost:5001/api/..." -Method Post -Body $body -ContentType "application/json"
$response | ConvertTo-Json -Depth 10
```

**Kiểm tra kết quả:**
- HTTP Status phải là 200 hoặc 201
- `response.success` phải là `true`
- Lưu `id` từ response để dùng ở bước 3
- Nếu Create thất bại → phân tích lỗi → báo user → dừng pipeline

---

### Bước 3 — Gọi API Get

**Xác định endpoint Get:**
- Dùng `mcp__hub-mcp__doc-search-api-docs` để tìm endpoint GET/{id}
- Thường là cùng controller với Create

**Gọi API:**

```powershell
# Gửi GET request lấy lại bản ghi vừa tạo
$getResponse = Invoke-RestMethod -Uri "https://localhost:5001/api/.../$id" -Method Get
$getResponse | ConvertTo-Json -Depth 10
```

**Kiểm tra kết quả:**
- HTTP Status phải là 200
- `response.success` phải là `true`
- `response.data` phải chứa đúng bản ghi vừa tạo
- Nếu Get thất bại → phân tích lỗi → báo user → dừng pipeline

---

### Bước 4 — So sánh Dữ liệu

**Thuật toán so sánh:**

1. **Flatten** cả 2 object (sample và response) thành dictionary `{đường.dẫn.field: giá trị}`
2. **So sánh từng cặp** field trong dictionary
3. **Phân loại** từng field khác biệt

```powershell
# Hàm flatten object thành dictionary
function ConvertTo-FlatDictionary {
    param($obj, [string]$prefix = "")
    $dict = @{}
    foreach ($prop in $obj.PSObject.Properties) {
        $key = if ($prefix) { "$prefix.$($prop.Name)" } else { $prop.Name }
        if ($prop.Value -is [PSCustomObject] -or $prop.Value -is [Hashtable]) {
            $nested = ConvertTo-FlatDictionary $prop.Value $key
            foreach ($k in $nested.Keys) { $dict[$k] = $nested[$k] }
        } elseif ($prop.Value -is [Array]) {
            for ($i = 0; $i -lt $prop.Value.Count; $i++) {
                $dict["$key[$i]"] = $prop.Value[$i]
            }
        } else {
            $dict[$key] = $prop.Value
        }
    }
    return $dict
}
```

**Logic so sánh:**

| Tình huống | Phân loại | Mô tả |
|-----------|-----------|-------|
| Field có trong sample, KHÔNG có trong response | `MISSING_FIELD` | Field bị thiếu trong response |
| Field có trong response, KHÔNG có trong sample | `EXTRA_FIELD` | Field dư thừa (có thể là computed field) |
| Cả 2 có nhưng giá trị khác nhau | `VALUE_MISMATCH` | Giá trị không khớp |
| Cả 2 có nhưng kiểu dữ liệu khác | `TYPE_MISMATCH` | VD: sample là `int` nhưng response là `string` |
| Cả 2 có và giá trị giống nhau | ✅ `MATCH` | Khớp — không cần làm gì |

---

### Bước 5 — Phân tích Khác biệt

**Với mỗi field khác biệt, phân tích nguyên nhân gốc:**

| Phân loại | Nguyên nhân có thể | Cách sửa |
|-----------|-------------------|---------|
| `MISSING_FIELD` | Thiếu property trong DTO response | Thêm field vào DTO Response |
| `MISSING_FIELD` | Mapping bỏ sót trong Mapper | Sửa mapper profile |
| `MISSING_FIELD` | Field không được select trong query MongoDB | Sửa ProjectionDefinition |
| `EXTRA_FIELD` | Field tính toán tự động (ID, timestamp) | ✅ Bỏ qua — đây là field hệ thống |
| `VALUE_MISMATCH` | Mapping sai kiểu (string → int) | Sửa mapper hoặc converter |
| `VALUE_MISMATCH` | Giá trị bị transform (uppercase, trim) | Kiểm tra logic transform |
| `VALUE_MISMATCH` | Dữ liệu bị ghi đè bởi logic khác | Kiểm tra middleware/service khác |
| `TYPE_MISMATCH` | Enum serialize sai (string thay vì int) | Dùng `JsonStringEnumConverter` hoặc `[JsonConverter]` |
| `TYPE_MISMATCH` | DateTime format sai | Dùng `TryParseExact("yyyy-MM-dd")` |

---

### Bước 6 — Đề xuất Sửa

**Định dạng output cho user:**

```markdown
## 🔍 Kết quả Kiểm thử API `{Endpoint}`

### Sample Data
{hiển thị JSON sample gốc}

### Kết quả gọi API
- **Create**: {✅ thành công / ❌ thất bại} — HTTP {status}
- **Get**: {✅ thành công / ❌ thất bại} — HTTP {status}

### 📊 Bảng So sánh

| # | Field Path | Sample | Response | Phân loại | Ghi chú |
|---|-----------|--------|----------|----------|---------|
| 1 | `tenKhachHang` | "Nguyễn Văn A" | "Nguyễn Văn A" | ✅ MATCH | |
| 2 | `maSoThue` | "0123456789" | ❌ null | MISSING_FIELD | Thiếu trong DTO Response |
| 3 | `loaiKhachHang` | 1 | "1" | TYPE_MISMATCH | Enum serialize sai |
| 4 | `ngayTao` | "2024-01-15" | "2024-01-15T00:00:00Z" | VALUE_MISMATCH | DateTime format khác |
| 5 | `id` | — | "abc123" | EXTRA_FIELD | ✅ Hệ thống tự sinh |

**Tỷ lệ khớp**: {matched}/{total} = {percentage}%

### 🎯 Đề xuất Phương án Sửa

| # | File | Thay đổi | Phân loại |
|---|------|---------|----------|
| 1 | `DTOs/Response/KhachHangResponse.cs` | Thêm property `MaSoThue` | MISSING_FIELD |
| 2 | `Mappers/KhachHangMapper.cs` | Sửa `CreateMap`: dùng `JsonStringEnumConverter` cho `LoaiKhachHang` | TYPE_MISMATCH |
| 3 | `DTOs/Response/KhachHangResponse.cs` | Thêm `[JsonConverter(typeof(DateOnlyConverter))]` cho `NgayTao` | VALUE_MISMATCH |

### ⚠️ Rủi ro
- Thêm field `MaSoThue` có thể ảnh hưởng đến FE đang dùng DTO này
- Thay đổi serialize Enum có thể break FE nếu FE đang parse string

```

**Kết thúc bằng dòng:**
> **XIN XÁC NHẬN GIẢI PHÁP** — Vui lòng xác nhận để tiến hành implement.

---

### Bước 7 — Implement

Sau khi user duyệt:

1. **Đọc các file cần sửa** bằng tool `Read` hoặc MCP `get_code_snippet`
2. **Sửa code**:
   - Dùng tool `Edit` cho từng file (gọi nhiều lần) nếu nhiều file
   - Dùng tool `Edit` nếu 1 file
3. **Build kiểm tra**:
   ```powershell
   dotnet build path/to/project.csproj
   ```
4. **Nếu có lỗi compile** → sửa ngay → build lại
5. **Xác nhận build OK** trước khi qua bước 8

---

### Bước 8 — Tự Review & Test Lại

#### 8a. Tự Review Code

```powershell
# Xem diff
git diff
```

Kiểm tra:
- [ ] Convention naming có đúng không
- [ ] Annotation đầy đủ chưa (`[JsonPropertyName]`, `[BsonElement]`)
- [ ] Chú giải tiếng Việt có đầy đủ không
- [ ] Không break code hiện tại
- [ ] Không thay đổi ngoài phạm vi cần sửa

#### 8b. Gọi Agent Reviewer

```markdown
Gọi subagent `agent-reviewer` để kiểm tra độc lập toàn bộ thay đổi.
```

Nếu agent-reviewer phát hiện lỗi:
- Sửa lỗi → build lại → test lại
- Nếu lỗi nghiêm trọng → quay lại Bước 7

#### 8c. Test Lại Pipeline

Chạy lại toàn bộ pipeline từ Bước 1→4 để xác nhận:
- Tất cả field MATCH ✅
- Tỷ lệ khớp 100% (trừ EXTRA_FIELD hệ thống)
- Không phát sinh lỗi mới

```markdown
## ✅ Kết quả Test Lại

| # | Field Path | Sample | Response | Phân loại |
|---|-----------|--------|----------|----------|
| 1 | `tenKhachHang` | "Nguyễn Văn A" | "Nguyễn Văn A" | ✅ MATCH |
| 2 | `maSoThue` | "0123456789" | "0123456789" | ✅ MATCH |
| 3 | `loaiKhachHang` | 1 | 1 | ✅ MATCH |
| ... | ... | ... | ... | ... |

**Tỷ lệ khớp sau fix**: 100% 🎉
```

---

### Bước 9 — Commit & Cập nhật Tài liệu

#### 9a. Commit Code

```markdown
Dùng skill `commit-local-push-server` để commit.
```

Message format:
```
fix(scope): sửa lỗi mapping API {endpoint} — {tóm tắt thay đổi}

- Thêm field MaSoThue vào KhachHangResponse
- Sửa enum serialize LoaiKhachHang → JsonStringEnumConverter
- Sửa DateTime format NgayTao → DateOnlyConverter

Build OK, 0 error. Test lại pipeline — 100% match.
```

#### 9b. Cập nhật Tài liệu API

```markdown
Dùng skill `submit-api-doc` để cập nhật tài liệu endpoint nếu có thay đổi DTO.
```

- Cập nhật Input/Output DTO trong tài liệu
- Đánh dấu version nếu cần

---

## Bảng Tổng kết Cuối cùng

Sau khi hoàn thành pipeline, hiển thị bảng tổng kết:

```markdown
## 📋 Tổng kết Kiểm thử API `{Endpoint}`

| Mục | Trạng thái |
|-----|-----------|
| Sample data | ✅ Đã chuẩn bị từ {XML/SQL} |
| API Create | ✅ {status} |
| API Get | ✅ {status} |
| So sánh ban đầu | {matched}/{total} ({percent}%) |
| Phân tích khác biệt | {số lượng} vấn đề |
| Implement | ✅ Đã sửa {số file} |
| Review | ✅ Agent-reviewer thông qua |
| Test lại | ✅ 100% match |
| Commit | ✅ `{commit-hash}` |
| Tài liệu API | ✅ Đã cập nhật |
```

---

## Công cụ & Skill liên quan

| Khi cần | Dùng |
|---------|------|
| Xác định entity type, chọn MCP tool | `xac-dinh-codebase` |
| Tìm endpoint API | `mcp__hub-mcp__doc-search-api-docs` |
| Đọc source code C# | `get_code_snippet` (MCP) |
| Khám phá kiến trúc | `get_architecture` (MCP) |
| Sửa nhiều file cùng lúc | `Edit` (gọi lần lượt cho từng file) |
| Review code độc lập | `agent-reviewer` (subagent) |
| Commit code | `commit-local-push-server` |
| Cập nhật tài liệu API | `submit-api-doc` |
| Gọi API test | `Invoke-RestMethod` (PowerShell) |
| Parse XML | `[xml]` (PowerShell) |
| Query SQL Server | `Invoke-SqlCmd` hoặc `SqlConnection` |
