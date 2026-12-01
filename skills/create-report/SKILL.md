---
name: create-report
description: "Tạo báo cáo kế toán hoàn chỉnh từ stored procedure MS SQL: phân tích SP → thiết kế → code → review → submit doc → tạo task FE. Dùng khi: làm báo cáo mới từ MS SQL, chuyển đổi báo cáo MS SQL sang Sasuco, tạo sổ sách kế toán, tạo báo cáo từ GeneralLedger/AccountObjectLedger/InventoryLedger/TaxLedger."
---

# Tạo Báo Cáo Kế Toán Từ MS SQL SP — Quy Trình Chuẩn

> Chuyển đổi stored procedure báo cáo từ MS SQL thành báo cáo Sasuco hoàn chỉnh.
> Áp dụng cho mọi báo cáo thuộc `sasuco-accounting/KetoanApi`.

## Khi nào dùng

- Cần tạo báo cáo kế toán mới từ stored procedure MS SQL
- Đã có tên SP (vd: `Proc_GLR_GetGLAccountLedger`) và muốn tạo endpoint tương ứng
- Cần đảm bảo báo cáo đúng kiến trúc, đúng nghiệp vụ, đúng hiệu năng

## Không dùng khi

- Sửa báo cáo đã có (sửa thẳng, không cần skill)
- Tạo CRUD nghiệp vụ (dùng `create-backend-api`)

---

## ⚠️ BẪY QUAN TRỌNG NHẤT — Quy ước KetoanApi khác với skill nền tảng

| Hạng mục | Skill nền tảng nói | KetoanApi THỰC TẾ (dùng cái này) |
|----------|-------------------|----------------------------------|
| ApiFolder | `KetoanHKDApi` | `KetoanApi` (HKD là API riêng) |
| Route prefix | `api/ketoan/v1` | `api/accouting/v1` ⚠️ (giữ nguyên typo "accouting") |
| Tài liệu | `docs/phan-tich-thiet-ke/` | `Docs/Tai-lieu-phan-tich/` |
| Enum | `TaxShare/Enums/` | `Share/Enums/` |
| Document/Repo | `TaxInfrastructure/MongoDb/` | `Infrastructure/MongoDb/` |
| DTO | `DTOs/{Module}/Requests` | `DTOs/Request/{Module}` và `DTOs/Response/{Module}` |

> **Luôn xác minh đường dẫn bằng cách đọc code thật của module lân cận (Cash, Bank, Purchase) TRƯỚC khi tạo file mới.**

---

## 📐 REFERENCE VÀNG — Báo cáo "Sổ chi tiết các tài khoản" đã hoàn thành

Báo cáo đầu tiên của module Reports đã build + verify xong. **Đọc trước khi làm báo cáo mới:**

| Loại | File |
|------|------|
| ADR | `KetoanApi/Docs/Tai-lieu-phan-tich/9.bao-cao/01-quyet-dinh-kien-truc.md` |
| Enum | `Share/Enums/ReportEnums.cs` |
| Period resolver | `Services/Reports/ReportPeriodResolver.cs` — DÙNG CHUNG |
| Models | `Services/Reports/Models/LedgerEntry.cs`, `AccountBalance.cs` |
| Read-store | `Services/Reports/Stores/IGeneralLedgerReadStore.cs` + `MongoGeneralLedgerReadStore.cs` |
| Service | `Services/Reports/GeneralLedgerDetailReportService.cs` |
| DTO | `DTOs/Request/Reports/`, `DTOs/Response/Reports/`, `Validators/Reports/` |
| Controller | `Controllers/Business/Reports/LedgerReportController.cs` |

---

## 📐 KIẾN TRÚC BẤT BIẾN — Mọi báo cáo đều tuân theo

```
Controller ─ DTO ─ Validator ─ ReportService (LOGIC bằng C#)
                                      │
                                      ▼
                        I{Nguồn}ReadStore (interface)  ← ĐIỂM SWAP engine
                                      │
                    ┌─────────────────┴──────────────────┐
          Mongo{Nguồn}ReadStore              ClickHouse{Nguồn}ReadStore (tương lai)
```

**5 nguyên tắc bất biến (từ ADR):**

1. **MongoDB là source of truth** — báo cáo chỉ đọc, không ghi, không cache.
2. **Read-store interface là điểm swap engine duy nhất** — trả dữ liệu THÔ, filter `DomainId` + `Ne(IsDeleted, true)`, sort deterministic `(PostedDate, RefDate, RefNo, Id)`.
3. **Toàn bộ logic nghiệp vụ trong ReportService bằng C#** — roll-up, lũy kế, cộng gộp, dòng Cộng/Tổng cộng.
4. **Model trung lập** (`Services/Reports/Models/`) — KHÔNG tham chiếu Document/driver Mongo.
5. **Chọn engine qua config** (`ReportSettings:ReadStore`).

