# Điểm lệch, chưa làm và câu hỏi mở

> File này trả lời: chỗ nào tài liệu/giao diện/code không khớp, chức năng nào chưa làm hoặc giả, điều gì chưa chắc để hỏi lại người giữ source.

---

## Phần: Danh sách Hóa đơn đầu ra

1. **Nhập file XML/PDF không khớp BE** (nghiêm trọng): FE gửi multipart `Files` (`HDDRApiService.ts:141-148`), BE chỉ nhận JSON danh sách hóa đơn (`Ctl:174-185`); chú thích FE tự nhận là "endpoint tạm". Brief gọi là "nhập Excel" nhưng **không có nhập Excel**. Không có giao diện thêm/sửa dù BE có API.
2. **Hai khái niệm "đã hạch toán" trộn nhau**: cột "TT hạch toán" theo `isPosted` (đã ghi sổ), còn nút trên dòng và phím tắt xóa/ghi sổ theo `syncStatus` (đã có chứng từ). Ví dụ: hóa đơn đã lập chứng từ nhưng *chưa ghi sổ* hiện badge "Chưa hạch toán" nhưng nút là "Xem chứng từ" (không có Xóa). Ngược lại BE chặn xóa theo `IsPosted`. Câu hỏi mở: có chủ ý không?
3. **Cột "TT hóa đơn" luôn trống**: có trong cấu hình cột và bộ lọc nhưng `CELL_VALUE` không có `invoiceStatus` (`DanhSach.tsx:87-103`); luồng đồng bộ cũng không ghi `InvoiceStatus` (chỉ `TaxInvoiceStatus`, `InvoiceKafkaConsumerBackground.cs:~409`). Xuất Excel cũng ra cột trống. Bộ lọc cột "TT hóa đơn" lọc trường luôn = 0.
4. **Bản in/XML thiếu dữ liệu**: nhiều trường (SĐT, STK, người mua, hình thức thanh toán, bảng kê, "Tính chất", phí) BE chưa trả (`HDDR.types.api.ts:333-352`; `Svc:1092-1159` không map); `Discount` các dòng không được đồng bộ; `TotalFeeAmount=0` cứng (`Svc:1119`); tiêu đề bản in cố định "GTGT"; không có nút In/PDF.
5. **Đồng bộ ghi đè một số cờ**: `UpsertByInvoiceIdAsync` chỉ giữ lại `SyncStatus=Posted`, `VoucherId/No`, trạng thái mapping và mã CQT; **không giữ** `IsPosted`, `IsChecked`, `CheckResult/Status`, `LastCheckTime`, `VoucherRefType` `[SUY RA]` → InvoiceApi đẩy lại có thể làm "TT hạch toán" quay về "Chưa hạch toán" dù chứng từ đã ghi sổ. Cần xác nhận bằng thử nghiệm. Ngoài ra hóa đơn đã xóa mềm có thể "sống lại" (E.3).
6. **Hai nút hàng loạt trùng chức năng**: "Lập chứng từ bán hàng" và "Lập chứng từ bán dịch vụ" cùng gọi `handleBulkCreateVouchers` (`DanhSach.tsx:728, 741`); BE tự phân loại theo dòng hàng. Nhãn có thể gây hiểu lầm rằng chọn được loại.
7. **Kẹt trạng thái sau khi xóa chứng từ**: xóa chứng từ chỉ đặt `SyncStatus=Synced`; `MappingStatus` vẫn "Đã lập chứng từ" (trừ lỗi PostFailed) (`SVS:859-866`; `Repo:737-764`). Job nền không nhặt lại; nút hàng loạt báo "đang được xử lý bởi job/phiên khác" (claim không được). Người dùng phải "Reset mapping" trước `[SUY RA]`. Lập từng cái bằng nút trên dòng (mở form theo `hoaDonId`) thì vẫn làm được.
8. **Thông báo "Nền tự động sẽ lập chứng từ lại" có thể sai**: chỉ đúng khi domain bật cờ và có mốc ngày (E.5). Batch của job bị kẹp ở 500 (`IVOutputMappingJob.cs:94`) dù chú thích nói 1000 (`:19`).
9. `NotFoundCount` luôn 0 (`Svc:247`) nên nhánh "Không tìm thấy {n} hóa đơn" ở FE (`useHDDRResetMapping.ts:72-73`) không bao giờ xảy ra; hóa đơn không tồn tại bị tính là "bỏ qua" và FE báo "Hóa đơn đã có chứng từ bán hàng, không thể reset" — sai nguyên nhân. Mã thông báo `IVOutputMappingHasActiveVoucher` không được dùng.
10. **Dây API FE không có BE**: `POST /{id}/create-document` và `GET /export` (`HDDRApiService.ts:153, 213`) — không có trong `Ctl`. Hiện không thấy nơi gọi (xuất Excel dùng phía FE `useExcelExport` + `fetchAllPages`), `[ĐÃ XÁC MINH]` bằng grep `handleCreateSalesDocument|exportExcel|createSalesDocument`. Tham số lọc FE `postingStatus` không có ở BE (BE dùng `IsPosted`) nhưng FE không có điều khiển gán nó (chỉ lọc cột `IsPosted` hoạt động).
11. **Nút "Xóa tất cả" bộ lọc** (chip) đặt lại ngày về "Tháng này" thay vì bỏ lọc (`DanhSach.tsx:814-818`), trong khi trạng thái ban đầu là không lọc ngày. Câu hỏi: chủ ý?
12. **Tìm kiếm**: từ khóa được đưa thẳng vào biểu thức chính quy không thoát ký tự đặc biệt (`Repo:572-577`) `[SUY RA]` ký tự như `(`, `[`, `*` có thể gây lỗi hoặc khớp lạ.
13. **Quyền**: phím tắt luôn bật (`DanhSach.tsx:668-671`); cơ chế chặn quyền theo `PAGE_FEATURES` chưa xác minh.
14. **Tạo tay chỉ chặn trùng theo số hóa đơn** (không xét mẫu số/ký hiệu), trong khi đối soát dùng cả bộ ba số/mẫu/ký hiệu (`Repo:1275-1287`) — hai chuẩn trùng khác nhau.
15. **Mock không dùng**: `FE/mock/HDDR.mock.data.ts` (dữ liệu giả 16 dòng) không được import ở đâu `[ĐÃ XÁC MINH]` (grep trong thư mục). Chú thích đầu `HDDR.types.api.ts` và mock vẫn nói "chưa có backend" — lỗi thời.
16. **"Lập hóa đơn"** (tạo SAInvoice từ hóa đơn đầu ra) **chưa làm**: mục menu bị vô hiệu hóa, có quyền `row-create-invoice` (`DanhSach.tsx:204-207, 1225-1226`).
17. Câu hỏi mở: chức năng "Kiểm tra" có định cập nhật `Kết quả kiểm tra/Thời gian kiểm tra gần nhất` (đối chiếu cơ quan thuế) không? Hiện các cột này chỉ được hiển thị, không thấy chỗ nào ghi trong phần đã đọc (đã tìm trong `Svc`, `Repo`, `Ctl`, consumer Kafka).

