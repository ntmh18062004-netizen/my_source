# accounting-v1.0.2

> 2026-09-17 07:38

## Thay doi
- 50edb7c1 chore(ketoan-hkd): xóa script migrate one-off night-overtime-timesheet-signs
- fffc60fc chore(test): xóa TestResults khỏi git, thêm vào .gitignore
- b2515dd4 fix(ketoan-hkd): giữ đủ nhân viên khi tổng hợp chấm công từ chi tiết
- 3cae82f8 fix(ketoan-hkd): sua 8 van de tu code review feat/tien-luong (business logic, perf, code organization)
- ad50bcf9 fix(ketoan-hkd): loại nhân viên không có Bảng chấm công chi tiết khỏi Bảng tổng hợp chấm công
- e0da0643 fix(ketoan-hkd): nạp giá trị cột tự do nhập tay vào ctx trước khi evaluate công thức khác
- dcfd7863 feat(ketoan-hkd): Phase 3 công thức tính lương - evaluate 16 cột tự do + setting ẩn/hiện cột
- 41a2da4f feat(ketoan-hkd): gộp dòng hạch toán Lương chính theo PostGroupCode, thêm ký hiệu chấm công tăng ca đêm
- b1ddfa7d feat(ketoan-hkd): áp dụng tỷ lệ làm thêm ban ngày/ban đêm từ Quy định lương
- d3124ca7 fix(ketoan-hkd): tối ưu API danh sách bảng lương - phân trang ở Mongo + gộp N+1 thành 1 aggregation
- 05dd83c7 fix(ketoan-hkd): tinh lai luong theo dung cong thuc dang sua chua luu
- d1885eef feat(ketoan-hkd): thêm endpoint preview cho reset-default/pull-latest-period công thức tính lương
- b22dfb0c fix(ketoan-hkd): ST_lam_them_mien_thue_TNCN la CALC (default mien 100%), khong phai SYS TT111
- b0e9fb1c fix(ketoan-hkd): sua Dien giai sai cua cot ST_lam_them_mien_thue_TNCN
- e34cca43 feat(ketoan-hkd): Phase 2 formula evaluator thuc cho Cong thuc tinh luong
- 13cda89b feat(ketoan-hkd): tach Description khoi FormulaExpression + validate tham chieu cong thuc
- 0b3c26e9 feat(ketoan-hkd): bo sung dien giai cot cong thuc tinh luong + fix bug chan nham khi Luu
- 55cb1108 fix(ketoan-hkd): IsPosted seed công thức lương sai khi domain thiếu TK 334/338x
- 139110d6 feat(ketoan-hkd): cho phép sửa công thức tính lương ngay từ màn Preview
- e0c28b5e feat(ketoan-hkd): thêm cấu hình Công thức tính lương và thiết lập hạch toán (Phase 1)
- bd2b2ace feat(ketoan-hkd): chặn tạo trùng tên Bảng chấm công / Bảng tổng hợp chấm công
- 214dbf51 feat(ketoan-hkd): auto-fill ky hieu NL cho ngay nghi le khi tao Bang cham cong
- 14e64f7b fix(ketoan-hkd): chặn tạo Bảng chấm công/Bảng tổng hợp chấm công khi đơn vị đã chọn không có nhân viên
- 5936726d feat(ketoan-hkd): bo sung SoCongHuong100/SoCongKhongHuong100 vao Bang cham cong chi tiet
- d0c319f3 refactor(ketoan-hkd): chuyen Bang tong hop cham cong sang cot dong theo ky hieu
- 8e86c0de feat(ketoan-hkd): thêm API preview cho Bảng lương, tạo board chỉ khi Lưu
- fc87ad84 feat(ketoan-hkd): thêm API preview cho Bảng tổng hợp chấm công, tạo board chỉ khi Lưu
- 713a7a03 fix(ketoan-hkd): BaseSalary bang luong lay theo tung nhan vien thay vi cai dat chung
- 024cb75f revert(ketoan-hkd): bỏ bù nửa ngày hưởng 100% — gây lệch với số công thực tế
- 37bd1480 fix(ketoan-hkd): bù nửa ngày còn lại thành hưởng 100% khi chỉ chọn 1 ký hiệu nửa ngày
- 806953a4 feat(ketoan-hkd): doi ten cot Lao dong nghia vu thanh Cong tac, them ky hieu CT/NL vao Bang cham cong tong hop
- b7d8e303 feat(ketoan-hkd): thêm BE Hạch toán chi phí lương (PayrollAccountingVoucher)
- 714c267a feat(ketoan-hkd): thêm module Tính lương (PayrollBoard/PayrollLine)
- adad2c9d fix(ketoan-hkd): tinh dung so cong tong hop cham cong (Ngung viec/Nghi bu/Tai nan/Thai san + So cong huong/khong huong 100%), them tinh lai tu cham cong
- 6eccc03e docs(ketoan-hkd): bo sung rule ket hop ky hieu cham cong 1 ngay (UC-03a)
- db90fcfe docs(ketoan-hkd): sửa comment DTO ghi nhầm tiền tố ký hiệu làm thêm là "OT" thay vì "LT"
- 376cb420 feat(ketoan-hkd): seed Biểu thuế TNCN theo giai đoạn luật (trước/từ 2026)
- c0b8d17a feat(ketoan-hkd): ký hiệu chấm công hệ thống (IsSystem, không cho xóa) + đổi mã ký hiệu seed
- 0d71f40f feat(ketoan-hkd): Bảng tổng hợp chấm công (UC-07) + tổng hợp Số công/làm thêm chi tiết (UC-06)
- ef617f69 feat(ketoan-hkd): thêm API Biểu tính thuế thu nhập (dữ liệu tham chiếu theo luật)
- 9f156200 feat(ketoan-hkd): them man cau hinh Quy dinh luong, bao hiem, thue TNCN
- 28243075 fix(ketoan-hkd): sua seed danh muc Ky hieu cham cong dung field schema
- 736d885c feat(ketoan-hkd): lọc theo tháng/năm + trả organizationUnitIds cho danh sách bảng chấm công
- ac3541cb feat(ketoan-hkd): thêm module Tiền lương — BE domain Bảng chấm công (TimeSheetBoard)
- db11d6fc feat(ketoan-hkd): mở rộng Ký hiệu chấm công (Tỷ lệ hưởng lương, ký hiệu mặc định, ký hiệu nửa ngày)
- 2e881cf1 chore(taisan): xoa 3 script migrate backfill/convert RefDetailId khong con can
- 0cc6bd4d fix(taisan): sua exception type, NRE, regex khong escape va FormatException rong o TSCD/audit
- 12ec5d35 fix(taisan): chan double-post GL khi trung FixedAssetId trong khau hao
- faecac4e fix(taisan): sua script backfill sai collection, atomic PostedDate va double-allocation con lai
- 071c3574 fix(fixed-asset): chặn double-allocation nguồn hình thành TSCĐ và sửa cờ Inactive bị ghi đè
- 251862e0 fix(fixed-asset): sua loi tinh sai so lieu khi ghi so khau hao/dieu chinh/kiem ke TSCD
- 1e97122d chore(ketoan): đổi port dev KetoanApi sang 5301
- 63f44e3d fix(fixed-asset): resolve TK Nợ từ AccountDebitId thay vì field text khi lọc nguồn ghi tăng TSCĐ
- 45def46d fix(prepaid-expense): rename RefDetailId to RefDetailID trong AllocationSourceService
- 8f2b7fe1 fix: rename RefDetailId to RefDetailID
- 2b9ef5e2 feat(fixed-asset): ghi Sổ TSCĐ khi post phiếu điều chỉnh, tăng, giảm TSCĐ
- 8ed44a16 feat(fixed-asset): hoàn thiện nghiệp vụ điều chỉnh, tăng, điều chuyển và khấu hao TSCĐ
- 909ca35c feat(fixed-asset): thêm endpoint eligible-assets, hoàn thiện khấu hao và điều chuyển TSCĐ
- ef4b8800 fix: xu ly cac vi pham
- 272e9589 chore(fixed-asset): thêm script backfill RefDetailID cho dữ liệu cũ
- f88db977 feat(fixed-asset): thêm RefDetailID cho voucher detail và bổ sung thông tin nguồn/phân bổ TSCĐ
- 7efaffa6 feat(fixed-asset): thêm module nguồn tăng TSCĐ (FAIncrementSource)
- 40f1cabe feat: xu ly nghiep vu cac api fixed-asset khi post
- feaff122 fix: IT test
- 30f7b0ca fix: Sua loi failback IT
- a49b64c8 feat(opening-balance): bo sung tim kiem va dong Tong cho danh sach so du dau ky
- ebf2c353 docs: Cập nhật tiến độ thực hiện báo cáo
- a91f8163 feat: Bổ sung bổ báo cáo cho HKD
- b21bdf60 feat: Bổ sung báo cáo S1a-HKD
- 61644b20 feat: Bổ sung Test cho Multi currency
- 9d9ec34b fix(test): sua marker filter/search sang Details[0].Description cho SCTMH