---

## 🚀 QUY TRÌNH 5 BƯỚC (scripts tự động hóa)

### Bước 1 — Clone + Phân tích MS SQL SP

```powershell
cd sasuco-accounting

# Clone procedure từ MS SQL Server (MISA_SERVER=100.64.0.16\MISASME2022, DB=MISASME2023SampleTT133)
python scripts/clone_ms_procedure.py {TenProcedure} {ten-bao-cao-tieng-viet}

# Phân tích procedure → JSON (trích params, output columns, MISA patterns)
python scripts/analyze_ms_procedure.py ^
    KetoanApi/Docs/Tai-lieu-phan-tich/9.bao-cao/99.procedures/{ten-bao-cao}-{ten-procedure}.sql ^
    --json --json-output analysis.json
```

Kết quả: file `.sql` clone + `analysis.json` (danh sách params, output columns, MISA patterns).

**GATE 1:** ✅ Đã clone procedure thành công, kiểm tra file `.sql` thực tế tồn tại trong `99.procedures/`. Nếu file không tồn tại → **dừng lại, clone ngay, không bỏ qua!**

---

### Bước 2 — Kiểm tra Document fields + Tạo tài liệu thiết kế

```powershell
cd sasuco-accounting

# So sánh output columns MISA với fields trong Document MongoDB
python scripts/check_document_fields.py ^
    --analysis analysis.json ^
    --doc-path Infrastructure/MongoDb/Documents/Ledger/GeneralLedgerDocument.cs

# Sinh file tài liệu thiết kế .md
python scripts/generate_design_doc.py ^
    --analysis analysis.json ^
    --slug "so-chi-tiet-mua-hang" ^
    --name "Sổ chi tiết mua hàng" ^
    --source PurchaseLedger
```

**Nếu thiếu field trong Document → dừng lại, liệt kê danh sách thiếu cho user quyết định.**

**GATE 2:** ✅ Document đủ field (hoặc user đã quyết định xử lý). Tài liệu thiết kế đã có.

---

### Bước 2b — Đối chiếu TOÀN BỘ cột SELECT MISA với DTO Response (⚠️ BẮT BUỘC)

> **Bước này thường xuyên bị sót — hậu quả: DTO Response thiếu cột so với MISA gốc.**

Thực hiện thủ công (không phụ thuộc script):

1. **Mở file `.sql` đã clone** trong `99.procedures/`
2. **Trích xuất TẤT CẢ cột trong SELECT cuối cùng** (bỏ qua CTE/temp table nội bộ, chỉ lấy SELECT output cuối cùng)
3. **Lập bảng đối chiếu 1-1** với DTO Response:

| # | Cột MISA | Kiểu MISA | Có trong Document? | Xử lý | Tên DTO (nếu khác) |
|---|---------|-----------|-------------------|--------|-----|
| 1 | AccountObjectCode | NVARCHAR | ✅ | Giữ nguyên | |
| 2 | RowNum | BIGINT | — | ❌ Bỏ (tự tính) | — |
| 3 | AccountObjectTaxCode | NVARCHAR | ✅ | ✅ Giữ | TaxCode |
| ... | BranchID | UNIQUEIDENTIFIER | ✅ | ❌ Bỏ (multi-branch chưa support) | — |
| ... | CustomField1 | NVARCHAR | — | ❌ Bỏ (quyết định kiến trúc) | — |

**Quy tắc đối chiếu:**
- **Nguyên tắc 1**: Mọi cột MISA PHẢI có mặt trong bảng — không được bỏ sót cột nào
- **Nguyên tắc 2**: Mỗi cột có 1 trong 3 trạng thái: ✅ Giữ (keep) / 🔄 Gộp (merge) / ❌ Bỏ (ignore, kèm lý do)
- **Nguyên tắc 3**: Cột nào không chắc chắn → đánh dấu ⚠️ "XIN XÁC NHẬN"
- **Các cột được phép bỏ (ignore list chuẩn)**:
  - `CustomField1-10`, `MasterCustomField1-10` (quyết định kiến trúc)
  - `BranchID/BranchCode/BranchName` (multi-branch chưa support)
  - `OrganizationUnitID` (multi-branch chưa support)
  - `IsWorkingWithManagementBook`, `DisplayOnBook` (quyết định kiến trúc)
  - `RowNum`, `RowCount` (phân trang tự tính)
