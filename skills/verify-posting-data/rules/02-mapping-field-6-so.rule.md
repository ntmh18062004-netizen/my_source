# Rule 02 - Mapping field chi tiết 6 sổ (MISA ↔ MongoDB)

> Chỉ nạp file này khi cần sinh script Python (Step 2) hoặc phân tích sai khác field-by-field (Step 5). Không cần nạp cho các bước tổng hợp/báo cáo cấp cao.

## CAReceipt (Phiếu Thu)

| MISA Field | MongoDB Field | Ghi chú |
|-----------|---------------|---------|
| `RefNoFinance` | `refNo` | |
| `RefDate` | `refDate` | ⚠️ Timezone: MISA GMT+7, Mongo UTC |
| `PostedDate` | `postedDate` | ⚠️ Timezone: MISA GMT+7, Mongo UTC |
| `TotalAmount` | `totalAmount` | |
| `TotalAmountOC` | `totalAmountOC` | |
| `ExchangeRate` | `exchangeRate` | |
| `CurrencyID` | `currencyId` | |
| `JournalMemo` | `journalMemo` | |
| `RefType` | `refType` | 1010 = Phiếu thu tiền mặt |
| `AccountObjectID` | `accountObjectId` | GUID → last24 ObjectId |
| `BranchID` | `organizationUnitId` | GUID → last24 ObjectId |
| `EmployeeID` | `employeeId` | GUID → last24 ObjectId |

## GeneralLedger

> Collection: `accounting_general_ledger`. MISA nguồn: bảng `GeneralLedger`.
> Join MISA ↔ MongoDB qua cặp (`RefNo`, `AccountNumber`).

| # | MISA Field | MongoDB Field | Ghi chú |
|---|-----------|---------------|---------|
| 1 | `RefID` (GUID) | `refId` | GUID → last24 ObjectId. ID chứng từ gốc |
| 2 | `RefNo` | `refNo` | Số chứng từ |
| 3 | `RefDate` | `refDate` | ⚠️ Timezone: MISA GMT+7 ↔ Mongo UTC |
| 4 | `RefType` | `refType` | Loại tham chiếu (1010=PT thu, 1020=PC chi...) |
| 5 | `PostedDate` | `postedDate` | ⚠️ Timezone: MISA GMT+7 ↔ Mongo UTC |
| 6 | `AccountNumber` | `accountNumber` | Số tài khoản |
| 7 | `CorrespondingAccountNumber` | `counterAccountNumber` | TK đối ứng |
| 8 | `AccountObjectID` (GUID) | `accountObjectID` | GUID → last24 ObjectId |
| 9 | `BranchID` (GUID) | `branchID` | GUID → last24 ObjectId |
| 10 | `CurrencyID` | `currencyID` | Mã tiền tệ |
| 11 | `DebitAmount` | `debitAmount` | Số tiền nợ |
| 12 | `CreditAmount` | `creditAmount` | Số tiền có |
| 13 | `DebitAmountOC` | `debitAmountOC` | Nợ nguyên tệ |
| 14 | `CreditAmountOC` | `creditAmountOC` | Có nguyên tệ |
| 15 | `ExchangeRate` | `exchangeRate` | Tỷ giá, mặc định 1 |
| 16 | `EntryType` | `entryType` | 1=Nợ (Debit), 2=Có (Credit) |
| 17 | `InventoryItemID` (GUID) | `inventoryItemId` | GUID → last24 ObjectId. Hàng hóa (module Kho) |
| 18 | `Description` | `description` | **Không** có prefix "Đối ứng: XXX \|" |

## AccountObjectLedger (Sổ công nợ)

> **Điều kiện**: Chỉ so sánh khi tài khoản thuộc nhóm theo dõi đối tượng (131, 331, 141, 334, 138, 338).
> Các TK khác → KHÔNG có AccountObjectLedger → 2 bên = 0 là **ĐÚNG**.

