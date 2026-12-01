# Điểm lệch, chức năng chưa làm và câu hỏi mở

File này trả lời: chỗ nào tài liệu, giao diện và code không khớp; chức năng nào chưa làm hoặc chỉ là khung; câu hỏi nào cần hỏi người giữ source.


---

<!-- Nhóm: Danh mục -->
# Danh mục và dữ liệu gốc: điểm lệch, chức năng chưa làm, câu hỏi còn mở

**File này trả lời câu hỏi:** chỗ nào tài liệu, giao diện và code nói khác nhau; chức năng nào chưa làm hoặc mới là nút giả; route nào còn mà không có trong menu; và những câu cần hỏi người giữ source.
Mọi mục ghi nguồn. Nhãn: `[ĐÃ XÁC MINH]` đã đọc code; `[THEO TÀI LIỆU]`; `[SUY RA]`; `[CHƯA XÁC MINH]` (ghi nơi đã tìm). BE `7415193`, FE `869846a`, 09/11/2026. Đường dẫn tính từ `kho-backend/` hoặc `kho-portal/`; Docs ở `kho-backend/KhoApi/Docs/`.

---

## 1. Tài liệu cũ hơn code (tài liệu nói chưa làm, code đã làm)

| # | Điều tài liệu nói | Điều code thật làm | Nguồn | Tác động với khách |
|---|---|---|---|---|
| L1 | Số lượng tồn của hàng "tạm trả 0, thay khi có phiếu" (`Vat-tu-hang-hoa.md` mục 4 câu 4; chú thích `Services/Items/ItemUsageGuard.cs:162-163`) | Tồn đọc từ **bảng số dư thật**: `StockBalanceItemStockProvider` đăng ký thay `ZeroItemStockProvider` | `Extensions/ServiceRegistrationExtensions.cs:97`; `Services/Stock/StockLedger.cs:231-240` | Cột Số lượng tồn và nút Sắp hết hàng/Hết hàng chạy đúng số thật. Tài liệu vẫn nên sửa. |
| L2 | `Don-vi-tinh.md`, `Nhom-vat-tu-hang-hoa.md`, `Kho.md`, `Nha-cung-cap.md` ở một số đoạn ghi "chỗ kiểm tra để sẵn, hiện cho phép tất cả" | Các guard **đã chặn thật**: đơn vị tính còn hàng dùng, nhóm còn con hoặc hàng, kho có chứng từ, NCC có hàng/phiếu | `UnitUsageGuard.cs:58-59`; `ItemGroupUsageGuard.cs:57-58`; `WarehouseUsageGuard.cs:62-68`; `PartyUsageGuard.cs:74-76` | Khách xóa được ít hơn tài liệu cũ gợi ý. Chú thích đầu file guard (`UnitUsageGuard.cs:22`, `ItemGroupUsageGuard.cs:23`, `PartyUsageGuard.cs:24`, `WarehouseUsageGuard.cs:21`) vẫn ghi "CHƯA có nghiệp vụ khác dùng đến..." là chú thích cũ. |
| L3 | `Nha-cung-cap.md` mục 7 gọi `ISupplierUsageGuard`; `Khach-hang.md` mục 3 gọi `ICustomerUsageGuard` | Thực tế một guard chung `IPartyUsageGuard` / `PartyUsageGuard` | `Services/Parties/PartyUsageGuard.cs` | Chỉ là tên nội bộ. |
| L4 | `Vat-tu-hang-hoa.md` mục 6 quyết định 1: tiền tố mã theo tính chất (HH 7 số, NVL/TP/CCDC 6 số, Combo `CB-000001`) | Một kiểu mã chung `HH` + 5 chữ số (cùng file đã đổi ở "Quyết định cho Nguyên vật liệu") | `Services/Items/ItemCodeGenerator.cs:14-29` | Đọc nhầm đoạn đầu của file sẽ hiểu sai định dạng mã. |
| L5 | `Nha-cung-cap.md` mục 4.4: mã dạng `NCC00001` (5 chữ số) | Đúng với mã tự sinh; nhưng `Seed-hang-hoa.md` nhắc NCC `NCC000001` (6 chữ số) vì đó là mã **đồng bộ từ BaseIndex** giữ nguyên | `Services/Parties/PartyRules.cs:170,182` | Hai dạng mã cùng tồn tại; mã kế tiếp vẫn tính số lớn nhất rồi đệm 5. |
| L6 | `Nha-cung-cap.md` mục 4.2: mã số thuế "sai định dạng chỉ cảnh báo, vẫn lưu" | Giao diện đúng như vậy (nhưng chấp nhận thêm **12 chữ số**); **máy chủ vẫn từ chối** mã có chữ cái hoặc dài hơn 14 ký tự (`Thông tin ... không hợp lệ`) | `features/party/utils/partyForm.ts:137`; `Services/Parties/PartyRules.cs:25,64` | Nhập `ABC123` vào mã số thuế NCC bị từ chối, trái cảm nhận "chỉ cảnh báo". |

## 2. Thông báo / nhãn không khớp với hành vi

| # | Điều lệch | Nguồn | Gợi ý |
|---|---|---|---|
| D1 | Thông báo `Chi nhánh không hợp lệ (không tồn tại, không phải công ty/chi nhánh hoặc đã ngừng hoạt động)` nói "công ty/chi nhánh", nhưng code cho chọn **cả 4 loại nút** (Công ty, Chi nhánh, Phòng ban, Cửa hàng) | `Share/Resources/MessageResources/MessageResources.Kho.cs:96`; `Services/Warehouses/WarehouseRules.cs:90-103`; Docs `Kho.md` mục 4 qd 1 | Sửa chữ thông báo cho khớp, hoặc xác nhận có muốn giới hạn loại nút. |
| D2 | Mẫu công thức: FE ghi "Thể tích hình hộp chữ nhật", chú thích enum BE và Docs ghi "Thể tích hộp chữ nhật" | `features/vat-tu-hang-hoa/constants/item.constants.ts:95`; `Share/Enums/Kho/ItemEnums.cs` | Thống nhất tên. |
| D3 | Mã `KHO_ITEM_MATERIAL_CYCLE` (định mức bị vòng lặp) là lỗi nghiệp vụ nhưng **không có hậu tố** nào trong bảng ánh xạ HTTP (`_NOT_FOUND`, `_NOT_ALLOWED`, `_DUPLICATED`, `_REQUIRED`, `_INVALID`, `_IN_USE`) nên sẽ trả mã **500** thay vì 400/409 | `Share/Utilities/ApiResponseHttpMapper.cs:48-86`; `Share/Constants/MessageCodes/MessageCodes.Kho.cs:394` | `[SUY RA]` Thông báo "Định mức bị vòng lặp..." vẫn hiện đúng nếu giao diện đọc nội dung, nhưng hệ thống giám sát sẽ ghi lỗi 500. Cần thêm hậu tố hoặc ánh xạ riêng. |
| D4 | Tiêu đề trang Docs "Vật tư hàng hóa" (không dấu phẩy) và nhóm "Vật tư hàng hóa"; menu FE ghi **"Vật tư, hàng hóa"** và **"Nhóm vật tư, hàng hóa"** | `layout/navConfig.ts:88-89` | Tài liệu khách nên dùng chữ có dấu phẩy như menu. |
| D5 | Tên chức năng ngừng: **Kho** và **Cơ cấu tổ chức** dùng "hoạt động" (Đang hoạt động/Ngừng hoạt động); các màn khác dùng "sử dụng" | `features/kho/constants/warehouse.constants.ts:24-25`; `features/co-cau-to-chuc/utils/orgUnit.utils.ts:27-28` | Cố ý theo ảnh MISA, chỉ cần lưu ý khi viết hướng dẫn. |
| D6 | Docs nâng cấp BE ghi nhân viên "dữ liệu nhạy cảm bị che"; `Nhan-vien.md` và code là **không sao chép về kho** | `Docs/Nâng-cấp/20261109-nc_danh-muc-be.md` mục 1.2; `Infrastructure/MongoDb/Documents/EmployeeDocument.cs:10-62` | Dùng cách nói "không lưu". |

## 3. Chức năng chưa làm, giả, hoặc tắt

| # | Chức năng | Hiện trạng | Nguồn |
|---|---|---|---|
| X1 | **Xuất Excel** ở mọi màn danh mục; **Xuất file** (Cơ cấu tổ chức) | Chỉ là nút, bấm báo "Chức năng xuất Excel / xuất file đang được phát triển" | `DonViTinhPage.tsx:331`; `KhoPage.tsx:295`; `NhanVienPage.tsx:161`; `CoCauToChucPage.tsx:128`; `PartyListPage.tsx:374`; `PhuongTienVanChuyenPage.tsx:338` |
| X2 | **Nhập từ Excel** (Nhà cung cấp, Khách hàng, Vật tư hàng hóa) | Chỉ là nút | `PartyListPage.tsx:323`; `VatTuHangHoaPage.tsx:375` |
| X3 | **In mã vạch/mã QR** và hai tùy chọn trong menu (Vật tư hàng hóa) | Chỉ là nút | `VatTuHangHoaPage.tsx:491-492` |
| X4 | **Hình ảnh sản phẩm** | Nút tải lên/xóa bị khóa ("Đang được phát triển"); cột ảnh trống; không có trường ảnh trong dữ liệu. Chờ hạ tầng CDN hai bước | `ItemFormDialog.tsx:420-421`; Vat-tu-hang-hoa.md mục "Hình ảnh sản phẩm" |
| X5 | Cột **Phương pháp xuất kho**, **Kho ngầm định**, **Vị trí ngầm định** | Có cột trong Thiết lập bảng nhưng **luôn trống**, form không có ô nhập; cột đầu không có bộ lọc | `constants/item.constants.ts:130,135-136`; Vat-tu-hang-hoa.md mục 7 |
| X6 | **Trường mở rộng 1-10** và mục **Thông tin bổ sung** của MISA | Cố ý không làm | Vat-tu-hang-hoa.md mục 1, 6 |
| X7 | **Công thức tính số lượng** | Chỉ lưu và kiểm cú pháp; **không chứng từ nào dùng để tính** (Grep `.Formula` toàn `*.cs` chỉ thấy lưu/kiểm) | `Services/Items/ItemRules.cs:185-190`; `ItemRepository.cs:62`; `ItemService.cs:346` |
| X8 | **Phân quyền chức năng** (xem, sửa, đồng bộ) | Giữ chỗ, luôn cho phép. Chỉ có quyền vào trang theo SSO | `Middlewares/KhoPermissionAttribute.cs:13,25`; `shared/hooks/useKhoPermission.ts`; `layout/KhoPortal.tsx:46-51` |
| X9 | Cột **Vị trí công việc**, **Chức danh** của Nhân viên | Luôn `-` vì BaseIndex chưa có nguồn | Nhan-vien.md mục 3.2 |
| X10 | Cột **Vai trò** trong ô chọn Người phụ trách (xe) | Có cột nhưng trống | Phuong-tien-van-chuyen.md mục 4 |
| X11 | **Tỉnh/Thành phố, Xã/Phường** | Ô nhập chữ tự do, chưa có danh mục hành chính; NCC để trống | Khach-hang.md mục 4 qd 1 |
| X12 | Nút **Cập nhật địa chỉ** (MISA), dấu **?** trợ giúp, nút sao chép của Cơ cấu tổ chức | Cố ý không làm | Nha-cung-cap.md mục 2.1; Co-cau-to-chuc.md mục 5 |
| X13 | **Hộp "Xem phát sinh" cho Kho** | Chưa có (chỉ có cho Vật tư hàng hóa) | Kho.md mục 9 |
| X14 | **Chặn ngừng sử dụng xe đang có lệnh**, bảng lịch sử xe - đơn `kho_vehicle_assignments` | Mới là ý tưởng; code không có (`Grep kho_vehicle_assignments|VehicleAssignment` không ra); ngừng xe luôn được | `Services/Vehicles/VehicleUsageGuard.cs:62-66`; Phuong-tien-van-chuyen.md mục 8 |
| X15 | **Đồng bộ Hàng hóa, Nhóm hàng, Phương tiện từ BaseIndex** | Không có (tự tạo). Quy tắc dự án từng nhắc đồng bộ "hàng hóa, ĐVT, kho, NCC": hàng hóa chưa làm | Vat-tu-hang-hoa.md mục 1; `ItemsController.cs`, `ItemGroupsController.cs` không có `sync` |
| X16 | **Lô, hạn dùng ở danh mục hàng** | Không có cờ "quản lý lô/hạn dùng" ở hàng; chỉ nhập ở chứng từ | `ItemDocument.cs:74-146`; `OpeningStockRules.cs:36,82,84` |
| X17 | **Xóa/sửa Cơ cấu tổ chức và Nhân viên** trong KHO | Không có; chỉ đồng bộ (và sửa mã số thuế của tổ chức) | `OrgUnitsController.cs:25-40`; `EmployeesController.cs:25,30` |
| X18 | Thiết lập bảng dữ liệu cho **Đơn vị tính, Nhóm, Kho, Cơ cấu tổ chức** | Không có (theo quyết định, bảng ít cột) | Don-vi-tinh.md mục 1 |
| X19 | Đồng bộ các danh mục **chưa chạy thử đầu cuối** với BaseIndex thật; build/test lại, `submit-api-doc`, inbox FE còn chưa tick | Còn treo | `Docs/Nâng-cấp/20261109-nc_danh-muc-be.md` mục 5 |
| X20 | **Seed hàng hóa** | Là dữ liệu mẫu trong DB dev (15 hàng `T1 - ...`); trong source không có chương trình nạp (công cụ ngoài dự án) | `Docs/Seed-hang-hoa.md`; Grep "seed" `*.cs` chỉ ra chú thích |

