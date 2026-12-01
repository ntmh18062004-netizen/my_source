# Bảng ghép mã (Hóa đơn đầu ra)

Quy ước đường dẫn: `FE` = `accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/bang-ghep-ma/`; `BE` = `accounting-be/KetoanApi/`. Số sau dấu hai chấm là số dòng của file thật.
Nhãn: [ĐÃ XÁC MINH] = đã đọc đúng đoạn code; [SUY RA] = suy từ code, chưa chạy thử; [CHƯA XÁC MINH] = chưa thấy bằng chứng (ghi rõ đã tìm ở đâu).

---

## A. Tổng quan phần này

**Bảng ghép mã** là cuốn "từ điển đối chiếu" giữa tên/mã **ghi trên hóa đơn đầu ra** (do cơ quan thuế/nhà cung cấp hóa đơn điện tử phát hành) và **mã trong danh mục kế toán** của công ty. Hóa đơn chỉ ghi "Sữa Vinamilk 1L" hay "Công ty ABC, MST 0101234567"; kế toán lại cần mã vật tư `VT0001` và mã khách hàng `KH0007` để lập chứng từ bán hàng và hạch toán.

Màn hình có 2 tab:
- **Vật tư hàng hóa**: mỗi dòng nói "(mã hàng + tên hàng trên hóa đơn) = vật tư X trong danh mục".
- **Khách hàng**: mỗi dòng nói "(MST + tên khách trên hóa đơn) = khách hàng Y trong danh mục".

Người dùng không phải nhập tay phần lớn các dòng này. Hệ thống tự sinh dòng ghép mã khi lập chứng từ bán hàng từ hóa đơn (xem mục C, D). Màn này chủ yếu để **xem**, **sửa** (đổi sang mã khác) và **xóa** (để hệ thống ghép lại).

Khái niệm chính (ví dụ đời thường): giống sổ danh bạ điện thoại. Hóa đơn gửi tới tên "Cty TNHH ABC"; danh bạ cho biết đó là "Anh Ba - ABC" trong máy của bạn. Sửa dòng danh bạ thì các cuộc gọi sau đi theo số mới. Xóa dòng danh bạ thì lần sau máy phải dò lại.

Điều cần nhớ:
- Ghép mã **chỉ ảnh hưởng chứng từ lập sau này**. Chứng từ đã lập không đổi khi sửa/xóa dòng ghép (BE `Services/Invoice/IVOutputMappingCleanupService.cs:126-127`, hộp thoại xóa `FE dialogs/XoaGhepMaDialog.tsx:122-128`) [ĐÃ XÁC MINH].
- Không có điểm tin cậy cho việc ghép mã: khớp là khớp **chính xác** (không phân biệt hoa/thường), không có "gần giống". Điểm số duy nhất trong phần này là điểm đoán loại Hàng hóa/Dịch vụ khi hệ thống tự tạo vật tư mới (mục D.3).
- Bảng ghép mã **đầu vào** (hóa đơn mua) là màn riêng (`bang-ghep-ma-dau-vao`, `layout/NavMenuKetoan.tsx:274`), nằm ngoài tài liệu này.

---

## B. Mô tả màn hình/chức năng

### B.1 Màn "Bảng ghép mã" (chung cho 2 tab)

**1. Mục đích.** Cho kế toán xem tất cả cặp ghép mã (hóa đơn đầu ra ↔ danh mục) đã có, sửa kết quả ghép, và xóa cặp sai/không còn dùng. Tiêu đề trang: "Bảng ghép mã"; mô tả: "Quản lý ánh xạ ghép mã giữa dữ liệu hóa đơn đầu ra và danh mục hệ thống" (`FE pages/BangGhepMaPage.tsx:300-301`) [ĐÃ XÁC MINH].

**2. Ai dùng, khi nào.** Kế toán viên/kế toán trưởng. Dùng khi: (a) thấy chứng từ bán hàng tự lập gắn nhầm khách/vật tư; (b) muốn đổi mã danh mục cho một tên hàng; (c) dọn các mã "Tự động tạo" bị tạo thừa. Vào từ menu **Hóa đơn → nhóm "Hóa đơn đầu ra" → "Bảng ghép mã"** (`layout/NavMenuKetoan.tsx:282`, route `/hoa-don/bang-ghep-ma` tại `routes/routeConfig.tsx:936,1664-1668`) [ĐÃ XÁC MINH]. Quyền xem/sửa theo menu `acc-hoa-don-dau-ra-bang-ghep-ma`; mã chức năng trang: `btn-refresh`, `row-view`, `row-edit` (`FE pages/BangGhepMaPage.tsx:48-52`). Không có mã chức năng cho "Xóa" trong danh sách này [ĐÃ XÁC MINH]. Kiểm tra quyền phía BE của 2 controller: không thấy thuộc tính phân quyền trong `Controllers/Business/Invoice/IVOutputItemMappingController.cs` / `IVOutputObjectMappingController.cs` hay `Controllers/Base/BaseController.cs` [CHƯA XÁC MINH — có thể do middleware chung, chưa đọc].

**3. Thao tác từng bước.**

| Bước | Thao tác | Kết quả |
|---|---|---|
| 1 | Mở menu Bảng ghép mã | Hiện tab "Vật tư hàng hóa" (tab đầu, `FE types/BangGhepMa.types.ui.ts:14-17`). Bảng tải 50 dòng/trang (`accounting-fe/shared/constants/pagination.constants.ts:9`) |
| 2 | Chọn kỳ ở bộ lọc kỳ (mặc định **Năm nay**, nhớ theo `storageKey 'bang-ghep-ma'`) | Chỉ hiện dòng ghép mã có **ngày tạo** nằm trong kỳ (không phải ngày hóa đơn) |
| 3 | Gõ vào ô "Tìm kiếm..." | Sau khi ngừng gõ, lọc theo mã hoặc tên **trên hóa đơn** (không lọc theo mã danh mục). Mỗi tab giữ từ khóa riêng |
| 4 | Bấm nút làm mới (biểu tượng mũi tên xoay, tooltip "Làm mới") | Tải lại trang hiện tại |
| 5 | Rê chuột vào một dòng → biểu tượng **Sửa** (bút) hoặc **Xóa** (thùng rác) bên phải | Mở hộp thoại tương ứng. Biểu tượng "Xem" bị tắt (`canView: false`, `FE components/comBangGhepMa.page.VTHHTab.tsx:51-58`) |
| 6 | Tích ô chọn đầu dòng (Shift+click để chọn dải; ô tiêu đề để chọn cả trang) | Thanh công cụ đổi thành thanh thao tác hàng loạt có nút xóa và "chọn tất cả" |
| 7 | Phím tắt: Ctrl+A chọn tất cả trang hiện tại, Delete xóa các dòng đã chọn, Esc bỏ chọn (`FE pages/BangGhepMaPage.tsx:290-295`) | |

Không có nút "Thêm mới" trên trang này: bản ghi chỉ do hệ thống/luồng lập chứng từ sinh ra (xem C). API tạo (`POST`) có ở BE (`Controllers/.../IVOutputItemMappingController.cs:48`) nhưng hàm FE `createItemMapping`/`createObjectMapping` (`FE services/BangGhepMaApiService.ts:51,58`) không được trang này gọi [ĐÃ XÁC MINH: tìm trong `accounting-fe/features`].

**4. Trường dữ liệu quan trọng (cột bảng).**