---

### File đã đọc / chưa đọc

## Danh sách đã đọc

**FE** (`accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/`): `pages/HoaDonDauRaPage.tsx`; `components/comHDDR.page.DanhSach.tsx` (đủ), `comHDDR.page.ChiTiet.tsx`, `comHDDR.page.PrintView.tsx`; `dialogs/HDDRImportDialog.tsx`, `HDDRCheckStatusDialog.tsx`, `HDDRViewDialog.tsx`; `hooks/useHDDR.page.list.ts`, `useHDDR.dlg.form.ts`, `useHDDRCheckStatus.ts`, `useHDDRCreateVouchers.ts`, `useHDDRLapChungTu.tsx`, `useHDDRResetMapping.ts`, `useHDDRResetFailedMapping.ts`, `useHDDRSelectAll.ts`, `useHDDRPostingRuleGuard.tsx`, `HDDRDetailCache.ts`, `useHDDR.dlg.pendingMappings.ts`; `services/HDDRApiService.ts`; `types/HDDR.types.api.ts` (dòng 1–420); `utils/HDDR.invoice.utils.ts`; `mock/HDDR.mock.data.ts` (đầu file); `index.ts`.
**FE dùng chung**: `quan-ly-hoa-don/hooks/useLapChungTuHoaDon.ts`, `components/GioiHanLoChungTuDialog.tsx`, `CreateVouchersResultDialog.tsx` (bề mặt), `shared/drillDownFilterChip.ts`; `accounting-fe/shared/constants/table-settings/quan-ly-hoa-don.const.ts`; `layout/NavMenuKetoan.tsx`, `routes/routeConfig.tsx` (đoạn liên quan); `features/nghiep-vu/ban-hang/chung-tu-ban-hang/hooks/useCTBH.dlg.form.ts` (đoạn ~560-600); `features/nghiep-vu/ban-hang/hoa-don/pages/HoaDonPage.tsx` (đầu file).
**BE** (`accounting-be/KetoanApi/`): `Controllers/Business/Invoice/IVOutputController.cs` (đủ); `Services/Invoice/IVOutputService.cs` (dòng 1–914, 1000–1161; đoạn 915–1000 là kết quả tự động ghi nhận — thuộc phần khác); `Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs` (các đoạn bộ lọc, upsert, MarkPosted, Reset*, Claim, Summary đếm, danh sách id sẵn sàng); `Infrastructure/MongoDb/Documents/Invoice/IVOutputDocument.cs` (đủ); `Validators/Invoice/IVOutputRequestValidator.cs` (đủ); `DTOs/Request/Invoice/IVOutputRequests.cs`; `Share/Enums/InvoiceEnums.cs`; `Share/Constants/InvoiceMessageCodes.cs` + file thông báo `Share/Resources/MessageResources/*`; `Background/IVOutputMappingJob.cs` (đủ); `Background/InvoiceKafkaConsumerBackground.cs` (150–470); `Services/Sales/SalesVoucherService.cs` (các đoạn 195-215, 395-405, 850-870, 1080-1135, 1225-1680); `Services/Posting/SalesPostingService.cs` (các dòng 260-270, 835-845, 970-980); `Services/Invoice/IVOutputAccountingModeResolver.cs`; `Services/Abstractions/Sales/ISalesVoucherInvoiceLinker.cs`; `Infrastructure/MongoDb/Documents/Sales/SAInvoiceDocument.cs`, `Controllers/Business/Sales/SAInvoiceController.cs` (route).