## 4. Route còn nhưng không có trong menu / route trùng

| # | Điều phát hiện | Nguồn |
|---|---|---|
| R1 | Mọi route `danh-muc/*` (9 route) **đều có** trong menu Danh mục. Không có route danh mục mồ côi. | `routes/routeConfig.tsx:80-88`; `layout/navConfig.ts:88-96` [ĐÃ XÁC MINH] |
| R2 | **Hai lối vào cho cùng một trang:** Kho ở `quan-ly-kho/danh-muc-kho` và `danh-muc/kho`; Phương tiện ở `giao-hang/phuong-tien-van-chuyen` và `danh-muc/phuong-tien-van-chuyen`. Hai route dùng chung dữ liệu nhưng `pageId` khác nhau (`quan-ly-kho-danh-muc-kho` / `danh-muc-kho`), nên quyền hiển thị menu có thể khác nhau giữa hai lối vào `[SUY RA]`. | `routeConfig.tsx:58,71,83,88`; `navConfig.ts:48,71,91,96` |
| R3 | `Ban-lam-viec` (Bàn làm việc) có route nhưng thuộc nhóm khác; không đánh giá ở đây. | `routeConfig.tsx:55` |

## 5. Rủi ro hành vi cần biết

| # | Rủi ro | Nguồn |
|---|---|---|
| K1 | Khóa chống đồng bộ đồng thời là biến **tĩnh trong bộ nhớ** từng máy chủ (Cơ cấu tổ chức, Nhân viên): nếu chạy nhiều bản KhoApi thì hai người vẫn có thể đồng bộ cùng lúc | `Services/OrgUnits/OrgUnitService.cs:34`; `Services/Employees/EmployeeService.cs:26` [SUY RA hệ quả] |
| K2 | Sửa hàng ghi đè toàn bộ trường, **không có khóa phiên bản**: hai người cùng sửa thì người lưu sau thắng, người trước mất thay đổi | `Infrastructure/MongoDb/Repositories/ItemRepository.cs:55-66` |
| K3 | Sai số làm tròn 4 chữ số lẻ khi quy đổi đơn vị nhiều lần lẻ (xem công thức C3) | `OpeningStockRules.cs:51,63-65` |
| K4 | Hàng cũ có quy cách đã dùng mà chưa chọn loại sẽ bị chặn khi lưu lại sau lần siết luật 28/10 | `ItemRules.cs:180` [SUY RA] |
| K5 | Tồn của **Combo**: Docs nói "tạm 0 / bàn sau", code đọc bảng số dư theo mã hàng; chưa thấy cách quy tồn combo từ thành phần | `StockLedger.cs:231-240`; Vat-tu-hang-hoa.md mục 6e câu 5 [CHƯA XÁC MINH] |
| K6 | Mã số thuế Cơ cấu tổ chức chấp nhận 10/13 ký tự, còn NCC/KH chấp nhận thêm 12 chữ số; hai bộ quy tắc khác nhau | `TaxCodeRules.cs:9`; `partyForm.ts:137` |

## 6. Câu hỏi còn mở để hỏi người giữ source

Mỗi câu kèm đề xuất hướng xử lý.

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q1 | Có muốn giới hạn loại nút cơ cấu tổ chức được chọn làm "Chi nhánh" của kho không (hiện cho cả 4 loại, thông báo nói công ty/chi nhánh)? | Giữ cả 4 loại (thực tế "Cơ sở" là Phòng ban) và sửa chữ thông báo. |
| Q2 | Giá trị trạng thái lạ (khác 0 và 1) từ BaseIndex nghĩa là gì (Cơ cấu tổ chức, Nhân viên, ĐVT, kho, NCC, KH)? Hiện hiển thị nguyên số và khóa đổi trạng thái | Hỏi nhóm BaseIndex lập bảng giá trị; sau đó thêm nhãn. |
| Q3 | Công thức tính số lượng sẽ được dùng ở chứng từ nào, và khi nào? | Ghi rõ trong tài liệu khách là "chưa có tác dụng", hoặc ẩn mục này tới khi có chứng từ dùng. |
| Q4 | Tồn kho của Combo tính theo thành phần hay riêng? | Chốt trước khi dùng báo cáo tồn có Combo. |
| Q5 | Có thêm cờ "quản lý lô / hạn dùng" ở hàng để bắt buộc nhập lô khi nhập kho không? | Hiện tùy chọn ở chứng từ; nếu khách cần kiểm soát hạn dùng thì thêm cờ và luật bắt buộc. |
| Q6 | Khóa đồng bộ trong bộ nhớ có đủ không, khi triển khai nhiều bản máy chủ? | Chuyển sang khóa trong cơ sở dữ liệu nếu có từ 2 bản trở lên. |
| Q7 | Khi nào làm phân quyền chức năng (xem/sửa/đồng bộ) và Excel (nhập/xuất)? | Xếp lịch; trong lúc đó nói rõ với khách rằng mọi người dùng có quyền ngang nhau. |
| Q8 | Có đồng bộ Hàng hóa và Nhóm hàng từ BaseIndex không? | Chưa; hỏi lại khi BaseIndex có endpoint. |
| Q9 | Mã `KHO_ITEM_MATERIAL_CYCLE` trả HTTP 500: có chủ ý không? | Đổi sang mã có hậu tố `_INVALID`/`_NOT_ALLOWED` hoặc ánh xạ 400. |
| Q10 | Hạn chế "Phương tiện đang có lệnh thì không cho ngừng sử dụng" có làm không? | Làm cùng lúc với bảng lịch sử xe - đơn khi nhóm Giao hàng chốt. |
| Q11 | Bộ lọc cột của các màn đã xác minh toàn bộ ở code chưa? | Người viết chỉ đọc Docs và danh sách cột; cần đọc `Share/Utilities/ColumnFilterEvaluator.cs` để xác nhận từng kiểu (chưa mở). |
| Q12 | Bản ghi "Khách hàng loại Cá nhân" đồng bộ có số điện thoại nhưng form không có ô; có cần thêm ô Số điện thoại cho cá nhân? | Thêm ô hiển thị chỉ đọc, hoặc đưa số vào ĐTDĐ NLH khi đồng bộ. |


---

<!-- Nhóm: Nhập kho, tồn đầu kỳ, đơn mua hàng (Kafka) -->
# Nhập kho, Tồn đầu kỳ, đơn mua hàng: điểm lệch, chức năng chưa làm, câu hỏi còn mở

**File này trả lời câu hỏi gì?** Chỗ nào tài liệu, giao diện và code nói khác nhau; chức năng nào chưa làm, chỉ là khung, bị tắt hoặc chạy bằng dữ liệu mẫu; route còn nhưng không có trong menu; và danh sách câu hỏi cần hỏi người giữ source. Dùng khi cần nói thật với khách "cái này đã chạy được chưa".

