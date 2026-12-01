# Rule 00 - Nguyên tắc bắt buộc & Danh sách loại dữ liệu

## Nguyên tắc bắt buộc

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

## Pipeline 10 bước (tóm tắt)

```
[1] PARSE XML ──► [2] IDENTIFY ENDPOINT ──► [3] PREPARE BATCH
        │
        ▼
[4] BATCH CREATE ──► [5] BATCH GET & COMPARE ──► [6] AGGREGATE ERRORS
        │
        ▼
[7] CLEANUP FAILURES ──► [8] PROPOSE FIX ──► (user đồng ý)
        │
        ▼
[9] IMPLEMENT & RETRY ──► [10] COMMIT & UPDATE DOCS
```

> Chi tiết từng nhóm bước nằm ở `01-buoc1-3-chuan-bi.rule.md` / `02-buoc4-6-create-compare.rule.md` / `03-buoc7-10-fix-retry-commit.rule.md` — chỉ nạp file tương ứng với bước đang thực hiện.

## Danh sách loại dữ liệu có trong XML (tra cứu khi cần)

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