## Ghi chu
Files thay doi:
 .github/business-rules/README.md                   |    4 +
 .../business-rules/ketoan-hkd/cau-hinh-danh-muc.md |   15 +
 .github/business-rules/ketoan-hkd/cham-cong.md     |  493 +++++++++
 .../ketoan-hkd/cong-thuc-tinh-luong-hach-toan.md   |  603 +++++++++++
 .../ketoan-hkd/hach-toan-chi-phi-luong.md          |  239 ++++
 .../business-rules/ketoan-hkd/quy-dinh-luong.md    |   68 ++
 .github/business-rules/ketoan-hkd/tinh-luong.md    |  415 +++++++
 .github/system-rules/glossary.md                   |   14 +
 .github/system-rules/message-codes.md              |    4 +-
 .gitignore                                         |    3 +
 .vscode/tasks.json                                 |    2 +-
 .../FaultInjection/FaultInjectingGlRepository.cs   |    2 +-
 KetoanApi.IntegrationTests/Helpers/Routes.cs       |    7 +
 .../Modules/Bank/BankDepositMultiCurrencyTests.cs  |  118 ++
 .../Modules/Cash/CashPaymentMultiCurrencyTests.cs  |   89 ++
 .../General/GLVoucherAdvanceMultiCurrencyTests.cs  |  113 ++
 .../Modules/Inventory/InventoryCostServiceTests.cs |    8 +-
 .../PayrollBoardCreateFormulaColumnsTests.cs       |  251 +++++
 .../PayrollFormulaColumnsEligibleLinesTests.cs     |  416 +++++++
 .../Modules/Reports/PurchaseDetailReportTests.cs   |   13 +-
 .../Sales/SalesVoucherMultiCurrencyTests.cs        |   37 +
 .../Business/Asset/FAAuditController.cs            |    5 +
 .../Business/Asset/FADepreciationController.cs     |    5 +
 .../Business/Asset/FAIncrementSourceController.cs  |   30 +
 .../Business/Asset/FixedAssetController.cs         |   31 +
 .../Payroll/PayrollAccountingVoucherController.cs  |   76 ++
 .../Business/Payroll/PayrollBoardController.cs     |  118 ++
 .../Business/Payroll/PayrollSettingsController.cs  |   38 +
 .../Business/Payroll/TimeSheetBoardController.cs   |   70 ++
 .../Payroll/TimeSheetSummaryBoardController.cs     |   81 ++
 .../Business/Reports/S1aHKDReportController.cs     |   57 +
 .../Business/Reports/S2aHKDReportController.cs     |   56 +
 .../Business/Reports/S2bHKDReportController.cs     |   57 +
 .../Business/Reports/S2cHKDReportController.cs     |   53 +
 .../Business/Reports/S2dHKDReportController.cs     |   56 +
 .../Business/Reports/S2eHKDReportController.cs     |   54 +
 .../Business/Tax/IncomeTaxBracketController.cs     |   25 +
 .../DTOs/Request/Asset/FAAdjustmentRequests.cs     |   34 +
 KetoanApi/DTOs/Request/Asset/FAAuditRequests.cs    |   31 +-
 .../DTOs/Request/Asset/FADecrementRequests.cs      |    6 +
 .../DTOs/Request/Asset/FADepreciationRequests.cs   |   25 +
 .../DTOs/Request/Asset/FAIncrementRequests.cs      |  109 ++
 .../Request/Asset/FAIncrementSourceRequests.cs     |   26 +
 KetoanApi/DTOs/Request/Asset/FATransferRequests.cs |   48 +
 .../DTOs/Request/Inventory/INIssueRequests.cs      |    4 +-
 .../DTOs/Request/Inventory/INReceiptRequests.cs    |    4 +-
 .../FilterOpeningAccountEntryBankRequest.cs        |    2 +
 .../FilterOpeningAccountEntryCustomerRequest.cs    |    2 +
 .../FilterOpeningAccountEntryEmployeeRequest.cs    |    2 +
 .../FilterOpeningAccountEntryVendorRequest.cs      |    2 +
 .../FilterOpeningInventoryEntryRequest.cs          |    2 +
 .../Payroll/PayrollAccountingVoucherRequests.cs    |  117 ++
 .../DTOs/Request/Payroll/PayrollBoardRequests.cs   |  174 +++
 .../Payroll/PayrollFormulaColumnRequests.cs        |   31 +
 .../Request/Payroll/PayrollSettingsRequests.cs     |   80 ++
 .../DTOs/Request/Payroll/TimeSheetBoardRequests.cs |   47 +
 .../Payroll/TimeSheetSummaryBoardRequests.cs       |   73 ++
 .../Request/Purchase/PurchaseVoucherRequests.cs    |    3 +
 KetoanApi/DTOs/Request/Reports/S1aHKDQuery.cs      |   29 +
 KetoanApi/DTOs/Request/Reports/S2aHKDQuery.cs      |   31 +
 KetoanApi/DTOs/Request/Reports/S2bHKDQuery.cs      |   32 +
 KetoanApi/DTOs/Request/Reports/S2cHKDQuery.cs      |   45 +
 KetoanApi/DTOs/Request/Reports/S2dHKDQuery.cs      |   51 +
 KetoanApi/DTOs/Request/Reports/S2eHKDQuery.cs      |   46 +
 .../DTOs/Response/Asset/FAAdjustmentResponses.cs   |   11 +
 KetoanApi/DTOs/Response/Asset/FAAuditResponses.cs  |   21 +
 .../DTOs/Response/Asset/FAIncrementResponses.cs    |  140 +++
 .../Response/Asset/FAIncrementSourceResponses.cs   |   72 ++
 .../DTOs/Response/Asset/FATransferResponses.cs     |   14 +
 .../DTOs/Response/Inventory/INIssueResponses.cs    |    4 +-
 .../DTOs/Response/Inventory/INReceiptResponses.cs  |    4 +-
 .../DTOs/Response/MasterData/AccountObjectDtos.cs  |    3 +
 KetoanApi/DTOs/Response/MasterData/TaxMiscDtos.cs  |   31 +-
 .../Payroll/PayrollAccountingVoucherResponses.cs   |   85 ++
 .../DTOs/Response/Payroll/PayrollBoardDtos.cs      |  110 ++
 .../Response/Payroll/PayrollFormulaColumnDtos.cs   |   32 +
 .../DTOs/Response/Payroll/PayrollSettingsDtos.cs   |   36 +
 .../DTOs/Response/Payroll/TimeSheetBoardDtos.cs    |   80 ++
 .../Response/Payroll/TimeSheetSummaryBoardDtos.cs  |   50 +
 .../Response/Purchase/PurchaseVoucherResponses.cs  |    3 +
 KetoanApi/DTOs/Response/Reports/S1aHKDResponse.cs  |   90 ++
 KetoanApi/DTOs/Response/Reports/S2aHKDResponse.cs  |   90 ++
 KetoanApi/DTOs/Response/Reports/S2bHKDResponse.cs  |   90 ++
 KetoanApi/DTOs/Response/Reports/S2cHKDResponse.cs  |   71 ++
 KetoanApi/DTOs/Response/Reports/S2dHKDResponse.cs  |  120 +++
 KetoanApi/DTOs/Response/Reports/S2eHKDResponse.cs  |   60 ++
 .../9.bao-cao/00-tien-do-thuc-hien.md              |   12 +-
 .../9.bao-cao/17-s1a-hkd-so-doanh-thu-ban-hang.md  |  120 +++
 .../9.bao-cao/18-s2a-hkd-so-doanh-thu-ban-hang.md  |   62 ++
 .../9.bao-cao/19-s2b-hkd-so-doanh-thu-ban-hang.md  |   49 +
 .../20-s2c-hkd-so-chi-tiet-doanh-thu-chi-phi.md    |   80 ++
 .../21-s2d-hkd-so-chi-tiet-vt-dc-sp-hh.md          |   61 ++
 .../9.bao-cao/22-s2e-hkd-so-chi-tiet-tien.md       |   71 ++
 KetoanApi/Docs/collection-naming-rules.md          |    8 +
 KetoanApi/Docs/fe-task-fa-depreciation.md          |   53 +-
 KetoanApi/Docs/fe-task-faaudit.md                  |   96 +-
 .../Extensions/ServiceRegistrationExtensions.cs    |   53 +
 .../MongoDb/Base/KetoanCollectionNames.cs          |   28 +
 .../Documents/Asset/FAAdjustmentDocument.cs        |   31 +-
 .../MongoDb/Documents/Asset/FAAuditDocument.cs     |   56 +-
 .../MongoDb/Documents/Asset/FADecrementDocument.cs |    9 +-
 .../Documents/Asset/FADepreciationDocument.cs      |   21 +-
 .../MongoDb/Documents/Asset/FAIncrementDocument.cs |  138 ++-
 .../MongoDb/Documents/Asset/FATransferDocument.cs  |   54 +-
 .../MongoDb/Documents/Inventory/INIssueDocument.cs |    2 +-
 .../Documents/Inventory/INReceiptDocument.cs       |    2 +-
 .../MasterData/IncomeTaxBracketDocument.cs         |   39 +
 .../Documents/MasterData/InventoryItemDocument.cs  |    8 +
 .../Documents/MasterData/TimeSheetSignDocument.cs  |   19 +-
 .../Payroll/PayrollAccountingVoucherDocument.cs    |  149 +++
 .../Documents/Payroll/PayrollBoardDocument.cs      |   61 ++
 .../Documents/Payroll/PayrollFormulaColumn.cs      |  131 +++
 .../Documents/Payroll/PayrollLineDocument.cs       |  245 +++++
 .../Documents/Payroll/PayrollSettingsDocument.cs   |   98 ++
 .../Documents/Payroll/TimeSheetBoardDocument.cs    |   40 +
 .../Documents/Payroll/TimeSheetLineDocument.cs     |   67 ++
 .../Payroll/TimeSheetSummaryBoardDocument.cs       |   33 +
 .../Payroll/TimeSheetSummaryLineDocument.cs        |   74 ++
 .../Documents/Purchase/PurchaseVoucherDetail.cs    |    5 +
 .../Documents/Sales/SalesVoucherDocument.cs        |    1 +
 .../Extensions/KetoanMasterDataIndexCreator.cs     |    8 +
 .../Repositories/Asset/FAAdjustmentRepository.cs   |   32 +-
 .../Repositories/Asset/FAAuditRepository.cs        |   32 +-
 .../Repositories/Asset/FADecrementRepository.cs    |   32 +-
 .../Repositories/Asset/FADepreciationRepository.cs |   53 +-
 .../Repositories/Asset/FAIncrementRepository.cs    |  261 ++++-
 .../Repositories/Asset/FATransferRepository.cs     |   32 +-
 .../Repositories/Inventory/INIssueRepository.cs    |   47 +-
 .../Repositories/Inventory/INReceiptRepository.cs  |   28 +-
 .../Ledger/FixedAssetLedgerRepository.cs           |   10 +
 .../Repositories/Ledger/GeneralLedgerRepository.cs |   30 +-
 .../MasterData/IncomeTaxBracketRepository.cs       |   13 +
 .../MasterData/InventoryItemRepository.cs          |   16 +
 .../Repositories/MasterData/WarehouseRepository.cs |   15 +
 .../OpeningAccountEntryBankRepository.cs           |   54 +-
 .../OpeningAccountEntryCustomerRepository.cs       |   53 +-
 .../OpeningAccountEntryEmployeeRepository.cs       |   53 +-
 .../OpeningAccountEntryVendorRepository.cs         |   53 +-
 .../OpeningInventoryEntryRepository.cs             |   24 +
 .../Payroll/IPayrollAccountingVoucherRepository.cs |   38 +
 .../Payroll/PayrollAccountingVoucherRepository.cs  |   81 ++
 .../Repositories/Payroll/PayrollBoardRepository.cs |   58 +
 .../Repositories/Payroll/PayrollLineRepository.cs  |   80 ++
 .../Payroll/PayrollSettingsRepository.cs           |   24 +
 .../Payroll/TimeSheetBoardRepository.cs            |   32 +
 .../Payroll/TimeSheetLineRepository.cs             |   68 ++
 .../Payroll/TimeSheetSummaryBoardRepository.cs     |   31 +
 .../Payroll/TimeSheetSummaryLineRepository.cs      |   56 +
 .../Purchase/PurchaseVoucherRepository.cs          |   21 +
 .../Repositories/Sales/SalesVoucherRepository.cs   |   28 +-
 .../MongoDb/Seeders/MasterDataSeeder.cs            |   88 +-
 .../Services/Abstractions/Asset/IFAAuditService.cs |    2 +
 .../Abstractions/Asset/IFADepreciationService.cs   |    2 +
 .../Abstractions/Asset/IFAIncrementService.cs      |    1 +
 .../Asset/IFAIncrementSourceService.cs             |   19 +
 .../Payroll/IPayrollAccountingPostingService.cs    |   26 +
 .../Payroll/IPayrollAccountingVoucherService.cs    |   29 +
 KetoanApi/Services/Asset/FAAdjustmentService.cs    |  403 ++++++-
 KetoanApi/Services/Asset/FAAuditService.cs         |  308 +++++-
 KetoanApi/Services/Asset/FADecrementService.cs     |  382 ++++++-
 KetoanApi/Services/Asset/FADepreciationService.cs  |  355 +++++-
 KetoanApi/Services/Asset/FAIncrementService.cs     |  354 +++++-
 .../Services/Asset/FAIncrementSourceService.cs     |  246 +++++
 KetoanApi/Services/Asset/FATransferService.cs      |  342 +++++-
 KetoanApi/Services/Asset/docs.md                   |   26 +
 KetoanApi/Services/Asset/nghiep-vu-da-xu-ly.md     |  109 ++
 .../Services/Common/AllocationSourceService.cs     |   27 +-
 KetoanApi/Services/Inventory/INAuditService.cs     |    4 +-
 KetoanApi/Services/Inventory/INIssueService.cs     |   48 +-
 KetoanApi/Services/Inventory/INReceiptService.cs   |   52 +-
 .../Inventory/InventoryCostService.Persistence.cs  |   10 +-
 .../Services/MasterData/AccountObjectService.cs    |    5 +
 .../Services/MasterData/AccountTreeResolver.cs     |   62 ++
 .../Services/MasterData/IncomeTaxBracketService.cs |   36 +
 .../Services/MasterData/TimeSheetSignService.cs    |   37 +-
 .../OpeningBalance/OpeningBalanceService.cs        |   87 +-
 KetoanApi/Services/Payroll/IPayrollBoardService.cs |   50 +
 .../Services/Payroll/IPayrollSettingsService.cs    |   14 +
 .../Services/Payroll/ITimeSheetBoardService.cs     |   21 +
 .../Payroll/ITimeSheetSummaryBoardService.cs       |   29 +
 .../Payroll/PayrollAccountingVoucherService.cs     |  498 +++++++++
 KetoanApi/Services/Payroll/PayrollBoardService.cs  | 1136 ++++++++++++++++++++
 .../Services/Payroll/PayrollFormulaDefaults.cs     |  213 ++++
 .../Services/Payroll/PayrollFormulaEvaluator.cs    |  254 +++++
 .../Services/Payroll/PayrollFormulaSettingCodes.cs |   40 +
 .../Services/Payroll/PayrollFormulaValidator.cs    |  142 +++
 .../Services/Payroll/PayrollLineFieldAccessor.cs   |  103 ++
 .../Services/Payroll/PayrollSettingsService.cs     |  146 +++
 KetoanApi/Services/Payroll/PayrollTaxCalculator.cs |   29 +
 .../Services/Payroll/TimeSheetBoardService.cs      |  452 ++++++++
 .../Services/Payroll/TimeSheetCalculationHelper.cs |  218 ++++
 .../Payroll/TimeSheetSummaryBoardService.cs        |  509 +++++++++
 KetoanApi/Services/Posting/BasePostingService.cs   |   59 +-
 KetoanApi/Services/Posting/CashPostingService.cs   |    1 +
 .../Posting/FADepreciationPostingService.cs        |  349 ++++++
 .../Services/Posting/InventoryPostingService.cs    |   12 +-
 .../Posting/PayrollAccountingPostingService.cs     |  317 ++++++
 .../Services/Posting/PurchasePostingService.cs     |   11 +-
 KetoanApi/Services/Purchase/PurchaseService.cs     |  131 ++-
 .../Reports/Interfaces/IS1aHKDReportService.cs     |   17 +
 .../Reports/Interfaces/IS2aHKDReportService.cs     |   17 +
 .../Reports/Interfaces/IS2bHKDReportService.cs     |   17 +
 .../Reports/Interfaces/IS2cHKDReportService.cs     |   14 +
 .../Reports/Interfaces/IS2dHKDReportService.cs     |   14 +
 .../Reports/Interfaces/IS2eHKDReportService.cs     |   14 +
 .../Services/Reports/Models/PurchaseLedgerEntry.cs |    6 +
 .../Services/Reports/Models/SaleLedgerEntry.cs     |    1 +
 KetoanApi/Services/Reports/S1aHKDReportService.cs  |  136 +++
 KetoanApi/Services/Reports/S2aHKDReportService.cs  |  124 +++
 KetoanApi/Services/Reports/S2bHKDReportService.cs  |  124 +++
 KetoanApi/Services/Reports/S2cHKDReportService.cs  |  133 +++
 KetoanApi/Services/Reports/S2dHKDReportService.cs  |  332 ++++++
 KetoanApi/Services/Reports/S2eHKDReportService.cs  |  150 +++
 .../Reports/Stores/IPurchaseLedgerReadStore.cs     |    2 +
 .../Reports/Stores/ISaleLedgerReadStore.cs         |    4 +
 .../Reports/Stores/MongoPurchaseLedgerReadStore.cs |    9 +-
 .../Reports/Stores/MongoSaleLedgerReadStore.cs     |    6 +
 .../Share/Constants/FAIncrementMessageCodes.cs     |  114 --
 .../Share/Constants/FixedAssetMessageCodes.cs      |   94 +-
 KetoanApi/Share/Constants/InventoryMessageCodes.cs |    3 +
 .../PayrollAccountingVoucherMessageCodes.cs        |   42 +
 KetoanApi/Share/Constants/PayrollMessageCodes.cs   |   69 ++
 KetoanApi/Share/DTOs/ApiResponse.cs                |   22 +-
 KetoanApi/Share/Enums/Ketoan/ThueEnums.cs          |   12 +
 KetoanApi/Share/Enums/Payroll/PayrollBoardEnums.cs |   30 +
 .../Share/Enums/Payroll/PayrollFormulaEnums.cs     |   24 +
 .../Share/Enums/Payroll/TimeSheetBoardEnums.cs     |   14 +
 .../MessageResources/MessageResources.Payroll.cs   |   48 +
 .../Resources/MessageResources/MessageResources.cs |    2 +
 KetoanApi/Share/Utilities/VietnamHolidayHelper.cs  |  204 ++++
 .../Validators/Asset/FAAdjustmentValidators.cs     |    6 +
 KetoanApi/Validators/Asset/FAAuditValidators.cs    |   12 +
 .../Validators/Asset/FADecrementValidators.cs      |    4 +-
 .../Validators/Asset/FADepreciationValidators.cs   |    4 +-
 .../Validators/Asset/FAIncrementValidators.cs      |    8 +-
 KetoanApi/Validators/Asset/FATransferValidators.cs |   10 +-
 .../Validators/MasterData/SimpleValidators.cs      |    1 +
 .../Payroll/PayrollAccountingVoucherValidators.cs  |   63 ++
 .../Validators/Payroll/PayrollBoardValidators.cs   |   99 ++
 .../Validators/Payroll/TimeSheetBoardValidators.cs |   39 +
 .../Payroll/TimeSheetSummaryBoardValidators.cs     |   34 +
 .../Validators/Reports/S1aHKDQueryValidator.cs     |   36 +
 .../Validators/Reports/S2aHKDQueryValidator.cs     |   36 +
 .../Validators/Reports/S2bHKDQueryValidator.cs     |   36 +
 .../Validators/Reports/S2cHKDQueryValidator.cs     |   47 +
 .../Validators/Reports/S2dHKDQueryValidator.cs     |   37 +
 .../Validators/Reports/S2eHKDQueryValidator.cs     |   35 +
 247 files changed, 18829 insertions(+), 608 deletions(-)