| MISA Field | MongoDB Field | Ghi chú |
|-----------|---------------|---------|
| `RefNo` | `refNo` | Số chứng từ |
| `RefDate` | `refDate` | ⚠️ Timezone |
| `RefType` | `refType` | Loại tham chiếu |
| `PostedDate` | `postedDate` | ⚠️ Timezone |
| `AccountNumber` | `accountNumber` | Số tài khoản công nợ |
| `AccountObjectID` | `accountObjectID` | GUID → last24 ObjectId |
| `AccountObjectName` | `accountObjectName` | Tên đối tượng |
| `BranchID` | `branchID` | GUID → last24 ObjectId |
| `CurrencyID` | `currencyID` | Mã tiền tệ |
| `DebitAmount` | `debitAmount` | Số tiền nợ |
| `CreditAmount` | `creditAmount` | Số tiền có |
| `DebitAmountOC` | `debitAmountOC` | Nợ nguyên tệ |
| `CreditAmountOC` | `creditAmountOC` | Có nguyên tệ |
| `ExchangeRate` | `exchangeRate` | Tỷ giá |
| `EntryType` | `entryType` | 1 = Định khoản thường |
| `EmployeeID` | `employeeID` | GUID → last24 ObjectId (chỉ TK 334) |
| `InvNo` | `invNo` | Số hóa đơn |
| `InvDate` | `invDate` | ⚠️ Timezone |
| `DueDate` | `dueDate` | ⚠️ Timezone |
| `Description` | `description` | Diễn giải |

## TaxLedger (Sổ thuế)

> **Điều kiện**: Chỉ so sánh với **CAPayment** có `IsVAT=True`.
> CAReceipt KHÔNG có VAT → TaxLedger 2 bên = 0 là **ĐÚNG**.
> MISA nguồn: bảng `CAPaymentDetailTax`.

| MISA Field | MongoDB Field | Ghi chú |
|-----------|---------------|---------|
| `RefNo` (qua RefID) | `refNo` | Số chứng từ |
| `RefDate` | `refDate` | ⚠️ Timezone |
| `RefType` | `refType` | Loại tham chiếu |
| `PostedDate` | `postedDate` | ⚠️ Timezone |
| `InvDate` | `invDate` | ⚠️ Timezone, ngày hóa đơn |
| `InvSeries` | `invSeries` | Ký hiệu hóa đơn |
| `InvNo` | `invNo` | Số hóa đơn |
| `InvTemplateNo` | `invTemplateNo` | Mẫu số hóa đơn |
| `CurrencyID` | `currencyID` | Mã tiền tệ |
| `ExchangeRate` | `exchangeRate` | Tỷ giá |
| `TaxCode` | `taxCode` | Mã loại thuế |
| `TaxName` | `taxName` | Tên loại thuế |
| `AccountNumber` | `accountNumber` | TK thuế (VD: 1331, 3331) |
| `TaxRate` | `taxRate` | Thuế suất (%) |
| `TaxAmountOC` | `taxAmountOC` | Tiền thuế nguyên tệ |
| `TaxAmount` | `taxAmount` | Tiền thuế quy đổi |
| `DeductibleTaxAmountOC` | `deductibleTaxAmountOC` | Thuế được khấu trừ nguyên tệ |
| `DeductibleTaxAmount` | `deductibleTaxAmount` | Thuế được khấu trừ |
| `RevenueAmountOC` | `revenueAmountOC` | Doanh thu tính thuế nguyên tệ |
| `RevenueAmount` | `revenueAmount` | Doanh thu tính thuế |
| `Description` | `description` | Diễn giải |
| `JournalMemo` | `journalMemo` | Ghi chú |
| `AccountObjectID` | `accountObjectID` | GUID → last24 ObjectId |
| `AccountObjectName` | `accountObjectName` | Tên đối tượng |
| `EmployeeID` | `employeeID` | GUID → last24 ObjectId |
| `OrganizationUnitID` | `organizationUnitID` | GUID → last24 ObjectId |
| `InventoryItemID` | `inventoryItemID` | GUID mặt hàng |
| `InventoryItemCode` | `inventoryItemCode` | Mã mặt hàng |
| `InventoryItemName` | `inventoryItemName` | Tên mặt hàng |
| `Quantity` | `quantity` | Số lượng |
| `UnitPrice` | `unitPrice` | Đơn giá |
| `UnitPriceOC` | `unitPriceOC` | Đơn giá nguyên tệ |

## SaleLedger (Sổ bán hàng)

> **Điều kiện**: Sinh bởi Invoice/Sale module. Với phiếu thu/chi thuần → 2 bên = 0 là **ĐÚNG**.
> Chỉ so sánh khi kiểm tra ghi sổ hóa đơn bán hàng.
> MISA nguồn: bảng `SaleLedger`.