- **Các cột NGUYÊN TỆ (OC)**: nếu report hỗ trợ đa tiền tệ → giữ; nếu chỉ VND → có thể bỏ (vì OC = quy đổi)
- **Cột từ AccountObject JOIN** (Tel, Email, ContactName, PaymentTermName, DueTime...): nếu Document có sẵn → giữ; nếu không → đánh dấu cần JOIN từ danh mục
- **Tên cột DTO**: ưu tiên giữ tên MISA gốc, chỉ đổi khi trùng với reserved keyword C# hoặc cần rõ nghĩa hơn

**GATE 2b:** ✅ Bảng đối chiếu đầy đủ 100% cột MISA, mỗi cột có trạng thái rõ ràng → sang Bước 3.

---

### Bước 3 — Review thiết kế

- [ ] Đối chiếu với 5 nguyên tắc bất biến
- [ ] Kiểm tra ignore list (IsWorkingWithManagementBook, DisplayOnBook, CustomField*)
- [ ] Kiểm tra các cột output đã map đủ từ MS SQL chưa
- [ ] Kiểm tra endpoint `/default` cho load tham số lần sau
- [ ] Gọi agent `agent-review-bo-tai-lieu-thiet-ke` (nếu có)

**GATE 3:** ✅ Thiết kế PASS review.

---

### Bước 4 — Sinh boilerplate code + Điền logic

```powershell
cd sasuco-accounting

# Sinh toàn bộ boilerplate C# (DTO, Validator, Service, Controller, DI)
python scripts/generate_report_scaffold.py ^
    --analysis analysis.json ^
    --class-name "PurchaseDetail" ^
    --controller-group "Purchase" ^
    --slug "so-chi-tiet-mua-hang" ^
    --report-name "Sổ chi tiết mua hàng" ^
    --route "purchase-detail"
```

Script tạo đầy đủ: `DTOs/`, `Validators/`, `I*ReportService.cs`, `*ReportService.cs` (có TODO cho MISA patterns), Controller endpoint, DI snippet.

**Việc còn lại (thủ công):**
- [ ] Điền logic nghiệp vụ trong Service (thay thế TODO comments)
- [ ] **Tạo ReadStore nếu chưa có** — nếu script báo `Store: MỚI`, copy từ mẫu:
  ```powershell
  # Copy interface
  copy KetoanApi\Services\Reports\Stores\IGeneralLedgerReadStore.cs KetoanApi\Services\Reports\Stores\I{Nguon}ReadStore.cs
  # Copy implementation
  copy KetoanApi\Services\Reports\Stores\MongoGeneralLedgerReadStore.cs KetoanApi\Services\Reports\Stores\Mongo{Nguon}ReadStore.cs
  ```
  Sau đó sửa tên interface/class, `using`, và query filter bên trong.
- [ ] Điền DI snippet vào `ServiceRegistrationExtensions.cs`
- [ ] Build: `dotnet build KetoanApi/KetoanApi.csproj` → 0 Error

**Quy tắc code:**
- Controller: kế thừa `BaseController`, dùng `OkResult()` (không `Ok()` raw)
- Route: `api/accouting/v1/reports/{ten-bao-cao}/search` và `.../default`
- DateTime: local (`DateTime.Now`), không tự ý UTC
- Enum: serialize số nguyên
- CurrencyID: mặc định `"VND"`, filter ở store (null/VND = bỏ qua)

**Kiểm tra hiệu năng:**
- [ ] Index composite phủ toàn bộ filter + sort: `{ DomainId, AccountNumber, PostedDate, IsDeleted }`
- [ ] Dùng `explain()` verify index → `totalDocsExamined ≈ totalDocsMatched`
- [ ] Không `$lookup/$unwind` — join danh mục bằng C# Dictionary
- [ ] Ước lượng: 500K dòng ≤ 10s từ Mongo → response

**GATE 4:** ✅ Build OK, logic đã điền.

---

### Bước 5 — Verify, Submit doc, Commit

- [ ] **Verify dữ liệu thật:** So sánh số liệu với MS SQL (chạy SP gốc)
- [ ] **Submit API doc** (`submit-api-doc`): `projectCode: "KETOAN"`, `groupCode: "BAO_CAO"`
- [ ] **Tạo task FE** (`inbox-check-manual`): `agentType: 1 (FrontendWeb)`, mô tả form tham số + page kết quả
- [ ] **Review tổng thể:** Rà bảng "Bẫy đã gặp thật" bên dưới → kiểm tra double-count, OPN, sort, phân trang
- [ ] **Commit:** `skill commit-local-push-server`

**GATE 5:** ✅ Báo cáo hoàn chỉnh, sẵn sàng merge.

---

## 📂 CẤU TRÚC FILE (tham chiếu nhanh)

