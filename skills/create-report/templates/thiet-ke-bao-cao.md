# Thiết kế báo cáo: {TÊN BÁO CÁO TIẾNG VIỆT}

> Mã SP MISA: `{TenProcedureMISA}`
> Ngày thiết kế: {dd/MM/yyyy}

---

## 1. Nguồn dữ liệu

| Mục | Giá trị |
|-----|---------|
| Bảng MISA gốc | `{TenBang}` |
| Document MongoDB | `{TenDocument}` |
| Collection | `{TenCollection}` |
| Read-store interface | `I{Nguon}ReadStore` (có sẵn / tạo mới) |

## 2. Tham số đầu vào (DTO Request)

| # | Field | Kiểu | Bắt buộc | Mặc định | Map SP MISA | Ghi chú |
|---|-------|------|----------|----------|-------------|---------|
| 1 | PeriodType | enum | Có | ThisMonth | — | Kỳ báo cáo |
| 2 | FromDate | DateTime? | (tuỳ) | null | @FromDate | |
| 3 | ToDate | DateTime? | (tuỳ) | null | @ToDate | |
| 4 | CurrencyID | string | Không | "VND" | @CurrencyID | |
| 5 | {Param1} | {type} | {Có/Không} | {default} | @{ParamMISA} | |
| ... | ... | ... | ... | ... | ... | |
| N | Page | int | Có | 1 | — | Phân trang |
| N+1 | Limit | int | Có | 50 | — | |

### Tham số MISA bị bỏ (ignore list)

| Tham số | Lý do |
|---------|-------|
| @IsWorkingWithManagementBook | Quyết định kiến trúc: mặc định 0 |
| @DisplayOnBook | Quyết định kiến trúc: mặc định 0 |
| @IncludeDependentBranch | Multi-branch chưa support |

## 3. Output columns (DTO Response)

### Cấu trúc hiển thị

- [ ] **Phẳng** (danh sách dòng đơn)
- [ ] **Nhóm theo:** {tiêu chí nhóm}
- [ ] Có dòng **Số dư đầu kỳ**: {Có/Không}
- [ ] Có dòng **Cộng**: {Có/Không}
- [ ] Có dòng **Tổng cộng**: {Có/Không}
- [ ] Có **lũy kế** (số dư sau mỗi dòng): {Có/Không}

### Danh sách cột

| # | Cột | Kiểu | Nguồn | Tính toán? | Ghi chú |
|---|-----|------|-------|-----------|---------|
| 1 | PostedDate | DateTime | Document.PostedDate | Không | |
| 2 | RefNo | string | Document.RefNo | Không | |
| ... | ... | ... | ... | ... | |
| N | Balance | decimal | — | Có | Lũy kế = trước + Debit - Credit |

### Cột bị bỏ (ignore list)

| Cột MISA | Lý do |
|----------|-------|
| CustomField1 | Quyết định kiến trúc |
| ... | ... |
| MasterCustomField1 | Quyết định kiến trúc |
| ... | ... |

## 4. Logic nghiệp vụ (ReportService)

### Bước 1 — Resolve kỳ
```
(fromDate, toDate) = ReportPeriodResolver.Resolve(PeriodType, FromDate, ToDate)
fromInclusive = fromDate.Date
toExclusive = toDate.Date.AddDays(1)
```

### Bước 2 — Lấy số dư đầu kỳ
```
openingByLeaf = store.GetOpeningBalancesAsync(domainId, prefixes, fromInclusive, toExclusive, currencyId)
```
Logic: `PostedDate < fromInclusive` + OPN trong `[fromInclusive, toExclusive)`

### Bước 3 — Lấy bút toán phát sinh
```
entries = store.GetEntriesAsync(domainId, prefixes, fromInclusive, toExclusive, currencyId)
```
Logic: `PostedDate` trong `[fromInclusive, toExclusive)`, loại trừ OPN, sort `(PostedDate, RefDate, RefNo, Id)`

### Bước 4 — Xử lý
```
{Liệt kê các bước xử lý cụ thể}
```

### Bước 5 — Tính tổng cộng
```
{Phương pháp tính tổng cộng, tránh double-count}
```

### Bước 6 — Phân trang
```
PageGroups(groups, page, limit) — phân trang trong bộ nhớ
```

## 5. Endpoint

| Method | Route | Mô tả |
|--------|-------|-------|
| POST | `api/accouting/v1/reports/{ten-bao-cao}/search` | Lấy dữ liệu báo cáo |
| GET | `api/accouting/v1/reports/{ten-bao-cao}/default` | Lấy tham số mặc định |

## 6. Index MongoDB

```javascript
// Index cho shape query
db.{collection}.createIndex(
  { domainId: 1, accountNumber: 1, postedDate: 1, isDeleted: 1 },
  { name: "idx_{collection}_domain_account_posteddate" }
);
```

## 7. DI Registration

```csharp
// Trong ServiceRegistrationExtensions.cs
services.AddScoped<I{Nguon}ReadStore, Mongo{Nguon}ReadStore>();
services.AddScoped<I{TenBaoCao}ReportService, {TenBaoCao}ReportService>();
services.AddScoped<IValidator<{TenBaoCao}Query>, {TenBaoCao}QueryValidator>();
```

## 8. Checklist file

| File | Loại | Trạng thái |
|------|------|-----------|
| `DTOs/Request/Reports/{TenBaoCao}Query.cs` | ✨ feat | ⬜ |
| `DTOs/Response/Reports/{TenBaoCao}Response.cs` | ✨ feat | ⬜ |
| `Validators/Reports/{TenBaoCao}QueryValidator.cs` | ✨ feat | ⬜ |
| `Services/Reports/Models/{Model}.cs` | ✨ feat / 🔄 refactor | ⬜ |
| `Services/Reports/Stores/I{Nguon}ReadStore.cs` | ✨ feat / 🔄 refactor | ⬜ |
| `Services/Reports/Stores/Mongo{Nguon}ReadStore.cs` | ✨ feat / 🔄 refactor | ⬜ |
| `Services/Reports/I{TenBaoCao}ReportService.cs` | ✨ feat | ⬜ |
| `Services/Reports/{TenBaoCao}ReportService.cs` | ✨ feat | ⬜ |
| `Controllers/Business/Reports/{Nhom}ReportController.cs` | ✨ feat | ⬜ |
| `Extensions/ServiceRegistrationExtensions.cs` | 🔄 refactor | ⬜ |
| `Docs/Tai-lieu-phan-tich/9.bao-cao/{NN}-{ten-bao-cao}.md` | 📝 doc | ⬜ |