| MISA Field | MongoDB Field | Ghi chú |
|-----------|---------------|---------|
| `RefNo` (qua RefID) | `refNo` | Số chứng từ |
| `RefDate` | `refDate` | ⚠️ Timezone |
| `RefType` | `refType` | Loại tham chiếu |
| `PostedDate` | `postedDate` | ⚠️ Timezone |
| `InvDate` | `invDate` | ⚠️ Timezone, ngày hóa đơn |
| `InvSeries` | `invSeries` | Ký hiệu hóa đơn |
| `InvNo` | `invNo` | Số hóa đơn |
| `InvTemplateNo` | `invTemplateNo` | Mẫu số hóa đơn |
| `CurrencyID` | `currencyID` | Mã tiền tệ |
| `ExchangeRate` | `exchangeRate` | Tỷ giá |
| `DebitAccount` | `debitAccount` | TK nợ (VD: 131) |
| `CreditAccount` | `creditAccount` | TK có (VD: 511) |
| `DiscountAccount` | `discountAccount` | TK chiết khấu (VD: 521) |
| `VATAccount` | `vATAccount` | TK VAT đầu ra (VD: 3331) |
| `ExportTaxAccount` | `exportTaxAccount` | TK thuế xuất khẩu |
| `InventoryItemID` | `inventoryItemID` | GUID mặt hàng |
| `InventoryItemCode` | `inventoryItemCode` | Mã mặt hàng |
| `InventoryItemName` | `inventoryItemName` | Tên mặt hàng |
| `StockID` | `stockID` | GUID kho |
| `UnitID` | `unitID` | GUID đơn vị tính |
| `UnitPrice` | `unitPrice` | Đơn giá |
| `UnitPriceOC` | `unitPriceOC` | Đơn giá nguyên tệ |
| `MainUnitID` | `mainUnitID` | GUID đơn vị tính chính |
| `MainUnitPrice` | `mainUnitPrice` | Đơn giá chính |
| `MainUnitPriceOC` | `mainUnitPriceOC` | Đơn giá chính nguyên tệ |
| `MainConvertRate` | `mainConvertRate` | Tỷ lệ quy đổi chính |
| `MainQuantity` | `mainQuantity` | Số lượng chính |
| `SaleQuantity` | `saleQuantity` | Số lượng bán |
| `SaleAmountOC` | `saleAmountOC` | Doanh thu nguyên tệ |
| `SaleAmount` | `saleAmount` | Doanh thu |
| `DiscountRate` | `discountRate` | Tỷ lệ chiết khấu (%) |
| `DiscountAmountOC` | `discountAmountOC` | Chiết khấu nguyên tệ |
| `DiscountAmount` | `discountAmount` | Chiết khấu |
| `VATRate` | `vATRate` | Thuế suất VAT (%) |
| `VATAmountOC` | `vATAmountOC` | VAT nguyên tệ |
| `VATAmount` | `vATAmount` | VAT |
| `ExportTaxRate` | `exportTaxRate` | Thuế suất xuất khẩu (%) |
| `ExportTaxAmountOC` | `exportTaxAmountOC` | Thuế XK nguyên tệ |
| `ExportTaxAmount` | `exportTaxAmount` | Thuế XK |
| `ReturnQuantity` | `returnQuantity` | Số lượng trả lại |
| `ReturnAmountOC` | `returnAmountOC` | Tiền trả lại nguyên tệ |
| `ReturnAmount` | `returnAmount` | Tiền trả lại |
| `ReduceAmountOC` | `reduceAmountOC` | Giảm giá nguyên tệ |
| `ReduceAmount` | `reduceAmount` | Giảm giá |
| `ReceiptAmountOC` | `receiptAmountOC` | Tiền thu nguyên tệ |
| `ReceiptAmount` | `receiptAmount` | Tiền thu |
| `Description` | `description` | Diễn giải |
| `JournalMemo` | `journalMemo` | Ghi chú |
| `AccountObjectID` | `accountObjectID` | GUID → last24 ObjectId |
| `AccountObjectName` | `accountObjectName` | Tên đối tượng |
| `AccountObjectAddress` | `accountObjectAddress` | Địa chỉ đối tượng |
| `CompanyTaxCode` | `companyTaxCode` | MST công ty |
| `EmployeeID` | `employeeID` | GUID → last24 ObjectId |
| `OrganizationUnitID` | `organizationUnitID` | GUID → last24 ObjectId |

## PurchaseLedger (Sổ mua hàng)

