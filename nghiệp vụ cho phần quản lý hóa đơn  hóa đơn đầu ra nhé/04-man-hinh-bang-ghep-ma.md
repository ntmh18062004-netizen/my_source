# Màn hình: Bảng ghép mã

> File này trả lời: từng màn hình/chức năng của phần "Bảng ghép mã" để làm gì, ai dùng, thao tác ra sao, có quy tắc và lỗi gì, đã làm thật hay chưa.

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