**Chưa đọc / chưa đầy đủ:** `IVOutputResponses.cs` (chỉ đọc `MapToResponse`), phần còn lại `IVOutputService.cs` 915–1000 (kết quả tự động), các hàm tổng hợp summary trong `Repo` (thuộc tab Tự động xử lý), `InvoiceRecheckService`, `InvoiceReconcileService` (chỉ lướt), `SalesVoucherService` ngoài các đoạn trên (`BuildCreateRequestFromDefault` chỉ đọc các dòng AttachInvoice/InvoiceStatus), `SAInvoiceService` (chỉ grep), `useListShortcuts` (phím cụ thể), cơ chế phân quyền, file test (`KetoanApi.IntegrationTests`, `accounting-fe/e2e`) — tìm nhưng không thấy test nào cho Hóa đơn đầu ra; chưa chạy phần mềm nên mọi mục `[SUY RA]` cần kiểm chứng thực tế.

---

## Phần: Bảng ghép mã

1. **Xóa nhiều hơn 200 dòng bị BE từ chối, trong khi giao diện hứa xóa hết.** `XoaGhepMaDialog` ghi "việc xóa áp dụng cho cả N bản ghi" (`FE dialogs/XoaGhepMaDialog.tsx:110`), "Chọn tất cả {tổng}" cho phép chọn mọi trang (`FE pages/BangGhepMaPage.tsx:129-138`), và hook gửi toàn bộ id trong **một** lệnh (`FE hooks/useBangGhepMa.page.list.ts:121`). BE chặn >200 với "Mỗi lần chỉ được xóa tối đa 200 liên kết." (`IVOutputMappingCleanupService.cs:214-215`). Hộp thoại "Xác nhận mã mới" thì chia lô (`XacNhanMaMoiVTHHDialog.tsx:200`). [ĐÃ XÁC MINH]
2. **Sửa kết quả ghép không làm hóa đơn tự ghép lại.** `UpdateAsync` chỉ đổi con trỏ, không reset hóa đơn Failed/NotMapped, không ẩn nhật ký (`IVOutputMappingService.cs:90-114`). Hóa đơn đã Failed phải được đặt lại (xóa dòng ghép hoặc chức năng reset ở màn Hóa đơn đầu ra). Ngược lại xóa thì có reset. [ĐÃ XÁC MINH; ý đồ nghiệp vụ là CHƯA XÁC MINH]
3. **Sửa không kiểm tra mã mới.** BE không xác nhận `InventoryItemId`/`AccountObjectId` mới tồn tại, cùng công ty (`IVOutputMappingService.cs:101-102,257-258`). Khi lập chứng từ, mã lạ domain bị bỏ ("hàng hóa lạ") nên lỗi chỉ lộ ở bước lập (`SalesVoucherService.cs:2883-2897`). [ĐÃ XÁC MINH]
4. **Lọc kỳ có thể bỏ sót dòng tạo trong ngày cuối kỳ.** FE gửi `toDate` dạng `yyyy-MM-dd`; BE so `CreatedDate <= toDate` không cộng cuối ngày (`IVOutputItemMappingRepository.cs:217-218`). Dòng tạo sau 00:00 của ngày cuối kỳ có thể không hiện. [SUY RA — chưa kiểm tra cách middleware ép kiểu DateTime]. Ngoài ra bộ lọc kỳ lọc theo **ngày tạo dòng ghép**, không phải ngày hóa đơn, có thể gây hiểu nhầm; kỳ mặc định là Năm nay.
5. **Nhãn sai dữ liệu:** hộp thoại sửa Khách hàng có nhãn "Mã khách hàng hiện tại" nhưng hiện **tên** khách (`SuaKetQuaGhepMaKhachHangDialog.tsx:135`); hộp thoại VTHH hiện mã.
6. **Chữ "Người thực hiện" sau khi sửa vẫn là `system`** (không đổi sang người sửa) vì cột lấy `CreatedBy`; người sửa chỉ lưu ở `UpdatedBy`, không hiển thị (`IVOutputMappingService.cs:150-154`). Cột "Thời gian thực hiện" cũng là ngày tạo.
7. **Nút "Xem" chưa làm**: chỉ có toast "đang phát triển", nút bị tắt; mã chức năng `row-view` vẫn khai báo (`BangGhepMaPage.tsx:50,265-269`). Không có mã chức năng cho "Xóa" nên chưa rõ phân quyền xóa [CHƯA XÁC MINH: đã tìm `PAGE_FEATURES` và 2 controller].
8. **Kẹt vòng ở chế độ Tự động (suy ra):** nếu có dòng ghép trỏ vật tư đã xóa, `EnsureItemAsync` thấy dòng có `InventoryItemId` khác rỗng và không tạo/ghép lại (`IVOutputAutoMappingService.cs:229-231`), nhưng bước dựng chứng từ lại bỏ mã đó (`SalesVoucherService.cs:2890-2896`) → hóa đơn Failed "Chưa liên kết vật tư dòng N" cho tới khi người dùng sửa/xóa dòng ghép. [SUY RA, chưa chạy thật]
9. **BatchSize cấu hình 1000 nhưng thực tế 500** (`IVOutputMappingJob.cs:94`, cấu hình `appsettings.json:131-136`). Khóa `Domains` còn trong cấu hình nhưng code đọc nó đã bị tắt (`#if false`, `IVOutputMappingJob.cs:56-65,85-88`); job lấy domain từ registry.
10. **Đồng bộ MST/tên khác nhau giữa các nơi:** khớp bảng ghép khách hàng không cắt khoảng trắng (`IVOutputObjectMappingRepository.cs:205-206`) còn VTHH có cắt (`IVOutputItemMappingRepository.cs:136,138`); MST danh mục so phân biệt hoa/thường. Chuỗi tên ở chế độ Tự động được gộp dấu cách để khớp danh mục nhưng khóa ghép lưu theo chuỗi gốc. Có thể gây "tạo trùng" nếu hóa đơn có khoảng trắng thừa [SUY RA].
11. **Tạo dòng ghép thủ công qua API** cho khách hàng bắt buộc có "mã khách hàng trong hóa đơn" (`Validator:30-31`) trong khi luồng tự động vẫn lưu MST trống `""` khi hóa đơn không có MST (`IVOutputAutoMappingService.cs:207-215`) → hai đường ghi dữ liệu khác điều kiện.
12. **Hai bản logic song song:** `IVOutputMappingResolver` (chỉ đọc, dùng để lọc "chưa ghép mã" ở màn Hóa đơn đầu ra) được viết lại để khớp thứ tự của `SalesVoucherService`; nếu một bên đổi, hai bên có thể lệch (tài liệu nâng cấp `accounting-be/KetoanApi/Docs/Nâng-cấp/20261013-nc_toi-uu-resolver-mapping-hddr.md` ghi "CHƯA đối chiếu kết quả trước/sau").
13. **Câu hỏi mở:** (a) Có cần "điểm tin cậy"/khớp gần đúng (mờ) không — hiện không có. (b) Có cần cảnh báo khi sửa dòng đang có hóa đơn Failed không. (c) Chế độ Auto mặc định cho công ty nào do AdminApi (ngoài repo này, chưa đọc).

