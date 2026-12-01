# Rule 01 - Pipeline 2 chế độ (Chi tiết 1 voucher / Toàn bộ)

## Chế độ A: So sánh CHI TIẾT 1 voucher (có RefNo)

```
[1] KẾT NỐI ──► MISA SQL Server + MongoDB
        │
        ▼
[2] ĐỌC NGUỒN ──► SELECT * FROM {VoucherTable} WHERE RefNoFinance='{RefNo}'
                ──► SELECT * FROM {DetailTable} WHERE RefID=...
                ──► db.{collection}.find({"refNo": "{RefNo}", "isDeleted": False})
        │
        ▼
[3] SO SÁNH HEADER ──► So sánh từng field voucher header
        │              (refNo, refDate, postedDate, totalAmount, currencyId, exchangeRate, journalMemo, refType...)
        │
        ▼
[4] SO SÁNH GENERAL LEDGER ──► Join qua (RefNo, AccountNumber)
        │                      So sánh 18 cột: RefId, RefNo, RefDate, RefType, PostedDate,
        │                      AccountNumber, CounterAccountNumber, AccountObjectID, BranchID,
        │                      CurrencyID, DebitAmount, CreditAmount, DebitAmountOC,
        │                      CreditAmountOC, ExchangeRate, EntryType, InventoryItemId, Description
        │
        ▼
[5] SO SÁNH ACCOUNT OBJECT LEDGER ──► Chỉ so sánh nếu TK thuộc nhóm theo dõi đối tượng
        │                             (131, 331, 141, 334, 138, 338)
        │                             Nếu cả 2 bên = 0 → ĐÚNG
        │                             So sánh 21 cột: AccountNumber, AccountObjectID, DebitAmount,
        │                             CreditAmount, DebitAmountOC, CreditAmountOC, ExchangeRate,
        │                             EntryType, EmployeeID, InvNo, InvDate, DueDate, Description...
        │
        ▼
[6] SO SÁNH TAX LEDGER ──► Chỉ với CAPayment có VAT
        │                  So sánh 32 cột: TaxCode, TaxRate, TaxAmount, TaxAmountOC,
        │                  DeductibleTaxAmount, DeductibleTaxAmountOC, RevenueAmount,
        │                  InvDate, InvSeries, InvNo, InvTemplateNo, AccountNumber,
        │                  AccountObjectID, EmployeeID, InventoryItemID, Quantity...
        │
        ▼
[7] SO SÁNH SALE/PURCHASE/INVENTORY ──► Cảnh báo nếu có (thường = 0 cho Cash)
        │                                Nếu ≠ 0 → so sánh đầy đủ theo bảng mapping (`02-mapping-field-6-so.rule.md`)
        │
        ▼
[8] TỔNG KẾT ──► Bảng tổng kết 6 sổ: ✅ KHỚP / ❌ SAI / ⚠️ CÓ SAI
```

## Chế độ B: So sánh TOÀN BỘ (không có RefNo)

```
[1] KẾT NỐI ──► MISA SQL Server + MongoDB
        │
        ▼
[2] LOAD TOÀN BỘ ──► Load tất cả voucher từ MISA và MongoDB
        │            ──► Load tất cả GL entries (filter RefType cash: 1010-1022)
        │
        ▼
[3] SO SÁNH HEADER ──► Thống kê: RefNo chung, chỉ MISA, chỉ Mongo
        │              ──► So sánh từng field: % khớp, % gần khớp (>80%), % không khớp
        │
        ▼
[4] SO SÁNH GENERAL LEDGER ──► Gom nhóm theo (RefNo, AccountNumber)
        │                      ──► So sánh tổng Debit/Credit từng nhóm
        │                      ──► Liệt kê: thiếu bút toán, thừa bút toán, lệch số tiền
        │
        ▼
[5] SO SÁNH TAX ──► Chỉ với CAPayment. So sánh 32 cột theo mapping TaxLedger (`02-mapping-field-6-so.rule.md`).
        │
        ▼
[6] SO SÁNH ACCOUNT OBJECT LEDGER ──► Chỉ TK 131/331/141/334/138/338.
        │                               So sánh 21 cột theo mapping AccountObjectLedger.
        │
        ▼
[7] SO SÁNH SALE/PURCHASE/INVENTORY ──► Cảnh báo nếu ≠ 0 (thường = 0 với Cash).
        │                                So sánh đầy đủ theo mapping SaleLedger/PurchaseLedger/InventoryLedger.
```

> Mapping field chi tiết từng sổ (dùng khi sinh script Step 2 hoặc phân tích sai khác Step 5) → nạp `02-mapping-field-6-so.rule.md` **chỉ khi cần đúng field**, không nạp trước nếu chỉ đang ở bước tổng kết/báo cáo.