```
KetoanApi/
├── DTOs/Request/Reports/{TenBaoCao}Query.cs        ← sinh tự động
├── DTOs/Response/Reports/{TenBaoCao}Response.cs     ← sinh tự động
├── Validators/Reports/{TenBaoCao}QueryValidator.cs  ← sinh tự động
├── Services/Reports/
│   ├── Stores/I{Nguon}ReadStore.cs                  ← copy từ mẫu + sửa
│   ├── Stores/Mongo{Nguon}ReadStore.cs              ← copy từ mẫu + sửa
│   ├── I{TenBaoCao}ReportService.cs                 ← sinh tự động
│   └── {TenBaoCao}ReportService.cs                  ← sinh tự động + ĐIỀN LOGIC
├── Controllers/Business/Reports/{Nhom}ReportController.cs  ← thêm endpoint
├── Extensions/ServiceRegistrationExtensions.cs      ← thêm DI
└── Docs/Tai-lieu-phan-tich/9.bao-cao/
    ├── 99.procedures/{ten-bao-cao}-{ten-procedure}.sql  ← clone từ MS SQL
    └── {NN}-{ten-bao-cao}.md                        ← sinh tự động
```

---

## 🐛 BẪY ĐÃ GẶP THẬT (kiểm tra trước khi commit)

| # | Bẫy | Phát hiện | Fix |
|---|-----|----------|-----|
| 1 | **Route prefix typo** | Route sai `api/ketoan/v1` | Dùng `api/accouting/v1` (giữ typo trong code hiện tại) |
| 2 | **IsDeleted filter** | `Eq(false)` thay vì `Ne(true)` | Luôn dùng `Ne(IsDeleted, true)` — soft-delete dùng `true`, không phải `false` |
| 3 | **Double-count Tổng cộng** | Roll-up cha-con dẫn đến cộng 2 lần | Tách riêng tổng từ detail (leaf) và tổng từ header cha |
| 4 | **Số dư đầu kỳ chứa OPN** | PostDate < FromDate nhưng PostDate IN kỳ báo cáo | Số dư đầu kỳ = `PostedDate < FromDate`, KHÔNG có exception OPN |
| 5 | **Sort không deterministic** | Thiếu `Id` làm tie-breaker → phân trang lặp dòng | Sort: `(PostedDate, RefDate, RefNo, Id)` — luôn có `Id` cuối |
| 6 | **Phân trang phá lũy kế** | GetEntries phân trang → lũy kế sai | Lấy TOÀN BỘ entries trong kỳ, phân trang SAU khi tính lũy kế |
| 7 | **Enum serialize string** | `JsonStringEnumConverter` → FE parse lỗi | Enum serialize số nguyên (mặc định) |
| 8 | **Không có CurrencyID** | MS SQL có @CurrencyID nhưng DTO thiếu | Mọi báo cáo PHẢI có CurrencyID, mặc định "VND" |
| 9 | **Dùng Ok() thay OkResult()** | Controller trả `Ok()` thay vì helper | Luôn dùng `OkResult()` từ `BaseController` |
| 10 | **IsWorkingWithManagementBook không bỏ** | Copy nguyên xi MS SQL params | Bỏ `@IsWorkingWithManagementBook`, `@DisplayOnBook`, `CustomField*` |

---

## 🥇 QUY TẮC VÀNG MISA (checklist bắt buộc khi điền logic)

- [ ] **Số dư đầu kỳ:** `PostedDate < FromDate` (KHÔNG có OPN exception)
- [ ] **AccountCategoryKind:** Tách Dư Nợ / Dư Có đúng cho số dư đầu kỳ
- [ ] **HAVING filter:** Loại bỏ dòng có tất cả cột số = 0 (ngoại trừ cột text)
- [ ] **Running balance:** Lũy kế = Số dư đầu kỳ + SUM(Phát sinh từ dòng 1 đến dòng hiện tại)
- [ ] **IsSimilarSum:** Nếu có → cộng gộp bút toán trùng ngày/số/thuế suất (chỉ trong detail, không ảnh hưởng tổng)
- [ ] **Số âm trả lại:** Quantity/SalesAmount * (-1) cho dòng trả lại (nếu có)
- [ ] **DebitCreditSwap:** Đảo Nợ/Có cho RefType 354%/355% (nếu có)
- [ ] **SaleLedger:** Đọc thêm CostPrice/Promotion từ SaleLedger (nếu có)
- [ ] **Sort:** `(PostedDate, RefDate, RefNo, Id)` — deterministic
- [ ] **Phân trang:** Lấy toàn bộ → tính toán → phân trang cuối cùng