> **Điều kiện**: Sinh bởi Purchase module. Với phiếu thu/chi thuần → 2 bên = 0 là **ĐÚNG**.
> Chỉ so sánh khi kiểm tra ghi sổ hóa đơn mua hàng.
> MISA nguồn: bảng `PurchaseLedger`.

| MISA Field | MongoDB Field | Ghi chú |
|-----------|---------------|---------|
| `RefNo` (qua RefID) | `refNo` | Số chứng từ |
| `RefDate` | `refDate` | ⚠️ Timezone |
| `RefType` | `refType` | Loại tham chiếu |
| `PostedDate` | `postedDate` | ⚠️ Timezone |
| `InvDate` | `invDate` | ⚠️ Timezone, ngày hóa đơn |
| `InvSeries` | `invSeries` | Ký hiệu hóa đơn |
| `InvNo` | `invNo` | Số hóa đơn |
| `InvTemplateNo` | `invTemplateNo` | Mẫu số hóa đơn |
| `CurrencyID` | `currencyID` | Mã tiền tệ |
| `ExchangeRate` | `exchangeRate` | Tỷ giá |
| `DebitAccount` | `debitAccount` | TK nợ (VD: 156) |
| `CreditAccount` | `creditAccount` | TK có (VD: 331) |
| `PVATAccount` | `pVATAccount` | TK VAT đầu vào (VD: 1331) |
| `InventoryItemID` | `inventoryItemID` | GUID mặt hàng |
| `InventoryItemCode` | `inventoryItemCode` | Mã mặt hàng |
| `InventoryItemName` | `inventoryItemName` | Tên mặt hàng |
| `PurchaseTypeID` | `purchaseTypeID` | Loại mua hàng |
| `StockID` | `stockID` | GUID kho |
| `UnitID` | `unitID` | GUID đơn vị tính |
| `UnitPrice` | `unitPrice` | Đơn giá |
| `UnitPriceOC` | `unitPriceOC` | Đơn giá nguyên tệ |
| `MainUnitID` | `mainUnitID` | GUID đơn vị tính chính |
| `MainUnitPrice` | `mainUnitPrice` | Đơn giá chính |
| `MainUnitPriceOC` | `mainUnitPriceOC` | Đơn giá chính nguyên tệ |
| `MainConvertRate` | `mainConvertRate` | Tỷ lệ quy đổi chính |
| `MainQuantity` | `mainQuantity` | Số lượng chính |
| `PurchaseQuantity` | `purchaseQuantity` | Số lượng mua |
| `PurchaseAmountOC` | `purchaseAmountOC` | Tiền mua nguyên tệ |
| `PurchaseAmount` | `purchaseAmount` | Tiền mua |
| `TaxRate` | `taxRate` | Thuế suất GTGT (%) |
| `TaxAmountOC` | `taxAmountOC` | VAT nguyên tệ |
| `TaxAmount` | `taxAmount` | VAT |
| `IsImportTax` | `isImportTax` | Là thuế nhập khẩu? |
| `SpecialConsumeTaxRate` | `specialConsumeTaxRate` | Thuế suất TTĐB (%) |
| `SpecialConsumeTaxAmountOC` | `specialConsumeTaxAmountOC` | TTĐB nguyên tệ |
| `SpecialConsumeTaxAmount` | `specialConsumeTaxAmount` | TTĐB |
| `EnvironmentProtectionTaxRate` | `environmentProtectionTaxRate` | Thuế suất BVMT (%) |
| `EnvironmentProtectionTaxAmountOC` | `environmentProtectionTaxAmountOC` | BVMT nguyên tệ |
| `EnvironmentProtectionTaxAmount` | `environmentProtectionTaxAmount` | BVMT |
| `NonDeductibleVatRate` | `nonDeductibleVatRate` | Tỷ lệ VAT không khấu trừ (%) |
| `NonDeductibleVatAmountOC` | `nonDeductibleVatAmountOC` | VAT không KT nguyên tệ |
| `NonDeductibleVatAmount` | `nonDeductibleVatAmount` | VAT không KT |
| `ReceiptAmountOC` | `receiptAmountOC` | Tiền chi nguyên tệ |
| `ReceiptAmount` | `receiptAmount` | Tiền chi |
| `Description` | `description` | Diễn giải |
| `JournalMemo` | `journalMemo` | Ghi chú |
| `AccountObjectID` | `accountObjectID` | GUID → last24 ObjectId |
| `AccountObjectName` | `accountObjectName` | Tên đối tượng |
| `AccountObjectAddress` | `accountObjectAddress` | Địa chỉ đối tượng |
| `CompanyTaxCode` | `companyTaxCode` | MST công ty |
| `EmployeeID` | `employeeID` | GUID → last24 ObjectId |
| `OrganizationUnitID` | `organizationUnitID` | GUID → last24 ObjectId |

