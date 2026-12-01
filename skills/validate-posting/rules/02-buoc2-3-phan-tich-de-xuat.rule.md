# Rule 02 - Bước 2: Phân tích nguyên nhân & Bước 3: Đề xuất + Chờ duyệt

## Bước 2: Phân tích nguyên nhân sai khác

### 2.1 Xác định hàm posting liên quan

| Loại chứng từ | Service class | Hàm posting |
|--------------|---------------|-------------|
| `CAReceipt` | `CashPostingService` | `PostReceiptAsync` |
| `CAPayment` | `CashPostingService` | `PostPaymentAsync` |
| `BADeposit` | `CashPostingService` | `PostDepositAsync` |
| `BAWithdraw` | `CashPostingService` | `PostWithdrawAsync` |
| `BAInternalTransfer` | `CashPostingService` | `PostInternalTransferAsync` |

### 2.2 Các loại sai khác thường gặp & cách phân tích

| # | Loại sai khác | Cách phát hiện | Hướng fix |
|---|-------------|---------------|-----------|
| 1 | **Sai field mapping** | Field X trong MISA map sai sang field Y trong Mongo | Sửa `BuildGeneralLedgerEntry` để gán đúng field |
| 2 | **Thiếu field** | MISA có field X nhưng Mongo không có | Thêm field vào Document class + thêm gán trong builder |
| 3 | **Sai công thức tính** | DebitAmount/CreditAmount sai | Kiểm tra logic gán DebitAmount/CreditAmount trong builder |
| 4 | **Sai timezone** | RefDate/PostedDate lệch ±7h | Dùng `.AddHours(7)` hoặc `DateTime.SpecifyKind` |
| 5 | **Sai GUID→ObjectId** | AccountObjectID không khớp | Dùng đúng hàm convert (24 ký tự cuối, lowercase) |
| 6 | **Thiếu bút toán** | MISA có GL entry nhưng Mongo không có | Logic `foreach (var detail in ...)` bỏ sót case |
| 7 | **Thừa bút toán** | Mongo có GL entry nhưng MISA không có | Logic xóa trước khi repost chưa đúng |
| 8 | **Sai AccountNumber** | TK nợ/có bị đảo hoặc sai | Kiểm tra `detail.DebitAccount` / `detail.CreditAccount` |
| 9 | **Sai CounterAccount** | TK đối ứng sai | Kiểm tra logic gán `correspondingAccount` |
| 10 | **Sai EntryType** | 1 (Nợ) / 2 (Có) bị đảo | Kiểm tra tham số `entryType` trong builder |

### 2.3 Cách đọc code posting để phân tích

Đọc file `CashPostingService.cs` tại:
```
sasuco-accounting/KetoanApi/Services/Cash/CashPostingService.cs
```

Tập trung vào:
- **`BuildGeneralLedgerEntry`**: các field được gán cho GL
- **`BuildAccountObjectLedgerEntry`**: các field được gán cho AOL
- **`BuildTaxLedgerEntry`**: các field được gán cho TaxLedger
- **Logic gán DebitAmount/CreditAmount**: kiểm tra entryType 1→debit, 2→credit
- **Logic gán CounterAccount**: đối ứng Nợ→Có, Có→Nợ

---

## Bước 3: Đề xuất & Chờ duyệt

### Format báo cáo phân tích

```markdown
## Kết quả đối chiếu: {SessionCode} — {SessionName}

| # | Field | MISA | MongoDB | Trạng thái | Nguyên nhân dự đoán |
|---|-------|------|---------|-----------|-------------------|
| 1 | fieldA | valueA | valueB | ❌ SAI | ... |
| 2 | fieldB | valueX | valueX | ✅ KHỚP | — |

### Nguyên nhân gốc

1. **{nguyên nhân 1}**: mô tả chi tiết...
2. **{nguyên nhân 2}**: mô tả chi tiết...

### Giải pháp đề xuất

1. **{giải pháp 1}**: sửa file X, dòng Y, thay đổi Z...
2. **{giải pháp 2}**: ...

### Code diff đề xuất (nếu có)

```diff
- old code
+ new code
```

> **XIN XÁC NHẬN GIẢI PHÁP** — Vui lòng xác nhận trước khi thực hiện sửa.
```

**Sau khi hiển thị báo cáo → DỪNG, chờ user duyệt. KHÔNG tự động sửa code.**

> ⚠️ **Điểm cắt ngữ cảnh**: khi user gõ "OK"/duyệt giải pháp, gợi ý `/compact` trước khi nạp `03-buoc4-5-unpost-repost-loop.rule.md` — bảng phân tích đã chốt vào báo cáo trên, không cần giữ chi tiết field-by-field trong context khi bắt đầu sửa code.