Nguyên tắc: **code là nguồn sự thật**. Nhãn `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code/tìm đúng chỗ; `[SUY RA]`; `[CHƯA XÁC MINH]` (ghi đã tìm ở đâu). Nguồn `file:dòng` (BE từ `kho-backend/KhoApi/`, FE từ `kho-portal/features/`). Mốc: nhánh `feature/20261104_longhh_bao-cao`, BE 7415193, FE 869846a, 09/11/2026. Không có quyền xem DB nên **không xác minh được dữ liệu thật** đang có trong DB.

---

## A. Tài liệu lệch với code

| # | Tài liệu nói | Code / giao diện thực tế | Mức |
|---|---|---|---|
| A1 | `Docs/Lenh-nhap-kho.md` dòng 3, `Docs/Phieu-nhap-kho.md` dòng 3, `Docs/Nhap-kho.md` dòng 3: "đang thảo luận, **chưa code**" | Đã có BE và FE chạy thật (mục 14/15/16 của chính các file ghi "đã làm 29/10/2026"; code: `InboundOrderService.cs`, `InboundReceiptService.cs`, FE `InboundOrderTab.tsx`...) | Tiêu đề cũ, nội dung cuối file mới. `[ĐÃ XÁC MINH]` |
| A2 | `Docs/Nhap-kho.md` mục 3.1, 8 (quyết định 1, 9, 10): tab Đơn mua hàng "chỉ giao diện, **không có API**, bảng luôn rỗng", ba nút báo đang phát triển | Tab Đơn mua hàng **đã nối API thật** (`PurchaseOrderService.ts` → `POST /api/kho/v1/purchase-orders/query`); Hoàn thành / Bỏ đánh dấu / Từ chối chạy thật; chỉ **Lập lệnh nhập kho** và bấm số đơn còn "đang phát triển" | `PurchaseOrderTab.tsx:157-171,238`. `[ĐÃ XÁC MINH]` |
| A3 | `Docs/Nhap-kho.md` mục 1 (dòng 12): "đồng bộ từ Mua hàng… **chưa làm**, không gọi API, không đồng bộ" | Đã nhận Kafka (tắt mặc định) và gửi tin lên Mua hàng | `ServiceRegistrationExtensions.cs:263-283`. `[ĐÃ XÁC MINH]` |
| A4 | Tài liệu mô tả bộ lọc **Thời gian mặc định `01/01/1970 – hôm nay`** cho Đơn mua hàng, Yêu cầu nhập kho, Đề nghị nhập kho hàng trả lại, Lệnh nhập kho, Nhập kho (`Nhap-kho.md` quyết định 18, 29; `Lenh-nhap-kho.md` mục 2.1; `Phieu-nhap-kho.md` mục 6.9) | Cả 5 tab khởi tạo là **Quý này** (`preset: 'thisQuarter'`) | FE `PurchaseOrderTab.tsx:47`, `InboundOrderTab.tsx:61`, `InboundReceiptTab.tsx:55`, `MaterialRequestTab.tsx:40`, `ReturnRequestTab.tsx:40`. `[ĐÃ XÁC MINH]`. Hệ quả: chứng từ ngoài quý hiện tại "biến mất" cho tới khi đổi ô Thời gian |
| A5 | `Docs/Lenh-nhap-kho.md` mục 1, 5: tab dùng dữ liệu mẫu `?demo=1`, các thao tác báo "đang phát triển" | Mục 14 của cùng file: tab dùng **API thật, bỏ `?demo=1`**. Mục 5 là bản cũ chưa sửa | `InboundOrderTab.tsx` (chỉ Xuất/Nhập Excel còn `devToast`) |
| A6 | `Docs/Lenh-nhap-kho.md` mục 8.4 quyết định 1: lệnh Hoàn thành "không có nút Sửa" | Mục 8.4b sửa lại: **vẫn hiện Sửa**, bấm thì hộp "Cảnh báo!" "Lệnh nhập kho đã phát sinh phiếu nhập kho. Bạn phải xóa phiếu nhập kho đã phát sinh trước khi sửa."; BE cũng chặn. Code đúng bản sửa | `InboundOrderTab.tsx:199`, `InboundOrderIntegration.cs:41-42`. `[ĐÃ XÁC MINH]` |
| A7 | `Docs/Seed-lenh-nhap-kho.md` mục 1: phiếu sinh ra "ngày nhập = **lúc hoàn thành**"; mục 4: "ngày nhập là hôm nay 04/11/2026" | Code: ngày nhập = **Ngày lập lệnh** (người dùng chốt 04/11/2026, lệch MISA) | `InboundOrderService.cs:243`, `InboundOrderRules.cs:337`. `[ĐÃ XÁC MINH]`. Tài liệu `Ngay-chung-tu-phieu-sinh-tu-lenh.md` mục 1 cũng nói đã sửa |
| A8 | `Docs/Ngay-chung-tu-phieu-sinh-tu-lenh.md` mục 2 bảng "chỗ lệch" cho `InboundOrderService.cs:243 DateTime.Now`; mục 4 cuối: "Trạng thái vẫn chờ người dùng nói 'chốt' mới code" | Dòng 3 cùng file: **đã chốt, đã code**. Trong `Services/InboundOrders`, `InboundReceipts`, `OpeningStocks` **không còn** `DateTime.Now`/`UtcNow` (đã grep) | `[ĐÃ XÁC MINH]`. Mục 2 và câu cuối mục 4 là phần cũ |
| A9 | `Docs/Phieu-nhap-kho.md` mục 7: ô "Nhập số lệnh nhập kho" "hiện trống vì Lệnh nhập kho chưa có BE" | Lệnh nhập kho **đã có BE** nhưng ô này **vẫn là khung, danh sách luôn trống**; chú thích trong code còn ghi "Lệnh nhập kho chưa có BE" | FE `InboundReceiptForm.tsx:341-352`. `[ĐÃ XÁC MINH]`. Phiếu từ lệnh chỉ sinh bằng nút **Hoàn thành** của lệnh |
| A10 | `Docs/Phieu-nhap-kho.md` mục 6 điểm 1: hộp Chọn chứng từ tham chiếu "lấy được **phiếu nhập kho thật**" | Điểm 23 cùng file: "tạm chỉ khung". Code: bấm **Lấy dữ liệu** luôn báo "Chưa có chứng từ nào để lấy: các nguồn tham chiếu đang được phát triển" | FE `ReceiptReferenceDialog.tsx:75`. `[ĐÃ XÁC MINH]` |
| A11 | `Docs/Kafka/Don-mua-hang-nhap-kho.md` (thiết kế): đơn có tham chiếu lệnh/phiếu, ba tình trạng **tính từ lệnh và phiếu**; lệnh có `PurchaseOrderId`; phiếu có `PurchaseOrderIds[]`; tên bảng `kho_purchase_orders`, `kho_integration_*` | Code thực tế: tên bảng `kho_kafka_*`; ba tình trạng chỉ từ **hai cờ thủ công**; **không có** `PurchaseOrderId` ở lệnh/phiếu | `PurchaseOrderProgress.cs:19-34`; `InboundOrderRules.cs:333-347`; `PurchaseOrderDocument` có `ManuallyCompleted`, `Rejected`. Tài liệu tự ghi đây là giai đoạn 2, chưa code. `[ĐÃ XÁC MINH]` |
| A12 | `Docs/Kafka/Nhan-don-mua-hang-giai-doan-1.md` mục 10: "Giai đoạn 2 (hoãn): … Hoàn thành, Từ chối, … `kho_kafka_outbox` và gửi `jdx-topic.kho.inward_info`" | Chính mục 4 cùng file ghi các thao tác này **đã làm 06/11/2026**; code có | `PurchaseOrderActionService.cs`, `InwardInfoOutboxBackground.cs`. Câu ở mục 10 là bản cũ |
| A13 | `Docs/Nâng-cấp/20261109-nc_nghiep-vu-kho-be.md` checklist: "Chạy thử Kafka với broker thật (**chưa làm**)"; trạng thái "Draft, chưa commit" | `Nhan-don-mua-hang-giai-doan-1.md` mục 10: **đã chạy thử 06/11/2026** đơn DMH00110 trên broker dev (chiều nhận). Chiều gửi tin Kho→Mua hàng **chưa** chạy thử với Kafka thật. Nhánh hiện có commit BE 7415193 | Hai tài liệu mâu thuẫn; đúng là: chiều nhận đã thử, chiều gửi chưa. `[CHƯA XÁC MINH]` trạng thái commit |
| A14 | Hợp đồng `Kafka/20261104-huong-dan-...md` mục 8.2: các tình huống Lưu tạm lệnh, Có phiếu, Xóa phiếu, Xóa lệnh có giá trị tình trạng riêng; mục 7.5: Thu hồi bị chặn khi đã có phiếu/lệnh | Kho **không có** lệnh/phiếu gắn đơn nên **không phát** các giá trị đó; mọi Thu hồi đều xóa được; `lenhNhapKho` và `phieuNhapKho` luôn rỗng | `InwardInfoMessageBuilder.cs:55-56`. `[ĐÃ XÁC MINH]` |
| A15 | Hợp đồng: mỗi phần tử `tuChoi[]` có `canCu` | Kho **không gửi** `canCu` (chưa có tải tệp) | `InwardInfoMessageBuilder.cs:57-63`. Hợp đồng ghi `canCu` tùy chọn nên không lỗi |
| A16 | Kho gửi thêm `tinhTrangNhapKhoTen`, `tinhTrangNhanHangTen`, `tinhTrangLapLenhTen` (và với đề nghị: `tinhTrangXuatKhoTen`, `tinhTrangLapLenh`, `tinhTrangLapLenhTen`) | **Không có trong hợp đồng gốc**; tài liệu nói "chờ Mua hàng đồng ý" | `InwardInfoMessageBuilder.cs:49-54,90-93` `[ĐÃ XÁC MINH]`; Mua hàng có chấp nhận hay không: `[CHƯA XÁC MINH]` |
| A17 | `Docs/Ton-dau-ky.md` mục 2.1: ô "Tìm kiếm **thông minh**" | FE: ô "Tìm kiếm" thường, không AI | `ton-dau-ky/pages/TonDauKyPage.tsx:266` |
| A18 | `Docs/Ton-dau-ky.md` đầu file: "FE xem mục 8" | Mục 8 chỉ có phần BE; FE đã có (`TonDauKyPage.tsx`, `OpeningStockFormDialog.tsx`, `SpecLinesDialog.tsx`) nhưng không được mô tả kết quả trong tài liệu | `[ĐÃ XÁC MINH]` |
| A19 | `Docs/Seed-ton-dau-ky.md` / `Seed-nhap-kho.md`: ghi "ĐÃ SEED vào DB dev" (03/11 và 04/11/2026); `Seed-lenh-nhap-kho.md`: "CHƯA đưa vào DB, chờ duyệt" | Không có quyền truy cập DB nên **không xác minh được** hiện DB có đúng các dữ liệu này (phiếu `TDK-T1-*`, `PNK-T1-*`, lệnh `LNK-T1-*`) | `[CHƯA XÁC MINH]` |
| A20 | `Docs/Phieu-nhap-kho.md` mục 8 điểm cuối: Kho đồng bộ BaseIndex "ghi đè chi nhánh" mâu thuẫn quy tắc | Mục 6 điểm 12 và mục 15: đã sửa, đồng bộ giữ chi nhánh đã phát sinh (chỉ có test đơn vị `KeepUsedBranches`, **chưa chạy với BaseIndex thật**) | `[CHƯA XÁC MINH]` ở môi trường thật |

---

## B. Giao diện lệch với code / giữa các màn

| # | Điểm lệch | Chi tiết |
|---|---|---|
| B1 | Nút **Lập phiếu nhập kho** (chọn nhiều dòng ở Lệnh) | Tài liệu ban đầu có nút riêng; đã **gộp vào Hoàn thành** (cùng một việc). Người dùng chốt, không phải lỗi |
| B2 | Màn xem lệnh đã Hoàn thành vẫn có nút **Sửa** | Bấm chỉ hiện cảnh báo; BE cũng chặn (xem A6) |
| B3 | Cột **Số lệnh sản xuất** (Lệnh nhập kho, Phiếu nhập kho) | Luôn trống ("-"): chờ tích hợp phần mềm Sản xuất |
| B4 | Cột **Đối tượng THCP** (lệnh thành phẩm, phiếu thành phẩm) | Chỉ giao diện, danh sách trống, không lưu, không chuyển sang phiếu |
| B5 | Hộp **Đính kèm** (lệnh, phiếu), "Bằng chứng từ chối" (đơn mua) | Chỉ khung; báo "Chức năng đính kèm đang được phát triển" / nút khóa. Cần hạ tầng tải tệp CDN hai bước chưa có |
| B6 | Nút **Xuất Excel**, **Nhập từ Excel** (mọi tab/trang) | Chỉ là nút, báo "đang phát triển" |
| B7 | **In ▾** ở màn xem lệnh / phiếu | Menu có "01-VT: Phiếu nhập kho", "In hàng loạt nhiều chứng từ", "Quản lý mẫu in" nhưng chỉ báo đang phát triển |
| B8 | Tab **Quy trình** | Có trên thanh tab nhưng **không có nội dung** (`NhapKhoPage.tsx:153-170` không có panel cho `quy-trinh`) |
| B9 | Hai tab **Yêu cầu nhập kho**, **Đề nghị nhập kho hàng trả lại** | Không có API, bảng trống; chỉ `?demo=1` mới hiện dữ liệu mẫu. Dễ làm khách tưởng hỏng |
| B10 | Tên gọi dễ nhầm: tab **Đề nghị nhập kho hàng trả lại** (CRM, hàng bán bị trả về kho, chưa nối) với **Đề nghị trả lại hàng mua** (Mua hàng, Kho trả hàng cho nhà cung cấp, đã nối Kafka, hiện ở tab Yêu cầu xuất kho) | Hai chiều ngược nhau |
| B11 | Nhãn **Hoàn thành** có hai nghĩa | Ở đơn mua: chỉ đánh dấu; ở lệnh nhập kho: tạo phiếu và tăng tồn |
| B12 | Ô **Hạn nhập kho** mặc định hôm nay (FE `inboundOrderForm.ts:103`) | Đúng đề xuất 8.3 điểm 2; BE không kiểm thứ tự với Ngày lập lệnh |
| B13 | Dòng hiển thị số lượng: quy ước 2–4 chữ số lẻ | `[CHƯA XÁC MINH]` đã đúng ở FE (chỉ đọc tài liệu quyết định 22) |

---

## C. Chức năng chưa làm, giả, hoặc bị tắt

| # | Chức năng | Hiện trạng | Bằng chứng |
|---|---|---|---|
| C1 | **Lập lệnh nhập kho từ đơn mua hàng** | Chưa làm; lệnh không có trường đơn mua; ô "Nhập số đơn mua hàng" chỉ là khung | `PurchaseOrderTab.tsx:157`; `InboundOrderForm.tsx:324-332` |
| C2 | **Đơn mua tự đổi tình trạng khi có lệnh/phiếu** (Đang giao, Đang thực hiện, Đang lập…) | Chưa làm | `PurchaseOrderProgress.cs:13` ghi rõ "khi có lệnh và phiếu thì mở rộng ở đúng hàm này" |
| C3 | **Chặn Mua hàng thu hồi** khi Kho đã có lệnh/phiếu; Kho giữ đơn và gửi lại ảnh chụp | Chưa làm (Mua hàng luôn thu hồi được) | `Nhan-don-mua-hang-giai-doan-1.md` mục 4; không có trong `PurchaseOrderIngestService.cs` |
| C4 | **Tạo lệnh/phiếu xuất từ đề nghị trả lại hàng mua** | Chưa làm; người dùng chốt thảo luận lại khi tới lượt | `De-nghi-tra-lai-hang-chieu-kho-ve-mua-hang.md` mục 0 |
| C5 | **Xem chi tiết đơn** (bấm số đơn hàng) | Chỉ báo "Chức năng xem đơn mua hàng <số> đang được phát triển" | `PurchaseOrderTab.tsx:238` |
| C6 | **Yêu cầu nhập kho** (Sản xuất/Quy trình), **Đề nghị nhập kho hàng trả lại** (CRM) | Chưa nối | mục B9 |
| C7 | **Kafka bị tắt mặc định** | `Kafka:Enabled=false`, `AllowedDomainIds` rỗng nên bỏ mọi tin; muốn chạy phải cấu hình và khởi động lại | `appsettings.json:53-62`; `KafkaSettings.cs:10,24` |
| C8 | **Kafka không dùng khung tiến trình nền chuẩn** (không có nút Dừng/Chạy ở trang quản trị; không có chống trùng Redis và hàng đợi lỗi DLQ) | Có chủ đích; chống trùng bằng khóa duy nhất + phiên bản | `Nhan-don-mua-hang-giai-doan-1.md` mục 9 |
| C9 | **Chưa kiểm chứng chiều Kho → Mua hàng** | Chưa chạy thử với Kafka thật; Mua hàng chưa xác nhận đã nhận | `Tu-choi-va-hoan-thanh-don-mua-hang.md` mục 7.4; `De-nghi-tra-lai-hang-...md` mục 9.4 |
| C10 | **Lệnh trạng thái "Chưa thực hiện"** | Không đường nào tạo ra; chỉ có trong bộ lọc | `InboundOrderService.cs:167,218` |
| C11 | **Hộp Chọn chứng từ tham chiếu** và **ô "Nhập số lệnh nhập kho"** ở form phiếu | Khung, luôn trống | mục A9, A10 |
| C12 | **Phân quyền** | Không có: mã quyền chỉ để dành (`KhoPermissionAttribute` trống; FE `useKhoPermission` luôn `true`) | `Middlewares/KhoPermissionAttribute.cs:22-25`; `kho-portal/shared/hooks/useKhoPermission.ts` |
| C13 | **Tồn của hàng Combo** | Tạm 0; Combo không nhập được | `Ton-dau-ky.md` quyết định 32 |
| C14 | **Hộp "Xem phát sinh" cho Kho** | Chưa làm; chỉ báo lỗi "Không thể xóa vì kho đã phát sinh nghiệp vụ" | `Ton-dau-ky.md` quyết định 21 |
| C15 | **Nhật ký của chứng từ đã xóa** | Còn lưu nhưng chưa có màn xem | `Phieu-nhap-kho.md` mục 17 |
| C16 | **Người sửa / Ngày sửa của đơn mua** | Luôn trống (Mua hàng không gửi) | `PurchaseOrderService.cs:48-51` |
| C17 | **Giá trị tồn, đơn giá, thành tiền** | Không có ở Kho (thuộc kế toán) | `Ton-dau-ky.md` quyết định 20 |
| C18 | **Chống ghi đè khi hai người sửa Tồn đầu kỳ** | Không có số phiên bản; người lưu sau thắng | `OpeningStockDtos.cs`, `OpeningStockDocument.cs` không có `Version` `[ĐÃ XÁC MINH]` |
| C19 | **Giao dịch (transaction) khi ghi sổ nhiều dòng** | Chưa dùng; lỗi giữa chừng được bù bằng khôi phục thủ công (xóa phiếu, gỡ serial); khuyến nghị chạy công cụ đối chiếu khi nghi ngờ | `nc_nghiep-vu-kho-be.md` mục 1.3; `InboundReceiptService.cs:300-311` |
| C20 | **Đọc phiếu giao hàng (AI), dán từ Excel (Ctrl + V), F3 Tìm nhanh** | Không làm, không có nút (đã grep `components/`: không thấy) | `Lenh-nhap-kho.md` mục 1, 9.3; `[ĐÃ XÁC MINH]` |

---

## D. Route còn nhưng không có trong menu / điểm vào ẩn

| Điểm vào | Trạng thái |
|---|---|
| `/hoat-dong-kho/nhap-kho` (Nhập kho) | Có trong menu (`layout/navConfig.ts:57`) và `routes/routeConfig.tsx:62` |
| `/quan-ly-kho/ton-dau-ky` (Tồn đầu kỳ) | Có trong menu (`navConfig.ts:49`) và `routeConfig.tsx:59` |
| `?tab=quy-trinh` | Mở được nhưng tab trống |
| `?tab=…&demo=1` | Điểm vào ẩn để xem dữ liệu mẫu 3 tab; không có nút trên giao diện |
| `?tab=nhap-kho&xem=<id phiếu>` | Điểm vào ẩn cho báo cáo (mở tab mới thẳng vào màn xem phiếu) |
| API `PUT /inbound-orders/{id}/complete`, `POST /inbound-orders/{id}/complete`, `POST /inbound-orders/complete` | Ba đường Hoàn thành cùng tồn tại (tạo+hoàn thành, sửa+hoàn thành, hoàn thành theo dữ liệu đã lưu) — không phải lỗi, chỉ lưu ý khi viết tài liệu API (`InboundOrdersController.cs:56,76,81`) |
| Tiến trình Kafka | Không có route; điều khiển bằng cấu hình |

Không tìm thấy route nào của nhóm này còn tồn tại mà không có trong menu, ngoài các điểm vào ẩn trên. `[ĐÃ XÁC MINH]` bằng đọc `routeConfig.tsx` và `navConfig.ts`.

---

## E. Câu hỏi còn mở, nên hỏi người giữ source

1. **Lập lệnh nhập kho từ đơn mua hàng** khi nào làm? Khi làm, lệnh/phiếu có lưu `PurchaseOrderId`/`PurchaseOrderLineId` như thiết kế `Don-mua-hang-nhap-kho.md` không? (Đang chạm collection cũ nên đã chốt "thảo luận lại khi tới lượt".)
2. **Hợp đồng chặn Thu hồi:** hiện Kho chưa báo `dang-thuc-hien`/`hoan-thanh`. Trong thời gian chưa có lệnh/phiếu gắn đơn, nếu thủ kho vẫn nhập hàng cho một đơn rồi Mua hàng thu hồi đơn đó, Kho xử lý ra sao? Có chấp nhận rủi ro này không?
3. Câu mở trong `Tu-choi-va-hoan-thanh-don-mua-hang.md` mục 6.2: lệnh **Chưa thực hiện** hoặc **Đang thực hiện** (chưa có phiếu) có chặn Thu hồi không? Đề xuất của tài liệu: theo hợp đồng (lệnh Chưa thực hiện không chặn).
4. Môi trường khách thật: đã có broker, tài khoản đăng nhập Kafka (SASL/TLS), danh sách `AllowedDomainIds` chưa? Ai cấu hình và khởi động lại KhoApi?
5. Mua hàng **đã đọc được** tin Kho gửi (ba tình trạng, trường `*Ten`) chưa? Có cần Mua hàng xác nhận bằng tin 08 (`nhan-tin-cho-dev-khac`)?
6. Bật **kiểm quyền** thật khi nào? Hiện ai đăng nhập cũng thêm/sửa/xóa/hoàn thành được; các mã quyền `hoat-dong-kho-nhap-kho`, `quan-ly-kho-ton-dau-ky`, `hoat-dong-kho-xuat-kho` đã đủ mịn (xem/thêm/sửa/xóa) chưa?
7. Ô Thời gian mặc định **Quý này** thay vì "tất cả" là chủ ý? (Tài liệu ghi `01/01/1970 – hôm nay`.)
8. **Tồn đầu kỳ không có số phiên bản**: có cố ý chấp nhận "người sau ghi đè" không, hay cần thêm kiểm phiên bản như lệnh/phiếu?
9. Ô **"Nhập số lệnh nhập kho"** ở form phiếu và **hộp Chọn chứng từ tham chiếu**: khi nào nối với lệnh nhập kho (đã có BE) và đơn mua?
10. Tab **Quy trình**: làm sơ đồ hay ẩn tab đi?
11. Số phiếu `PNK` lấy lúc Hoàn thành: hai lệnh hoàn thành đồng thời có thể lấy cùng số và người sau gặp "Số phiếu nhập kho đã tồn tại" — có cần cấp số bằng bộ đếm nguyên tử? `[SUY RA]` từ `InboundOrderService.cs:242` và `InboundReceiptService.cs:271`.
12. Thu hồi đơn xóa **lý do từ chối** và cờ hoàn thành (bản gốc còn ở hộp thư): có cần lưu lịch sử để kiểm toán không?
13. Cập nhật lại các tiêu đề cũ trong `Lenh-nhap-kho.md`, `Phieu-nhap-kho.md`, `Nhap-kho.md`, `Ngay-chung-tu-phieu-sinh-tu-lenh.md`, `Seed-lenh-nhap-kho.md`, `Nhan-don-mua-hang-giai-doan-1.md` mục 10 cho khớp code (mục A).
14. Dữ liệu mẫu T1 trong DB dev có còn nguyên không (24 phiếu tồn đầu kỳ, 6 phiếu nhập; 4 lệnh `LNK-T1-*` đã nạp hay chưa)? Có nên dọn trước khi đưa môi trường cho khách?
15. Sau lệnh Hoàn thành mà phiếu đã sinh bị **sửa tay** (khác lệnh), tài liệu cho phép (hai chứng từ độc lập). Có cần cảnh báo khi hai bên lệch không?
16. Đính kèm tệp (lệnh, phiếu, bằng chứng từ chối): chọn hạ tầng CDN hai bước hay hoãn hẳn?
17. Bảng điều khiển **Bàn làm việc** có thẻ "Lệnh nhập kho" (quá hạn, Chưa thực hiện, Đang thực hiện): số liệu đang lấy từ lệnh thật hay mẫu? `[CHƯA XÁC MINH]` (`ban-lam-viec/pages/BanLamViecPage.tsx:33`, chưa đọc phần tính).

Chưa kiểm render sơ đồ Mermaid ở các file khác trong nhóm (xem `nhapkho-luong.md`).


---

<!-- Nhóm: Xuất kho và giao hàng -->
# Xuất kho và giao hàng: điểm lệch, phần chưa làm, câu hỏi còn mở

File này trả lời: "Chỗ nào tài liệu, giao diện và code nói khác nhau? Chức năng nào chưa làm, làm giả (chỉ giao diện/dữ liệu mẫu) hoặc bị tắt? Còn câu nào cần hỏi người giữ source?".
Gồm 6 phần: (1) lệch tài liệu ↔ code; (2) lệch giao diện ↔ code; (3) chức năng chưa làm/giả/tắt; (4) route và menu; (5) rủi ro nghiệp vụ phát hiện khi đọc code; (6) câu hỏi để hỏi người giữ source.
Nguyên tắc: **code là sự thật**. Mốc đọc: nhánh feature/20261104_longhh_bao-cao, BE 7415193, FE 869846a, 09/11/2026. Nhãn: `[ĐÃ XÁC MINH]`, `[SUY RA]`, `[CHƯA XÁC MINH]`.

---

## 1. Tài liệu ↔ code

| # | Tài liệu nói | Code thực tế | Mức độ | Nguồn |
|---|---|---|---|---|
| 1 | `Xuat-kho.md` đầu file: "tab Xuất kho chờ chốt để code; tab Lệnh xuất kho chờ ảnh"; mục 1: "Tab mở mặc định tạm là Đơn đặt hàng" | Cả hai tab đã code và chạy thật; tab mở mặc định là **Xuất kho** | Tài liệu cũ | `features/xuat-kho/constants/xuatKhoTabs.constants.ts:17` `[ĐÃ XÁC MINH]` |
| 2 | `Giao-hang.md` đầu file: "BE đã code, FE chưa" | FE đã có đủ (mục 5 cùng file); route trỏ trang thật | Tài liệu cũ | `routes/routeConfig.tsx:69`; `features/giao-hang/pages/GiaoHangTuVanChuyenPage.tsx` |
| 3 | `Giao-hang.md` mục 3.7 câu 8, 3.8 A, 3.9 A: Còn thiếu chỉ tính đơn Giao hàng thành công | Quy tắc mới 04/11/2026: Còn thiếu = max(0, COD − thực thu) cho cả lệnh, tính cả đơn chưa giao/đã hủy | Tài liệu đã tự đính chính ở cuối file; đọc cả hai dễ nhầm | `DeliveryOrderRules.cs:380-386` `[ĐÃ XÁC MINH]` |
| 4 | `Giao-hang.md` mục 3.4 điểm 2, mục 4.4: giữ chỗ chỉ nhận phiếu **Xuất kho bán hàng** | Từ 04/11/2026 nhận cả 4 loại | Đã đính chính ở mục 3.17 | `DeliveryReceiptSources.cs:50-62` |
| 5 | **Thông báo lỗi** `KHO_DELIVERY_RECEIPT_INVALID`: "…không phải Xuất kho bán hàng, sai kho xuất…" | Code không còn chặn theo loại phiếu, nhưng **câu chữ vẫn nhắc "không phải Xuất kho bán hàng"** (tiếng Việt và tiếng Anh) | Lệch thông báo; người dùng có thể hiểu sai lý do | `MessageResources.Kho.cs:396` (VI), `:852` (EN) `[ĐÃ XÁC MINH]` |
| 6 | `Giao-hang.md` mục 3.12 và 3.15 đầu mục ghi "chờ chốt, chưa code" | Cả hai đã code (xem mục 3.14, 3.16 cùng file) | Tiêu đề cũ | `DeliveryOrderRules.cs:174-187`; `features/giao-hang/utils/deliveryRoute.ts` |
| 7 | `Lenh-xuat-kho.md` mục 1 dòng 30: "Tình trạng vận chuyển … chỉ hiển thị, lấy theo phiếu xuất" ghi sửa 04/11 | Đúng. Nhưng mục 6 cũ: "dòng Tổng chỉ cộng dòng con" bị mục 11 sửa | Tài liệu tự mâu thuẫn, mục 11-12 đúng | `outboundOrderForm.ts:305-314` |
| 8 | `Lenh-xuat-kho.md` mục 7: "SL xuất dòng combo luôn 0,00" | Đã đổi: phiếu lập tay có ô SL combo nhập được, mặc định 1, chỉ dùng tính hàng con (mục 8-9). Phiếu **sinh từ lệnh** hiện SL yêu cầu của combo | Tài liệu nhiều lớp quyết định | `Phieu-xuat-kho.md` mục 12 |
| 9 | `Lenh-xuat-kho.md` mục 3 (7): Ngày xuất kho phiếu = giờ hoàn thành | Sửa 04/11/2026: = **Ngày lập lệnh**, lệch MISA có chủ đích | Đúng theo code | `OutboundOrderService.cs:266` |
| 10 | `Nâng-cấp/20261109-nc_nghiep-vu-kho-be.md` mục 3 (dòng 72): "Phiếu xuất gợi ý chọn lô theo **phương pháp xuất của hàng (FIFO, LIFO, FEFO)**" | Code **luôn FEFO** ở giao diện; trường `issueMethod` của hàng **không được dùng** trong màn xuất kho; BE không xếp lô | **Lệch thật** | `features/xuat-kho/utils/outboundStock.ts:82-92`; grep `issueMethod` trong `features/xuat-kho` rỗng; `Phieu-xuat-kho.md` mục 6 câu 1-2 (đã nói chưa có cờ này) `[ĐÃ XÁC MINH]` |
| 11 | `Phieu-xuat-kho.md` mục 3.5 nói BE báo "Số lượng mã quy cách của mã hàng <mã> phải bằng số lượng của mã hàng…" | Đúng nhưng dùng mã dùng chung `KHO_RECEIPT_SPEC_QUANTITY_INVALID` (tiền tố RECEIPT, không phải ISSUE) | Nhỏ | `OutboundReceiptRules.cs:368` |
| 12 | `Phieu-xuat-kho.md` mục 9 "Không còn câu hỏi" nhưng liền sau là các mục đánh số 5, 6, 7 còn dạng câu hỏi | Chúng đã được chốt ở mục 6-8; mục 9 chỉ còn dòng đánh số lẻ | Tài liệu chưa dọn | `Phieu-xuat-kho.md` mục 9 |
| 13 | `Seed-xuat-kho.md`: kịch bản 6 phiếu PXK-T1-01…06 | **Chưa seed**; không có mã seed trong repo | Đúng như ghi "chờ duyệt" | tìm `PXK-T1` trong `*.cs`, `*.json` của `kho-backend` chỉ thấy `.md` `[ĐÃ XÁC MINH]` |
| 14 | `Giao-hang.md` mục 3.3: "Thời gian kết thúc trống mặc định" | Bắt buộc phải điền mới tạo được (mục 3.4 điểm 5, code) | Đã đính chính | `DeliveryOrderRules.cs:226-230`; `MessageResources.Kho.cs:389` |

---

## 2. Giao diện ↔ code

| # | Giao diện | Code | Ghi chú |
|---|---|---|---|
| 1 | Tab **Quy trình** hiện trên thanh tab nhưng bấm vào chỉ thấy vùng trống, không có chữ "đang phát triển" | Chưa có nội dung | Quyết định có chủ ý (`Xuat-kho.md` mục 1); người mới dễ tưởng lỗi |
| 2 | Tab **Đơn đặt hàng** hiện đầy đủ bộ lọc, chip, 24 cột nhưng luôn trống | `demo ? SALES_ORDER_DEMO : []` | `SalesOrderTab.tsx:68` |
| 3 | Nút **Lập lệnh xuất kho** ở dòng yêu cầu xuất kho | Chỉ báo "đang phát triển" | Chưa tạo lệnh |
| 4 | Nút **Xuất Excel**, **Nhập từ Excel**, **In**, **Đính kèm**, **Xem theo lịch**, **Thiết lập ngay** (kết nối ĐVVC), **tối ưu lộ trình** | Chỉ báo "đang phát triển" | Nhiều màn |
| 5 | Ô **Nhập số đơn đặt hàng** (lệnh loại 1), **Nhập số lệnh xuất kho** (phiếu), hộp **Chọn chứng từ tham chiếu** | Chỉ khung, danh sách trống | `OutboundOrderForm.tsx:371`; `OutboundReceiptForm.tsx:385` |
| 6 | Cột **Đơn đặt hàng, Số yêu cầu xuất kho, Mã công trình, Đơn mua hàng, Đối tượng THCP** trong bảng hàng | Không lưu | Docs `Lenh-xuat-kho.md`, `Phieu-xuat-kho.md` |
| 7 | Phím tắt **F3/Ctrl+2/Ctrl+V**, biểu tượng phím tắt/bánh răng/trợ giúp ở form phiếu | Chưa làm | `Phieu-xuat-kho.md` mục 11 (F3 có ở ô Số lô: `LotSelect.tsx` nhắc "Tìm nhanh (F3)") `[CHƯA XÁC MINH]` F3 toàn form |
| 8 | Trạng thái lệnh **Chưa thực hiện** có trong bộ lọc | Lệnh không bao giờ lưu ở trạng thái này | `OutboundOrderService.cs:187, 238` → bộ lọc luôn trả 0 dòng cho giá trị này `[SUY RA]` |
| 9 | Lệnh giao hàng trạng thái **Thất bại** có trong bộ lọc | Không bao giờ sinh | Không có dòng gán `DeliveryOrderStatus.Failed` |
| 10 | Tình trạng vận chuyển **Giao một phần** của phiếu | Không có thao tác nào tạo ra | Chỉ chọn được nếu dữ liệu có sẵn |
| 11 | Tình trạng vận chuyển **Chờ lấy hàng, Đang lấy hàng, Đã bàn giao cho ĐVVC, Đang chuyển hoàn, Đã hoàn hàng** | Chỉ để hiển thị/lọc; chỉ nghiệp vụ giao qua ĐVVC (chưa làm) mới dùng | `Share/Enums/Kho/OutboundReceiptEnums.cs:44-56` |
| 12 | Màn **xem** lệnh giao hàng không có cảnh báo vượt hạn mức | Chỉ form Điều phối cảnh báo | Docs `Giao-hang.md` mục 3.12 |
| 13 | Cột **Tổng quãng đường**, quãng đường giữa các điểm | Luôn "-" hoặc "CXĐ" | BE luôn trả `null` |
| 14 | FE chưa thử trên trình duyệt (theo chính các tài liệu: "tsc và vite build qua; chưa mở trình duyệt") | `[CHƯA XÁC MINH]` có lần thử trình duyệt sau đó hay chưa | Tài liệu cuối cùng ghi "chưa chạy thử trên giao diện" (04/11/2026) |

---

## 3. Chức năng chưa làm / giả / bị tắt

| Chức năng | Tình trạng | Chi tiết |
|---|---|---|
| Đồng bộ **Đơn đặt hàng** từ Bán hàng | Chưa làm | Không có BE |
| **Yêu cầu xuất kho → lập lệnh/phiếu** | Chưa làm (quy tắc dự án: Kafka chưa tạo lệnh/phiếu) | Chỉ Hoàn thành/Bỏ đánh dấu hoàn thành |
| Lệnh xuất kho **Nhập từ Excel/Xuất Excel**, In | Chưa làm | Nút giả |
| Phiếu xuất **Nhập từ số lệnh** | Chưa làm | Chỉ sinh từ nút Hoàn thành của lệnh |
| Tab **Quy trình** | Chưa làm | Trống |
| Lệnh giao hàng loại **đơn đặt hàng, lệnh xuất kho, phiếu xuất kho giao theo đơn** | Chưa có nguồn | `EmptyDeliveryReceiptSource` |
| **Giao hàng qua đơn vị vận chuyển** | Chỉ giao diện/dữ liệu mẫu | Không BE |
| **Xem theo lịch** (Giao hàng tự vận chuyển) | Chưa làm | |
| **Quãng đường, tối ưu lộ trình** | Chưa làm | Chỉ nút mở Google Maps ngoài |
| **Kiểm tra quyền Người giao hàng** | Chưa làm | `CanActAsDeliverer` luôn true |
| **Phân quyền chức năng** | Chưa làm | `KhoPermissionAttribute`, `useKhoPermission` luôn cho phép |
| **Đính kèm file** | Chưa làm | Chưa có chỗ lưu file được duyệt |
| **Trường mở rộng** ở mọi bảng | Chủ ý không làm | Quy tắc dự án |
| **Seed dữ liệu phiếu xuất** | Chưa chạy | Chỉ khi chủ dự án nói "chốt" |
| **Phương pháp xuất kho** (FIFO/LIFO/FEFO) điều khiển gợi ý lô | Chưa nối | Luôn FEFO |
| **Theo dõi phần chưa xuất** của lệnh sau khi xuất một phần | Không có | Xem câu hỏi Q1 |

---

## 4. Route và menu

- Mọi route trong nhóm đều có trong menu: Hoạt động kho → **Xuất kho** (`layout/navConfig.ts:58`); **Giao hàng** → Giao hàng tự vận chuyển, Giao hàng qua đơn vị vận chuyển, Phương tiện vận chuyển (`navConfig.ts:69-71`). `[ĐÃ XÁC MINH]` Không phát hiện route "mồ côi" của nhóm này.
- Địa chỉ `?tab=` chọn tab (lenh-xuat-kho, xuat-kho, don-dat-hang, yeu-cau-xuat-kho, quy-trinh) và `?demo=1` là lối vào dữ liệu mẫu **không có trong menu** nhưng người biết địa chỉ vẫn dùng được; người dùng thật có thể vô tình thấy dữ liệu "mock". `[ĐÃ XÁC MINH]` `xuatKhoTabs.constants.ts:19-20`.
- Báo cáo liên quan (Tổng hợp lệnh giao hàng, Chi tiết lệnh giao hàng, Theo dõi tình hình xuất kho...) nằm ở menu Báo cáo, thuộc nhóm khác.

---

## 5. Rủi ro nghiệp vụ phát hiện khi đọc code (cần người giữ source xem)

| # | Rủi ro | Căn cứ | Nhãn |
|---|---|---|---|
| R1 | **Sửa phiếu sinh từ lệnh không đổi lệnh** và `CanEditAsync` luôn cho phép: phiếu và lệnh có thể lệch SL, nhưng lệnh vẫn Hoàn thành và khóa | `OutboundReceiptIntegration.cs:36` | `[ĐÃ XÁC MINH]` |
| R2 | **Xóa phiếu: lệnh có thể không về Đang thực hiện** nếu lúc đó lệnh bị người khác sửa (hàm trả về im lặng), phiếu đã bị xóa mà lệnh còn trỏ phiếu | `OutboundOrderIntegration.cs:167` | `[SUY RA]` |
| R3 | Lưu lệnh lỗi sau khi phiếu đã tạo: thử xóa phiếu để hoàn tác; nếu bước xóa lỗi thì phiếu còn, lệnh chưa Hoàn thành, **tồn đã bị trừ** | `OutboundOrderService.cs:286-297` | `[SUY RA]` |
| R4 | Phiếu thuộc lệnh giao hàng **Hoàn thành** không xóa được (lệnh Hoàn thành không xóa được) và dòng hàng bị khóa vĩnh viễn; chưa thấy đường "hủy phiếu đã giao thành công" ngoài tạo phiếu nhập hàng bán bị trả lại | `DeliveryOrderRules.cs:142-146`; Docs `Giao-hang.md` mục 4.4-4.5 | `[SUY RA]` |
| R5 | Mongo không dùng transaction: nhả phiếu/đổi tình trạng phiếu có thể lệch khi lỗi giữa chừng (chỉ ghi log) | `DeliveryOrderService.cs:372-377`; Docs mục 4.5 | `[ĐÃ XÁC MINH]` |
| R6 | Lệnh giao hàng chụp địa chỉ/đối tượng lúc lập; đổi ở phiếu sau không đồng bộ | `DeliveryOrderRules.cs:295-345` | `[SUY RA]` |
| R7 | Danh sách lệnh giao hàng đọc đầu lệnh cả miền rồi lọc trong bộ nhớ; lệnh xuất tương tự — chậm khi dữ liệu lớn | Docs `Giao-hang.md` mục 4.5; `OutboundOrderRepository.cs:43` | `[ĐÃ XÁC MINH]` mô tả, `[SUY RA]` hậu quả |
| R8 | Số chứng từ lớn nhất bị xóa mềm có thể được cấp lại | `OutboundOrderRules.cs:64-73`; `Live(...)` loại bản xóa | `[SUY RA]` |
| R9 | Dòng Tổng không bằng số tồn đã trừ khi có combo | `outboundCombo.ts:126-128` | `[ĐÃ XÁC MINH]` |
| R10 | BE **không kiểm tra** thứ tự lô theo FEFO nên có thể xuất lô mới trước lô cũ (đúng thiết kế nhưng người mới có thể kỳ vọng ép) | Không có kiểm tra | `[ĐÃ XÁC MINH]` |
| R11 | Phiếu ngày tương lai không bị chặn; sổ tính theo ngày chứng từ | Docs `Ngay-chung-tu-phieu-sinh-tu-lenh.md` mục 4 | Chủ ý |
| R12 | Vì chưa kiểm quyền, người không phải Người giao hàng có thể xác nhận/bắt đầu/hủy lệnh | `DeliveryOrderRules.cs:135` | `[ĐÃ XÁC MINH]` |

---

## 6. Câu hỏi để hỏi người giữ source

Mỗi câu kèm đề xuất hướng xử lý (theo quy tắc dự án).

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q1 | Khi xuất một phần (thực xuất 7/10), lệnh Hoàn thành và khóa; 3 thùng còn lại không còn được theo dõi. Có cần trạng thái "Hoàn thành một phần" hoặc cho lập lệnh bổ sung gắn lệnh gốc không? | Giữ như hiện tại, thêm cảnh báo mềm "Thực xuất nhỏ hơn yêu cầu" khi Hoàn thành |
| Q2 | Có chủ ý để phiếu thuộc lệnh giao **Hoàn thành** không bao giờ xóa/sửa dòng hàng được không? Nếu giao nhầm thì xử lý ra sao? | Cho phép "bỏ phiếu khỏi lệnh Hoàn thành" bằng phiếu nhập hàng bán bị trả lại; ghi rõ vào hướng dẫn |
| Q3 | Sửa phiếu sinh từ lệnh nên (a) bị chặn, (b) cập nhật lại lệnh, hay (c) giữ như nay? | (a) chặn sửa SL/dòng hàng, chỉ cho sửa thông tin chung — giống cách đã làm với phiếu thuộc lệnh giao |
| Q4 | Khi người khác đang sửa lệnh mà phiếu bị xóa, `OnReceiptDeletedAsync` trả về im lặng. Có cần thử lại hoặc báo lỗi không? | Thử lại 1 lần rồi ghi log cảnh báo + hiện thông báo "Lệnh X cần tải lại" |
| Q5 | Số lệnh/phiếu bị xóa có được cấp lại không? Có cần đánh số không tái sử dụng? | Dùng bộ đếm riêng không giảm (đã đề xuất trong Docs mục 5 phiếu xuất "bộ đếm riêng" nhưng code đang lấy max+1) |
| Q6 | Khi nào làm liên kết tài khoản ↔ nhân viên để ép "chỉ Người giao hàng được thao tác"? Trước đó có nên ẩn các nút này với người khác? | Làm cùng đợt phân quyền; tạm thời ghi nhật ký rõ người thao tác (đã có) |
| Q7 | Trường "Phương pháp xuất kho" của hàng hóa (FIFO/LIFO/FEFO) có dùng để sắp lô gợi ý không? Tài liệu nâng cấp nói có, code luôn FEFO | Sửa tài liệu nâng cấp cho đúng code, hoặc nối trường vào `sortFefo` |
| Q8 | Sửa thông báo `KHO_DELIVERY_RECEIPT_INVALID` bỏ cụm "không phải Xuất kho bán hàng" | Sửa câu: "(không tồn tại, sai kho xuất, đang nằm trong lệnh khác hoặc tình trạng vận chuyển không cho phép)" |
| Q9 | Trạng thái lệnh giao "Thất bại" và lệnh xuất "Chưa thực hiện" có nên bỏ khỏi bộ lọc? | Giữ để khớp MISA nhưng thêm chú thích "chưa phát sinh" |
| Q10 | Tình trạng phiếu "Giao một phần": có định dùng khi nào? | Ghi rõ dành cho giao qua ĐVVC hoặc giao nhiều chuyến |
| Q11 | Hoàn thành hàng loạt nhiều lệnh chạy lần lượt, không giao dịch; có cần giới hạn song song/thông báo tiến độ không? | Giữ; hiển thị kết quả từng lệnh (đã có) |
| Q12 | FE đã thử trình duyệt chưa (các tài liệu ghi "chưa mở trình duyệt")? Nếu đã thử, cập nhật các tài liệu | Cập nhật trạng thái vào `Lenh-xuat-kho.md`, `Phieu-xuat-kho.md`, `Giao-hang.md` |
| Q13 | `?demo=1` có nên ẩn ở môi trường thật? | Chỉ bật khi biến môi trường dev |
| Q14 | Seed `PXK-T1-01…06` bao giờ chạy? | Chờ "chốt"; sau khi chạy, cập nhật `Seed-xuat-kho.md` |
| Q15 | Hộp "Cảnh báo!" của phiếu xuất có hộp riêng cho "quy cách lệch số lượng" hay dùng thông báo chung? | Dùng thông báo hiện có (`KHO_RECEIPT_SPEC_QUANTITY_INVALID`) và ghi vào tài liệu |

*Chưa kiểm render Mermaid (file này không có sơ đồ).*


---

<!-- Nhóm: Điều chuyển, kiểm kê, lắp ráp, sổ tồn kho -->
# Điều chuyển, Kiểm kê, Lắp ráp - Tháo dỡ và Sổ tồn kho: chỗ lệch, chưa làm, và câu hỏi còn mở

**File này trả lời câu hỏi**: chỗ nào tài liệu, giao diện, code nói khác nhau; chức năng nào chưa làm/giả/tắt; route nào còn mà menu không có; và cần hỏi người giữ source những gì.
Cách đọc: mỗi dòng có mức nghiêm trọng (Cao = ảnh hưởng số liệu/hiểu sai nghiệp vụ; Trung bình = dễ gây nhầm; Thấp = tài liệu cũ, không ảnh hưởng người dùng). Nhãn: `[ĐÃ XÁC MINH]`, `[SUY RA]`, `[CHƯA XÁC MINH]`.
Phiên bản đọc: nhánh `feature/20261104_longhh_bao-cao`, BE `7415193`, FE `869846a`, ngày 09/11/2026. Đường dẫn BE từ `kho-backend/`, FE từ `kho-portal/`.

## 1. Chỗ lệch giữa tài liệu, giao diện và code

| # | Mức | Điểm lệch | Tài liệu nói | Code/giao diện thực tế | Nguồn |
|---|---|---|---|---|---|
| 1 | Trung bình | Đóng băng kiểm kê có chặn Tồn đầu kỳ không | `Kiem-ke.md` mục 7.6: "Đóng băng cũng chặn Tồn đầu kỳ (vì đi qua cùng điểm ghi sổ); chưa có ngoại lệ riêng" | Code **đã miễn** Tồn đầu kỳ: tập `FreezeExemptTypes = { OpeningStock }` | `KhoApi/Services/Stock/StockLedger.cs:107,152` `[ĐÃ XÁC MINH]` |
| 2 | Trung bình | Phân quyền | Mọi Docs và mã `[KhoPermission("…")]` gợi ý có kiểm quyền | BE luôn cho phép (hàm trống); FE `useKhoPermission` luôn trả `canView/canEdit/canSync = true` | `KhoApi/Middlewares/KhoPermissionAttribute.cs:7-8,22-25`; `kho-portal/shared/hooks/useKhoPermission.ts:12-13` `[ĐÃ XÁC MINH]` |
| 3 | Cao | Kiểm kê/Lắp ráp/Tháo dỡ có dòng sổ riêng không | `So-tac-dong-ton-kho.md` mục 5.2 liệt kê "Lắp ráp: − nguyên vật liệu, + thành phẩm", "Tháo dỡ", "Kiểm kê: dòng chênh lệch" như các nghiệp vụ ghi sổ | `StockDocumentType` chỉ có 4 giá trị: Tồn đầu kỳ, Phiếu nhập, Phiếu xuất, Phiếu điều chuyển. Kiểm kê và lắp ráp/tháo dỡ **không ghi sổ trực tiếp**, chỉ sinh phiếu Nhập khác/Xuất khác (đúng với mục 70-76 của `nc_nghiep-vu-kho-be.md`) | `KhoApi/Share/Enums/Kho/StockEnums.cs:4-17`; Grep `IStockLedger` chỉ ở Inbound, Outbound, OpeningStock, Transfer `[ĐÃ XÁC MINH]` |
| 4 | Thấp | Tài liệu sổ cũ | `So-tac-dong-ton-kho.md` mục 6-7 ("bước làm kế tiếp, chờ chốt") và mục 2 ("Hiện trạng") | Đã làm xong (mục 8-11 của chính file đó); mục 6-7 là kế hoạch cũ | Docs nội bộ `[ĐÃ XÁC MINH]` |
| 5 | Trung bình | Ngày của phiếu Nhập kho xử lý chênh lệch | `Phieu-dieu-chuyen.md` mục 9.1: "Ngày nhập kho = bây giờ" | Mục 11.5 của cùng file (sửa 04/11/2026) và code: ngày = Ngày điều chuyển của phiếu gốc | `KhoApi/Services/TransferReceipts/TransferReceiptService.cs:451` (`doc.TransferDate`) `[ĐÃ XÁC MINH]` |
| 6 | Trung bình | Thông báo xử lý chênh lệch hàng con combo | Mục 13 `Phieu-dieu-chuyen.md`: hàng con combo **xử lý được** qua ô "Chọn tất cả" | Thông báo `KHO_TRANSFER_DISCREPANCY_LINE_INVALID` vẫn ghi "(không có chênh lệch, đã xử lý, là combo hoặc hàng con của combo)"; điều kiện `IsProcessable` không loại hàng con | `MessageResources.Kho.cs:317`; `TransferReceiptRules.cs:537-538` `[ĐÃ XÁC MINH]` |
| 7 | Thấp | Trạng thái trang Kiểm kê | `Kiem-ke.md` dòng 3: "Hiện là trang giữ chỗ (placeholder)… chưa chốt nghiệp vụ, chưa code" | Route `hoat-dong-kho/kiem-ke` trỏ trang thật `KiemKePage`; BE có 2 controller | `kho-portal/routes/routeConfig.tsx:66`; `KhoApi/Controllers/Business/StocktakesController.cs` `[ĐÃ XÁC MINH]` |
| 8 | Thấp | Trạng thái FE Yêu cầu kiểm kê | `Yeu-cau-kiem-ke.md` dòng 3: "BE đã code, FE chưa" | Mục 8 cùng file: FE đã code | Docs nội bộ `[ĐÃ XÁC MINH]` |
| 9 | Thấp | Cách sinh mã phiếu kiểm kê | `Kiem-ke.md` đợt 13: "PKK + 5 chữ số tự sinh (AutoCodeConfig)" | Mục 7.5 cùng file và code: `NextCode`, không dùng AutoCodeConfig | `KhoApi/Services/Stocktakes/StocktakeService.cs:215` `[ĐÃ XÁC MINH]` |
| 10 | Trung bình | Nút Lập phiếu xuất/nhập khi Đang kiểm kê | `Kiem-ke.md` mục 3.4: "Lập phiếu xuất lúc chưa kiểm kê vẫn được… Tạo phiếu xuất/nhập cho phiếu chưa hoàn thành cũng được" | Giao diện chỉ hiện nút ở **Chưa thực hiện** và **Hoàn thành**, **ẩn khi Đang kiểm kê**. API `adjustment-draft` vẫn trả bản nháp ở mọi tình trạng (chỉ chặn khi không có dòng lệch) | `KhoApi/Services/Stocktakes/StocktakeRules.cs:259-262`; `StocktakeService.cs:415` `[ĐÃ XÁC MINH]` |
| 11 | Thấp | Thông báo serial kiểm kê | `Kiem-ke.md` đợt 10 (BJ): serial nhập **0 hoặc 1** | Thông báo `KHO_STOCKTAKE_SERIAL_QUANTITY_INVALID` nói "chỉ được nhập số lượng theo kiểm kê bằng 1" (bỏ sót 0) | `MessageResources.Kho.cs:444` `[ĐÃ XÁC MINH]` |
| 12 | Trung bình | Cách tính đã xuất/đã nhập của lệnh | `Lap-rap-thao-do.md` mục 5 (chốt 7.5) và mục 9.1: cộng theo **mã hàng**, cảnh báo thừa theo mã hàng | Mục 16-17 đổi sang **theo từng dòng** (mã dòng nguồn); code theo từng dòng. Các mục cũ không gạch bỏ trong tài liệu | `AssemblyOrderRules.cs:335-360`; Docs mục 16-17 `[ĐÃ XÁC MINH]` |
| 13 | Thấp | Chữ trong code | Comment `TransferType.MultiWarehouse` ghi "(tab riêng, chưa làm)" | Tab đã làm | `KhoApi/Share/Enums/Kho/TransferReceiptEnums.cs:11` `[ĐÃ XÁC MINH]` |
| 14 | Thấp | Cột lọc "Loại chứng từ" của tab Điều chuyển | Có 3 lựa chọn (giữa các kho, nội bộ vị trí, nhiều kho) | Chọn "nội bộ vị trí" hay "nhiều kho" ở tab này không ra dòng nào (tab này chỉ phiếu loại 0); "nội bộ vị trí" chưa làm | `kho-portal/features/dieu-chuyen/constants/transferReceipt.constants.ts:56`; `TransferReceiptEnums.cs:7-8`; Docs `Phieu-dieu-chuyen.md` mục 12.3 `[ĐÃ XÁC MINH]` |
| 15 | Trung bình | Dòng Tổng của khung Chi tiết điều chuyển | Tình trạng thực hiện cộng cả hàng con của combo | Dòng Tổng ở giao diện chỉ cộng hàng thường cấp cao nhất (kiểu phiếu xuất); chờ người dùng xác nhận | Docs `Phieu-dieu-chuyen.md` mục 12.3 `[SUY RA]` (chưa đọc đúng dòng FE) |
| 16 | Thấp | Tìm kiếm thông minh (AI) | Ảnh MISA có ô "Tìm kiếm thông minh" | Ta làm ô tìm kiếm thường (chờ 1 giây) ở mọi tab | Docs (nhiều file) |

## 2. Chức năng chưa làm, làm giả, hoặc bị tắt

| # | Chức năng | Hiện trạng | Nguồn |
|---|---|---|---|
| 1 | Tab **Yêu cầu điều chuyển** | Chỉ giao diện; không có API; bảng trống, `?demo=1` mới có dữ liệu mẫu ("mock"). Nút Xuất Excel, bấm Số yêu cầu: "đang phát triển" | Docs `Dieu-chuyen.md`; `kho-portal/features/dieu-chuyen/pages/DieuChuyenPage.tsx:29,163` |
| 2 | Tab **Quy trình** (Điều chuyển, Kiểm kê) | Để trống hoàn toàn (không có chữ gì) | `DieuChuyenPage.tsx:154`; `KiemKePage.tsx:173` |
| 3 | Ô "Nhập số yêu cầu" / "Nhập số đơn đặt hàng"; cột Số yêu cầu, Số đơn hàng | Chỉ khung trống, không chọn được, không lưu | Docs `Phieu-dieu-chuyen.md` mục 2, 10 |
| 4 | **Xuất Excel**, **Nhập từ Excel** | Chỉ là nút, báo "đang phát triển" (điều chuyển, kiểm kê, lệnh) | Docs mọi file |
| 5 | **In** (mẫu phiếu điều chuyển, Biên bản kiểm kê 05-VT) | Chỉ menu, báo "đang phát triển" | Docs `Phieu-dieu-chuyen.md` mục 6; `Kiem-ke.md` mục 3.4 |
| 6 | **Đính kèm** (XLSX/XLS) | Khung hiện, bấm chọn tệp báo "đang phát triển"; không upload | Docs mọi file |
| 7 | Ghép **Tham chiếu** thủ công (kiểm kê) | Chưa làm modal; chỉ phiếu nhập/xuất lập từ kiểm kê tự gắn | Docs `Kiem-ke.md` mục 6 (R1) |
| 8 | **Nhập kết quả từ Excel** (kiểm kê) | Chưa làm | Docs `Kiem-ke.md` mục 7.6 |
| 9 | Điều chuyển **nội bộ vị trí trong kho** | Chưa làm (Vị trí trong kho chưa có); khóa tồn chừa chỗ | `TransferReceiptEnums.cs:7-8`; Docs `So-tac-dong-ton-kho.md` mục 4 câu 13 |
| 10 | **Công cụ tính lại số dư từ sổ** | Chưa có trong sản phẩm (đối chiếu từng làm bằng công cụ tạm) | Docs `So-tac-dong-ton-kho.md` mục 8 |
| 11 | Màn **Lịch sử tác động của hàng** (kiểu Thẻ kho) | Đã chốt làm cùng Nhập kho; hiện chỉ có báo cáo Thẻ kho (nhóm báo cáo) | Docs mục 4 câu 9; `kho-portal/features/bao-cao/pages/TheKhoPage.tsx` |
| 12 | "Thêm nhanh (F9)" khi chọn hàng (lệnh tháo dỡ) | Không làm | Docs `Lap-rap-thao-do.md` mục 13.2 |
| 13 | **Vị trí công việc** của thành viên kiểm kê | Luôn trống (danh mục nhân viên không có nguồn) | Docs `Kiem-ke.md` mục 7.6 |
| 14 | Chip tham chiếu phiếu nhập/xuất trên phiếu kiểm kê | Không bấm mở được phiếu | Docs `Kiem-ke.md` mục 8.3 |
| 15 | Chiều dài, Chiều rộng, Chiều cao, Bán kính, Lượng điều chuyển (điều chuyển nhiều kho) | Cột hiện, luôn 0 / 0,00, không lưu | Docs `Phieu-dieu-chuyen-nhieu-kho.md` mục 3 câu 3 |
| 16 | Quy tắc chuyển trạng thái **Yêu cầu điều chuyển** | Chưa được chốt | Docs `Dieu-chuyen.md` mục 3 |
| 17 | **Phân quyền** | Chưa có hiệu lực (xem bảng 1, dòng 2) | `KhoPermissionAttribute.cs` |
| 18 | Kiểm tra trên trình duyệt / dữ liệu thật | FE điều chuyển, kiểm kê, yêu cầu kiểm kê, lắp ráp, tháo dỡ **chưa thử trình duyệt**; BE kiểm kê và yêu cầu kiểm kê **chưa thử Mongo thật** (chỉ test thuần); BE điều chuyển, lắp ráp, tháo dỡ, sổ đã thử Mongo thật rồi dọn | Docs các file tương ứng; `nc_nghiep-vu-kho-be.md` dòng 51 |

## 3. Route còn nhưng không có trong menu / ghi chú về route

| Route (FE) | Tình trạng | Nguồn |
|---|---|---|
| `hoat-dong-kho/dieu-chuyen` | Có trong menu; tab chọn qua `?tab=` | `routeConfig.tsx:64` |
| `hoat-dong-kho/lap-rap-thao-do` | Có; hai tab qua `?tab=lenh-lap-rap\|lenh-thao-do`; **không có tab Quy trình** (khác hai trang kia) | `routeConfig.tsx:65`; `lapRapThaoDoTabs.constants.ts:4-7` |
| `hoat-dong-kho/kiem-ke` | Có; mã trang là `kiem-ke` (không có tiền tố `hoat-dong-kho-` như hai trang trên) | `routeConfig.tsx:66` |
| `?demo=1` trên trang Điều chuyển | Bật dữ liệu mẫu tab Yêu cầu điều chuyển; không có trên menu | `DieuChuyenPage.tsx:29` |
| Kiểm tra route không có trong menu | `[CHƯA XÁC MINH]` Chưa đối chiếu file cấu hình menu (`routeConfig.tsx`) với danh sách menu thực tế; chưa thấy route "mồ côi" của nhóm này | Đã tìm: `kho-portal/routes/routeConfig.tsx` |

## 4. Câu hỏi còn mở để hỏi người giữ source

1. Phân quyền: khi nào bật kiểm tra quyền thật, và mã quyền `kiem-ke` (không tiền tố) có cố ý khác `hoat-dong-kho-*` không? (dòng 2, bảng 1)
2. Đóng băng kiểm kê có nên chặn **Tồn đầu kỳ** không? Code đang miễn, `Kiem-ke.md` 7.6 nói chặn. Cần chốt đúng ý.
3. Có cần ghi sổ **trực tiếp** cho Kiểm kê (dòng chênh lệch) và Lắp ráp/Tháo dỡ như `So-tac-dong-ton-kho.md` mục 5.2 không, hay giữ cách hiện tại (qua phiếu Nhập khác/Xuất khác)? Cách hiện tại cho phép phiếu xử lý bị người dùng sửa số lượng, kho, lô tự do trước khi lưu (phiếu chỉ là đề xuất).
4. Kiểm kê làm tròn **2** chữ số, sổ tồn **4** chữ số: chênh lệch dưới 0,005 thành 0 và không sinh phiếu xử lý; có chấp nhận không? `[SUY RA]` từ hai quy tắc làm tròn.
5. Quy tắc chuyển trạng thái **Yêu cầu điều chuyển** và nguồn dữ liệu từ ứng dụng nào?
6. Dòng **Tổng** ở khung Chi tiết phiếu điều chuyển (không tính hàng con combo) có đúng ý không? (dòng 15, bảng 1)
7. Có cần màn **Lịch sử tác động của hàng** riêng hay chấp nhận dùng báo cáo Thẻ kho?
8. Công cụ **tính lại số dư từ sổ** khi nào làm? Hiện không có cách chính thức phát hiện lệch giữa số dư và sổ.
9. Số lệnh **duy nhất cả hai loại** (lắp ráp và tháo dỡ) có chấp nhận lâu dài? Muốn dãy số độc lập thì phải đổi chỉ mục và di chuyển dữ liệu (Docs `Lap-rap-thao-do.md` mục 14.10).
10. Thông báo `KHO_TRANSFER_DISCREPANCY_LINE_INVALID` và `KHO_STOCKTAKE_SERIAL_QUANTITY_INVALID` có cần chỉnh chữ cho khớp quy tắc mới không? (dòng 6, 11, bảng 1)
11. Có xác nhận thủ kho được bấm **Lập phiếu nhập/xuất** từ kiểm kê khi đang ở "Đang kiểm kê" qua API (giao diện ẩn, API không chặn)? (dòng 10)
12. Hai nhóm quy tắc "đã thừa khi lưu phiếu" tính theo **từng dòng lệnh**: nếu người dùng đã dùng phiếu cũ trước khi sửa thuật toán (mục 16), có cần di chuyển dữ liệu không? Docs nói người dùng sẽ xóa phiếu cũ nên không cần.
13. Hai người cùng bấm **Kiểm kê** trên một yêu cầu: phiếu thừa được xóa ngay trong cùng lần gọi (`StocktakeRequestService.cs:240`); nếu lỗi hạ tầng xảy ra đúng lúc đó, phiếu mồ côi có thể còn lại. Chưa có công cụ dọn. `[SUY RA]`
14. Danh mục nhân viên khi nào có "Vị trí công việc" để điền cho thành viên kiểm kê?

## 5. Phần chưa đọc kỹ (để người tổng hợp biết)

- Code FE chi tiết của từng form (dòng cụ thể trong `TransferReceiptForm.tsx`, `StocktakeLinesTable.tsx`, `AssemblyOrderForm.tsx`) mới được đối chiếu qua Docs và một số hàm (`assemblyOrderForm.ts`), không đọc từng dòng.
- `TransferDiscrepancy.cs`, `StocktakeBook.cs` (cả hàm `BuildLines`), `StocktakeService.cs`, `AssemblyOrderService.cs` chỉ đọc có chọn lọc bằng Grep.
- Nội dung thông báo `KHO_RECEIPT_*` (thuộc Nhập kho) không liệt kê nguyên văn ở đây.
- Báo cáo (Thẻ kho, Tồn kho...) chỉ xác nhận qua tên file dùng sổ, không đọc công thức.


---

<!-- Nhóm: Báo cáo, Tổng quan, Bàn làm việc -->
# Điểm lệch, chức năng chưa làm và câu hỏi mở: Báo cáo, Tổng quan, Bàn làm việc

File này trả lời các câu hỏi: chỗ nào tài liệu, giao diện và code nói khác nhau; chức năng nào chưa làm, đang giả hoặc còn là khung; route nào còn nhưng không có trong menu; còn câu hỏi nào cần hỏi người giữ source.
Nguồn: so sánh `KhoApi/Docs/Bao-cao/*`, `Tong-quan.md`, `Ban-lam-viec.md`, `Nâng-cấp/20261109-nc_*.md` với code BE `kho-backend/KhoApi` và FE `kho-portal`. Nhánh `feature/20261104_longhh_bao-cao`, BE `7415193`, FE `869846a`, 09/11/2026.
Nhãn: `[ĐÃ XÁC MINH]` đã đọc đúng đoạn code; `[SUY RA]`; `[CHƯA XÁC MINH]` (ghi nơi đã tìm). Quy ước: code là nguồn sự thật.

---

## 1. Điểm lệch giữa tài liệu, giao diện và code

| # | Nội dung | Tài liệu nói | Code/giao diện thực tế | Mức | Nguồn |
|---|---|---|---|---|---|
| 1 | Đường dẫn và tên menu trang Tổng quan | `Tong-quan.md`: route `/`, menu "Tổng quan" | Route `dashboard`; menu nhóm "Tổng quan" có mục con tên "Dashboard"; tiêu đề trang "Tổng quan" | Thấp (đặt tên) | `kho-portal/routes/routeConfig.tsx:54`; `layout/navConfig.ts:35-40`; `features/dashboard/pages/DashboardPage.tsx:30` [ĐÃ XÁC MINH] |
| 2 | Đơn vị số lượng của số dư tồn | `Tong-quan.md` mục 2: "Quantity theo đơn vị đã nhập, MainQuantity theo đơn vị chính" | Chú thích code: `Quantity` là "Số lượng tồn theo đơn vị chính"; thẻ 1, 2 cộng `Quantity` | Thấp (chữ trong tài liệu) | `Infrastructure/MongoDb/Documents/StockDocuments.cs:114-116`; `StockRepositories.cs:777-785` [ĐÃ XÁC MINH] |
| 3 | Bảng ánh xạ báo cáo đã làm ở FE | `Trang-bao-cao.md` mục 7.2: `REPORT_DETAIL_PAGES` "hiện rỗng"; mục 6, 7.3: "trang chi tiết chưa làm", "BE chưa có controller báo cáo" | Bảng có 20 mã; BE có `ReportsController` với 39 endpoint | Trung bình (tài liệu cũ) | `kho-portal/features/bao-cao/constants/report.constants.ts:25-47`; `Controllers/Business/ReportsController.cs` [ĐÃ XÁC MINH] |
| 4 | Danh mục có cờ "đã làm"? | `nc_nen-tang-bao-cao-be.md` mục 3.2: catalog "kèm trạng thái đã làm hay chưa" | `Trang-bao-cao.md` mục 3.2: không có cờ ở BE; code `ReportDef(Code, Name)` không có cờ; FE tự biết qua `REPORT_DETAIL_PAGES` | Thấp (nc_ sai) | `Services/Reports/ReportCatalog.cs:4` [ĐÃ XÁC MINH] |
| 5 | Tổng hợp nhập xuất tồn: điều chuyển bị bỏ thế nào | `Tong-hop-nhap-xuat-ton-tren-nhieu-kho.md` mục 4 (bản đầu): "Phiếu điều chuyển bị bỏ hẳn" | Code: chỉ bỏ điều chuyển **nội bộ** (kho đối ứng cũng được chọn); chọn một kho vẫn tính. `Tong-ket-bao-cao.md` mục 4 khớp code | Trung bình (đọc mục đầu dễ hiểu sai) | `Services/Reports/InventoryFlowRules.cs:35-62` [ĐÃ XÁC MINH] |
| 6 | "Điều chuyển chưa nhập kho" khác nhau giữa báo cáo | `Tong-hop-ton-kho.md` mục 11: tính khi kho nhập thuộc kho chọn | Tổng hợp nhập xuất tồn: chỉ tính khi kho xuất **không** thuộc kho chọn; Tổng hợp theo thời gian không đưa cột vào Tổng cộng | Trung bình: cùng tên cột nhưng quy tắc khác | `InventoryFlowRules.cs:50-52`; `InventorySummaryRules.cs:174-197` [ĐÃ XÁC MINH] |
| 7 | Số "Cần thực hiện" của Bàn làm việc | `Ban-lam-viec.md`: đề xuất "Cần thực hiện = Chưa + Đang (không cộng Quá hạn)" | FE cộng **mọi** chỉ số của thẻ, kể cả "Quá hạn" (`Object.values(values).reduce`). Do số cứng 0 nên chưa lộ | Thấp hiện nay; sẽ sai khi nối dữ liệu | `kho-portal/features/ban-lam-viec/pages/BanLamViecPage.tsx:91` [ĐÃ XÁC MINH] |
| 8 | Bàn làm việc ẩn thẻ trống, huy hiệu menu | `Ban-lam-viec.md` mục 3, 5: thẻ không có dữ liệu thì ẩn; huy hiệu số ở menu | Giao diện luôn hiện đủ 9 thẻ; menu không có huy hiệu | Thấp (tài liệu ghi "đề xuất"/"chưa làm") | `BanLamViecPage.tsx`; `layout/navConfig.ts:40` [ĐÃ XÁC MINH] |
| 9 | Tình trạng xử lý khi phiếu chờ nhập (nhận 0) | `Doi-chieu-chenh-lech-dieu-chuyen-noi-bo.md` mục 5-D (đề xuất ban đầu): "Chưa xử lý" | Mục 6 cùng tài liệu và code: nhận 0 hiện "-" | Không còn lệch (chỉ lưu ý đọc mục sau) | `Services/Reports/TransferDiscrepancyRules.cs:68-72` [ĐÃ XÁC MINH] |
| 10 | "Số ngày lưu kho" so với "Số ngày còn hạn/quá hạn" | `Tong-hop-ton-kho-theo-so-lo-han-dung.md`: còn hạn/quá hạn tính theo "Đến ngày"; không nói rõ ngày lưu kho | Số ngày lưu kho tính theo **hôm nay** (`today`), khác mốc Đến ngày | Trung bình: chạy lại báo cáo kỳ cũ thì số ngày lưu kho thay đổi mỗi ngày | `InventorySummaryByLotRules.cs:141-144` [ĐÃ XÁC MINH]; ý định [CHƯA XÁC MINH] |
| 11 | Lỗi tham số cụ thể | `nc_nen-tang-bao-cao-be.md` mục 3.2 ví dụ "Bạn chưa chọn tiêu chí..." như lỗi báo cáo | BE chỉ có một mã `KHO_REPORT_PARAM_INVALID` với câu chung; câu cụ thể do FE hiện | Thấp | `MessageResources.Kho.cs:411`; `constants/stockCard.constants.tsx:23-24` [ĐÃ XÁC MINH] |
| 12 | Đường dẫn trong tài liệu báo cáo | Nhiều tài liệu ghi "mã báo cáo cần đối chiếu với `ReportCatalog`" | Đã khớp: 26 mã trong `ReportCatalog.cs`, 20 có trang | Không còn lệch | `ReportCatalog.cs:22-75` [ĐÃ XÁC MINH] |
| 13 | Ghi chú Combo trong số lượng báo cáo | Tài liệu: hàng Combo bị bỏ | Đã thấy bỏ Combo ở Tổng quan (`DashboardRules.cs:32, 102`); ở từng báo cáo tồn kho đọc theo tài liệu | Chưa kiểm từng báo cáo | [CHƯA XÁC MINH từng Rules; đã tìm ở `Services/Reports/*Service.cs` mô tả "bỏ Combo" chỉ trong chú thích] |
| 14 | Thông báo "không thấy" trên Tổng quan khi hơn 100 dòng | `Tong-quan.md` mục 8: có `total` | FE không hiển thị `total` (ghi nhận là chưa làm) | Thấp | `Tong-quan.md` mục 9 [THEO TÀI LIỆU] |
| 15 | Số liệu MISA và DB không khớp hoàn toàn | Nhiều báo cáo ghi lệch có chủ đích (ví dụ tháng 12 theo lô: 58 so với 63 dòng) | Do MISA có hàng và phiếu không có trong DB (5 dòng hàng không phải T1), phiếu Tồn đầu kỳ 01/11 bị MISA tính vào tháng 10, thứ tự cùng ngày, mã phiếu khác | Thấp (đã chấp nhận) | `Tong-ket-bao-cao.md` mục 6 [THEO TÀI LIỆU] |

---

## 2. Chức năng chưa làm, giả hoặc bị tắt

| # | Hạng mục | Tình trạng | Bằng chứng |
|---|---|---|---|
| 1 | Bàn làm việc (nghiệp vụ, API, huy hiệu, bấm "Cần thực hiện") | **Giả**: 9 thẻ, số 0 cứng. BE không có API | `BanLamViecPage.tsx` (hàm `fetchSummary` trả 0); không thấy trong `KhoApi/**/*.cs` [ĐÃ XÁC MINH] |
| 2 | Tab "Lịch gửi báo cáo định kỳ" | **Chưa làm**: chỉ có tiêu đề | `features/bao-cao/pages/LichGuiBaoCaoPage.tsx` [ĐÃ XÁC MINH] |
| 3 | Tổng hợp tồn kho theo công trình; Chi tiết tồn kho theo công trình | **Chưa làm**: "Mã công trình" trên phiếu chỉ là giao diện, chưa lưu | `Trang-bao-cao.md` mục 4; có tên trong `ReportCatalog.cs:31, 42`; không có trong `REPORT_DETAIL_PAGES` |
| 4 | Tổng hợp tồn kho theo trạng thái lưu kho | **Chưa làm**: chưa có trường | `ReportCatalog.cs:32` |
| 5 | Tình hình thực hiện đơn mua hàng / đơn đặt hàng / yêu cầu xuất kho | **Chưa làm**: chưa có nguồn BE (chứng từ ứng dụng khác chưa tích hợp) | `ReportCatalog.cs:65-67`; `Tong-ket-bao-cao.md` mục 5 |
| 6 | Mẫu biến thể (`kho_report_templates`), "Thêm mẫu mới", "Quản lý mẫu" | **Chưa làm** (đã thiết kế) | Nút hiện "Chức năng ... đang được phát triển": `pages/TongHopTonKhoPage.tsx:160, 193` |
| 7 | Tìm kiếm, lọc, xuất file, in trên thanh công cụ báo cáo; "Nhóm cột với"; "+ Thêm cột" | **Chưa làm** (đã thống nhất làm sau) | `Tong-ket-bao-cao.md` mục 5 |
| 8 | Đơn vị tính chuyển đổi 1 và 2 | **Chưa làm**: chỉ "Đơn vị tính chính"; BE trả tham số sai nếu `UnitMode != 0` | `InventoryFlowRules.cs:103` (và các `Validate` tương tự) [ĐÃ XÁC MINH cho InventoryFlow] |
| 9 | Phân quyền theo từng báo cáo; quyền `tong-quan` | **Tắt**: `AllowAllReportPermissionChecker` luôn cho phép; `KhoPermission` có TODO | `ReportPermissionChecker.cs:17-18`; `Middlewares/KhoPermissionAttribute.cs:25` [ĐÃ XÁC MINH] |
| 10 | Cột "Số lệnh xuất kho", "Tổng quãng đường", "Ngày đặt hàng", "Tổng tiền đơn hàng" ở báo cáo lệnh giao hàng | **Luôn trống hoặc "-"** (chưa có nguồn) | `DeliveryOrderSummaryRules.cs` (`OutboundOrderCodes = null`, `TotalDistance = null`) |
| 11 | Vị trí đi, Vị trí đến (Đối chiếu điều chuyển) | **Luôn "-"** (chưa có vị trí trong kho) | `Doi-chieu-chenh-lech-dieu-chuyen-noi-bo.md` mục 4.2 |
| 12 | Cột "Trường mở rộng" | **Không làm có chủ đích** (quy ước đã chốt) | `Trang-bao-cao.md` mục 8 |
| 13 | Nút "Bắt đầu sử dụng" (Tổng quan, Bàn làm việc) | **Bỏ có chủ đích** | `Tong-quan.md` mục 4.6 |
| 14 | Kiểm thử trên trình duyệt và Mongo thật | **Chưa**: mới có test logic (1430 ca của solution theo tài liệu), `tsc`, `vite build` | `Tong-ket-bao-cao.md` mục 6; `Tong-quan.md` mục 8-9 |

---

## 3. Route còn nhưng không có trong menu

| Route | Ghi chú |
|---|---|
| `/bao-cao/bc-chi-tiet/:reportCode` | Trang chi tiết của mọi báo cáo; chỉ vào được từ danh sách "Báo cáo" (mục menu "Báo cáo" sáng nhờ `matchPaths`). Mã chưa làm hiện thông báo và nút quay lại. `kho-portal/routes/routeConfig.tsx:76`; `layout/navConfig.ts:79` [ĐÃ XÁC MINH] |
| `/ban-lam-viec` | Có trong menu nhưng dùng cùng `pageId: 'dashboard'` với trang Tổng quan (`routeConfig.tsx:55`): nếu sau này phân quyền theo `pageId` thì hai trang chung một quyền [SUY RA] |

Không thấy route nào của nhóm bị "mồ côi" ngoài hai dòng trên. [ĐÃ XÁC MINH trong `routeConfig.tsx:54-77` và `navConfig.ts`]

---

## 4. Câu hỏi còn mở (hỏi người giữ source), kèm đề xuất

1. **Bàn làm việc: chốt định nghĩa chỉ số.** Quá hạn có nằm trong Chưa/Đang hay tách riêng? Có cộng vào "Cần thực hiện" không? *Đề xuất*: Quá hạn nằm trong Chưa/Đang, "Cần thực hiện" = Chưa + Đang (đúng số 3 + 13 + 1 + 2 + 1 = 20 trong ảnh MISA); sửa FE không cộng "Quá hạn".
2. **Bàn làm việc có lọc theo người dùng không?** Tài khoản chưa liên kết nhân viên. *Đề xuất*: toàn miền ở bản đầu.
3. **Menu Tổng quan**: đổi chữ "Dashboard" thành "Tổng quan" cho thống nhất tài liệu? *Đề xuất*: giữ route `/dashboard`, sửa chữ menu (hoặc sửa tài liệu).
4. **Điều chuyển nhận thiếu và Tổng hợp nhập xuất tồn**: Cuối kỳ cao hơn tồn thật khi có phiếu nhận thiếu được xử lý (ví dụ +1,00 tháng 11). Chấp nhận (khớp MISA) hay thêm cảnh báo trên báo cáo? *Đề xuất*: giữ khớp MISA, thêm một dòng chú thích ở dòng nghiêng.
5. **"Số ngày lưu kho"** ở báo cáo theo lô nên tính theo hôm nay hay theo Đến ngày? *Đề xuất*: theo Đến ngày để kỳ cũ chạy lại ra cùng số.
6. **Tồn "kiểu MISA"** ở Phân loại tồn theo tần suất bán ra và Theo dõi tình hình xuất kho (có thể thấp hơn tồn thật, thậm chí âm): có đổi sang tồn thật không? Hằng đổi nằm ở `InventoryFrequencyRules.cs:74` và `StockIssueTrackingRules.cs:51`. *Đề xuất*: đổi sang tồn thật khi nghiệp vụ không còn cần khớp MISA.
7. **Thẻ 1, 2 Tổng quan**: lô tồn âm có nên bị loại khỏi tổng không (hiện cộng cả số âm)? *Đề xuất*: giữ nguyên, ghi chú.
8. **Tổng quan: hiển thị `total`** khi có hơn 100 dòng ("Hiển thị 100 / N")? *Đề xuất*: có, một dòng nhỏ ở chân thẻ.
9. **Quyền theo từng báo cáo**: cách khai báo ai xem báo cáo nào? Hiện chỉ để sẵn `IReportPermissionChecker`. Có kiểm thử đường 403 chưa? (`[CHƯA XÁC MINH]`: tìm trong `KhoApi.Tests` chưa thấy ca 403 cụ thể.)
10. **Lịch gửi báo cáo định kỳ**: gửi qua kênh nào (email, thông báo trong phần mềm)? Chưa bàn.
11. **Báo cáo "Theo dõi thực hiện" (3 mẫu)**: bao giờ có nguồn từ ứng dụng Mua hàng? Tên "đơn mua hàng" / "đơn đặt hàng" giữ nguyên nhãn tab theo quy ước đã chốt.
12. **Công trình và Trạng thái lưu kho**: có làm lưu "Mã công trình" trên phiếu không? Nếu không, có nên ẩn 3 mẫu này khỏi danh sách?
13. **Hộp danh sách lệnh của Chi tiết lệnh giao hàng**: giới hạn 1.000 lệnh mới nhất; kỳ rất lớn phân trang trong bộ nhớ có thể chậm, khi nào chuyển sang xử lý trong Mongo? (`Tong-ket-bao-cao.md` mục 6)
14. **Chạy thử thật**: bao giờ chạy kiểm thử trên trình duyệt và Mongo dev (kéo cột, hover, nhớ tham số, tab mới)? Tài liệu ghi "người dùng sẽ thử".
15. **Đối chiếu thêm**: dữ liệu chỉ có 12 hàng "T1" (3 kho); các báo cáo có hơn một tháng dữ liệu cũ (đặc biệt Phân loại tồn với 13 tháng) chưa kiểm chứng.

---

## 5. Phần chưa đọc/chưa xác minh trong phiên này

- Không đọc từng trang FE của 20 báo cáo (chỉ Tổng hợp tồn kho và các hộp tham số, thông báo); tên cột lấy từ tài liệu, chưa đối chiếu với `constants/*.tsx` từng báo cáo.
- Công thức của Thẻ kho (số lô), Chi tiết tồn kho (lô, quy cách, nhiều tiêu chí), Bảng kê chứng từ, Tổng hợp theo mã quy cách / nhiều tiêu chí: đọc từ tài liệu, chỉ xác minh vài điểm trong code (xem nhãn từng chỗ).
- Không chạy được `mermaid-cli`: sơ đồ ở `baocao-luong.md` ghi "chưa kiểm render".