| Tab | Cột (nhãn thấy) | Ý nghĩa | Nguồn |
|---|---|---|---|
| Vật tư hàng hóa | Tên vật tư hàng hóa | Tên hàng trên hóa đơn (`itemNameInInvoice`) | `FE components/comBangGhepMa.page.VTHHTab.tsx:23` |
| | Kết quả ghép mã với danh mục | "Mã - Tên" vật tư danh mục đã ghép; kèm nhãn xanh **Tự động tạo** nếu vật tư đó do hệ thống tạo | `...VTHHTab.tsx:24,114-119` |
| | Thời gian thực hiện | Ngày giờ **tạo** dòng ghép (không đổi khi sửa) | `...VTHHTab.tsx:25`; BE `Services/Invoice/IVOutputMappingService.cs:151` |
| | Người thực hiện | Người tạo dòng; với dòng hệ thống tự ghép hiển thị chữ `system` | `BE IVOutputMappingService.cs:150`; `AutoCreatedBy="system"` tại `IVOutputMappingCleanupService.cs:23` |
| Khách hàng | Tên khách hàng | Tên khách trên hóa đơn | `FE components/comBangGhepMa.page.KhachHangTab.tsx:23` |
| | Kết quả ghép mã với danh mục | "Mã - Tên" khách hàng đã ghép, là liên kết bấm được (mở xem chi tiết khách trong danh mục, chỉ xem); nhãn **Tự động tạo** như trên | `...KhachHangTab.tsx:24,117-132`; `BangGhepMaPage.tsx:246-259` |
| | Thời gian thực hiện / Người thực hiện | Như trên | `...KhachHangTab.tsx:25-26` |

Dữ liệu ẩn nhưng quyết định kết quả ghép: `itemCodeInInvoice` (mã hàng trên hóa đơn, có thể trống) và với khách hàng `objectCodeInInvoice` — **thực chất là mã số thuế (MST)** của khách trên hóa đơn (`BE Services/Sales/SalesVoucherService.cs:2753`, `Services/Invoice/IVOutputMappingResolver.cs` chú thích khóa "MST, tên KH") [ĐÃ XÁC MINH]. Hai bảng lưu tại collection `accounting_iv_output_item_mapping` và `accounting_iv_output_object_mapping` (`BE Infrastructure/MongoDb/Documents/Invoice/IVOutputItemMappingDocument.cs:11`, `IVOutputObjectMappingDocument.cs:11`).

**5. Trạng thái, quy tắc, điều kiện chặn.**
- Danh sách chỉ hiện dòng chưa bị xóa, thuộc đúng công ty (domain) đang đăng nhập, sắp xếp **mới tạo trước** (`BE Infrastructure/MongoDb/Repositories/Invoice/IVOutputItemMappingRepository.cs:72-80,205-230`).
- Lọc kỳ theo `CreatedDate >= fromDate` và `CreatedDate <= toDate` (cùng file `:215-218`). FE gửi ngày dạng `yyyy-MM-dd` (không kèm giờ) và BE không cộng thêm cuối ngày → xem H.4.
- Không có trạng thái duyệt/khóa cho dòng ghép mã. Mọi dòng đều sửa/xóa được (không kiểm tra chứng từ đã lập trước khi sửa) [ĐÃ XÁC MINH: `IVOutputMappingService.cs:90-114`].
- Dòng có nhãn **Tự động tạo** = vật tư/khách hàng **trong danh mục** do hệ thống tạo (`CreatedBy = "system"`), khác với "Người thực hiện = system" (dòng ghép do hệ thống sinh, nhưng vật tư có thể là mã có sẵn). Hai khái niệm: `IsAutoMapped` (dòng ghép do system) và `IsCatalogAutoCreated` (mã danh mục do system) — `BE IVOutputMappingService.cs:148-149,304-305`. FE chỉ hiển thị nhãn cho loại thứ hai.

**6. Công thức/cách tính.** Không có công thức số. Quy tắc khớp xem mục D.

**7. Các trường hợp.**
- Phổ biến: mở xem → thấy các dòng `system`; sửa một dòng ghép sai; xóa dòng không dùng.
- Ngoại lệ/lỗi: xem mục E.

**8. Liên kết với màn khác.** Xem mục F.

**Tình trạng triển khai:** chạy thật (xem, lọc, tìm, sửa, xóa đơn/hàng loạt). Riêng nút/chức năng "Xem chi tiết ghép mã" **chưa làm**: hàm `handleView` chỉ báo "Xem chi tiết ghép mã đang được phát triển, vui lòng quay lại sau." (`FE pages/BangGhepMaPage.tsx:265-269`) nhưng nút Xem đã bị tắt nên người dùng không bấm tới được [ĐÃ XÁC MINH].

### B.2 Tab "Vật tư hàng hóa"

Các mục 1, 2, 5, 6 giống B.1. Khác biệt:
- Cột và dữ liệu: bảng B.1 mục 4 (4 cột). Khóa ghép gồm cả mã hàng lẫn tên hàng trên hóa đơn.
- Ô tìm kiếm tìm theo mã hoặc tên hàng trên hóa đơn (`BE IVOutputItemMappingRepository.cs:220-227`).
- Mã vật tư trong ô kết quả **không bấm được** (khác tab Khách hàng).
- Hộp thoại sửa: mục B.4.

**Tình trạng triển khai:** chạy thật.

### B.3 Tab "Khách hàng"

Khác biệt so với B.2:
- Khóa ghép gồm **MST + tên khách** trên hóa đơn.
- Mã khách hàng đã ghép là liên kết xanh; bấm mở hộp thoại xem khách hàng (chỉ xem, dùng lại `KHFormDialog` của danh mục Khách hàng, `FE pages/BangGhepMaPage.tsx:496-502`). Nếu khách đã bị xóa: báo "Không tìm thấy khách hàng (có thể đã bị xóa)"; nếu lỗi mạng: "Không thể kết nối đến máy chủ" (`BangGhepMaPage.tsx:254,257`).
- Cột "Người thực hiện" và "Thời gian thực hiện" như B.2.

**Tình trạng triển khai:** chạy thật.

### B.4 Hộp thoại "Sửa kết quả ghép mã" (cả 2 tab)

**1. Mục đích.** Đổi dòng ghép sang một vật tư/khách hàng khác trong danh mục.
**2. Ai dùng, khi nào.** Kế toán khi phát hiện hệ thống ghép nhầm (ví dụ ghép "Cam sành" vào mã "Cam Úc").
**3. Thao tác từng bước.**
1. Rê chuột vào dòng → bấm biểu tượng Sửa. Hộp thoại có tiêu đề "Sửa kết quả ghép mã" (`FE dialogs/SuaKetQuaGhepMaDialog.tsx:284-286`).
2. Xem 2 ô khóa mờ (chỉ đọc): tên trên hóa đơn và mã hiện tại.
3. Ở ô "Mã vật tư hàng hóa mới" (hoặc "Mã khách hàng mới"), gõ để tìm trong danh mục (đợi ngừng gõ ~0,8 giây; tối đa 30 kết quả; không hiện chính mã đang ghép) rồi chọn một dòng (cột "Mã VT", "Tên vật tư"; với khách: "Mã KH", "Tên khách hàng").
4. Bấm Lưu. Thành công: thông báo "Lưu kết quả ghép mã thành công!", đóng hộp thoại, tải lại bảng.

**4. Trường.**

| Nhãn | Loại | Ghi chú | Nguồn |
|---|---|---|---|
| Tên vật tư hàng hóa / Tên khách hàng | Chỉ đọc | Tên trên hóa đơn | `SuaKetQuaGhepMaDialog.tsx:303-311`; `SuaKetQuaGhepMaKhachHangDialog.tsx` (cùng cấu trúc) |
| Mã vật tư hàng hóa hiện tại / Mã khách hàng hiện tại | Chỉ đọc | VTHH hiển thị mã; **khách hàng hiển thị tên** (`value={item.accountObjectName}`) dù nhãn là "Mã" — xem H.5 | `SuaKetQuaGhepMaDialog.tsx:322`; `SuaKetQuaGhepMaKhachHangDialog.tsx:135` |
| Mã vật tư hàng hóa mới / Mã khách hàng mới | Ô chọn có tìm kiếm | Bắt buộc phải chọn mới Lưu có tác dụng | `SuaKetQuaGhepMaDialog.tsx:328-346` |