---

### File đã đọc / chưa đọc

## Danh sách file đã đọc

**FE** (`accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/bang-ghep-ma/`): `pages/BangGhepMaPage.tsx`, `hooks/useBangGhepMa.page.list.ts`, `services/BangGhepMaApiService.ts`, `components/comBangGhepMa.page.VTHHTab.tsx`, `components/comBangGhepMa.page.KhachHangTab.tsx`, `dialogs/SuaKetQuaGhepMaDialog.tsx`, `dialogs/SuaKetQuaGhepMaKhachHangDialog.tsx` (đọc phần khác biệt), `dialogs/XoaGhepMaDialog.tsx`, `types/BangGhepMa.types.api.ts`, `types/BangGhepMa.types.ui.ts`. Ngoài thư mục: `layout/NavMenuKetoan.tsx` (dòng 274-282), `routes/routeConfig.tsx` (936, 1664), `shared/hooks/useRowActions.ts`, `shared/hooks/usePeriodFilter.ts` (một phần), `hoa-don-dau-ra/dialogs/XacNhanMaMoiVTHHDialog.tsx` (chỉ dòng gọi API), `ban-hang/chung-tu-ban-hang/{utils/bulkVTHH.adapter.ts,hooks/useBulkKH.ts}` (chỉ dòng gọi API).

**BE** (`accounting-be/KetoanApi/`): `Background/IVOutputMappingJob.cs`, `Controllers/Business/Invoice/IVOutputItemMappingController.cs`, `IVOutputObjectMappingController.cs` (cấu trúc giống nhau), `Services/Invoice/IVOutputMappingService.cs`, `IVOutputMappingResolver.cs`, `IVOutputAutoMappingService.cs`, `IVOutputMappingCleanupService.cs`, `InventoryItemTypeClassifier.cs`, `IVOutputAccountingModeResolver.cs`, `Services/Sales/SalesVoucherService.cs` (các đoạn 1232-1399, 1630-1703, 2470-2735, 2740-2920), `Infrastructure/MongoDb/Documents/Invoice/IVOutput{Item,Object}MappingDocument.cs`, `Repositories/Invoice/IVOutputItemMappingRepository.cs`, `IVOutputObjectMappingRepository.cs` (phần FindBy/BuildFilter), `IVOutputRepository.cs` (các hàm GetNotMapped, Claim, UpdateMappingResult, GetRetryableFailed, CountByMappingKeys, ResetByMappingKeys, BuildMappingKeysFilter), `AccountObjectRepository.cs` (GetByTaxCode, FindByName), `Validators/Invoice/IVOutputMappingRequestValidator.cs`, `DTOs/Request/Invoice/IVOutputMappingRequests.cs`, `Share/Enums/InvoiceEnums.cs`, `Share/Resources/MessageResources/MessageResources.Supplement.cs`, `Extensions/ServiceRegistrationExtensions.cs` (1144-1149), `appsettings*.json` (khối IVOutputMapping), test `KetoanApi.IntegrationTests/Modules/Invoice/InventoryItemTypeClassifierTests.cs`, tài liệu `Docs/Nâng-cấp/20261013-nc_toi-uu-resolver-mapping-hddr.md` (đầu file).

## Phần chưa đọc / chưa xác minh

- `DTOs/Response/Invoice/IVOutputMappingResponses.cs` và `IVOutputVoucherMappingResponses.cs` (chỉ lướt tên lớp); `IInventoryItemRepository.GetByCodeAsync/FindByNameAsync` (cách so khớp suy từ chú thích trong Resolver); `FkService.CheckExistenceAsync` (nội dung kiểm tra tham chiếu); `HandleInvalidatedInvoiceAsync` đọc đoạn kết quả, không đọc toàn bộ.
- Middleware phân quyền/`DomainId`, AdminApi (cờ hạch toán tự động, chế độ), `AutoCodeGeneratorService` (cấu hình dải mã), `Docs/` còn lại và thư mục `accounting-fe/e2e` (không thấy file e2e riêng cho Bảng ghép mã khi tìm theo tên "ghep").
- Chưa chạy ứng dụng/DB, mọi mục [SUY RA] chưa kiểm chứng bằng chạy thật.