## InventoryLedger (Sổ kho)

> **Điều kiện**: Sinh bởi Inventory module. Với phiếu thu/chi thuần → 2 bên = 0 là **ĐÚNG**.
> Chỉ so sánh khi kiểm tra ghi sổ phiếu nhập/xuất kho.
> MISA nguồn: bảng `InventoryLedger`.

| MISA Field | MongoDB Field | Ghi chú |
|-----------|---------------|---------|
| `RefNo` (qua RefID) | `refNo` | Số chứng từ |
| `RefNoFinance` | `refNoFinance` | Số chứng từ tài chính |
| `RefNoManagement` | `refNoManagement` | Số chứng từ quản lý |
| `RefDate` | `refDate` | ⚠️ Timezone |
| `RefType` | `refType` | Loại tham chiếu |
| `PostedDate` | `postedDate` | ⚠️ Timezone |
| `AccountNumber` | `accountNumber` | TK kho (VD: 156) |
| `CorrespondingAccountNumber` | `correspondingAccountNumber` | TK đối ứng |
| `AccountName` | `accountName` | Tên tài khoản |
| `StockID` | `stockID` | GUID kho |
| `StockCode` | `stockCode` | Mã kho |
| `StockName` | `stockName` | Tên kho |
| `InventoryItemID` | `inventoryItemID` | GUID mặt hàng |
| `InventoryItemCode` | `inventoryItemCode` | Mã mặt hàng |
| `InventoryItemName` | `inventoryItemName` | Tên mặt hàng |
| `UnitID` | `unitID` | GUID đơn vị tính |
| `UnitPrice` | `unitPrice` | Đơn giá |
| `UnitPriceMethod` | `unitPriceMethod` | PP tính giá xuất kho |
| `MainUnitID` | `mainUnitID` | GUID đơn vị tính chính |
| `MainUnitPrice` | `mainUnitPrice` | Đơn giá chính |
| `MainConvertRate` | `mainConvertRate` | Tỷ lệ quy đổi chính |
| `MainInwardQuantity` | `mainInwardQuantity` | SL nhập (đơn vị chính) |
| `MainOutwardQuantity` | `mainOutwardQuantity` | SL xuất (đơn vị chính) |
| `InwardQuantity` | `inwardQuantity` | Số lượng nhập |
| `OutwardQuantity` | `outwardQuantity` | Số lượng xuất |
| `InwardAmount` | `inwardAmount` | Giá trị nhập |
| `OutwardAmount` | `outwardAmount` | Giá trị xuất |
| `InwardQuantityBalance` | `inwardQuantityBalance` | Tồn kho sau dòng (SL) |
| `InwardAmountBalance` | `inwardAmountBalance` | Tồn kho sau dòng (GT) |
| `IsInward` | `isInward` | true=Nhập, false=Xuất |
| `InOutWardType` | `inOutWardType` | Loại nhập/xuất |
| `CurrencyID` | `currencyID` | Mã tiền tệ |
| `ExchangeRate` | `exchangeRate` | Tỷ giá |
| `Description` | `description` | Diễn giải |
| `JournalMemo` | `journalMemo` | Ghi chú |
| `LotNo` | `lotNo` | Số lô |
| `ExpiryDate` | `expiryDate` | ⚠️ Timezone, hạn dùng |
| `AccountObjectID` | `accountObjectID` | GUID → last24 ObjectId |
| `AccountObjectName` | `accountObjectName` | Tên đối tượng |
| `AccountObjectAddress` | `accountObjectAddress` | Địa chỉ đối tượng |
| `EmployeeID` | `employeeID` | GUID → last24 ObjectId |
| `OrganizationUnitID` | `organizationUnitID` | GUID → last24 ObjectId |
| `BranchID` | `branchID` | GUID → last24 ObjectId |
| `ContractID` | `contractID` | GUID hợp đồng |
| `PUContractID` | `pUContractID` | GUID hợp đồng mua |