**5. Quy tắc.** Chỉ gửi mã danh mục mới (`inventoryItemId` hoặc `accountObjectId`) lên BE; **không sửa được** mã/tên trên hóa đơn (`FE services/BangGhepMaApiService.ts:33-45`). Nếu chưa chọn mã mới mà bấm Lưu: không có gì xảy ra, **không có thông báo** (`SuaKetQuaGhepMaDialog.tsx:254`: `if (!item || !newInventoryItemId) return`) [ĐÃ XÁC MINH].
BE cập nhật: chỉ ghi các trường được gửi; đặt `UpdatedBy`/`UpdatedDate`; không kiểm tra mã mới có tồn tại/cùng công ty (`BE IVOutputMappingService.cs:90-114,246-270`) [ĐÃ XÁC MINH — xem H.3].
**6. Công thức.** Không có.
**7. Trường hợp.** Lưu lỗi từ BE → thông báo `r.message` hoặc "Lưu kết quả ghép mã thất bại, vui lòng thử lại."; mất kết nối → cùng câu đó.
**8. Liên kết.** Chỉ đổi con trỏ trong bảng ghép mã; **không** đổi hóa đơn nào, **không** tự lập lại chứng từ (xem D.6, H.2).

**Tình trạng triển khai:** chạy thật.

### B.5 Hộp thoại "Xóa N bản ghi ghép mã" (xóa 1 dòng hoặc hàng loạt)

**1. Mục đích.** Xóa dòng ghép, cho biết trước ảnh hưởng, tùy chọn dọn luôn vật tư/khách hàng tự tạo.
**2. Ai dùng, khi nào.** Khi dòng ghép sai/không cần, hoặc muốn hệ thống ghép lại từ đầu cho các hóa đơn chưa lập chứng từ.
**3. Thao tác.**
1. Bấm biểu tượng thùng rác trên dòng, hoặc chọn nhiều dòng rồi bấm nút xóa trên thanh thao tác hay phím Delete.
2. Hộp thoại mở, hiển thị "Đang kiểm tra tác động..." rồi tóm tắt (xem mục 5).
3. (Tùy chọn) tích "Xóa luôn x/y mã vật tư hàng hóa (hoặc khách hàng) do hệ thống tự động tạo".
4. Bấm **Xóa** (nút đỏ). Nút hiện "Đang xóa..." khi chạy; nút **Hủy** để bỏ.

**4. Dữ liệu hiển thị (từ API xem trước).** Số dòng ghép; số hóa đơn "chưa lập chứng từ" sẽ được đưa về "chưa ghi nhận"; số hóa đơn "đã lập chứng từ" bị giữ nguyên; số mã tự tạo và số mã tự tạo xóa được (`BE DTOs/Response/Invoice/IVOutputMappingResponses.cs:71`; `FE types/BangGhepMa.types.api.ts:108-127`).

**5. Quy tắc, thông báo (chép nguyên văn từ FE):**
- Có hóa đơn chưa lập chứng từ: "Dữ liệu trong bảng ghép mã sẽ bị xóa. Có **N** hóa đơn chưa lập chứng từ đang dùng mã này sẽ được đưa về "chưa ghi nhận" để hệ thống ghép mã lại." Không có: "Dữ liệu trong bảng ghép mã sẽ bị xóa. Không có hóa đơn chưa lập chứng từ nào cần ghi nhận lại." (`FE dialogs/XoaGhepMaDialog.tsx:117-119`)
- Có hóa đơn đã lập chứng từ (khung vàng): "Có **N** hóa đơn đã lập chứng từ đang dùng mã này. Các hóa đơn này được giữ nguyên, chứng từ đã lập không bị ảnh hưởng." (`:126`)
- Khi xem trước lỗi: "Không kiểm tra được tác động của việc xóa. Bạn vẫn có thể xóa bản ghi ghép mã, nhưng không xóa được mã tự tạo." (`:104`)
- Chọn quá 200 dòng: "Số liệu bên dưới tính theo 200 bản ghi đầu tiên; việc xóa áp dụng cho cả N bản ghi." (`:110`) — nhưng BE chặn >200, xem H.1.
- Mã tự tạo bị giữ lại: "k mã sẽ được giữ lại:" kèm "mã — lý do" (tối đa 5 dòng, rồi "... và n mã khác") (`:147-152`). Lý do BE trả: "Còn mapping khác đang dùng mã này (không nằm trong danh sách xóa)" (`BE IVOutputMappingCleanupService.cs:272`) hoặc mô tả chứng từ/danh mục đang tham chiếu từ `FkService` (`:276-283`).
- Sau khi xóa xong: "Đã xóa N bản ghi ghép mã" + ", M hóa đơn sẽ được ghi nhận lại" (nếu M>0) + ", đã xóa K mã tự tạo" (nếu K>0), nối bằng dấu phẩy; nếu có mã bị giữ: cảnh báo "K mã tự tạo được giữ lại do đã phát sinh hoặc còn được dùng" (`FE hooks/useBangGhepMa.page.list.ts:124-130`). Lỗi: `res.message` hoặc "Xóa bản ghi ghép mã thất bại"; mất mạng: "Không thể kết nối đến máy chủ".

**6. Công thức/cách tính.** Xem D.6 (cách đếm hóa đơn bị ảnh hưởng).
**7. Trường hợp đặc biệt.** Xem E.
**8. Liên kết.** Đổi trạng thái hóa đơn đầu ra về "chưa ghi nhận" (màn Hóa đơn đầu ra, tab tự động xử lý), ẩn nhật ký "Tự động ghi nhận", có thể xóa vật tư/khách hàng khỏi danh mục (F).

**Tình trạng triển khai:** chạy thật.

---

## C. Luồng nghiệp vụ

### C.1 Kịch bản: hóa đơn của khách mới, hệ thống tự ghép (chế độ "Tự động")

Chị **Lan** (kế toán công ty Hoa Mai) bật hạch toán tự động hóa đơn đầu ra từ 01/11/2026. Ngày 05/11 phát hành hóa đơn số 125: khách "Công ty TNHH Minh Phát", MST 0312345678; 2 dòng: "Phí vận chuyển tháng 11" (ĐVT: tháng, SL 1, đơn giá = thành tiền 2.000.000) và "Xi măng PCB40" (ĐVT: bao, SL 100).

1. Hệ thống tìm trong bảng ghép mã: chưa có khóa (0312345678, Công ty TNHH Minh Phát).
2. Dò danh mục khách hàng theo MST: không có; theo tên: không có → **tạo khách hàng mới** mã tiếp theo trong dải mã khách (ví dụ KH0123), người tạo = `system`, ghi 1 dòng bảng ghép mã.
3. Dòng 1 "Phí vận chuyển tháng 11": không có mã hàng, không khớp tên → **tạo vật tư mới**, chấm điểm: từ khóa "vận chuyển"+"phí" (+4), tên bắt đầu bằng "phí" (+1), ĐVT "tháng" (+1) = 6 ≥ 2 → loại **Dịch vụ**.
4. Dòng 2 "Xi măng PCB40": không khớp → tạo vật tư, điểm: ĐVT "bao" là ĐVT hàng hóa (−1) → −1 < 2 → **Hàng hóa**.
5. Hệ thống lập chứng từ bán hàng, ghi sổ. Chị Lan vào Bảng ghép mã: thấy 3 dòng mới, "Người thực hiện" = `system`, cột kết quả có nhãn "Tự động tạo".
6. Chị thấy "Phí vận chuyển tháng 11" nên gộp vào mã có sẵn "Dịch vụ vận chuyển": bấm Sửa → chọn mã đó → Lưu. Từ hóa đơn sau, tên này (khóa cũ) sẽ ghép sang mã mới; chứng từ đã lập không đổi.

### C.2 Kịch bản: xóa dòng ghép sai (chế độ mặc định "Xác nhận")

Anh **Tuấn** thấy tên hàng "Gạo" bị ghép nhầm sang "Gạo nếp". Anh bấm Xóa → hộp thoại báo "Có 3 hóa đơn chưa lập chứng từ... đưa về 'chưa ghi nhận'" và "Có 1 hóa đơn đã lập chứng từ... giữ nguyên". Anh bấm Xóa. Dòng biến mất; 3 hóa đơn quay về chờ; chu kỳ job kế tiếp (tối đa ~5 phút) ghép lại: tên "Gạo" khớp danh mục "Gạo" (nếu có) hoặc thất bại và chờ anh xác nhận mã.