---

## Phần: Quy tắc hạch toán và Tự động xử lý

### H1. Điểm lệch giữa giao diện và BE (quan trọng, đã xác minh)

1. **Diễn giải không được lưu.** Dialog có nhóm "Diễn giải" với mẫu câu và token, nhưng chỉ lưu tạm trình duyệt. Khi lưu, `saleVoucherDescription: null`, `defaultCustomerCode: null` (`ruleConverter.ts:133, 136`), và khi nạp lại `dienGiai: { templates: {} }` (dòng 220). BE chỉ lấy `SaleVoucherDescription` làm diễn giải mặc định (`SalesVoucherService.cs:3135`); các trường `receiptDescription`, `stockOutDescription` có trong BE nhưng FE không gửi. Hệ quả: người dùng cấu hình diễn giải xong không có tác dụng trên chứng từ tự lập, và ô tìm kiếm của trang quy tắc (tìm theo diễn giải) không tìm được gì.
2. **Sửa không xóa được giá trị.** BE cập nhật theo kiểu "có truyền mới ghi" (`if (request.X != null)`, `IVOutputRuleService.cs:188-270`). FE gửi `null` khi ô trống (ví dụ bỏ chọn TK thuế). Kết quả: bỏ chọn một tài khoản/kho/nhân viên rồi lưu **không xóa** được giá trị cũ ở BE (ngoại lệ: nhóm ngành nghề và nguồn gốc doanh thu gửi chuỗi rỗng để xóa, `ruleConverter.ts:157, 161`; danh sách khách/mặt hàng gửi `null` khi rỗng nên cũng không xóa được) `[SUY RA từ 2 đoạn code, chưa chạy thử]`.
3. **Hình thức thanh toán "theo từng hóa đơn" không có tác dụng.** `ApplyRuleSettingsToDefault` luôn áp `commonPaymentMethod` (mặc định Tiền mặt), không đọc `paymentMethod` (D3). Danh sách "khách hàng luôn Chưa thu tiền" (`alwaysUnpaidCustomerIds`) cũng chưa được đọc ở BE (chỉ có trong document, service CRUD, DTO; tìm trong `BE/Services` không thấy dùng khi dựng chứng từ).
4. **Ô "Riêng hóa đơn trống MST người mua thì ghi nhận cho KH" hiểu khác nhau.** Nhãn FE cho biết chỉ áp dụng khi hóa đơn trống MST. BE chỉ có một mã khách chung `commonCustomerId` và áp cho **mọi** hóa đơn khi chọn "Hạch toán chung vào một mã khách hàng"; không có nhánh "chỉ khi MST trống" (`SalesVoucherService.cs:2759`). Ngoài ra, chọn khách ở ô này mà đang ở "Dựa theo khách hàng của từng hóa đơn" thì giá trị được lưu nhưng không dùng.
5. **Nhiều cờ của quy tắc chưa được BE dùng khi lập chứng từ** (tìm bằng tên trường trong `BE/Services`, chỉ thấy ở lớp CRUD): `itemNameMethod`/`applyItemNameForCustomer` (BE luôn lấy tên danh mục), `itemCodeByCustomer`/`applicableCustomerIds`, `applicableItemIds`, `costObject`, `department`, `warnDifference` (chỉ chép sang bản nháp, chưa thấy nơi cảnh báo), `noAskAgain` (chỉ FE dùng).
6. **Quy tắc theo "ký hiệu hóa đơn" thực chất theo mẫu số.** Xem D1.
7. **Lưu ý "hóa đơn liên năm" không có logic.** Dialog nói chương trình tự áp dụng ký hiệu các năm khác; repository chỉ so khớp tuyệt đối.
8. **Mặc định loại chứng từ ngoại tệ.** Dialog FE mặc định "Bán hàng xuất khẩu" (`DEFAULT_DETAIL.saleVoucherType: 'export'`, dòng 152) còn BE mặc định `Domestic` (`IVOutputRuleDocument.cs:245`). Quy tắc tạo mới từ dialog sẽ lưu Xuất khẩu nếu người dùng không đổi.
9. **Chế độ Xác nhận vẫn có thể tự lập chứng từ.** Xem D6; câu chữ giao diện "cần xác nhận trước khi lưu" chưa khớp hoàn toàn.
10. **Tài liệu cũ lỗi thời.** Nhận xét đầu `QuyTacHachToanFormDialog.tsx:5-6` ghi "Chưa có API BE... lưu tạm localStorage", nhưng API quy tắc đã chạy; localStorage nay chỉ là bộ nhớ đệm của form. Tài liệu `accounting-be/KetoanApi/Docs/Nâng-cấp/20260924-nc_tu-dong-ghi-so-iv-output.md:73-77` nói FE không có ô "Lập kiêm phiếu xuất kho" và converter ép `No`; hiện code đã có ô (dòng 1006) và đã ánh xạ (`ruleConverter.ts:134, 198`).
11. **Cấu hình `BatchSize`.** Chú thích job nói mặc định 1000, nhưng code ép về khoảng 1-500 (`IVOutputMappingJob.cs:94`) và mặc định đọc 1000 rồi cắt còn 500.
12. **Tên chế độ nhãn hiển thị.** Thẻ "Xác nhận trước khi lưu" / "Tự động ghi nhận kết quả"; cột enum tên `Confirm`/`Auto`. Không lệch, chỉ để đối chiếu.

