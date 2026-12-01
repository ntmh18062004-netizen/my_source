# Rule 05 - Posting Pattern (Delete-before-repost) & Troubleshooting

## Posting Pattern: Delete-before-repost PHẢI dùng RefId

> **Bài học từ Bug OpeningAccountEntryOther**: Khi 2 bản ghi nguồn có cùng key nghiệp vụ nhưng khác nhau (VD: AccountNumber=1111, 1 VND + 1 USD), `DeleteXxxByKeyAsync` dùng key nghiệp vụ sẽ xóa nhầm GL của bản ghi kia.

### Nguyên tắc

| # | Nguyên tắc |
|---|-----------|
| 1 | **Luôn dùng `RefId`** khi xóa GL trước khi ghi sổ lại — `RefId` là ObjectId của document nguồn, định danh duy nhất |
| 2 | **`GeneralLedgerDocument.RefId` đã có sẵn** — KHÔNG cần thêm field mới |
| 3 | **Set `RefId = sourceDoc.Id`** khi tạo GL entry trong `CreateGlFromXxx` |
| 4 | **Thêm `refId` parameter vào `DeleteXxxByKeyAsync`** — đặt SAU `CancellationToken ct` với default value `null` để không break caller cũ |
| 5 | **Filter `refId` trong điều kiện xóa** — chỉ khi `!string.IsNullOrEmpty(refId)` mới thêm filter |

### Mẫu code

```csharp
// Repository interface — thêm refId SAU CancellationToken
Task<long> DeleteOPNByObjectKeyAsync(string domainId, int fiscalYear, int refType, 
    string accountNumber, string? accountObjectId, CancellationToken ct = default, 
    string? refId = null);

// Repository implementation — filter RefId nếu có
if (!string.IsNullOrEmpty(refId))
    conditions.Add(f.Eq(x => x.RefId, refId));

// Posting service — CreateGl gán RefId
private static GeneralLedgerDocument CreateGlFromOther(OpeningAccountEntryOtherDocument o, 
    string uid, DateTime now) => new()
{
    // ... other fields ...
    RefId = o.Id,  // ← LIÊN KẾT TỚI DOCUMENT NGUỒN
};

// Posting service — truyền doc.Id vào delete
await _glRepo.DeleteOPNByObjectKeyAsync(doc.DomainId, doc.RefDate.Year, doc.RefType, 
    doc.AccountNumber, doc.AccountObjectID, ct, doc.Id);
```

### Dấu hiệu bug này

- Dùng `RefNo + AccountNumber` hoặc key nghiệp vụ để xóa → GL bị thiếu khi có bản ghi trùng key
- Verify: `MATCH < N` (GL ít hơn document nguồn)
- Kiểm tra DB: document nguồn `isPosted=true` nhưng GL tương ứng `isDeleted=true`

## Troubleshooting

| Vấn đề | Nguyên nhân | Cách xử lý |
|--------|------------|------------|
| `pyodbc.Error: Login failed` | Sai credentials SQL Server | Kiểm tra `.env` |
| `ServerSelectionTimeoutError` | Không kết nối được MongoDB | Kiểm tra VPN + URI |
| Tiếng Việt hiển thị lỗi font | Encoding console Windows | Thêm `sys.stdout.reconfigure(encoding='utf-8')` |
| GL entries = 0 nhưng MISA có | RefType filter sai | Cash: RefType 1010-1022 |
| RefNo chung = 0 | Import chưa chạy hoặc khác DomainId | Kiểm tra DomainId = `68e37f4c19478124076a337e` |
| Lệch RefDate 1 ngày | Timezone UTC vs GMT+7 | Dùng `.strftime("%Y-%m-%d")` để so sánh |
| Description có prefix "Đối ứng: XXX \|" | Code cũ chưa được fix | Sửa CashPostingService.cs |
| **GL bị thiếu (MATCH < N), isDeleted=true** | **Delete-before-repost dùng key nghiệp vụ thay vì RefId** | **Xem section "Posting Pattern: Delete-before-repost PHẢI dùng RefId" ở trên** |