### C.3 Sơ đồ swimlane — job tự lập chứng từ và sinh dòng ghép mã (chế độ Tự động)

```mermaid
flowchart LR
  subgraph KT["Kế toán"]
    A1["(1) Bật hạch toán tự động + ngày bắt đầu (AdminApi)"]
    A9["(9) Xem Bảng ghép mã, sửa hoặc xóa dòng sai"]
  end
  subgraph HT["Hệ thống (job IVOutputMappingJob)"]
    B2["(2) Mỗi 300 giây: duyệt từng công ty"]
    B3["(3) Lấy tối đa 500 hóa đơn chưa ghi nhận từ ngày bắt đầu"]
    B4["(4) Giữ chỗ hóa đơn: NotMapped sang Processing"]
    B5["(5) Có quy tắc dùng chung 1 mã?"]
    B6["(6) Tìm dòng ghép; không có thì khớp danh mục; không khớp thì tạo mã mới"]
    B7["(7) Ghi dòng ghép mã, người tạo = system"]
    B8["(8) Lập chứng từ + ghi sổ, hóa đơn sang Mapped"]
    B10["(8b) Thiếu mã/quy tắc/tài khoản: hóa đơn sang Failed + ghi chú"]
  end
  A1 --> B2
  B2 --> B3 --> B4 --> B5
  B5 -->|Có| B8
  B5 -->|Không| B6 --> B7 --> B8
  B6 -->|Lỗi| B10
  B8 --> A9
  B10 --> A9
```

| STT | Làn | Hành động/màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Kế toán | Bật cờ "Hạch toán tự động hóa đơn đầu ra" + ngày bắt đầu áp dụng (cấu hình ở AdminApi) | Job mới xử lý công ty này | `BE Background/IVOutputMappingJob.cs:209-226` |
| 2 | Hệ thống | Job thức dậy sau 5 giây khi khởi động, rồi lặp mỗi `IntervalSeconds` (mặc định 300, tối thiểu 10) | Duyệt từng công ty trong sổ đăng ký (registry) | `IVOutputMappingJob.cs:105,82-94,172` |
| 3 | Hệ thống | Lấy hóa đơn chưa ghi nhận, sắp theo ngày hóa đơn; chế độ Tự động lấy thêm hóa đơn Failed do thiếu mã (đúng 1 lần) | Tối đa BatchSize (giới hạn cứng 500) | `IVOutputMappingJob.cs:243-257`; `BE Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs:883-909,998-1010` |
| 4 | Hệ thống | Giữ chỗ nguyên tử NotMapped → Processing | Tránh 2 máy cùng xử lý một hóa đơn | `IVOutputMappingJob.cs:271`; `IVOutputRepository.cs:911-964` |
| 5 | Hệ thống | Đọc Quy tắc hạch toán gần nhất theo mẫu số hóa đơn | Nếu quy tắc chọn "dùng chung 1 mã" thì bỏ qua bước ghép tương ứng | `BE Services/Invoice/IVOutputAutoMappingService.cs:67-73` |
| 6 | Hệ thống | Khách hàng rồi từng dòng hàng: tìm dòng ghép → khớp danh mục → tạo mới | Xem D.1, D.2 | `IVOutputAutoMappingService.cs:75-88,106-176,220-290` |
| 7 | Hệ thống | Ghi dòng ghép mã (khóa theo chuỗi GỐC trên hóa đơn) | Dòng mới xuất hiện ở màn Bảng ghép mã | `IVOutputAutoMappingService.cs:191-216,292-315` |
| 8 | Hệ thống | Lập chứng từ bán hàng và ghi sổ | Hóa đơn → Mapped, ghi nhật ký | `BE Services/Sales/SalesVoucherService.cs:1232-1399`; `IVOutputMappingJob.cs:277-282` |
| 8b | Hệ thống | Thiếu mã/ lỗi → Failed + ghi chú | Hiện ở màn Hóa đơn đầu ra | `SalesVoucherService.cs:1278-1284,1301-1316` |
| 9 | Kế toán | Mở Bảng ghép mã, kiểm tra, sửa/xóa | Xem B | |

Chú thích: Làn "Hệ thống" chạy không cần ai bấm; ở chế độ mặc định "Xác nhận" (không phải Tự động) bước 6 chỉ **khớp** danh mục, **không tạo** mã mới (xem D.4).

### C.4 Sơ đồ swimlane — xóa dòng ghép mã