### H2. Chưa làm / đang phát triển

- Ô "Dự án", "Mã thống kê", "Mục thu/chi" trong quy tắc: bị khóa, ghi "(chưa hỗ trợ)" (`QuyTacHachToanFormDialog.tsx:1214-1221`); `mucThuChiId` luôn rỗng khi nạp (`ruleConverter.ts:214`).
- Nút trợ giúp "?" và liên kết "Xem hướng dẫn" trong dialog quy tắc: chưa có hành động (không có `onClick`, dòng 1088, 1310).
- Nhóm "Diễn giải" chưa nối BE (H1.1).
- Hóa đơn mẫu đặc thù (vé máy bay, khách sạn, vận tải, điện nước, vàng bạc đá quý, bất động sản...) và hóa đơn giảm 2% thuế GTGT: hệ thống **chưa hỗ trợ hạch toán đúng** ở chế độ Tự động; người dùng phải tick cam kết (`XacNhanLoaiHoaDonKhongApDungDialog.tsx:53-74`).
- Chiết khấu trên hóa đơn không đi vào chứng từ (D2).
- Phiên bản "Đồng bộ hóa đơn" bị comment khỏi menu (theo brief); không thuộc phần này.

### H3. Câu hỏi mở

1. Có chủ ý để quy tắc "Tất cả" tạo sau đè quy tắc "theo ký hiệu" tạo trước không? Nếu không, cần ưu tiên quy tắc cụ thể hơn.
2. Chế độ Xác nhận: job có nên tự lập chứng từ cho hóa đơn đủ mã không, hay chỉ hiển thị chờ xác nhận? (D6).
3. Nhập "ký hiệu" ở quy tắc là mẫu số (1, 2...) hay seri (C26TAA)? Cần sửa nhãn hoặc logic.
4. Khi thu tiền ngay (Tiền mặt/Chuyển khoản), TK Nợ vẫn là TK công nợ trong quy tắc hay chuyển sang TK tiền? Chưa tìm thấy chỗ đổi TK theo hình thức thanh toán trong các file đã đọc `[CHƯA XÁC MINH]`.
5. Chưa đọc nội dung hàm bộ phân loại Hàng hóa/Dịch vụ tự động (`InventoryItemTypeClassifier`, `ItemTypeClassifierOptions`) nên chưa mô tả được tiêu chí.
6. Tham số cấu hình BE (`IVOutputMapping:Enabled`, `IntervalSeconds`, `BatchSize`, `ForceAutoPostingDomains`, `ForceAutoPostingFromDate`, `AutoModeDomains`) là giá trị môi trường, không nằm trong tài liệu người dùng; chưa đọc giá trị thật của môi trường.

---

### File đã đọc / chưa đọc

## Danh sách file đã đọc

**BE** (`accounting-be/KetoanApi`): `Controllers/Business/Invoice/IVOutputRuleController.cs`; `Controllers/Business/Invoice/IVOutputController.cs` (các endpoint reset/create/auto-result); `Services/Invoice/IVOutputRuleService.cs`; `Services/Invoice/IVOutputAccountingModeResolver.cs`; `Services/Invoice/IVOutputAutoMappingService.cs`; `Services/Invoice/IVOutputService.cs` (đoạn 555-640, 825-900); `Validators/Invoice/IVOutputRuleRequestValidator.cs`; `Infrastructure/MongoDb/Documents/Invoice/IVOutputRuleDocument.cs`, `IVOutputAutoResultLogDocument.cs`, `IVOutputDocument.cs` (đoạn chi tiết dòng, 225-314); `Infrastructure/MongoDb/Repositories/Invoice/IVOutputRuleRepository.cs`; `Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs` (đoạn 255-330, 880-1150); `Background/IVOutputMappingJob.cs`; `Services/Sales/SalesVoucherService.cs` (đoạn 1060-1830, 2745-3144, tham chiếu 859-871); `Services/Sales/SalesVoucherInvoiceLinker.cs` (dòng 1-120); `Services/Posting/SalesPostingService.cs` (đoạn 225-715, 1681-1690); `Share/Enums/InvoiceEnums.cs` (85-345); `DTOs/Response/Sales/SaleVoucherDefaultResponse.cs` (chi tiết dòng); `DTOs/Request/Sales/SalesVoucherRequests.cs` (tìm trường); `Share/Resources/MessageResources/MessageResources.Ledger.cs`, `MessageResources.Supplement.cs` (thông báo); `Share/Constants/InvoiceMessageCodes.cs`, `SalesMessageCodes.cs`, `LedgerMessageCodes.cs` (mã).

