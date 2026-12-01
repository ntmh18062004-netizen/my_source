# Danh mục và dữ liệu gốc: mô tả từng màn hình

**File này trả lời câu hỏi:** mỗi màn hình trong nhóm "Danh mục" của phần mềm KHO dùng để làm gì, ai dùng, bấm gì, ô nào bắt buộc, bị chặn khi nào và nối với màn nào.
Nhóm gồm 9 màn: Cơ cấu tổ chức, Nhân viên, Khách hàng, Nhà cung cấp, Đơn vị tính, Nhóm vật tư hàng hóa, Vật tư hàng hóa, Kho, Phương tiện vận chuyển. Có thêm hai phần dùng chung (Bộ lọc cột, Thiết lập bảng dữ liệu) và một bộ hàng mẫu (Seed hàng hóa).
Phiên bản đối chiếu: nhánh `feature/20261104_longhh_bao-cao`, BE commit `7415193`, FE commit `869846a`, ngày 09/11/2026 (theo yêu cầu giao việc, người viết không chạy git để kiểm lại).

Quy ước nhãn: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[THEO TÀI LIỆU]` = chỉ có trong Docs, chưa đối chiếu code giao diện từng dòng; `[SUY RA]` = suy từ code; `[CHƯA XÁC MINH]` = đã tìm mà chưa thấy. Đường dẫn code tính từ `kho-backend/` hoặc `kho-portal/`.

---

## 0. Phần dùng chung cho mọi màn danh mục (đọc một lần)

### 0.1 Vào màn bằng đâu
Menu bên trái, nhóm **Danh mục** (`kho-portal/layout/navConfig.ts:84-97`) chia ba mục nhỏ:

| Mục nhỏ | Màn |
|---|---|
| Vật tư hàng hóa | Vật tư, hàng hóa · Nhóm vật tư, hàng hóa · Đơn vị tính · Kho |
| Đối tượng | Khách hàng · Nhà cung cấp · Nhân viên |
| Khác | Cơ cấu tổ chức · Phương tiện vận chuyển |

Hai màn có **lối vào thứ hai** cùng mở một trang: **Quản lý kho → Danh mục kho** (`navConfig.ts:48`, `routes/routeConfig.tsx:58`) mở màn Kho; **Giao hàng → Phương tiện vận chuyển** (`navConfig.ts:71`, `routeConfig.tsx:71`) mở màn Phương tiện vận chuyển. [ĐÃ XÁC MINH]

### 0.2 Hai loại danh mục
- **Danh mục lấy từ BaseIndex** (BaseIndex là hệ thống nguồn của công ty, giữ dữ liệu gốc dùng chung): Cơ cấu tổ chức, Nhân viên. Màn chỉ **xem**, bấm nút **Đồng bộ với BaseIndex** để kéo dữ liệu về.
- **Danh mục vừa tự tạo vừa đồng bộ** (cột **Nguồn dữ liệu**: Tự tạo / Đồng bộ BaseIndex): Khách hàng, Nhà cung cấp, Đơn vị tính, Kho.
- **Danh mục chỉ tự tạo**: Nhóm vật tư hàng hóa, Vật tư hàng hóa, Phương tiện vận chuyển.
`[ĐÃ XÁC MINH]` qua các controller: Nhân viên chỉ có `query` và `sync` (`Controllers/Business/EmployeesController.cs:25,30`), Cơ cấu tổ chức chỉ có xem, sửa mã số thuế, sync (`OrgUnitsController.cs:25-40`), Kho có `sync` (`WarehousesController.cs:64`), Nhóm vật tư không có sync (`ItemGroupsController.cs:25-60`).

### 0.3 Thanh công cụ và thao tác dòng chung (các màn có thêm/sửa/xóa)
`[THEO TÀI LIỆU]` (Don-vi-tinh.md mục 2, Nha-cung-cap.md mục 2, Phuong-tien-van-chuyen.md mục 2); các thông báo và hộp thoại dưới đây `[ĐÃ XÁC MINH]` ở FE.

| Thành phần | Cách hoạt động |
|---|---|
| Ô **Tìm kiếm** | Gõ xong chờ khoảng 1 giây mới lọc. Không phân biệt hoa thường và dấu tiếng Việt. Lọc ở máy chủ. |
| Nút **Làm mới** | Tải lại danh sách từ máy chủ. |
| Nút **Xuất Excel** | Chỉ là nút. Bấm hiện thông báo "Chức năng xuất Excel đang được phát triển" (`features/don-vi-tinh/pages/DonViTinhPage.tsx:331`, `features/kho/pages/KhoPage.tsx:295`, `features/nhan-vien/pages/NhanVienPage.tsx:161`). Màn Cơ cấu tổ chức ghi "Chức năng xuất file đang được phát triển" (`features/co-cau-to-chuc/pages/CoCauToChucPage.tsx:128`). |
| Phân trang | Số dòng/trang chỉ nhận **10, 20, 30, 50, 100** (mặc định 20). Gửi số khác bị báo `Số dòng/trang không hợp lệ (chỉ nhận 10, 20, 30, 50, 100)` (`Share/Resources/MessageResources/MessageResources.Kho.cs:21,36,83`). |
| Rê chuột vào dòng | Hiện nút **Sửa**, **Sao chép**, menu **…** gồm **Ngừng sử dụng** hoặc **Sử dụng** (Kho dùng chữ **Ngừng hoạt động** / **Hoạt động**) và **Xóa** (chữ đỏ). |
| Tích chọn nhiều dòng | Thanh công cụ đổi thành "Đã chọn N", **Bỏ chọn** và các nút hàng loạt. Mỗi lần chọn từ 1 đến 100 dòng, quá thì báo "Yêu cầu … hàng loạt không hợp lệ (chọn từ 1 đến 100 …)". |
| Hộp xóa | Tiêu đề **Xác nhận xóa**, nút **Hủy** và **Xóa** đỏ (`shared/components/common/ConfirmDialogs.tsx:7-30`). |
| Đóng form đang sửa dở | Hộp **Thoát và không lưu?** (`ConfirmDialogs.tsx:32-38`). |
| Nút form | **Hủy**, **Lưu và Thêm** (lưu rồi mở form Thêm trống), **Lưu**. |
| Xóa | Là **xóa mềm** (đánh dấu đã xóa, dữ liệu vẫn còn). Mã của bản ghi đã xóa dùng lại được. |

**Hàng loạt làm thế nào:** hệ thống kiểm tra **từng dòng**, báo dòng nào không đủ điều kiện kèm lý do, rồi chỉ làm các dòng đủ điều kiện. Dòng đã ở đúng trạng thái đích (ví dụ bấm "Sử dụng" với dòng đang dùng) thì **bỏ qua, không tính là lỗi**. `[THEO TÀI LIỆU]` (Don-vi-tinh.md mục 5 câu 4; Phuong-tien-van-chuyen.md mục 2.4); có chế độ kiểm tra trước (`dryRun`) ở API xe `[THEO TÀI LIỆU]`.

### 0.4 Quyền
- Máy chủ có gắn mã quyền cho từng danh mục (ví dụ `danh-muc-don-vi-tinh`) nhưng **chưa kiểm tra gì, ai đăng nhập cũng qua**: `Middlewares/KhoPermissionAttribute.cs:13,25` (có dòng `TODO`). [ĐÃ XÁC MINH]
- Giao diện: hook `useKhoPermission` luôn trả `canView/canEdit/canSync = true` (`shared/hooks/useKhoPermission.ts`). [ĐÃ XÁC MINH]
- **Chỉ có một lớp quyền thật:** quyền vào từng trang theo `pageId` trong menu lấy từ hệ thống đăng nhập chung (SSO). Người không có quyền trang thì **không thấy menu và không vào được route** (`layout/KhoPortal.tsx:46-51`; chủ sở hữu `isOwner` luôn vào được). [ĐÃ XÁC MINH]

---

## 1. Cơ cấu tổ chức

**1. Mục đích.** Hiện cây công ty, chi nhánh, phòng ban, cửa hàng của doanh nghiệp. Là nguồn để chọn "Chi nhánh" khi tạo Kho và để hiện "Đơn vị công tác" của nhân viên.

**2. Ai dùng, khi nào.** Người quản trị dữ liệu của công ty, **việc đầu tiên** khi cài phần mềm (xem file luồng). Về sau bấm lại khi tổ chức thay đổi ở BaseIndex.

**3. Thao tác từng bước** (Danh mục → Khác → Cơ cấu tổ chức):
1. Bấm **Đồng bộ với BaseIndex** (`CoCauToChucPage.tsx:145`). Hệ thống lấy cây về và báo "Đồng bộ thành công: thêm N, cập nhật N, ngừng N" (`CoCauToChucPage.tsx:77`).
2. Xem bảng cây (mở sẵn toàn bộ). Cột: **Mã đơn vị**, **Tên đơn vị**, **Địa chỉ**, **Cấp tổ chức**, **Trạng thái**. Ô **Tìm kiếm** theo mã và tên.
3. Rê chuột vào dòng, bấm **Sửa** để mở hộp **Chi tiết cơ cấu tổ chức**. Chỉ ô **Mã số thuế** sửa được; bấm **Lưu** hoặc **Hủy**.
4. Chưa có dữ liệu thì bảng nhắc: Bấm "Đồng bộ với BaseIndex" để lấy dữ liệu (`CoCauToChucPage.tsx:177`).

**4. Trường dữ liệu quan trọng.**

| Trường | Bắt buộc / tự điền | Ghi chú |
|---|---|---|
| Mã đơn vị, Tên đơn vị, Thuộc đơn vị, Cấp tổ chức | Tự điền từ BaseIndex, chỉ đọc | Công ty gốc không có mã (để trống) |
| Mã số thuế | Không bắt buộc, **sửa được** | 10 chữ số hoặc `XXXXXXXXXX-XXX`, được để trống |
| Địa chỉ, Số đăng ký kinh doanh, Ngày cấp, Nơi cấp | Chỉ đọc; để trống khi nguồn chưa có | |
| Trạng thái | Tự điền | `1` = Đang hoạt động, `0` = Ngừng hoạt động, giá trị khác hiện nguyên số |

**5. Trạng thái, quy tắc, điều kiện chặn.**
- Mã số thuế sai định dạng: `Mã số thuế không hợp lệ (10 chữ số hoặc dạng XXXXXXXXXX-XXX)` (`KHO_ORG_UNIT_TAX_CODE_INVALID`). Quy tắc `^\d{10}(-\d{3})?$` ở `Validators/OrgUnits/TaxCodeRules.cs:9,24-28`. [ĐÃ XÁC MINH]
- Xóa mã số thuế đang có: giao diện hỏi xác nhận trước khi lưu `[THEO TÀI LIỆU]`.
- Hai người cùng bấm Đồng bộ: người sau nhận `Đang đồng bộ cơ cấu tổ chức, vui lòng thử lại sau` (`OrgUnitService.cs:85`). Khóa này nằm trong bộ nhớ của một máy chủ (`OrgUnitService.cs:34`), nên nếu chạy nhiều máy chủ thì không chặn chéo được `[SUY RA]`.
- BaseIndex lỗi hoặc token hết hạn: `Không lấy được dữ liệu cơ cấu tổ chức từ BaseIndex`, **giữ nguyên dữ liệu cũ** (`OrgUnitService.cs:89`).
- Nút không còn ở BaseIndex **không bị xóa**, chỉ đánh dấu ngừng (`OrgUnitSyncPlanner.cs:119-121`), hiển thị là Ngừng hoạt động (`OrgUnitService.cs:166`). [ĐÃ XÁC MINH]
- Không có chức năng thêm hay xóa nút; không tìm thấy nút: `Không tìm thấy đơn vị trong cơ cấu tổ chức`.

**6. Công thức.** Không có số tính toán. Cấp tổ chức: nhãn theo loại nút (Công ty / Chi nhánh / Phòng ban / Cửa hàng), **không dùng** trường `level` của BaseIndex vì không nhất quán; độ sâu tự tính từ cấu trúc cây. `[THEO TÀI LIỆU]` (Co-cau-to-chuc.md mục 4.1).

**7. Các trường hợp.**
- Phổ biến: đồng bộ lần đầu thêm toàn bộ cây; lần sau chỉ cập nhật khác biệt, **không ghi đè** mã số thuế đã sửa ở kho.
- Nút mồ côi (không có cha) hiện ở cấp trên cùng `[THEO TÀI LIỆU]`.
- Lỗi thường gặp: chưa đồng bộ nên bảng trống, và màn Kho không có gì để chọn ở ô Chi nhánh.

**8. Liên kết.** Kho lấy chi nhánh từ đây (bắt buộc). Nhân viên tra tên "Đơn vị công tác" từ đây. Phiếu nhập/xuất dùng chi nhánh của kho (nhóm nghiệp vụ khác).

**Tình trạng triển khai**: chạy thật ở BE và FE; **chưa chạy thử đầu cuối với BaseIndex thật** (Co-cau-to-chuc.md, `Nâng-cấp/20261109-nc_danh-muc-be.md` mục 5). Nút Xuất file chưa làm.

---

## 2. Nhân viên

**1. Mục đích.** Danh sách nhân viên lấy từ BaseIndex, để chọn "Người phụ trách" của phương tiện và các người liên quan trong chứng từ. Màn chỉ xem.

**2. Ai dùng, khi nào.** Quản trị dữ liệu bấm đồng bộ sau khi đã có Cơ cấu tổ chức; mọi người dùng xem để tra cứu.

**3. Thao tác** (Danh mục → Đối tượng → Nhân viên):
1. Bấm **Đồng bộ với BaseIndex** (`NhanVienPage.tsx:186`): báo "Đồng bộ thành công: thêm N, cập nhật N, ngừng N".
2. Dùng ô **Tìm kiếm** (mã, tên, điện thoại, email), ô **Trạng thái** (**Tất cả** / **Đã nghỉ việc** / **Đang làm việc**).
3. Bấm biểu tượng phễu ở tiêu đề cột để lọc theo cột (xem mục 10.1).
4. Bấm biểu tượng bánh răng để mở **Thiết lập bảng dữ liệu** (mục 10.2).
Các dòng **không có nút thao tác**.

**4. Cột** (9 cột, `[THEO TÀI LIỆU]` Nhan-vien.md mục 3.2): **Mã nhân viên**, **Tên nhân viên**, **Đơn vị công tác**, **Vị trí công việc**, **Trạng thái lao động**, **Chức danh**, **Điện thoại di động**, **Email cá nhân**, **Địa chỉ**. Ô trống hiện `-`. **Vị trí công việc** và **Chức danh** luôn trống vì BaseIndex chưa có nguồn.

**5. Trạng thái, quy tắc.**
- Nhãn trạng thái (`features/nhan-vien/constants/employee.constants.ts:49-57`): `1` = **Đang làm việc**; `0` = **Đã nghỉ việc**; nhân viên biến mất ở BaseIndex = **Không còn ở nguồn**; giá trị khác hiện nguyên số. Không suy trạng thái từ ngày nghỉ việc. [ĐÃ XÁC MINH]
- Nhân viên "Không còn ở nguồn" chỉ hiện khi để trạng thái **Tất cả**.
- Đồng bộ đọc **ba lượt** (không kèm trạng thái, trạng thái 1, trạng thái 0), gộp theo mã nguồn, lấy đủ mọi trang, đối chiếu tổng. Thiếu hoặc lỗi giữa chừng thì `Không lấy đủ dữ liệu nhân viên từ BaseIndex, dữ liệu cũ được giữ nguyên` và **không ghi gì**. Trần 1000 trang mỗi lượt (`Services/Employees/EmployeeSync.cs:21,56-73`). [ĐÃ XÁC MINH]
- Đang đồng bộ: `Đang đồng bộ nhân viên, vui lòng thử lại sau`.
- Bộ lọc/từ khóa sai: `Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ`.
- **Dữ liệu nhạy cảm không được sao chép về kho:** số CCCD, tài khoản ngân hàng, mã số thuế cá nhân, mã BHXH. `[ĐÃ XÁC MINH]`: bản ghi nhân viên lưu trong kho chỉ có mã nguồn, mã, họ tên, điện thoại, email, địa chỉ, đơn vị công tác, cấp bậc, nhóm lao động, trạng thái, ngày bắt đầu/kết thúc, tài khoản liên kết, cờ nguồn; **không có** trường CCCD, ngân hàng, mã số thuế cá nhân, BHXH (`Infrastructure/MongoDb/Documents/EmployeeDocument.cs:10-62`).

**6. Công thức.** Không có. Thứ tự mặc định: theo **thời điểm tạo ở BaseIndex** (suy từ mã nguồn), tăng dần; không theo mã nhân viên.

**7. Các trường hợp.** Phổ biến: đồng bộ vài trăm nhân viên, xem và lọc. Ngoại lệ: nhân viên không có đơn vị công tác thì cột hiện `-`. Lỗi thường gặp: bảng trống vì chưa đồng bộ; Cơ cấu tổ chức chưa đồng bộ nên cột Đơn vị công tác trống.

**8. Liên kết.** Phương tiện vận chuyển chọn Người phụ trách từ nhân viên **đang làm việc**. Phiếu nhập/xuất/điều chuyển/kiểm kê/giao hàng chọn nhân viên làm người liên quan.

**Tình trạng triển khai**: chạy thật; chưa chạy thử với BaseIndex thật. Xuất Excel chưa làm (nút báo đang phát triển). Thiếu 2 cột có nguồn (Vị trí công việc, Chức danh).

---

## 3. Khách hàng

**1. Mục đích.** Danh sách khách mua hàng, dùng làm "đối tượng" trên phiếu xuất kho bán hàng và các chứng từ khác.

**2. Ai dùng, khi nào.** Nhân viên kho/bán hàng thêm khách mới; quản trị bấm đồng bộ khách từ BaseIndex.

**3. Thao tác** (Danh mục → Đối tượng → Khách hàng):
1. **Thêm**: chọn **Tổ chức** (mặc định) hoặc **Cá nhân**; nhập **Mã khách hàng** (đã điền sẵn mã kế tiếp), **Tên khách hàng**; điền khối **Vị trí địa lý** (Tỉnh/Thành phố, Xã/Phường, Số nhà, tên đường) thì ô **Địa chỉ** tự ghép; điền **Địa chỉ giao hàng**, thông tin liên hệ; **Lưu**.
2. **Sao chép**, **Sửa**, **Ngừng sử dụng / Sử dụng**, **Xóa** trên dòng. Tích nhiều dòng thì chỉ có nút **Xóa**.
3. Bấm **Đồng bộ với BaseIndex** (`features/party/components/PartySyncButton.tsx:66`).
4. Nút **Nhập từ Excel** chỉ là nút (`features/party/components/PartyListPage.tsx:323`).

**4. Trường quan trọng.**

| Trường | Bắt buộc? | Ghi chú |
|---|---|---|
| Mã khách hàng | Có | Tự điền `KH` + 5 chữ số, ví dụ `KH00001`; sửa được; tối đa 50 ký tự; không trùng |
| Tên khách hàng | Có | Cá nhân: Xưng hô + Họ và tên; tối đa 200 ký tự |
| Mã số thuế | Không | Sai định dạng chỉ **cảnh báo** viền cam |
| Điện thoại, Email, Người liên hệ, Đại diện theo pháp luật, Kênh liên hệ (Facebook, Skype, Zalo), Tên kênh | Không | Điện thoại chỉ gồm số và `+ - . ( )`, tối đa 20 ký tự; Email đúng dạng |
| Địa chỉ giao hàng, Số nhà tên đường, Tỉnh/Thành phố, Xã/Phường | Không | Tỉnh, Xã hiện là **ô nhập chữ** (chưa có danh mục hành chính) |
| Nguồn dữ liệu | Tự điền | Tự tạo / Đồng bộ BaseIndex; cột mặc định ẩn |

`[ĐÃ XÁC MINH]` các giới hạn: `Services/Parties/PartyRules.cs:16-35,58-76`; mã tự sinh `PartyRules.cs:168-182`, tiền tố `KH` ở `PartyKind.cs:89`.

**5. Trạng thái, quy tắc, chặn.**
- Trạng thái: **Đang sử dụng** / **Ngừng sử dụng**. Bản ghi đồng bộ có thể có trạng thái nguồn lạ (hiện thẻ vàng nguyên số, không đổi trạng thái được).
- Thiếu mã: `Mã khách hàng không được để trống`; thiếu tên: `Tên khách hàng không được để trống`; trùng mã (không phân biệt hoa thường, dấu): `Mã khách hàng đã tồn tại`; sai dữ liệu: `Thông tin khách hàng không hợp lệ`.
- Khách hàng đã có chứng từ: `Không thể xóa vì khách hàng đã phát sinh nghiệp vụ` (`Services/Parties/PartyUsageGuard.cs:74-76`).
- Khách hàng **đồng bộ**: không xóa được khi còn ở nguồn (`Không thể xóa khách hàng đồng bộ từ BaseIndex (chỉ có thể ngừng sử dụng)`), không đổi loại (`Không thể đổi loại (tổ chức / cá nhân) của khách hàng này`), các trường thuộc nguồn chỉ đọc; vẫn sửa được Địa chỉ giao hàng, Tỉnh, Xã, Số nhà, Xưng hô, Đại diện, Kênh liên hệ. [ĐÃ XÁC MINH] `PartyUsageGuard.cs:67-89`.
- Trạng thái nguồn lạ (khác 0 và 1): `Trạng thái của khách hàng từ BaseIndex chưa xác định được ý nghĩa nên chưa thể đổi trong kho`.
- Đổi loại Tổ chức ↔ Cá nhân khi sửa: thông tin nào chuyển được thì chuyển (điện thoại di động, điện thoại cố định hai chiều), họ tên người liên hệ mất khi sang Cá nhân. `[THEO TÀI LIỆU]` (Nha-cung-cap.md mục 3.3).

**6. Công thức.** Mã kế tiếp và ghép địa chỉ, xem file công thức (mục "Mã tự sinh" và "Ghép địa chỉ").

**7. Các trường hợp.** Khách vừa là nhà cung cấp: kho lưu **hai bản ghi riêng**, không liên kết `[THEO TÀI LIỆU]`. Đồng bộ trùng mã với khách tự tạo: dòng đồng bộ bị bỏ qua và báo mã trùng (15 giây). Hai người sửa cùng lúc: xem file trường hợp.

**8. Liên kết.** Phiếu xuất kho bán hàng, lệnh giao hàng, báo cáo công nợ/giao hàng dùng khách hàng. Xem file liên kết.

**Tình trạng triển khai**: chạy thật (thêm/sửa/xóa/đồng bộ); chưa chạy thử với BaseIndex thật. Nhập Excel, Xuất Excel là nút. Tỉnh/Xã tạm là ô chữ.

---

## 4. Nhà cung cấp

**1. Mục đích.** Danh sách nơi mua hàng/gia công; dùng ở phiếu nhập kho mua hàng và ở tab Nhà cung cấp của hàng hóa.

**2. Ai dùng, khi nào.** Nhân viên mua/kho thêm nhà cung cấp trước khi gắn vào hàng hóa hoặc lập phiếu nhập.

**3. Thao tác** (Danh mục → Đối tượng → Nhà cung cấp): giống Khách hàng nhưng khác:
- Có ô **Loại** (Tất cả / Cá nhân / Tổ chức) và **Trạng thái** (Tất cả / Đang sử dụng / Ngừng sử dụng) trên thanh công cụ, dùng chung bộ lọc với phễu ở tiêu đề cột.
- Mã tự điền `NCC` + 5 chữ số (`NCC00001`).
- Chỉ có ô **Địa chỉ** một dòng; **không có** Địa chỉ giao hàng, Số nhà; Tỉnh/Thành phố và Xã/Phường để trống (không có ô nhập).
- Xóa nhiều dòng: chỉ nút **Xóa**.
- Nút **Cập nhật địa chỉ** của MISA **không làm**.

**4. Trường.** Như Khách hàng, bỏ các trường giao hàng/địa lý. Xưng hô chọn: Anh, Bà, Bạn, Chị, Miss, Mr, Mrs, Ông. Cá nhân lưu Email, ĐT cố định, ĐT di động vào các cột "NLH". Bảng có 20 cột, mặc định hiện 6.

**5. Quy tắc.** Thông báo `KHO_SUPPLIER_*`: `Mã nhà cung cấp không được để trống`, `Tên nhà cung cấp không được để trống`, `Mã nhà cung cấp đã tồn tại`, `Thông tin nhà cung cấp không hợp lệ`, `Không thể xóa vì nhà cung cấp đã phát sinh nghiệp vụ`, `Không thể đổi loại (tổ chức / cá nhân) của nhà cung cấp này`, `Không thể xóa nhà cung cấp đồng bộ từ BaseIndex (chỉ có thể ngừng sử dụng)`.
- Nhà cung cấp còn được hàng hóa tham chiếu (ở tab Nhà cung cấp của hàng) hoặc đã có phiếu nhập thì không xóa được; ngừng sử dụng vẫn được (`PartyUsageGuard.cs:75-76`). [ĐÃ XÁC MINH]
- Mã số thuế: giao diện chấp nhận 10 chữ số, `10-3` hoặc **12 chữ số** (định danh cá nhân), còn lại hiện cảnh báo "Mã số thuế không đúng định dạng (10 chữ số, hoặc 10 chữ số - 3 chữ số). Vẫn có thể lưu." (`features/party/utils/partyForm.ts:137,143-147`). Máy chủ chỉ chặn khi dài hơn 14 ký tự hoặc có ký tự ngoài số và dấu `-` (`PartyRules.cs:64`).

**6. Công thức.** Mã kế tiếp (xem file công thức).

**7. Các trường hợp.** Đổi loại khi sửa: chuyển hai chiều số điện thoại. Đồng bộ: mã trùng thì bỏ qua và báo. Nhà cung cấp "đồng bộ" mà BaseIndex bỏ đi: đánh dấu **không còn ở nguồn**, khi đó mới xóa được.

**8. Liên kết.** Tab **Nhà cung cấp** của Vật tư hàng hóa chỉ cho chọn nhà cung cấp **đang sử dụng**. Phiếu nhập kho, trả hàng mua.

**Tình trạng triển khai**: chạy thật; chưa thử với BaseIndex thật.

---

## 5. Đơn vị tính

**1. Mục đích.** Danh sách đơn vị đếm hàng (Cái, Thùng, kg...). Hàng hóa chọn "Đơn vị tính chính" và "Đơn vị chuyển đổi" từ đây.

**2. Ai dùng, khi nào.** Người thiết lập dữ liệu, **trước** khi tạo hàng hóa.

**3. Thao tác** (Danh mục → Vật tư hàng hóa → Đơn vị tính):
1. **Thêm**: nhập **Đơn vị tính** (bắt buộc), **Mô tả**; **Lưu** hoặc **Lưu và Thêm**.
2. Dòng: **Sửa**, **Sao chép** (mở form Thêm với tên cũ nên phải đổi tên mới lưu được), **Ngừng sử dụng / Sử dụng**, **Xóa**.
3. Tích nhiều dòng: ba nút **Sử dụng**, **Ngừng sử dụng**, **Xóa**.
4. **Đồng bộ với BaseIndex** (`DonViTinhPage.tsx` dùng `PartySyncButton`).
Bảng 4 cột: **Đơn vị tính**, **Mô tả**, **Trạng thái**, **Nguồn dữ liệu**. Không có Thiết lập bảng dữ liệu; có lọc theo cột và kéo độ rộng.

**4. Trường.** Tên (bắt buộc, tối đa 100 ký tự), Mô tả (tối đa 500). `[ĐÃ XÁC MINH]` `Services/Units/UnitRules.cs:12-17,35-38`.

**5. Quy tắc, chặn.**
- Để trống tên: `Đơn vị tính không được để trống`. Quá dài: `Thông tin đơn vị tính không hợp lệ`.
- Trùng tên: `Đơn vị tính đã tồn tại`. So tên **không phân biệt hoa thường, giữ nguyên dấu, gộp khoảng trắng**: "Kg" và "kg" là một; "Bó" và "Bộ" là hai (`UnitRules.cs:25-26`). [ĐÃ XÁC MINH]
- Xóa khi hàng hóa đang dùng (đơn vị chính hoặc đơn vị chuyển đổi, hoặc dòng định mức/combo): `Không thể xóa vì đơn vị tính đã phát sinh nghiệp vụ` (`UnitUsageGuard.cs:59`). Ngừng sử dụng thì vẫn được.
- Đơn vị **đồng bộ**: không sửa được (`Không thể sửa đơn vị tính này`, nút Sửa chỉ mở form xem), không xóa khi còn ở nguồn (`Không thể xóa đơn vị tính đồng bộ từ BaseIndex (chỉ có thể ngừng sử dụng)`), trạng thái nguồn lạ thì không đổi được (`UnitUsageGuard.cs:53,58,71-73`). [ĐÃ XÁC MINH]
- Đồng bộ gặp tên trùng đơn vị tự tạo: **bỏ qua và báo tên** (ví dụ "Cái", "THÙNG"), không tự gộp. Ví dụ trong Don-vi-tinh.md mục 9: kho có 38 đơn vị, nguồn có Cốc, Đũa, Cái, THÙNG thì thêm Cốc, Đũa và báo bỏ qua Cái, THÙNG.
- Tên từ BaseIndex bị **cắt khoảng trắng hai đầu** (nguồn có "THÙNG ").

**6. Công thức.** Không có (xem khóa tên trong file công thức).

**7. Các trường hợp.** Xếp A-Z theo tên (đ coi như d). Mã (`code`) của BaseIndex được lưu nhưng không hiển thị; `sortOrder` không lấy.

**8. Liên kết.** Vật tư hàng hóa (đơn vị chính, đơn vị chuyển đổi), phiếu tồn đầu kỳ/nhập/xuất (đơn vị trên dòng), báo cáo tồn theo đơn vị.

**Tình trạng triển khai**: chạy thật; đồng bộ chưa thử với BaseIndex thật.

---

## 6. Nhóm vật tư hàng hóa

**1. Mục đích.** Phân loại hàng thành cây nhóm cha - nhóm con (ví dụ HH là cha của HH-1) để lọc và báo cáo.

**2. Ai dùng, khi nào.** Người thiết lập dữ liệu, trước khi tạo hàng hóa (không bắt buộc nhưng nên có).

**3. Thao tác** (Danh mục → Vật tư hàng hóa → Nhóm vật tư, hàng hóa):
1. **Thêm**: nhập **Mã nhóm**, **Tên nhóm**, chọn **Thuộc nhóm VTHH** (ô chọn dạng cây hai cột Mã nhóm | Tên nhóm; để trống = nhóm gốc). **Lưu** hoặc **Lưu và Thêm**.
2. Dòng: **Sửa**, **Sao chép** (bỏ trống Mã nhóm), **Ngừng sử dụng / Sử dụng**, **Xóa**. Không có chọn nhiều dòng, không có đồng bộ.
3. Bảng cây mở sẵn, nhóm cha in đậm, 3 cột: **Mã nhóm**, **Tên nhóm**, **Trạng thái**. Phân trang theo **nhóm gốc** (20 nhóm gốc mỗi trang kèm toàn bộ con cháu).

**4. Trường.** Mã nhóm (bắt buộc, tối đa 50, không trùng, không tự sinh), Tên nhóm (bắt buộc, tối đa 200, được trùng), Nhóm cha. `[ĐÃ XÁC MINH]` `Services/ItemGroups/ItemGroupRules.cs:13,16,35-36`.

**5. Quy tắc, chặn** (thông báo nguyên văn):
- `Mã nhóm không được để trống`, `Tên nhóm không được để trống`, `Mã nhóm đã tồn tại`, `Thông tin nhóm không hợp lệ`.
- Nhóm cha sai: `Nhóm cha không hợp lệ (không tồn tại, là chính nhóm này hoặc nhóm con cháu của nó, hoặc đang ngừng sử dụng)`.
- Cây quá sâu: `Cây nhóm vượt quá 10 cấp` (`ItemGroupTree.cs:13`).
- Xóa nhóm còn nhóm con: `Nhóm còn nhóm con, hãy xóa hoặc chuyển nhóm con trước`; còn hàng hóa thuộc nhóm: `Không thể xóa vì nhóm đã phát sinh nghiệp vụ` (`ItemGroupUsageGuard.cs:57-58`).
- **Ngừng sử dụng nhóm cha thì ngừng luôn mọi nhóm con cháu** (`ItemGroupService.cs:177`). **Sử dụng lại** chỉ riêng nhóm đó; nếu nhóm cha đang ngừng: `Nhóm cha đang ngừng sử dụng, hãy sử dụng lại nhóm cha trước` (`ItemGroupUsageGuard.cs:67-68`). [ĐÃ XÁC MINH]
- Ô chọn nhóm cha **không liệt kê** nhóm đã ngừng, chính nhóm đang sửa và con cháu của nó.

**6. Công thức.** Không có (xem thuật toán độ sâu trong file công thức).

**7. Các trường hợp.** Phổ biến: HH → HH-1. Ngoại lệ: chuyển nhóm có con sang cha khác làm cả cây vượt 10 cấp thì bị từ chối. Tìm kiếm giữ lại cả nhóm cha của nhóm khớp.

**8. Liên kết.** Vật tư hàng hóa chọn **nhiều nhóm** và lọc theo nhóm (chỉ lấy hàng gắn **trực tiếp** nhóm đó). Nút "+" ở form hàng hóa mở nhanh form thêm nhóm.

**Tình trạng triển khai**: chạy thật (BE + FE); chưa thử trên trình duyệt với Mongo thật theo Docs.

---

## 7. Vật tư hàng hóa

**1. Mục đích.** Danh mục **hàng** của kho: mỗi hàng có mã, tên, tính chất, đơn vị tính, nhóm, mã quy cách (serial), nhà cung cấp, định mức tồn. Đây là màn lớn nhất, mọi chứng từ nhập/xuất/kiểm kê đều tham chiếu hàng này.

**2. Ai dùng, khi nào.** Người phụ trách dữ liệu kho, sau khi có Đơn vị tính, Nhóm, Nhà cung cấp.

**3. Thao tác** (Danh mục → Vật tư hàng hóa → Vật tư, hàng hóa):
1. Đầu trang: ba nút chọn **Tất cả**, **Sắp hết hàng**, **Hết hàng** kèm số đếm trên toàn bộ hàng. Nút **Nhập từ Excel** (chưa làm) và **Thêm**.
2. Thanh công cụ: **Tìm kiếm**, ô **Nhóm VTHH** (cây), ô **Trạng thái**, **Làm mới**, **Xuất Excel** (menu: Xuất ra Excel, Tùy chọn xuất ra Excel), **In mã vạch/mã QR** (menu 2 mục), bánh răng **Thiết lập bảng dữ liệu**. Các mục xuất/in/nhập đều chỉ báo "Chức năng … đang được phát triển" (`features/vat-tu-hang-hoa/pages/VatTuHangHoaPage.tsx:330,375,477-492`). [ĐÃ XÁC MINH]
3. **Thêm**: chọn **tính chất** (ô chọn trên đầu form: **Hàng hóa**, **Nguyên vật liệu**, **Thành phẩm**, **Công cụ, dụng cụ**, **Combo sản phẩm**, `constants/item.constants.ts:51-55`). Form có tab **Thông tin chung**, **Định mức tồn kho**, **Nhà cung cấp**; **Thành phẩm** thêm tab **Định mức nguyên vật liệu**; **Combo** không có tab, chỉ có mục **Hàng hóa chi tiết trong combo** (`ItemFormDialog.tsx:82-83,483`).
4. Trong tab **Thông tin chung** có ba mục thu/mở: **Đơn vị chuyển đổi**, **Mã quy cách**, **Công thức tính số lượng**.
5. Dòng: **Sửa**, **Sao chép** (chép cả đơn vị chuyển đổi, quy cách, công thức, nhà cung cấp, định mức; mã sinh mới), **Ngừng sử dụng / Sử dụng**, **Xóa**. Tích nhiều dòng: **Sử dụng**, **Ngừng sử dụng**, **Xóa**.

**4. Trường dữ liệu quan trọng.**

| Trường | Bắt buộc? | Ghi chú |
|---|---|---|
| Mã hàng | **Có** | Điền sẵn mã kế tiếp `HH` + 5 chữ số (`HH00001`); sửa tay được; tối đa 50; không trùng |
| Tên hàng | **Có** | Tối đa 255 |
| Tính chất | Có (mặc định Hàng hóa) | Quyết định bộ tab |
| Đơn vị tính chính | Không, **nhưng** phải có mới khai báo được đơn vị chuyển đổi | Chỉ chọn đơn vị đang sử dụng |
| Nhóm vật tư, hàng hóa | Không | Chọn **nhiều** nhóm, chỉ nhóm đang sử dụng; khi Thêm, tự điền sẵn nhóm có mã trùng tiền tố tính chất (HH, NVL, TP, CCDC) nếu có |
| Mô tả sản phẩm, Diễn giải khi mua, Diễn giải khi bán | Không | Tối đa 1000 ký tự |
| Thời hạn bảo hành | Không | Số 0-9999 + Ngày/Tháng/Năm (mặc định Tháng); 0 hoặc trống hiện trống ở bảng, có thì "12 Tháng" |
| Nguồn gốc | Không | Tối đa 255 |
| Tồn kho tối thiểu / tối đa | Không | Số ≥ 0, tối đa 4 chữ số lẻ; nếu cả hai > 0 thì tối đa ≥ tối thiểu; **Combo không có** |
| Hình ảnh | Chưa làm | Nút tải lên/xóa bị khóa, ghi "Đang được phát triển" (`ItemFormDialog.tsx:420-421`) |

`[ĐÃ XÁC MINH]` giới hạn: `Services/Items/ItemRules.cs:20-44,80-89,195-197`; mã `Services/Items/ItemCodeGenerator.cs:14-29`.

Bảng ngoài có 18 cột (mặc định hiện 7: Mã hàng, Tên hàng, Tính chất, Đơn vị tính chính, Nhóm VTHH, Số lượng tồn, Trạng thái), cột Nhóm VTHH hiện **mã** các nhóm ngăn bằng `;` (`constants/item.constants.ts:120-137`). Cột **Phương pháp xuất kho**, **Kho ngầm định**, **Vị trí ngầm định** luôn trống vì form chưa có ô nhập. `[THEO TÀI LIỆU]` Vat-tu-hang-hoa.md mục 7.

**Ba mục mở rộng:**
- **Đơn vị chuyển đổi**: mỗi dòng gồm đơn vị, **Tỷ lệ chuyển đổi** (> 0, tối đa 4 chữ số lẻ), **Phép tính** (Phép nhân / Phép chia). Mô tả tự sinh: nhân "1 Thùng = 24,00 Gói"; chia "1 Bát = 1/1,00 Gói". Không trùng đơn vị chính, không trùng giữa các dòng.
- **Mã quy cách**: **5 dòng cố định**: Sử dụng (tích) | Tên quy cách (tối đa 100) | Cho phép trùng | Là serial. Dòng đã Sử dụng bắt buộc có tên, tên không trùng nhau, và phải chọn **đúng một** trong "Cho phép trùng" hoặc "Là serial".
- **Công thức tính số lượng**: chọn mẫu hoặc Khác rồi nhập; nút **Kiểm tra công thức**.

**Tab Nhà cung cấp:** bảng Mã NCC | Tên NCC | Mã hàng của NCC | Tên hàng của NCC | Mã vạch/QR. Một nhà cung cấp có nhiều dòng nếu **Mã hàng của NCC** khác nhau.
**Tab Định mức nguyên vật liệu (Thành phẩm):** Mã NVL | Tên | ĐVT | Số lượng (> 0, 4 chữ số lẻ); mỗi NVL một dòng; không vòng lặp.
**Combo:** Mã hàng | Tên hàng | Đơn vị tính | Số lượng; ít nhất 1 dòng; Combo không chứa Combo.

**5. Trạng thái, quy tắc, chặn** (nguyên văn, `Share/Resources/MessageResources/MessageResources.Kho.cs:124-154`):
- `Mã hàng không được để trống` · `Tên hàng không được để trống` · `Mã hàng đã tồn tại`
- `Thông tin vật tư, hàng hóa không hợp lệ (độ dài, giá trị hoặc tính chất)`
- `Đơn vị tính chính không hợp lệ (không tồn tại hoặc đã ngừng sử dụng)`
- `Phải chọn đơn vị tính chính trước khi khai báo đơn vị chuyển đổi`
- `Đơn vị chuyển đổi không hợp lệ (chưa chọn đơn vị, trùng đơn vị, tỷ lệ phải lớn hơn 0 và tối đa 4 chữ số lẻ)`
- `Mã quy cách không hợp lệ (thiếu hoặc trùng tên, không được vừa cho phép trùng vừa là serial)`
- `Quy cách đã sử dụng phải chọn Cho phép trùng hoặc Là serial`
- `Công thức tính số lượng không hợp lệ`
- `Tồn kho tối đa phải lớn hơn hoặc bằng tồn kho tối thiểu (và các giá trị không âm, tối đa 4 chữ số lẻ)`
- `Nhà cung cấp không hợp lệ (chưa chọn, không tồn tại hoặc đã ngừng sử dụng)` · `Nhà cung cấp trùng mã hàng của nhà cung cấp`
- `Nguyên vật liệu không hợp lệ (...)` · `Mỗi nguyên vật liệu chỉ được khai báo một dòng` · `Định mức bị vòng lặp (nguyên vật liệu lại dùng chính thành phẩm này)`
- `Combo phải có ít nhất một hàng hóa chi tiết` · `Mỗi hàng hóa chỉ được khai báo một dòng trong combo`
- **Đã có phát sinh** (hàng đã nằm trong chứng từ, định mức của thành phẩm hoặc combo):
  - Xóa: `Không thể xóa vì vật tư, hàng hóa đã có phát sinh`.
  - Đổi tính chất: `Vật tư hàng hóa đã có phát sinh. Bạn phải xóa các phát sinh liên quan trước khi chọn lại tính chất.` (hộp **Cảnh báo** có nút **Đóng** và **Xem phát sinh**).
  - Đổi cấu hình quy cách: `Vật tư hàng hóa đã có phát sinh. Không thể thêm, bớt, đổi tên quy cách hoặc đổi Cho phép trùng / Là serial.`
  - Bỏ/đổi đơn vị đang dùng: `Đơn vị đang được dùng trong định mức hoặc combo, không thể bỏ hoặc đổi`.
  `[ĐÃ XÁC MINH]` `Services/Items/ItemUsageGuard.cs:132-157`.
- **Đổi Đơn vị tính chính khi đã có nơi dùng:** hộp **Sửa đơn vị tính** với ba lựa chọn **Hủy / Không cập nhật / Cập nhật** (`ItemFormDialog.tsx:615`; `Services/Items/ItemMainUnitChange.cs`). Máy chủ trả `KHO_ITEM_MAIN_UNIT_CHANGE_CONFIRM_REQUIRED` cho tới khi người dùng chọn.
- Ngừng sử dụng và sử dụng lại luôn được phép (`ItemUsageGuard.cs:136,139`).

**6. Công thức / cách tính.** Số lượng tồn, Sắp hết hàng, Hết hàng, quy đổi đơn vị, công thức tính số lượng: xem file công thức.

**7. Các trường hợp.** Phổ biến: tạo hàng đơn giản chỉ có mã, tên. Ngoại lệ: Combo; Thành phẩm có định mức; hàng có serial. Lỗi thường gặp: đổi tính chất khi đã có phiếu; xóa hàng đang nằm trong định mức. Hộp **Danh sách phát sinh** (nút **Xem phát sinh**) liệt kê: **Mã danh mục/số chứng từ**, **Loại danh mục/chứng từ**, **Ngày chứng từ**, kèm nút **Xuất Excel** (chưa làm) và **Đóng**.

**8. Liên kết.** Đơn vị tính, Nhóm, Nhà cung cấp (đầu vào); Tồn đầu kỳ, Nhập/Xuất/Điều chuyển/Lắp ráp/Tháo dỡ/Kiểm kê/Giao hàng và báo cáo tồn (đầu ra).

**Tình trạng triển khai**: chạy thật cho thêm/sửa/xóa/hàng loạt/tồn thật. **Chưa làm:** hình ảnh sản phẩm, Nhập từ Excel, Xuất Excel, In mã vạch/mã QR, Trường mở rộng 1-10, mục Thông tin bổ sung, đồng bộ BaseIndex. Mục Công thức tính số lượng mới **lưu và kiểm cú pháp**, chưa được chứng từ nào dùng để tính (xem file lệch).

---

## 8. Kho

**1. Mục đích.** Danh sách kho vật lý (kho hàng hóa), gắn với một hoặc nhiều chi nhánh. Không lẫn với kho tài sản của hệ thống khác.

**2. Ai dùng, khi nào.** Người thiết lập dữ liệu, sau khi đã đồng bộ Cơ cấu tổ chức; trước khi nhập tồn đầu kỳ.

**3. Thao tác** (Danh mục → Vật tư hàng hóa → Kho, hoặc Quản lý kho → Danh mục kho):
1. **Thêm**: nhập **Mã kho**, **Tên kho**, chọn **Chi nhánh** (ô chọn nhiều dạng cây có ô tích), **Vị trí địa lý** (Tỉnh/Thành phố, Xã/Phường, Số nhà, tên đường) → ô **Địa chỉ** tự ghép; **Mã kho kế toán**; **Lưu**.
2. Dòng: **Sửa**, **Sao chép** (bỏ trống mã), **Ngừng hoạt động / Hoạt động**, **Xóa**. Tích nhiều dòng: chỉ **Xóa**.
3. **Đồng bộ với BaseIndex**.
Bảng 7 cột: **Mã kho**, **Tên kho**, **Địa chỉ kho**, **Chi nhánh**, **Mã kho kế toán**, **Trạng thái** (Đang hoạt động / Ngừng hoạt động), **Nguồn dữ liệu**. Mới sửa lên đầu.

**4. Trường.**

| Trường | Bắt buộc? | Ghi chú |
|---|---|---|
| Mã kho | Có | Không tự sinh; tối đa 50; không trùng (không phân biệt hoa thường, dấu); cho khoảng trắng và dấu gạch ("CS - TH") |
| Tên kho | Có | Tối đa 200; được trùng |
| Chi nhánh | Có, 1 đến 50, không trùng | Chọn mọi loại nút: Công ty, Chi nhánh, Phòng ban ("Cơ sở"), Cửa hàng |
| Địa chỉ | Không | Tối đa 500; tự ghép, sửa tay được |
| Mã kho kế toán | Không | Tối đa 50; không kiểm trùng |

`[ĐÃ XÁC MINH]` `Services/Warehouses/WarehouseRules.cs:13-28,48-60,92-103`.

**5. Quy tắc, chặn.**
- `Mã kho không được để trống` · `Tên kho không được để trống` · `Mã kho đã tồn tại` · `Thông tin kho không hợp lệ` · `Chi nhánh không được để trống`.
- Chi nhánh mới chọn phải **đang hoạt động và còn ở nguồn**; chi nhánh đã gán từ trước được giữ dù đã ngừng: `Chi nhánh không hợp lệ (không tồn tại, không phải công ty/chi nhánh hoặc đã ngừng hoạt động)` (`WarehouseRules.cs:99-103`). **Chữ của thông báo nói "công ty/chi nhánh" nhưng code cho chọn cả 4 loại nút** (xem file lệch).
- Xóa kho đã có tồn đầu kỳ, phiếu nhập, xuất, điều chuyển, kiểm kê, lệnh lắp ráp... : `Không thể xóa vì kho đã phát sinh nghiệp vụ` (`WarehouseUsageGuard.cs:62-68`).
- Bỏ một chi nhánh đã có phiếu với kho này khi sửa: `Kho đã phát sinh nghiệp vụ với chi nhánh <{0}>, không thể bỏ chi nhánh này` (`WarehouseService.cs:170`).
- Kho đồng bộ: Mã kho, Tên kho, Chi nhánh, Địa chỉ **chỉ đọc**; sửa được Mã kho kế toán và Vị trí địa lý; không xóa khi còn ở nguồn: `Không thể xóa kho đồng bộ từ BaseIndex (chỉ có thể ngừng hoạt động)`; trạng thái nguồn lạ: `Trạng thái của kho từ BaseIndex chưa xác định được ý nghĩa nên chưa thể đổi trong kho`.
- Đồng bộ **bỏ qua và báo** dòng thiếu mã, tên hoặc không tìm được chi nhánh nào trong Cơ cấu tổ chức (ví dụ `KHO8872: thiếu chi nhánh`), liệt kê tối đa 5.

**6. Công thức.** Ghép địa chỉ (xem file công thức).

**7. Các trường hợp.** Kho đồng bộ mà lần sau BaseIndex bỏ chi nhánh đã phát sinh: kho **giữ lại** chi nhánh đó (thêm cuối) và có cảnh báo. Phiếu nhập chọn chi nhánh thì kho phải thuộc **đúng nút** chi nhánh đó (không tính cha/con) `[THEO TÀI LIỆU]`.

**8. Liên kết.** Cơ cấu tổ chức (đầu vào), tồn đầu kỳ, mọi phiếu kho, báo cáo tồn kho theo kho.

**Tình trạng triển khai**: chạy thật; đồng bộ chưa thử với BaseIndex thật; chưa có hộp "Xem phát sinh" cho kho.

---

## 9. Phương tiện vận chuyển

**1. Mục đích.** Danh sách xe (ô tô, xe máy) dùng giao hàng, kèm người phụ trách và trọng tải. Do kho tự quản, không đồng bộ.

**2. Ai dùng, khi nào.** Điều phối giao hàng thêm xe trước khi lập lệnh giao hàng.

**3. Thao tác** (Danh mục → Khác → Phương tiện vận chuyển, hoặc Giao hàng → Phương tiện vận chuyển): **Thêm** (form "Thêm Phương tiện vận chuyển"), **Sửa**, **Sao chép** (mã để trống), **Ngừng sử dụng / Sử dụng**, **Xóa**; tích nhiều dòng có **Sử dụng**, **Ngừng sử dụng**, **Xóa**. Có Thiết lập bảng dữ liệu (12 cột).

**4. Trường.**

| Trường | Bắt buộc? | Ghi chú |
|---|---|---|
| Mã phương tiện | Có | Tối đa 50; không trùng (không phân biệt hoa thường, dấu) |
| Tên phương tiện | Có | Tối đa 200 |
| Biển kiểm soát | Có | Tối đa 30; không trùng sau khi bỏ khoảng trắng, `-`, `.` |
| Loại phương tiện | Không | Ô tô (mặc định) / Xe máy |
| Người phụ trách | Không | Chọn nhiều, tối đa 50, chỉ nhân viên **đang làm việc** |
| Nhãn hiệu/Kiểu xe, Màu sắc | Không | 200 / 100 ký tự |
| Trọng tải + ĐVT (Tấn mặc định / Kg) | Không | ≥ 0, tối đa 2 chữ số lẻ; **là hạn mức chở khi lập lệnh giao hàng** |
| Thời điểm đưa vào sử dụng | Không | Ngày |
| Số lệnh thực hiện, Trạng thái chờ lệnh | Tự điền | Mới tạo: 0 và **Sẵn sàng**; do nghiệp vụ giao hàng cập nhật, người dùng không sửa |

`[ĐÃ XÁC MINH]` `Services/Vehicles/VehicleRules.cs:16-34,44-48`.

**5. Quy tắc, chặn.**
- `Mã phương tiện không được để trống` · `Tên phương tiện không được để trống` · `Biển kiểm soát không được để trống` · `Mã phương tiện đã tồn tại` · `Biển kiểm soát đã tồn tại` · `Thông tin phương tiện không hợp lệ` · `Người phụ trách không hợp lệ`.
- Xóa xe đã có **phiếu điều chuyển** hoặc **lệnh giao hàng** dùng: `Không thể xóa vì phương tiện đã phát sinh nghiệp vụ` (`Services/Vehicles/VehicleUsageGuard.cs:56-60`).
- **Ngừng sử dụng** xe không bị chặn dù đang có lệnh chạy (`VehicleUsageGuard.cs:62-66`). [ĐÃ XÁC MINH]

**6. Công thức.** Quy trọng tải ra kg làm hạn mức chở (xem file công thức).

**7. Các trường hợp.** Xe không khai trọng tải: dùng mặc định xe máy 55 kg, ô tô 2000 kg. Trạng thái "Sẵn sàng/Không sẵn sàng" chỉ đọc.

**8. Liên kết.** Nhân viên (người phụ trách); Lệnh giao hàng tự vận chuyển, phiếu điều chuyển (người vận chuyển/phương tiện).

**Tình trạng triển khai**: chạy thật. Ý tưởng bảng lịch sử xe-đơn (`kho_vehicle_assignments`) mới là đề xuất, chưa làm.

---

## 10. Thành phần dùng chung

### 10.1 Bộ lọc theo cột (phễu ở tiêu đề cột)
1. **Mục đích:** lọc bảng theo từng cột như MISA. 2. **Dùng:** Nhân viên, Phương tiện vận chuyển và các bảng Khách hàng, Nhà cung cấp, Đơn vị tính, Nhóm, Kho, Vật tư (cùng một thành phần).
3. **Cách dùng:** rê chuột vào tiêu đề cột thấy phễu; bấm mở hộp "Lọc + tên cột" có **Bỏ lọc**, **Hủy**, **Áp dụng**. Phễu **sáng** khi cột đang lọc.
4. **Bốn loại** (chi tiết ở Bo-loc-cot.md): lọc văn bản (8 kiểu: (Trống), (Không trống), Bằng, Khác, Chứa, Không chứa, Bắt đầu với, Kết thúc với; mặc định **Chứa**), lọc ngày, lọc số (kiểu: Bằng, Khác, Nhỏ hơn, Nhỏ hơn hoặc bằng, Lớn hơn, Lớn hơn hoặc bằng, (Trống), (Không trống)), lọc chọn một.
5. **Quy tắc:** nhiều bộ lọc kết hợp bằng "và"; kiểu cần giá trị mà để trống thì coi như bỏ lọc cột; chọn (Trống)/(Không trống) thì ô giá trị khóa; đổi lọc thì về trang 1; **không lưu** khi tải lại trang; so khớp không phân biệt hoa thường và dấu; giá trị tối đa 200 ký tự. Lọc sai: `Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ`.
6. **Công thức:** mã so sánh `Share/Utilities/ColumnFilterEvaluator.cs` `[THEO TÀI LIỆU]` (Bo-loc-cot.md mục 4); `[CHƯA XÁC MINH]` từng dòng so khớp ở code (chỉ đọc Docs).
7. Ví dụ: cột "Tên nhân viên" kiểu **Bắt đầu với** giá trị "an" khớp "An", "Ân" (bỏ dấu) và "Anh Tuấn". 8. Liên kết: mọi bảng ở trên.
**Tình trạng triển khai**: chạy thật.

### 10.2 Thiết lập bảng dữ liệu (bánh răng)
Panel trượt từ mép phải: tìm cột, kéo đổi thứ tự, hiện/ẩn, đổi **Tên cột hiển thị**, **Độ rộng cột** (tối thiểu 160, tối đa 600), **Ghim cột**; nút **Đặt lại mặc định**, **Hủy**, **Lưu**. Phải còn ít nhất 1 cột hiện. **Lưu ở trình duyệt theo từng người dùng, không lưu ở máy chủ** (đổi máy hoặc xóa dữ liệu trình duyệt thì mất). Có ở: Nhân viên, Phương tiện, Nhà cung cấp, Khách hàng, Vật tư hàng hóa; **không có** ở Đơn vị tính, Nhóm, Kho, Cơ cấu tổ chức. `[THEO TÀI LIỆU]`.
**Tình trạng triển khai**: chạy thật.

### 10.3 Seed hàng hóa (bộ dữ liệu mẫu)
Không phải màn hình. Là bộ **15 hàng mẫu** (HH00001-HH00015, tên có tiền tố `T1 - `) để đối chiếu báo cáo với MISA. Theo `Seed-hang-hoa.md`: đã được nạp vào **cơ sở dữ liệu dev** ngày 03/11/2026 theo lệnh chủ dự án; 10 hàng đủ thông tin (2 hàng mỗi tính chất, hàng serial và không serial, quy đổi hai chiều) và 5 hàng chỉ có thông tin chung (tên có thêm `check`). Người viết **không chạy** gì. Công cụ nạp nằm ngoài dự án nên `[CHƯA XÁC MINH]` trong code (tìm chữ "seed" trong `*.cs` chỉ thấy chú thích ở `Services/Warehouses/WarehouseService.cs` và `MessageCodes.Kho.cs`).
Quy tắc dự án: không tự nạp dữ liệu mẫu khi chưa được yêu cầu.
**Tình trạng triển khai**: dữ liệu mẫu.