```mermaid
flowchart LR
  subgraph KT["Kế toán"]
    K1["(1) Chọn dòng, bấm Xóa"]
    K3["(3) Tích hoặc không tích xóa luôn mã tự tạo, bấm Xóa"]
  end
  subgraph HT["Hệ thống"]
    H2["(2) Xem trước: đếm hóa đơn reset, hóa đơn khóa, mã tự tạo"]
    H4["(4) Xóa mềm các dòng ghép"]
    H5["(5) Ẩn nhật ký Tự động ghi nhận liên quan"]
    H6["(6) Hóa đơn chưa có chứng từ về NotMapped"]
    H7["(7) Nếu chọn: xóa mã danh mục tự tạo đủ điều kiện"]
    H8["(8) Job chu kỳ sau ghép lại hóa đơn đã reset"]
  end
  K1 --> H2 --> K3 --> H4 --> H5 --> H6 --> H7 --> H8
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Kế toán | Chọn 1 hoặc nhiều dòng (tối đa 200 mỗi lần), bấm Xóa/Delete | Mở hộp thoại | `FE pages/BangGhepMaPage.tsx:141-164,290-295` |
| 2 | Hệ thống | `POST .../delete-preview` | Trả số liệu tác động | `BE IVOutputMappingCleanupService.cs:68-106` |
| 3 | Kế toán | Quyết định, bấm Xóa | Gọi `POST .../bulk-delete` | `FE hooks/useBangGhepMa.page.list.ts:121`; `BE Controllers/.../IVOutputItemMappingController.cs:97-104` |
| 4 | Hệ thống | Xóa mềm (đánh `IsDeleted`) | Dòng biến khỏi bảng | `IVOutputMappingCleanupService.cs:129-132`; `IVOutputItemMappingRepository.cs:179-191` |
| 5 | Hệ thống | Đánh dấu nhật ký NewItem/MatchedItem (hoặc NewCustomer/MatchedCustomer) là đã gỡ | Danh sách "Tự động ghi nhận" không còn hiện | `IVOutputMappingCleanupService.cs:134-139` |
| 6 | Hệ thống | Hóa đơn chưa có chứng từ dùng đúng khóa này → NotMapped, xóa ghi chú/loại lỗi/cờ đã thử tự động | Hóa đơn chờ ghép lại | `IVOutputMappingCleanupService.cs:141-142`; `IVOutputRepository.cs:1397-1413` |
| 7 | Hệ thống | Với mã do `system` tạo, không còn dòng ghép khác trỏ tới, không có tham chiếu (FkService) → xóa mã danh mục | Số mã đã xóa/ giữ lại trả về | `IVOutputMappingCleanupService.cs:151-153,171-206,258-287` |
| 8 | Hệ thống | Job quét lại | Hóa đơn được ghép/lập chứng từ lại | `IVOutputMappingJob.cs:243` |

---

## D. Công thức và quy tắc tính

### D.1 Ghép vật tư hàng hóa — thứ tự ưu tiên (không có điểm tin cậy)

Đối tượng so khớp: mỗi **dòng chi tiết** của hóa đơn (mã hàng `ItemCode`, tên hàng `InventoryItemName`). Dừng ở bước đầu tiên khớp.

| Ưu tiên | Bước | Cách so khớp | Nguồn |
|---|---|---|---|
| 1 | Quy tắc hạch toán "dùng chung 1 mã vật tư" (`ItemCodeMethod = CommonCode` và có `CommonItemId`) | Mọi dòng lấy chung mã đó; coi là đã ghép nếu mã còn tồn tại trong danh mục | `BE Services/Sales/SalesVoucherService.cs:2839-2842`; `Services/Invoice/IVOutputMappingResolver.cs:176-178` |
| 2 | **Bảng ghép mã** (`IVOutputItemMapping`) | Nếu hóa đơn có **cả mã và tên**: khớp dòng ghép có **cùng mã VÀ cùng tên**. Nếu chỉ có mã: khớp theo mã. Nếu chỉ có tên: khớp theo tên. So **không phân biệt hoa thường**, cắt khoảng trắng đầu/cuối phía hóa đơn; nếu nhiều dòng trùng khóa lấy dòng **mới tạo nhất**. Nếu cả mã lẫn tên trống: không khớp | `IVOutputItemMappingRepository.cs:123-144`; `IVOutputMappingResolver.cs:164-172` |
| 3 | **Khớp trực tiếp danh mục theo mã** | Mã hàng trên hóa đơn = Mã vật tư danh mục (không phân biệt hoa thường, cắt khoảng trắng) | `SalesVoucherService.cs:2639-2643`; `IVOutputMappingResolver.cs:183-185` |
| 4 | **Khớp danh mục theo tên** | Tên hàng = Tên vật tư danh mục (không phân biệt hoa thường, cắt khoảng trắng); nhiều kết quả lấy kết quả đầu tiên | `SalesVoucherService.cs:2646-2648` |
| 5 | Không khớp | Chế độ "Xác nhận": hóa đơn → Failed, ghi chú "Chưa liên kết vật tư dòng N (Tên hàng: …)". Chế độ "Tự động": tạo vật tư mới (D.3) | `SalesVoucherService.cs:1685-1686`; `IVOutputAutoMappingService.cs:253-282` |

Khi bước 3 hoặc 4 khớp, hệ thống **ghi lại** thành một dòng ghép mới (hoặc cập nhật dòng cũ chưa có mã) với người tạo `system`, lần sau khớp ở bước 2 (`SalesVoucherService.cs:2857-2866,2703-2736`).

Ví dụ: hóa đơn có dòng mã `XM01`, tên "Xi măng PCB40". Bảng ghép mã chưa có. Danh mục có vật tư mã `XM01` → khớp ở bước 3, ghi dòng ghép (`XM01`, "Xi măng PCB40") → `XM01`. Nếu danh mục không có mã `XM01` nhưng có tên "xi măng pcb40" → khớp bước 4. Trường hợp biên: dòng ghép có mã `XM01` + tên "Xi măng PCB40" nhưng hóa đơn mới ghi "Xi măng PCB 40" (thêm dấu cách) → khóa (mã,tên) không còn khớp ở bước 2 (so khớp chính xác); sang bước 3 vẫn khớp theo mã `XM01` [ĐÃ XÁC MINH từ ngữ nghĩa regex `^…$`].

Đặc biệt (dòng ghép trỏ tới mã không còn): nếu dòng ghép có mã vật tư nhưng vật tư đó đã bị xóa/khác công ty, hệ thống **không** thử khớp danh mục nữa mà coi là "chưa ghép" (`IVOutputMappingResolver.cs:181-182`; `SalesVoucherService.cs:2888-2896`).

### D.2 Ghép khách hàng — thứ tự ưu tiên

| Ưu tiên | Bước | Cách so khớp | Nguồn |
|---|---|---|---|
| 1 | Quy tắc "dùng chung 1 mã khách hàng" (`CustomerCodeMethod = CommonCode` + `CommonCustomerId`) | Mọi hóa đơn lấy khách chung đó | `SalesVoucherService.cs:2759-2762` |
| 2 | Bảng ghép mã khách hàng | Khớp **MST VÀ tên** hóa đơn với (`objectCodeInInvoice`, `objectNameInInvoice`), không phân biệt hoa thường, **không** cắt khoảng trắng phía hóa đơn; MST trống khớp dòng lưu MST trống; lấy dòng mới nhất | `BE Infrastructure/MongoDb/Repositories/Invoice/IVOutputObjectMappingRepository.cs:200-209`; `IVOutputMappingResolver.cs:196-198,233-235` |
| 3 | Khớp danh mục theo **MST** | MST (đã cắt khoảng trắng) = MST khách hàng trong danh mục, **phân biệt hoa thường** | `BE Infrastructure/MongoDb/Repositories/MasterData/AccountObjectRepository.cs:137-140`; `SalesVoucherService.cs:2618-2622`; `IVOutputMappingResolver.cs:203-207` |
| 4 | Khớp danh mục theo **tên** | Tên = tên đối tượng (không phân biệt hoa thường, cắt khoảng trắng); trong số kết quả ưu tiên loại **Khách hàng**, không có thì lấy kết quả đầu | `AccountObjectRepository.cs:153-157`; `SalesVoucherService.cs:2625-2628` |
| 5 | Không khớp | "Xác nhận": Failed, ghi chú "Chưa liên kết khách hàng (MST: …)". "Tự động": tạo khách hàng mới (D.3) | `SalesVoucherService.cs:1677-1678`; `IVOutputAutoMappingService.cs:135-167` |

Khi khớp ở bước 3/4: tự ghi dòng ghép (người tạo `system`) (`SalesVoucherService.cs:2779-2787`).
Ví dụ: hóa đơn MST `0312345678`, tên "CÔNG TY ABC". Danh mục có KH mã `KH007` MST `0312345678` tên "Cty ABC" → khớp theo MST (bước 3), tên khác cũng không sao. Trường hợp biên: hóa đơn không có MST (khách lẻ) và tên "Nguyễn Văn A" → chỉ khớp theo tên; nếu danh mục có hai người trùng tên thì lấy người loại "Khách hàng" đầu tiên.

### D.3 Tự tạo mã mới (chỉ chế độ "Tự động")

Điều kiện chung: hàm `EnsureMappingsAsync` chạy **trước** khi dựng chứng từ (`SalesVoucherService.cs:1278`).

**Khách hàng** (`IVOutputAutoMappingService.cs:106-176`):
1. Nếu đã có dòng ghép (khóa theo chuỗi gốc) có mã khách → xong, không làm gì.
2. Không có cả tên lẫn MST → lỗi "Hóa đơn không có tên khách hàng và mã số thuế — không thể tự tạo khách hàng".
3. Khớp danh mục: MST → tên (gộp nhiều dấu cách thành 1; ưu tiên loại Khách hàng) (`:179-189`).
4. Không khớp: nếu thiếu tên → lỗi "Hóa đơn không có tên khách hàng (MST … chưa có trong danh mục) — không thể tự tạo khách hàng". Còn lại **tạo khách hàng mới**: mã sinh tự động theo cấu hình mã tự động loại Khách hàng; Tên = tên hóa đơn đã gộp dấu cách; loại Khách hàng; MST; địa chỉ = địa chỉ người mua trên hóa đơn; đang hoạt động; người tạo `system` (`:140-158`).
5. Mỗi lượt xử lý có bộ nhớ đệm theo (MST, tên) viết thường: khách trùng trong cùng chu kỳ chỉ tạo/ghép 1 lần (`:123-126,172-174`).

**Vật tư hàng hóa** (`:220-290`):
1. Có dòng ghép có mã vật tư → xong.
2. Tên hàng trống → lỗi "Dòng N không có tên hàng hóa — không thể tự tạo vật tư hàng hóa".
3. Khớp danh mục: mã hàng (nếu có) → tên đã gộp dấu cách.
4. Không khớp: sinh mã (dải Vật tư hàng hóa); **phân loại Hàng hóa/Dịch vụ** theo D.5; Tên = tên đã gộp dấu cách; ĐVT = ĐVT dòng hóa đơn; đang hoạt động; người tạo `system`; điền tài khoản/kho theo Quy tắc hạch toán (`ApplyRuleAccountsAsync`, `:323-360`): nhóm ngành nghề; với **Dịch vụ**: TK doanh thu và chiết khấu theo TK dịch vụ, không có giá vốn/kho; với **Hàng hóa**: TK doanh thu, giá vốn, kho, chiết khấu và kho ngầm định. Thiếu quy tắc/giá trị thì để trống.
5. Cả hai loại: sinh mã lỗi → "Không sinh được mã khách hàng tự động: …" / "Không sinh được mã vật tư hàng hóa tự động: …" (`:143,258`). Lỗi bất ngờ → "Lỗi khi tự tạo/ghép mã khách hàng, vật tư: …" (`:98`).

Mỗi lần tạo/ghép đều ghi nhật ký "Tự động ghi nhận" với nội dung: "Ghép với khách hàng có sẵn trong danh mục", "Tự tạo khách hàng mới từ hóa đơn", "Ghép với vật tư hàng hóa có sẵn trong danh mục", "Tự tạo vật tư hàng hóa mới từ hóa đơn — {lý do chấm điểm}" (`:132,163,250,278`).

### D.4 Hai chế độ hạch toán và vai trò của job

Chế độ do `IVOutputAccountingModeResolver.Resolve` quyết định: giá trị `OutputInvoiceAccountingMode` lưu ở AdminApi theo từng công ty → danh sách ép Auto trong cấu hình `IVOutputMapping:AutoModeDomains` → mặc định **Confirm** (`BE Services/Invoice/IVOutputAccountingModeResolver.cs:20-34`; enum `Share/Enums/InvoiceEnums.cs:111-118`).

| | Xác nhận (Confirm, mặc định) | Tự động (Auto) |
|---|---|---|
| Khớp bảng ghép mã + danh mục (D.1, D.2) | Có | Có |
| Tạo mã danh mục mới | **Không**; thiếu mã → hóa đơn Failed chờ người dùng | **Có** (D.3) |
| Kiểm tra tài khoản trước khi lập | Không (ghi sổ thất bại vẫn tính Mapped, kế toán ghi sổ tay) | Có: thiếu TK Nợ phải thu/ TK Có doanh thu/ TK thuế GTGT → Failed |
| Ghi sổ | Cố gắng ghi sổ, lỗi không làm hỏng hóa đơn | Ghi sổ ngay; lỗi → Failed (loại PostFailed) |
| Hóa đơn Failed do thiếu mã | Job **không** tự thử lại; người dùng bổ sung mã rồi đặt lại | Thử lại đúng **1 lần** |

Nguồn: `SalesVoucherService.cs:1276-1297,1340-1399`; `IVOutputMappingJob.cs:250-256`; `IVOutputRepository.cs:998-1010`; ghi chú đầu `IVOutputMappingJob.cs:28-30`.

### D.5 Chấm điểm đoán loại Hàng hóa / Dịch vụ (`InventoryItemTypeClassifier`)

Chỉ dùng khi hệ thống **tự tạo vật tư mới**. Công thức: **Điểm = a + b + c + d − e − f + g**; Điểm ≥ ngưỡng (mặc định **2**) → **Dịch vụ**, ngược lại **Hàng hóa** (`BE Services/Invoice/InventoryItemTypeClassifier.cs:19,163-166`).

Trước khi tính: chuẩn hóa tên và ĐVT: viết thường, bỏ dấu (đ→d), ký tự không phải chữ/số thành dấu cách, gộp dấu cách (`:223-236`). Riêng chữ "thuế" được đổi thành chữ khác để không bị nhầm với "thuê" (thuê mướn) (`:98`).

| Ký hiệu | Thành phần | Điểm | Nguồn |
|---|---|---|---|
| a | Từ khóa dịch vụ trong tên (danh sách mặc định: dịch vụ, phí, cước, thuê, cho thuê, tư vấn, bảo hiểm, vận chuyển, vận tải, giao hàng, sửa chữa, bảo trì, bảo dưỡng, thiết kế, lắp đặt, thi công, hoa hồng, đào tạo, kiểm toán, quảng cáo, hosting, bản quyền, gia công, vệ sinh, chi phí, hỗ trợ, cài đặt, tiền điện, tiền nước, tiền thuê… ) | +2 mỗi từ khóa khác nhau, **tối đa +4**. Cụm dài được khớp trước và "ăn" đoạn đã khớp (cho thuê không tính thêm thuê) | `:25-33,107-113`, hàm `MatchKeywords` `:173-191` |
| b | Tên bắt đầu bằng phí/cước/tiền/dịch vụ/chi phí **và** a > 0 | +1 | `:86,115-119` |
| c | ĐVT là ĐVT dịch vụ (tháng, giờ, lần, chuyến, ngày công, ngày, người, suất, kỳ, quý, năm, gói dịch vụ, lượt, vụ, hợp đồng, công) | +1 | `:39-41,123-126` |
| d | "Trọn gói": SL = 1, đơn giá = thành tiền ≠ 0, không có từ khóa hàng hóa hiệu lực, ĐVT không phải ĐVT hàng hóa | +1 | `:147-152` |
| e | Từ khóa hàng hóa (sản phẩm, thiết bị, linh kiện, vật tư, nguyên liệu, hàng hóa, phụ tùng, máy, bộ, thùng, hộp). "máy/bộ/thiết bị" chỉ tính khi là từ **đầu** của tên và tên không có từ khóa dịch vụ mạnh (thuê, cho thuê, sửa chữa, bảo trì, lắp đặt, vận chuyển) | −2 mỗi từ khóa, **tối đa −4** | `:34-36,80-84,129-144` |
| f | ĐVT là ĐVT hàng hóa (cái, chiếc, kg, g, tấn, thùng, hộp, bộ, cuộn, mét, m, m2, m3, lít, chai, lon, túi, bao, đôi, cặp, viên, tờ, quyển, thanh, tấm, cây) | −1 | `:44-48,123-126` |
| g | "Học từ danh mục": tìm vật tư danh mục có tên gần giống nhất (độ giống Jaccard ≥ 0,7 trên các từ ≥ 2 ký tự, cả hai ≥ 2 từ, bỏ tên trùng tuyệt đối): nếu là Dịch vụ +3, là Hàng hóa −3 | ±3 | `:155-161,196-217` |

Ví dụ tính tay:
- "Phí vận chuyển tháng 9", ĐVT trống: a = 2 từ khóa (vận chuyển, phí) → +4; b = +1; điểm 5 ≥ 2 → **Dịch vụ**.
- "Sữa Vinamilk 1L", ĐVT "hộp": a = 0; f = −1; điểm −1 → **Hàng hóa**.
- "Máy in Canon LBP", ĐVT "cái": e = −2 ("máy" là từ đầu), f = −1; điểm −3 → **Hàng hóa**.
- "Cho thuê xe nâng", ĐVT "tháng": a = +2 ("cho thuê"); c = +1; điểm 3 → **Dịch vụ**.
- Biên: "Hỗ trợ kỹ thuật" (ĐVT trống): a = +2; điểm 2 = ngưỡng → **Dịch vụ**. Tên trống → **Hàng hóa** điểm 0 (`:100-101`). Tắt cấu hình `IVOutputMapping:ItemTypeClassification:Enabled=false` → luôn **Hàng hóa** (`:95-96`). Các danh sách và ngưỡng có thể ghi đè trong cấu hình (`:14-71`).
Test kiểm chứng: `accounting-be/KetoanApi.IntegrationTests/Modules/Invoice/InventoryItemTypeClassifierTests.cs:14-30`.

Kết quả và lý do chấm điểm lưu vào nhật ký "Tự động ghi nhận" (dạng "Dịch vụ (điểm 5: từ khóa 'vận chuyển','phí'; …)").

### D.6 Cách đếm hóa đơn bị ảnh hưởng khi xóa

- **Hóa đơn chưa lập chứng từ** (reset được) = hóa đơn không bị xóa, cùng công ty, có khóa trùng và `VoucherId` rỗng. **Hóa đơn đã lập chứng từ** (bị khóa) = cùng điều kiện nhưng có `VoucherId` (`IVOutputRepository.cs:1385-1395`).
- Khóa trùng với dòng ghép bị xóa: VTHH → có ít nhất một dòng chi tiết cùng mã (nếu mã không trống) và cùng tên (nếu tên không trống); so chính xác, không phân biệt hoa thường, cắt khoảng trắng. Khách hàng → MST (hoặc trống) và tên (`IVOutputRepository.cs:1347-1383`).
- Ví dụ: xóa dòng ghép (`XM01`, "Xi măng PCB40"); có 5 hóa đơn chứa dòng đó, 2 đã có chứng từ → xem trước báo 3 hóa đơn "sẽ được ghi nhận lại", 2 "giữ nguyên".
- Điều kiện xóa mã tự tạo: `CreatedBy = "system"` **và** không còn dòng ghép khác (ngoài các dòng đang xóa) trỏ tới **và** `FkService` không tìm thấy tham chiếu (chứng từ…) (`IVOutputMappingCleanupService.cs:258-287`). Trường hợp biên: mã tự tạo nhưng đã xuất hiện trên một chứng từ → được **giữ lại**, kèm lý do.
- Giới hạn: tối đa **200** dòng ghép mỗi lần xem trước/xóa (`IVOutputMappingCleanupService.cs:25,210-217`).

### D.7 Khi nào job chạy (tóm tắt)

| Điều kiện | Giá trị | Nguồn |
|---|---|---|
| Bật/tắt | `IVOutputMapping:Enabled`, mặc định bật; tắt thì job vẫn sống nhưng nghỉ | `IVOutputMappingJob.cs:82,121-126` |
| Chu kỳ | `IntervalSeconds`, mặc định **300 giây**, tối thiểu 10 | `:83,93` |
| Độ trễ khởi động | 5 giây | `:105` |
| Số hóa đơn mỗi chu kỳ/công ty | `BatchSize` (mặc định 1000 nhưng bị **chặn ở 500**) | `:84,94` |
| Nghỉ giữa 2 hóa đơn | 200 ms | `:41,298` |
| Công ty nào | Các công ty trong sổ đăng ký `accounting_domain_registry` loại IVOutput; registry rỗng thì bỏ qua chu kỳ | `:172-180` |
| Chỉ công ty đã bật | `AllowAutoPostingOutputInvoice = true` **và** có `AutoPostingOutputInvoiceFromDate`; hóa đơn có ngày ≥ đầu ngày mốc | `:209-226,240-245` |
| Dev có thể ép bật | `IVOutputMapping:ForceAutoPostingDomains` (+ `ForceAutoPostingFromDate`) | `:196-206` |
| Chạy đa máy | Giữ chỗ nguyên tử NotMapped → Processing | `IVOutputRepository.cs:911-964` |
| Bị tạm dừng | Cờ `IsPaused()` | `IVOutputMappingJob.cs:112` |
| Đăng ký | Dịch vụ nền được thêm khi khởi động | `BE Extensions/ServiceRegistrationExtensions.cs:1144-1149` |

Job còn chạy bước "backfill": hóa đơn đã có chứng từ nhưng trạng thái trống/cũ → chuyển Mapped (`IVOutputMappingJob.cs:229`). Ngoài job, **ghép mã cũng xảy ra tức thì** khi người dùng mở "chứng từ bán hàng mặc định từ hóa đơn" hoặc bấm tạo chứng từ hàng loạt (`SalesVoucherService.cs:1119-1122,1525`).

---

## E. Trường hợp đặc biệt và thông báo lỗi

| # | Tình huống | Hành vi | Thông báo nguyên văn | Nguồn |
|---|---|---|---|---|
| E1 | Sửa/xóa dòng không còn tồn tại (người khác xóa trước) | Trả lỗi không tìm thấy | "Không tìm thấy liên kết mã VTHH" / "Không tìm thấy liên kết mã khách hàng" | `BE Share/Resources/MessageResources/MessageResources.Supplement.cs:78,84`; `IVOutputMappingService.cs:62-63,93-94` |
| E2 | Xóa không chọn dòng nào | Chặn | "Chưa chọn liên kết nào để xóa." | `MessageResources.Supplement.cs:80`; `IVOutputMappingCleanupService.cs:212-213` |
| E3 | Xóa quá 200 dòng | Chặn | "Mỗi lần chỉ được xóa tối đa 200 liên kết." | `MessageResources.Supplement.cs:81`; `...CleanupService.cs:214-215` |
| E4 | Lỗi bất ngờ khi xem trước/xóa | Chặn | "Không xem trước/xóa hàng loạt được các liên kết." | `MessageResources.Supplement.cs:79`; `...CleanupService.cs:101-105,162-166` |
| E5 | Tạo thủ công (API) thiếu tên | Lỗi dữ liệu | "Tên vật tư trong hóa đơn không được để trống"; "Mã khách hàng trong hóa đơn không được để trống"; "Tên khách hàng trong hóa đơn không được để trống" | `BE Validators/Invoice/IVOutputMappingRequestValidator.cs:11-12,30-34` |
| E6 | Hai người cùng sửa một dòng | Không có khóa phiên bản; người lưu sau ghi đè | — | `IVOutputMappingService.cs:90-114` [SUY RA] |
| E7 | Xóa dòng ghép nhưng đang có hóa đơn đã lập chứng từ | Hóa đơn/chứng từ giữ nguyên, không reset | Khung vàng cảnh báo (B.5) | `...CleanupService.cs:126-127` |
| E8 | Hóa đơn bị thay thế/hủy/điều chỉnh | Job không lập chứng từ, đặt Mapped + ghi chú: "Hóa đơn bị thay thế/hủy nhưng đã có chứng từ {số} ghi sổ, giữ nguyên (cần xử lý thủ công)" hoặc "Hóa đơn bị điều chỉnh, giữ nguyên chứng từ gốc" | | `SalesVoucherService.cs:1630-1667` |
| E9 | Dữ liệu cũ: dòng ghép có mã hàng trống/null | Vẫn dùng được; khớp theo tên | | `IVOutputItemMappingService.cs:77-79`; `IVOutputItemMappingRepository.cs:116-122` |
| E10 | Dữ liệu cũ: dòng ghép trỏ tới vật tư đã xóa | Hiển thị cột kết quả trống; khi lập chứng từ coi như chưa ghép | | `IVOutputMappingService.cs:136-155` (mã/tên lấy `null`) |
| E11 | Chế độ Tự động, lập chứng từ lỗi | Hóa đơn Failed kèm ghi chú: "Hóa đơn không có dòng chi tiết"; "Chưa có quy tắc hạch toán áp dụng cho hóa đơn (mẫu số …) — thiếu …" hoặc "Quy tắc hạch toán thiếu …"; "Đã lập chứng từ {số} nhưng ghi sổ thất bại: …" | | `SalesVoucherService.cs:1275-1276,1209-1217,1301-1316,1380` |
| E12 | Lỗi bất ngờ khi job xử lý 1 hóa đơn | Failed, ghi chú "Lỗi hệ thống khi lập chứng từ: {lỗi}", job tiếp tục | | `IVOutputMappingJob.cs:301-318` |

---

## F. Liên kết với màn/module khác

| Tạo/đổi gì (ở đây) | Ai dùng lại | Nguồn |
|---|---|---|
| Dòng ghép VTHH/khách hàng (do hệ thống hoặc do người dùng khi lập/sửa chứng từ) | Lập chứng từ bán hàng từ hóa đơn đầu ra (mở "mặc định từ hóa đơn", tạo hàng loạt, job nền) tra bảng này để điền khách hàng, vật tư | `SalesVoucherService.cs:1119-1122,2766,2846` |
| Chứng từ bán hàng khi tạo/sửa có ghi lại cặp (mã, tên trên hóa đơn → mã danh mục) | Bảng ghép mã: thêm dòng mới, người tạo là người lập chứng từ (không phải `system`); nếu cặp đã có thì cập nhật mã danh mục | `SalesVoucherService.cs:184,194,378,388,2483-2603` |
| Xóa dòng ghép | Hóa đơn đầu ra (màn "Hóa đơn đầu ra", tab tự động xử lý): hóa đơn chưa lập chứng từ quay về "chưa ghi nhận"; nhật ký "Tự động ghi nhận" ẩn bớt dòng | `IVOutputMappingCleanupService.cs:134-142` |
| Vật tư/khách hàng "Tự động tạo" | Danh mục Vật tư hàng hóa / Khách hàng (xuất hiện như mã bình thường, `CreatedBy = system`); xóa ở đây có thể xóa khỏi danh mục | `IVOutputAutoMappingService.cs:145-158,261-271`; `...CleanupService.cs:171-206` |
| Quy tắc hạch toán (màn "Quy tắc hạch toán" đầu ra) | Quyết định dùng chung một mã (bỏ qua bảng ghép), và điền tài khoản/kho/nhóm ngành cho vật tư tự tạo | `IVOutputAutoMappingService.cs:67-73,323-360` |
| Cấu hình kế toán AdminApi (cờ hạch toán tự động, ngày mốc, chế độ) | Quyết định job có chạy và chế độ nào | `IVOutputMappingJob.cs:182-226`; `IVOutputAccountingModeResolver.cs` |
| Hộp thoại "Xác nhận mã mới" (màn Hóa đơn đầu ra) | Dùng lại `BangGhepMaApiService.bulkDelete` để xóa dòng ghép (chia lô) | `accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/dialogs/XacNhanMaMoiVTHHDialog.tsx:19,200` |
| Chứng từ bán hàng (nhập hàng loạt VTHH/khách) gọi trực tiếp API `item-mappings`, `object-mappings` | Bảng ghép mã | `accounting-fe/features/nghiep-vu/ban-hang/chung-tu-ban-hang/utils/bulkVTHH.adapter.ts:12`, `hooks/useBulkKH.ts:313` |
| Danh sách chọn mã mới trong hộp thoại sửa | Danh mục Vật tư hàng hóa / Khách hàng (đọc có cache) | `FE dialogs/SuaKetQuaGhepMaDialog.tsx:239`, `SuaKetQuaGhepMaKhachHangDialog.tsx:52` |

---

## G. Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| Ghép mã (mapping) | Gắn tên/mã trên hóa đơn với mã trong danh mục kế toán |
| Bảng ghép mã | Hai bảng dữ liệu `IVOutputItemMapping` (VTHH) và `IVOutputObjectMapping` (khách hàng) |
| VTHH | Vật tư hàng hóa (gồm hàng hóa và dịch vụ trong danh mục) |
| MST | Mã số thuế; trong bảng ghép khách hàng nó nằm ở trường "mã khách hàng trong hóa đơn" |
| Danh mục | Danh mục Vật tư hàng hóa hoặc Khách hàng do công ty quản lý |
| Tự động tạo / `system` | Mã hoặc dòng ghép do hệ thống sinh, người tạo ghi `system` |
| NotMapped / Processing / Mapped / Failed | Trạng thái xử lý hóa đơn của job: chưa ghi nhận / đang xử lý / đã xong / thất bại (`Share/Enums/InvoiceEnums.cs:92-104`) |
| Chế độ Xác nhận / Tự động | Hai cách hạch toán hóa đơn đầu ra (D.4) |
| Quy tắc hạch toán | Cấu hình tài khoản/mã dùng chung cho hóa đơn đầu ra, chọn theo mẫu số hóa đơn |
| Dùng chung 1 mã (CommonCode) | Quy tắc nói mọi hóa đơn dùng 1 khách hàng/vật tư cố định, bỏ qua bảng ghép |
| Nhật ký Tự động ghi nhận | Danh sách mã đã tạo/ghép tự động để kiểm soát (ở màn Hóa đơn đầu ra) |
| Domain | Một công ty/đơn vị dữ liệu độc lập; mọi truy vấn lọc theo domain |

---

## H. Điểm lệch, chưa làm, câu hỏi mở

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

## Danh sách file đã đọc

**FE** (`accounting-fe/features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/bang-ghep-ma/`): `pages/BangGhepMaPage.tsx`, `hooks/useBangGhepMa.page.list.ts`, `services/BangGhepMaApiService.ts`, `components/comBangGhepMa.page.VTHHTab.tsx`, `components/comBangGhepMa.page.KhachHangTab.tsx`, `dialogs/SuaKetQuaGhepMaDialog.tsx`, `dialogs/SuaKetQuaGhepMaKhachHangDialog.tsx` (đọc phần khác biệt), `dialogs/XoaGhepMaDialog.tsx`, `types/BangGhepMa.types.api.ts`, `types/BangGhepMa.types.ui.ts`. Ngoài thư mục: `layout/NavMenuKetoan.tsx` (dòng 274-282), `routes/routeConfig.tsx` (936, 1664), `shared/hooks/useRowActions.ts`, `shared/hooks/usePeriodFilter.ts` (một phần), `hoa-don-dau-ra/dialogs/XacNhanMaMoiVTHHDialog.tsx` (chỉ dòng gọi API), `ban-hang/chung-tu-ban-hang/{utils/bulkVTHH.adapter.ts,hooks/useBulkKH.ts}` (chỉ dòng gọi API).

**BE** (`accounting-be/KetoanApi/`): `Background/IVOutputMappingJob.cs`, `Controllers/Business/Invoice/IVOutputItemMappingController.cs`, `IVOutputObjectMappingController.cs` (cấu trúc giống nhau), `Services/Invoice/IVOutputMappingService.cs`, `IVOutputMappingResolver.cs`, `IVOutputAutoMappingService.cs`, `IVOutputMappingCleanupService.cs`, `InventoryItemTypeClassifier.cs`, `IVOutputAccountingModeResolver.cs`, `Services/Sales/SalesVoucherService.cs` (các đoạn 1232-1399, 1630-1703, 2470-2735, 2740-2920), `Infrastructure/MongoDb/Documents/Invoice/IVOutput{Item,Object}MappingDocument.cs`, `Repositories/Invoice/IVOutputItemMappingRepository.cs`, `IVOutputObjectMappingRepository.cs` (phần FindBy/BuildFilter), `IVOutputRepository.cs` (các hàm GetNotMapped, Claim, UpdateMappingResult, GetRetryableFailed, CountByMappingKeys, ResetByMappingKeys, BuildMappingKeysFilter), `AccountObjectRepository.cs` (GetByTaxCode, FindByName), `Validators/Invoice/IVOutputMappingRequestValidator.cs`, `DTOs/Request/Invoice/IVOutputMappingRequests.cs`, `Share/Enums/InvoiceEnums.cs`, `Share/Resources/MessageResources/MessageResources.Supplement.cs`, `Extensions/ServiceRegistrationExtensions.cs` (1144-1149), `appsettings*.json` (khối IVOutputMapping), test `KetoanApi.IntegrationTests/Modules/Invoice/InventoryItemTypeClassifierTests.cs`, tài liệu `Docs/Nâng-cấp/20261013-nc_toi-uu-resolver-mapping-hddr.md` (đầu file).

## Phần chưa đọc / chưa xác minh

- `DTOs/Response/Invoice/IVOutputMappingResponses.cs` và `IVOutputVoucherMappingResponses.cs` (chỉ lướt tên lớp); `IInventoryItemRepository.GetByCodeAsync/FindByNameAsync` (cách so khớp suy từ chú thích trong Resolver); `FkService.CheckExistenceAsync` (nội dung kiểm tra tham chiếu); `HandleInvalidatedInvoiceAsync` đọc đoạn kết quả, không đọc toàn bộ.
- Middleware phân quyền/`DomainId`, AdminApi (cờ hạch toán tự động, chế độ), `AutoCodeGeneratorService` (cấu hình dải mã), `Docs/` còn lại và thư mục `accounting-fe/e2e` (không thấy file e2e riêng cho Bảng ghép mã khi tìm theo tên "ghep").
- Chưa chạy ứng dụng/DB, mọi mục [SUY RA] chưa kiểm chứng bằng chạy thật.