**FE** (`accounting-fe`): `features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/quy-tac-hach-toan/` (dialogs/QuyTacHachToanFormDialog.tsx đọc gần đủ; pages/QuyTacHachToanPage.tsx; hooks/useQuyTacHachToan.form.ts; utils/ruleConverter.ts); `hoa-don-dau-ra/hooks/useHDDRPostingRuleGuard.tsx`; `hoa-don-dau-ra/components/comHDDR.page.TuDongXuLy.tsx`, `comHDDR.page.TuDongXuLy.KiemSoatKetQua.tsx`; `hoa-don-dau-ra/dialogs/KetQuaTuDongChiTietDialog.tsx`; `quan-ly-hoa-don/components/AutoAccountingSettingDialog.tsx`, `XacNhanLoaiHoaDonKhongApDungDialog.tsx`; `quan-ly-hoa-don/hooks/useAutoPostingInvoiceSetting.ts`; `shared/utils/accountParentGuard.ts`; `layout/NavMenuKetoan.tsx` (đoạn 276-285); `routes/routeConfig.tsx` (tìm đường dẫn).

## Phần chưa đọc

- `QuyTacHachToanFormDialog.tsx` dòng 590-730 (hàm hiển thị Diễn giải, nhóm ngành/nguồn doanh thu `renderRevenueAndIndustry`).
- `AutoAccountingLayout.tsx` (chỉ xem nhãn), `useHDDRLapChungTu.tsx`, `LapChungTuHoaDonDialog`, `XacNhanMaMoiVTHHDialog`, `XacNhanMaMoiKhachHangDialog`, `comHDDR.page.DanhSach.tsx` (ngoài chỗ gọi chốt chặn).
- BE: `IVOutputService` phần `PurgeStaleVoucherLogsAsync`, `ReconcilePostFailedAsync`, `ResetMappingAsync`, `ResetFailedMissingMappingAsync`, `GetAutoResultDetailsAsync`; `IVOutputMappingResolver`, `IVOutputMappingCleanupService`; `InventoryItemTypeClassifier`; `SalesVoucherService.CreateCoreAsync` (đường tự ghi sổ, tự tạo phiếu thu/xuất kho); nhánh ghi sổ phiếu xuất kho; chi tiết `AdminApiClient`/`AccountingSettingController`.
- Bộ test `KetoanApi.IntegrationTests` và thư mục `accounting-fe/e2e`: chỉ tìm theo từ khóa, không có test riêng cho quy tắc/auto-result (1 file không liên quan `AuditScopeTests.cs`).
- Các tài liệu `Docs/Nâng-cấp` ngoài file `20260924-nc_tu-dong-ghi-so-iv-output.md` (chỉ đọc đoạn trích qua tìm kiếm).

---

## Phần: Đối soát và Đồng bộ hóa đơn

1. **Menu "Đồng bộ hóa đơn" bị ẩn nhưng route, trang chủ vẫn còn** (B.5). Cần hỏi: chủ ý ẩn vĩnh viễn hay tạm thời? Màn này còn dùng được không khi route recheck và nhánh theo mã có nghi vấn?
2. **Nhánh "Theo mã hóa đơn" không lọc theo mã** (`InvoiceRecheckService.cs:73-95`) và **đường gọi `ketoan-recheck` có thể sai route** (`InvoiceApiClient.cs:84`; doc nâng cấp :76-78). Chưa kiểm InvoiceApi nên không khẳng định đã hỏng.
3. **Đối soát tự động tắt mặc định** (`appsettings.json:120` `Enabled: false`). Môi trường chạy thật có thể ghi đè (`[CHƯA XÁC MINH]`). Nếu tắt, chỉ có lượt thủ công và Kafka; các tiêu đề Hot/"Tự động" trên giao diện sẽ không có dữ liệu.
4. **Nhãn FE cố định lệch cấu hình BE:** "Vùng nóng (7 ngày)" (DoiSoat.types.ui.ts), ghi chú "từ 01-01-2026" (DoiSoatTriggerDialog.tsx:96-97) trong khi BE đọc `HotWindowDays` (1–60) và `FromDate` từ cấu hình.
5. **Nút "Đối soát toàn bộ" thực ra là loại Cold có giới hạn bù 2.000 hóa đơn/lượt**; nếu nhiều hơn phải chạy lại (D.3). Tên nút gây hiểu "đã bù hết".
6. **Khôi phục:** danh sách chọn chỉ hiện 50 dòng nhưng "Khôi phục tất cả" áp dụng tới 10.000; hộp xác nhận ghi số lượng theo `deletedSkipCount`. Nên làm rõ cho người dùng.
7. **Nguy cơ Kafka làm hiện lại hóa đơn đã xóa** (D.4) — cần kiểm thử: xóa một hóa đơn rồi phát lại tin của nó.
8. **Mọi chỉnh sửa tay trên hóa đơn đầu ra (ngoài các trường được giữ ở D.5) bị ghi đè** khi đồng bộ lại/khôi phục/đối soát bù lệch tiền.
9. **`InvoiceReconciliationJob` (đêm 2h)** cần cấu hình `InvoiceSync:ReconciliationDomains`, không thấy trong `appsettings.json`; chưa rõ môi trường thật có bật không. Ngoài ra "retry-failed" (nội bộ) và job này đưa Failed về Pending nhưng **không thấy tiến trình nào xử lý lại Pending** trong phạm vi đã đọc; Pending quá 24 giờ lại thành Failed `[SUY RA]` — có thể tạo vòng lặp Failed ↔ Pending. Cần xác nhận với đội BE.
10. **Thử lại Kafka thực chất có thể không thử lại** (doc nâng cấp :69) và **DLQ** (`invoice_kafka_dlq`) được thiết kế nhưng `[CHƯA XÁC MINH]` có trong code (không thấy ở file consumer đã đọc). Doc ghi "Bước 3-5 làm sau" (trạng thái "Đang triển khai", dòng 6).
11. **Tin CQT lỗi** (consumer CQT) ghi bản Failed rồi thử lại **không giới hạn** (không đếm retry; `CqtInvoiceKafkaConsumerBackground.cs:474-479`), khác consumer hóa đơn (tối đa 5). Có nguy cơ kẹt hàng nếu tin lỗi vĩnh viễn `[SUY RA]`.
12. **API nội bộ không xác thực** (`[AllowAnonymous]`) — an toàn phụ thuộc cách ly mạng; ngoài phạm vi viết hướng dẫn nghiệp vụ nhưng nên ghi nhận.
13. **Quyền** xem/kích hoạt/khôi phục đối soát: chưa thấy kiểm quyền theo chức năng ở BE ngoài đăng nhập (`[CHƯA XÁC MINH]`).
14. Mã `#if false` còn nằm trong service/consumer ghi chú logic cũ "chỉ nhận hóa đơn phát hành tại chính domain kế toán" (nc 20260928); logic mới nhận theo `AccountingDomainId`.
15. Kiểm thử/tài liệu đối chiếu: chưa đọc `accounting-be/KetoanApi.IntegrationTests` và `accounting-fe/e2e` cho phần này (xem phần chưa đọc).

---

### File đã đọc / chưa đọc

## Danh sách đã đọc

**FE** (`accounting-fe/`):
- `features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/doi-soat/`: `components/comDoiSoat.page.LichSu.tsx` (toàn bộ), `components/comDoiSoat.dlg.HoaDonDaXoa.tsx` (đọc nhãn), `dialogs/DoiSoatTriggerDialog.tsx` (toàn bộ), `dialogs/DoiSoatChiTietDialog.tsx` (dòng 60-419), `dialogs/DoiSoatKhoiPhucKetQuaDialog.tsx` (nhãn), `hooks/useDoiSoat.dlg.trigger.ts`, `useDoiSoat.dlg.restore.ts`, `useDoiSoat.dlg.detail.ts`, `services/DoiSoatApiService.ts`, `types/DoiSoat.types.ui.ts`, `utils/DoiSoat.utils.ts`.
- `hoa-don-dau-ra/pages/HoaDonDauRaPage.tsx` (dòng 40-150).
- `features/nghiep-vu/quan-ly-hoa-don/dong-bo-hoa-don/`: `pages/DongBoHoaDonPage.tsx` (nhãn và các đoạn chính), `hooks/useDongBoHoaDon.ts`, `services/DongBoHoaDonApiService.ts`.
- `layout/NavMenuKetoan.tsx` (dòng 262-280), `layout/TopMenuKetoan.tsx` (205-214), `routes/routeConfig.tsx` (604, 925-940, 1640-1652), `features/trang-chu/config/homeQuickLinks.ts` (grep).

**BE** (`accounting-be/KetoanApi/`): `Controllers/Business/Invoice/InvoiceReconcileController.cs`, `SyncedInvoiceController.cs`, `Controllers/Internal/InvoiceSyncInternalController.cs`; `Services/Invoice/InvoiceReconcileService.cs`, `InvoiceReconcileOptions.cs`, `InvoiceRecheckService.cs`, `InvoiceSyncInternalService.cs`; `Background/InvoiceReconcileBackground.cs`, `InvoiceKafkaConsumerBackground.cs`, `CqtInvoiceKafkaConsumerBackground.cs`, `DomainRegistryReconcileBackground.cs`, `InvoiceReconciliationJob.cs` (dòng 1-200); `Share/Enums/InvoiceReconcileEnums.cs`, `InvoiceEnums.cs` (đoạn trạng thái); `DTOs/Request/Invoice/InvoiceReconcileRequests.cs`, đoạn `SyncInvoiceRecheckRequest`; `Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs` (SoftDelete, Upsert, Snapshot, Duplicate), `InvoiceReconcileRunRepository.cs` (ExpireStale), `InvoiceReconcileRunDocument.cs` (tiêu đề); `Services/Invoice/IVOutputService.cs` (Delete); `Services/Integrations/InvoiceApiClient.cs` (grep route); `Extensions/ServiceRegistrationExtensions.cs` (1120-1170); `appsettings.json` (84-160); `Share/Resources/MessageResources/MessageResources.Others.cs` (dòng 1054); `Docs/Nâng-cấp/20260925-nc_tu-dong-doi-soat-hoa-don-kafka.md` (dòng 1-200).

**Chưa đọc:** `DTOs/Response/Invoice/InvoiceReconcileResponses.cs`, `InvoiceSyncResponses.cs`, `DTOs/Internal/Invoice/*Dtos.cs` (chỉ nhờ tên trường qua code); `InvoiceReconcileRunDocument.cs` nội dung đầy đủ; `IVOutputMappingJob`/`IVInputMappingJob` (thuộc phần khác); nửa sau tài liệu nâng cấp (dòng 200-459: DLQ, producer, kế hoạch); `Docs/Tai-lieu-goc/12.tich-hop-hoa-don/nc_kafka-dong-bo-hoa-don_22072026.md`; `accounting-be/KetoanApi.IntegrationTests`; `accounting-fe/e2e`; mã nguồn InvoiceApi (ngoài workspace); cơ chế phân quyền route/menu.

