# Điều chuyển, Kiểm kê, Lắp ráp - Tháo dỡ và Sổ tồn kho: mô tả từng màn hình

**File này trả lời câu hỏi**: mỗi màn hình/tab/chức năng của nhóm "Điều chuyển - Kiểm kê - Lắp ráp/Tháo dỡ - Sổ tồn kho" dùng để làm gì, ai dùng, bấm gì, bị chặn khi nào, tính ra sao, nối với màn nào.
Người đọc là khách hàng chưa biết phần mềm. Thuật ngữ khó được giải nghĩa ở lần đầu và có bảng riêng ở `dckklr-thuat-ngu.md`.
Mỗi màn theo đúng 8 mục: (1) Mục đích, (2) Ai dùng/khi nào, (3) Thao tác, (4) Trường quan trọng, (5) Trạng thái/quy tắc/chặn, (6) Công thức, (7) Các trường hợp, (8) Liên kết.
Công thức đầy đủ ở `dckklr-cong-thuc.md`; luồng từng bước ở `dckklr-luong.md`; thông báo lỗi nguyên văn ở `dckklr-truong-hop.md`.

Nhãn dùng trong bộ tài liệu: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]` = suy từ code/tài liệu, chưa đọc đúng đoạn; `[CHƯA XÁC MINH]` = chưa tìm thấy bằng chứng (ghi nơi đã tìm). Đường dẫn tính từ `kho-backend/` hoặc `kho-portal/`. Phiên bản đọc: nhánh `feature/20261104_longhh_bao-cao`, BE `7415193`, FE `869846a`, ngày 09/11/2026.

## Danh sách màn của nhóm (16 mục)

| Mã | Màn / chức năng | Đường vào trong menu | Mã quyền khai báo (chưa kiểm tra thật) |
|---|---|---|---|
| M1 | Trang Điều chuyển (4 tab) | Hoạt động kho → Điều chuyển | `hoat-dong-kho-dieu-chuyen` |
| M2 | Tab Yêu cầu điều chuyển | M1 → tab "Yêu cầu điều chuyển" | như M1 |
| M3 | Tab Điều chuyển: danh sách | M1 → tab "Điều chuyển" | như M1 |
| M4 | Form Thêm/Sửa phiếu điều chuyển | M3 → nút Thêm / Sửa / Nhân bản | như M1 |
| M5 | Màn xem phiếu + hộp Xử lý chênh lệch | M3 → bấm số phiếu | như M1 |
| M6 | Hộp "Chọn mã quy cách" (điều chuyển) | M4 → ô Mã quy cách | như M1 |
| M7 | Tab Điều chuyển nhiều kho | M1 → tab "Điều chuyển nhiều kho" | như M1 |
| M8 | Tab Quy trình (Điều chuyển) | M1 → tab "Quy trình" | như M1 |
| M9 | Trang Kiểm kê (3 tab) + tab Yêu cầu kiểm kê | Hoạt động kho → Kiểm kê | `kiem-ke` |
| M10 | Tab Kiểm kê: danh sách + hộp Thêm phiếu | M9 → tab "Kiểm kê" | `kiem-ke` |
| M11 | Phiếu kiểm kê (xem / Nhập kết quả) | M10 → bấm số phiếu | `kiem-ke` |
| M12 | Lập phiếu Nhập khác / Xuất khác từ kiểm kê | M11 → nút Lập phiếu nhập/xuất | `kiem-ke` + quyền Nhập/Xuất kho |
| M13 | Tab Quy trình (Kiểm kê) | M9 → tab "Quy trình" | `kiem-ke` |
| M14 | Tab Lệnh lắp ráp | Hoạt động kho → Lắp ráp - Tháo dỡ → "Lệnh lắp ráp" | `hoat-dong-kho-lap-rap-thao-do` |
| M15 | Tab Lệnh tháo dỡ | cùng trang → "Lệnh tháo dỡ" | như M14 |
| M16 | Sổ tác động tồn kho (cơ chế nền, không có màn riêng) | không có menu; hiện qua cột Số lượng tồn, Thẻ kho và các báo cáo | không có quyền riêng |

Cả 16 mục đã được mô tả (kể cả M2, M8, M13 chưa làm hoặc để trống và M16 không có giao diện). `[ĐÃ XÁC MINH]` tên tab: `kho-portal/features/dieu-chuyen/constants/dieuChuyenTabs.constants.ts:4-8`, `kho-portal/features/kiem-ke/constants/kiemKeTabs.constants.ts:4-7`, `kho-portal/features/lap-rap-thao-do/constants/lapRapThaoDoTabs.constants.ts:4-7`. Route và quyền: `kho-portal/routes/routeConfig.tsx:64-66`; quyền BE: `KhoApi/Controllers/Business/TransferReceiptsController.cs:14`, `StocktakesController.cs:17`, `AssemblyOrdersController.cs:17`.

> **Phân quyền chưa có hiệu lực**: `[ĐÃ XÁC MINH]` BE `KhoApi/Middlewares/KhoPermissionAttribute.cs:7-8,22-25` ghi rõ "HIỆN CHƯA có phân quyền nên luôn cho phép"; FE `kho-portal/shared/hooks/useKhoPermission.ts:12-13` luôn trả `canView/canEdit/canSync = true`. Các mã quyền trong tài liệu này chỉ là mã đã khai báo để dùng sau.

> Lưu ý chung cho cả nhóm: **Điều chuyển, Lắp ráp, Tháo dỡ, Kiểm kê đều làm thay đổi tồn kho** nhưng theo hai cách khác nhau. Phiếu điều chuyển tự ghi sổ tồn trực tiếp. Còn kiểm kê và lệnh lắp ráp/tháo dỡ **không tự đổi tồn**: chúng chỉ sinh ra phiếu Nhập khác/Xuất khác, và chính các phiếu đó mới ghi sổ. Xem M16 và `dckklr-lien-ket.md`.

---

## M1. Trang Điều chuyển (4 tab)

1. **Mục đích**: một trang gom mọi việc chuyển hàng giữa các kho. Mỗi tab: bảng chính ở trên, khung "Chi tiết hàng hóa" ở dưới (có thanh chia kéo/đóng mở).
2. **Ai dùng, khi nào**: thủ kho, nhân viên kế hoạch kho khi cần chuyển hàng từ kho này sang kho khác. Mã quyền trang là `hoat-dong-kho-dieu-chuyen`, nhưng **hiện chưa có phân quyền thật**: mọi người đã đăng nhập đều làm được (xem ghi chú dưới bảng danh sách màn).
3. **Thao tác**: vào Hoạt động kho → Điều chuyển. Bốn tab theo thứ tự: **Yêu cầu điều chuyển · Điều chuyển · Điều chuyển nhiều kho · Quy trình**. Tab mở sẵn là **Điều chuyển** (`DEFAULT_DIEU_CHUYEN_TAB`). Tab đang mở nằm trên địa chỉ trang dạng `?tab=dieu-chuyen`; thêm `?demo=1` thì tab Yêu cầu điều chuyển hiện dữ liệu mẫu.
4. **Trường quan trọng**: không có (trang chứa tab).
5. **Quy tắc**: chưa có phân quyền thật nên chưa ai bị chặn vào trang. Phiếu của tab "Điều chuyển" và "Điều chuyển nhiều kho" không hiện lẫn nhau (xem M7).
6. **Công thức**: không có.
7. **Các trường hợp**: mở `?tab=` sai tên tab thì quay về tab mặc định `[SUY RA]` từ hàm `isDieuChuyenTabKey` (`dieuChuyenTabs.constants.ts:18`).
8. **Liên kết**: Nhập kho (phiếu Nhập kho xử lý chênh lệch), Danh mục Kho/Phương tiện/Nhân viên/Hàng hóa, sổ tồn (M16).

**Tình trạng triển khai**: chạy thật (tab Điều chuyển và Điều chuyển nhiều kho); dữ liệu mẫu (tab Yêu cầu điều chuyển); để trống (tab Quy trình).

---

## M2. Tab Yêu cầu điều chuyển

1. **Mục đích**: sẽ là nơi xem các "yêu cầu điều chuyển" do **ứng dụng khác** tạo rồi đồng bộ về (kho không tự tạo, không sửa). Hiện chưa có nguồn nên bảng trống.
2. **Ai dùng**: thủ kho, để nhìn những yêu cầu chuyển hàng cần xử lý, về sau dùng làm căn cứ lập phiếu điều chuyển.
3. **Thao tác**: ô Tìm kiếm; lọc **Thời gian** (theo Ngày yêu cầu); nút **Trạng thái** (ô tích chọn nhiều: Chưa thực hiện, Đang thực hiện, Hoàn thành, kèm "Đặt lại mặc định"); biểu tượng **Làm mới**, **Xuất Excel** (báo "đang phát triển"), **Thiết lập bảng dữ liệu**. Bấm số yêu cầu: báo "đang phát triển".
4. **Trường (cột)**: Số yêu cầu · Ngày yêu cầu · Hạn giao hàng · Lý do điều chuyển · Lệnh điều động số · Phương tiện · Chi nhánh xuất · Kho xuất · Địa chỉ kho xuất · Chi nhánh nhận · Kho nhập · Địa chỉ kho nhập · Người yêu cầu · Bộ phận yêu cầu · Tham chiếu · Tình trạng thực hiện · Người tạo/Ngày tạo/Người sửa/Ngày sửa. Khung dưới: # · Mã hàng · Tên hàng · ĐVT · SL yêu cầu · SL điều chuyển · SL thực nhận · Số lô · Hạn sử dụng.
5. **Quy tắc**: Tình trạng thực hiện có 3 giá trị (Chưa thực hiện, Đang thực hiện, Hoàn thành). **Quy tắc chuyển trạng thái chưa được chốt** (Docs `Dieu-chuyen.md` mục 3 câu 1 còn ❓).
6. **Công thức**: chưa có (không có dữ liệu thật).
7. **Trường hợp**: mặc định bảng trống; chỉ thêm `?demo=1` mới thấy 3 yêu cầu mẫu (chữ có "mock").
8. **Liên kết**: về sau liên kết với ô "Nhập số yêu cầu" trên form phiếu điều chuyển (M4), hiện cũng chỉ là khung trống.

`[ĐÃ XÁC MINH]` không có controller yêu cầu điều chuyển ở BE: danh sách controller `KhoApi/Controllers/Business/` không có `TransferRequests*`. Docs: `Dieu-chuyen.md` mục 1, 4 ("Chưa có BE").

**Tình trạng triển khai**: dữ liệu mẫu (chỉ giao diện, không có API).

---

## M3. Tab Điều chuyển: danh sách phiếu

1. **Mục đích**: xem, tìm, lọc, thêm, sửa, nhân bản, xóa các **phiếu điều chuyển giữa các kho** (số phiếu dạng `PDC00001`).
2. **Ai dùng**: thủ kho kho xuất (lập phiếu), thủ kho kho nhập (cập nhật số thực nhận), kế toán kho (đối chiếu).
3. **Thao tác**:
   - Ô **Tìm kiếm** (chờ 1 giây rồi tìm): theo số phiếu, lý do, lệnh điều động, phương tiện, chi nhánh/kho xuất-nhập, địa chỉ kho, người vận chuyển, người yêu cầu, bộ phận, tham chiếu, tên tình trạng, mã + tên hàng, số lô.
   - Lọc **Thời gian** theo **Ngày điều chuyển** (mặc định `01/01/1970 - hôm nay`, tức là lấy tất cả).
   - Lọc **Tình trạng thực hiện** (nhiều lựa chọn: Chờ nhập kho, Đã nhập đủ, Nhập một phần, "(Trống)"). "(Trống)" luôn ra 0 dòng vì phiếu tạo ở đây luôn có tình trạng.
   - Phễu lọc từng cột; **Loại chứng từ** chọn một.
   - Nút **Làm mới**, **Xuất Excel**, **Nhập từ Excel** (cả hai báo "đang phát triển"), **Thiết lập bảng dữ liệu**, **Thêm**.
   - Rê chuột lên dòng: 3 nút **Sửa · Nhân bản · Xóa**. Tích chọn nhiều dòng: chỉ còn nút **Xóa** (xóa hàng loạt; hệ thống chạy thử trước, phiếu nào không xóa được thì liệt kê kèm lý do).
   - Chọn dòng: khung "Chi tiết hàng hóa" bên dưới hiện các dòng hàng.
4. **Cột bảng chính (mặc định hiện)**: Số phiếu điều chuyển · Ngày điều chuyển · Lý do điều chuyển · Lệnh điều động số · Ngày điều động · Phương tiện · Chi nhánh xuất · Kho xuất · Chi nhánh nhận · Kho nhập · Người vận chuyển · Loại chứng từ · Tham chiếu. Mặc định ẩn: Địa chỉ kho xuất/nhập, Người yêu cầu, Bộ phận yêu cầu, Tình trạng thực hiện, Người tạo, Ngày tạo, Người sửa, Ngày sửa. Khung dưới: # · Mã hàng · Tên hàng · ĐVT · Tỷ lệ chuyển đổi · SL điều chuyển · SL điều chuyển theo ĐVT chính · SL thực nhận · SL thực nhận theo ĐVT chính · Chênh lệch · Tình trạng xử lý chênh lệch · Nguyên nhân chênh lệch · Đánh dấu đủ · Số lô · Hạn sử dụng · Số yêu cầu · Số đơn hàng, kèm dòng **Tổng**.
5. **Trạng thái/chặn**: tình trạng thực hiện (xem M5 và công thức F3). Sửa/xóa phiếu đã có phiếu nhập xử lý chênh lệch bị chặn: `KHO_TRANSFER_EDIT_NOT_ALLOWED` / `KHO_TRANSFER_DELETE_NOT_ALLOWED` (`KhoApi/Share/Resources/MessageResources/MessageResources.Kho.cs:308-309`); FE báo ngay bằng hộp thông báo kèm số phiếu nhập thay vì mở form. Xóa bị chặn nếu hàng đã nhận ở kho nhập đã bị chứng từ khác dùng: `KHO_STOCK_REVERSE_NOT_ALLOWED` (M16).
6. **Công thức**: Tổng của khung dưới do giao diện tự cộng (chỉ hàng thường cấp cao nhất, không cộng hàng con của combo) trong khi tình trạng thực hiện cộng cả hàng con. Chưa được người dùng xác nhận (Docs `Phieu-dieu-chuyen.md` mục 12.3).
7. **Trường hợp**: danh sách mặc định xếp phiếu mới tạo ở trên cùng. Phiếu loại khác (nhiều kho) không hiện ở tab này. Bộ lọc Loại chứng từ chọn "Điều chuyển nội bộ vị trí trong kho" sẽ không ra dòng nào (BE chỉ nhận loại 0..2; vị trí trong kho chưa làm).
8. **Liên kết**: M4, M5, màn Nhập kho (phiếu xử lý chênh lệch), báo cáo tồn kho.

`[ĐÃ XÁC MINH]` quyền và gốc API: `TransferReceiptsController.cs:14`; mặc định lọc thời gian/tab: Docs. Chưa thử trên trình duyệt (Docs `Phieu-dieu-chuyen.md` mục 12).

**Tình trạng triển khai**: chạy thật (BE thử trên Mongo thật theo Docs; FE chưa thử trình duyệt; Xuất/Nhập Excel chưa làm).

---

## M4. Form Thêm/Sửa/Nhân bản phiếu điều chuyển

1. **Mục đích**: lập hoặc sửa một phiếu chuyển hàng từ **một kho xuất** sang **một kho nhập**.
2. **Ai dùng**: thủ kho. Dùng khi bắt đầu chuyển (Thêm) và khi hàng về tới kho nhập (Sửa để điền số thực nhận).
3. **Thao tác**: bấm **Thêm** → form toàn trang "Phiếu điều chuyển <số phiếu>".
   - Đầu form: ô chọn nguồn lập ("Lập từ yêu cầu điều chuyển" hoặc "Lập từ đơn đặt hàng") và ô "Nhập số yêu cầu"/"Nhập số đơn đặt hàng" (chỉ khung trống, không chọn được).
   - Thông tin chung: **Số phiếu điều chuyển**, **Ngày điều chuyển**, Lệnh điều động số, Ngày điều động, Lý do điều chuyển, Người yêu cầu, Bộ phận yêu cầu, Phương tiện, Người vận chuyển, Chi nhánh xuất / **Kho xuất** / Địa chỉ kho xuất, Chi nhánh nhận / **Kho nhập** / Địa chỉ kho nhập, Tham chiếu. Loại "Điều chuyển giữa các kho" đã chọn sẵn.
   - Bảng Chi tiết → Hàng hóa: nút **Thêm dòng · Xóa hết dòng · Thêm ghi chú · Điều chuyển đủ tất cả VTHH**. Chân form: **Hủy · Lưu và Thêm · Lưu**.
   - Khung Theo dõi tình trạng (bên phải): hiện "Chờ nhập kho" khi mới mở, sau đó tự tính.
4. **Trường quan trọng**:
   - Bắt buộc: Số phiếu (tự sinh `PDC00001…`, sửa được), Ngày điều chuyển (mặc định bây giờ), Kho xuất, Kho nhập, ít nhất một dòng hàng.
   - Tự điền: Lệnh điều động số (= số phiếu lúc mở, sửa được, không cần duy nhất); Ngày điều động (hôm nay); Chi nhánh và Địa chỉ kho (điền khi chọn kho); Bộ phận yêu cầu (điền theo Người yêu cầu).
   - Dòng hàng: Mã hàng (cả Combo), ĐVT, Tỷ lệ chuyển đổi (chỉ xem), **SL điều chuyển**, **SL thực nhận**, Chênh lệch (tự tính), Đánh dấu đủ (tự tính, chỉ xem), Số lô (chọn trong lô còn tồn của **kho xuất**, kèm "tồn còn lại"), Hạn sử dụng (tự hiện theo lô), Số yêu cầu / Số đơn hàng (chỉ khung trống).
5. **Quy tắc, chặn và thông báo** (nguyên văn):
   - Kho xuất trùng kho nhập: "Kho xuất và kho nhập không được trùng nhau. Xin vui lòng chọn lại" (`MessageResources.Kho.cs:293`).
   - Trùng số phiếu: hộp hỏi "Số phiếu điều chuyển <PDC00003> đã tồn tại. Bạn có muốn chương trình tự động tăng Số phiếu điều chuyển không?" (Không/Đồng ý); mã lỗi `KHO_TRANSFER_CODE_DUPLICATED` "Số phiếu điều chuyển đã tồn tại".
   - SL thực nhận lớn hơn SL điều chuyển ở một dòng: "SL thực nhận của mã hàng <HH00015> đang vượt quá SL điều chuyển. Vui lòng kiểm tra lại." và **không lưu** (`MessageResources.Kho.cs:300`; kiểm tra tại `KhoApi/Services/TransferReceipts/TransferReceiptRules.cs:303`).
   - Vượt tồn kho xuất: ba tầng thông báo `KHO_TRANSFER_STOCK_NOT_ALLOWED` / `KHO_TRANSFER_LOT_STOCK_NOT_ALLOWED` / `KHO_TRANSFER_SPEC_STOCK_NOT_ALLOWED` (nguyên văn ở `dckklr-truong-hop.md`).
   - Hai người cùng lấy hết tồn: người sau gặp `KHO_STOCK_NEGATIVE_NOT_ALLOWED` (M16).
   - Người khác đã sửa phiếu: `KHO_TRANSFER_CHANGED_NOT_ALLOWED` "Phiếu đã bị người khác sửa, vui lòng tải lại phiếu rồi thao tác lại" (hộp "Tải lại phiếu").
   - Chỉ chọn kho còn sử dụng; chọn chi nhánh thì kho phải thuộc chi nhánh (`KHO_RECEIPT_WAREHOUSE_BRANCH_INVALID`).
   - Combo: dòng combo chỉ để tính ra hàng con, **không ghi tồn**; combo không có hàng con thì lỗi `KHO_TRANSFER_COMBO_EMPTY_INVALID`.
   - Đang có kiểm kê đóng băng cặp (hàng, kho) liên quan: `KHO_STOCK_FROZEN_NOT_ALLOWED` (M11).
6. **Công thức**: SL theo ĐVT chính; Chênh lệch; Tình trạng thực hiện; Đánh dấu đủ: xem F1-F4 trong `dckklr-cong-thuc.md`. Tóm tắt: Chênh lệch = SL điều chuyển − SL thực nhận (đều theo ĐVT chính). Âm hiện chữ đỏ trong ngoặc, ví dụ `(3,00)`.
7. **Các trường hợp**:
   - Phổ biến: lập phiếu với SL thực nhận = 0 → tình trạng "Chờ nhập kho", kho xuất bị trừ ngay. Khi hàng tới, mở **Sửa**, điền SL thực nhận → kho nhập được cộng.
   - Làm một phần: nhập thực nhận nhỏ hơn điều chuyển → "Nhập một phần", chênh lệch chưa nằm ở kho nào (xem M5).
   - Nút **Điều chuyển đủ tất cả VTHH**: đặt SL thực nhận = SL điều chuyển mọi dòng.
   - **Nhân bản**: số phiếu và ngày mới, Lệnh điều động số = số phiếu mới, SL thực nhận về 0, bỏ tham chiếu, không chép tệp đính kèm.
   - Lỗi thường gặp: quên chọn lô (hàng có lô), SL xuất quy cách vượt tồn, trùng số phiếu.
   - Đính kèm: khung hiện nhưng báo "đang phát triển".
8. **Liên kết**: M5 (xem), M6 (quy cách), M16 (ghi sổ), Danh mục Kho/Hàng hóa/Nhân viên/Phương tiện/Đơn vị.

**Tình trạng triển khai**: chạy thật (Đính kèm, danh sách chọn số yêu cầu/đơn đặt hàng chỉ giao diện).

---

## M5. Màn xem phiếu điều chuyển + hộp Xử lý chênh lệch

1. **Mục đích**: xem phiếu ở dạng chỉ đọc và, nếu hàng nhận thiếu, **đưa phần thiếu về lại một kho** bằng một phiếu "Nhập kho xử lý chênh lệch".
2. **Ai dùng**: thủ kho, kế toán kho; sau khi đã biết nguyên nhân chênh lệch (hao hụt, nhầm, thất lạc...).
3. **Thao tác**: ở danh sách bấm **Số phiếu điều chuyển** → màn xem (trường nền xám). Nút: **Lịch sử hoạt động**, **In** (menu 3 mục, báo "đang phát triển"), **Tiện ích** (Nhật ký truy cập · Nhân bản · Xóa), **Sửa**. Ở góc phải khung Hàng hóa: nút **Xử lý chênh lệch** (chỉ hiện khi còn dòng cần xử lý; điều kiện "có quyền sửa" của giao diện hiện luôn đúng). Hộp Xử lý chênh lệch: chọn **Nhập tại kho nhập** (mặc định) hoặc **Nhập tại kho xuất**; ô **Nguyên nhân chênh lệch\*** (bắt buộc, nhiều dòng); ô "Chọn tất cả các hàng hóa cần xử lý"; tìm kiếm; bảng có ô tích (Mã hàng · Tên hàng · SL điều chuyển · SL thực nhận · SL chênh lệch); nút **Hủy / Xử lý chênh lệch**.
4. **Trường quan trọng**: Nguyên nhân chênh lệch (bắt buộc, tối đa 1000 ký tự); các dòng được tích; hướng nhập (kho nhập/kho xuất).
5. **Quy tắc, chặn**:
   - Chỉ xử lý được dòng hàng thường (kể cả hàng con combo, nhưng hàng con chỉ chọn qua ô "Chọn tất cả") có chênh lệch lớn hơn 0 và chưa xử lý (`TransferReceiptRules.cs:537-538`). Dòng combo không xử lý.
   - Không có nguyên nhân: "Nguyên nhân chênh lệch không được để trống".
   - Không chọn dòng nào: "Vui lòng chọn ít nhất một hàng hóa cần xử lý chênh lệch".
   - Không còn dòng nào: "Phiếu điều chuyển không còn hàng hóa nào cần xử lý chênh lệch" (nút ẩn).
   - Sau khi đã sinh phiếu nhập xử lý, phiếu điều chuyển **bị khóa sửa/xóa** cho tới khi xóa phiếu nhập đó.
   - Tình trạng thực hiện **không đổi** sau xử lý (vẫn "Nhập một phần").
6. **Công thức**: SL nhập của phiếu xử lý = SL chênh lệch theo ĐVT chính (F13).
7. **Trường hợp**: xử lý từng phần (mỗi lần một kho cho các dòng đã tích; dòng còn lại làm lần khác); xóa phiếu nhập xử lý → các dòng thuộc nó về "Chưa xử lý" và phiếu điều chuyển sửa/xóa lại được; hai người cùng bấm → người sau gặp "Phiếu đã bị người khác sửa..." (không có transaction: hệ thống xóa phiếu nhập vừa tạo nếu bước sau lỗi, `Docs/Phieu-dieu-chuyen.md` mục 11.5).
8. **Liên kết**: màn Nhập kho (phiếu loại "Nhập kho xử lý chênh lệch", số `PNK…`, cột Phiếu điều chuyển); sổ tồn (cộng vào kho đã chọn theo **Ngày điều chuyển**, `TransferReceiptService.cs:451`).

**Tình trạng triển khai**: chạy thật (In/Đính kèm chưa làm).

---

## M6. Hộp "Chọn mã quy cách" (trong phiếu điều chuyển)

1. **Mục đích**: với hàng có **mã quy cách** (màu, kích thước, số khung/serial...), chọn từng tổ hợp quy cách và số lượng xuất/nhập của nó.
2. **Ai dùng**: thủ kho khi lập hoặc cập nhật phiếu có hàng quy cách.
3. **Thao tác**: ở dòng hàng bấm ô **Mã quy cách** → hộp có ô tích, các cột quy cách của hàng, **Số lượng tồn · Số lượng xuất · Số lượng nhập · Chênh lệch**, dòng tổng, tìm kiếm, nút **Nhập đủ tất cả mã quy cách**, **Hủy / Chọn**.
4. **Trường**: Số lượng xuất (mặc định 0), Số lượng nhập (mặc định 0); chỉ dòng có xuất lớn hơn 0 được chọn và gửi lên.
5. **Quy tắc**: xuất không vượt tồn của kho xuất: "Số lượng mã quy cách không được vượt quá số lượng tồn."; nhập không vượt xuất (`KHO_TRANSFER_SPEC_RECEIVED_INVALID`: "Số lượng nhập của mã quy cách phải từ 0 và không vượt quá số lượng xuất (hàng có serial: 0 hoặc 1)"); hàng serial: số nguyên (xuất 1 khi tích). SL của dòng hàng bị khóa và bằng tổng các dòng quy cách; lệch tổng: `KHO_TRANSFER_SPEC_RECEIVED_QUANTITY_INVALID`.
6. **Công thức**: SL điều chuyển của dòng = tổng xuất; SL thực nhận = tổng nhập; phần dư làm tròn khi đổi sang ĐVT chính dồn vào dòng quy cách cuối cùng có số lượng (F5).
7. **Trường hợp**: bấm "Nhập đủ tất cả" → nhập = xuất; quy cách serial chỉ nhận 0 hoặc 1.
8. **Liên kết**: M4; tồn theo quy cách trong sổ (M16).

**Tình trạng triển khai**: chạy thật.

---

## M7. Tab Điều chuyển nhiều kho

1. **Mục đích**: một phiếu chuyển hàng mà **từng dòng có kho xuất/kho nhập riêng** (ví dụ dòng 1 từ kho A sang kho C, dòng 2 từ kho B sang kho C). Số phiếu `PDCNK00001…`.
2. **Ai dùng**: thủ kho/điều phối khi gom nhiều chuyến vào một chứng từ.
3. **Thao tác**: giống tab Điều chuyển (M3-M6). Khác: danh sách có cột **Chi nhánh** (một chi nhánh chung) và cột Kho xuất/Kho nhập hiện danh sách kho của các dòng (bỏ trùng); **không có** cột Loại chứng từ, Địa chỉ kho. Form: không có ô nguồn lập, chỉ ô "Nhập số đơn đặt hàng" (khung trống); không có Kho xuất/Kho nhập ở đầu phiếu; mỗi dòng có **Kho xuất · Địa chỉ kho xuất · Kho nhập · Địa chỉ kho nhập**. Màn xem **không có nút In**. Khung Chi tiết hàng hóa có thêm 5 cột chỉ giao diện (Chiều dài, Chiều rộng, Chiều cao, Bán kính, Lượng điều chuyển; luôn 0, không lưu).
4. **Trường**: như M4, cộng Chi nhánh (không bắt buộc) và kho từng dòng (bắt buộc ở dòng hàng thường và hàng con combo).
5. **Quy tắc**: kho xuất và kho nhập **trên cùng một dòng** phải khác nhau: "Kho xuất và kho nhập không được trùng nhau. Xin vui lòng chọn lại."; nếu đã chọn Chi nhánh thì kho của dòng phải thuộc chi nhánh đó (đổi chi nhánh khi dòng đã có kho khác chi nhánh thì hỏi rồi xóa kho/lô/quy cách của dòng). Kiểm thiếu hàng **cộng dồn** các dòng cùng (kho xuất, hàng, lô, hạn, quy cách). Số phiếu không được trùng với cả phiếu loại giữa các kho. Phiếu của hai tab không thấy nhau: gọi nhầm tab thì `KHO_TRANSFER_NOT_FOUND` "Không tìm thấy phiếu điều chuyển" (`TransferReceiptService` lọc theo loại; Docs `Phieu-dieu-chuyen-nhieu-kho.md` mục 6.1).
6. **Công thức**: như M4 (ghi sổ từng dòng theo kho của chính dòng). Tình trạng chỉ có 3 giá trị, không có "(Trống)".
7. **Trường hợp**: Xử lý chênh lệch tạo **một** phiếu nhập, mỗi dòng mang kho của dòng điều chuyển tương ứng (kho nhập hoặc kho xuất tùy lựa chọn); tham chiếu hiện `PDCNK…`.
8. **Liên kết**: như M4; API gốc riêng `api/kho/v1/transfer-receipts/multi` (`MultiTransferReceiptsController.cs:19`).

`[ĐÃ XÁC MINH]` một chứng từ ghi sổ với loại `TransferReceipt` (cùng với giữa các kho): `KhoApi/Share/Enums/Kho/StockEnums.cs:15-16`; kho theo dòng: `TransferReceiptRules.FromWarehouseOf/ToWarehouseOf` được `TransferReceiptPostings.cs:34-60` gọi.

**Tình trạng triển khai**: chạy thật (BE thử Mongo thật theo Docs; FE chưa thử trình duyệt).

---

## M8. Tab Quy trình (Điều chuyển)

1. Mục đích: dự định là nơi mô tả quy trình; **hiện để trống hoàn toàn** (không có chữ "đang phát triển").
2-8. Không có thao tác, trường, quy tắc, công thức hay liên kết.

**Tình trạng triển khai**: chưa làm.

---

## M9. Trang Kiểm kê (3 tab) + tab Yêu cầu kiểm kê

### Trang Kiểm kê
1. **Mục đích**: gom việc **kiểm đếm hàng thực tế so với sổ**. Ba tab: **Yêu cầu kiểm kê · Kiểm kê · Quy trình**.
2. **Ai dùng**: quản lý kho (ra yêu cầu), thủ kho/tổ kiểm kê (làm phiếu). Mã quyền `kiem-ke` (chưa kiểm tra thật).
3. **Thao tác**: Hoạt động kho → Kiểm kê. Tab mở sẵn là **Kiểm kê** (không phải tab đầu); tab Yêu cầu kiểm kê mở bằng `?tab=yeu-cau-kiem-ke` hoặc bấm tab. `[ĐÃ XÁC MINH]` `KiemKePage.tsx:29`.
4-8. Chỉ là khung chứa tab. Lệch: Docs `Kiem-ke.md` dòng 3 còn ghi "trang giữ chỗ, chưa code" nhưng thực tế đã code (xem `dckklr-lech.md`).

### Tab Yêu cầu kiểm kê
1. **Mục đích**: ghi nhận "cần kiểm kê kho nào, đến ngày nào, kiểm theo gì" rồi **sinh phiếu kiểm kê** từ đó. Yêu cầu không tham gia quy trình kiểm đếm; nó chỉ nhận lại trạng thái từ phiếu. Số yêu cầu `YCKK00001…`.
2. **Ai dùng**: quản lý kho/kế toán kho ra yêu cầu; thủ kho thực hiện.
3. **Thao tác**: ô Tìm kiếm (số yêu cầu, mục đích, kiểm kê kho, chi nhánh, tham chiếu); lọc **Thời gian** theo Ngày yêu cầu (mặc định "Tháng này"); lọc **Trạng thái** nhiều lựa chọn + "Đặt lại mặc định"; Làm mới; Xuất Excel (báo "đang phát triển"); Thiết lập bảng; **Thêm**. Nút cuối dòng theo trạng thái:
   - **Chưa thực hiện**: Sửa · Hoàn thành · menu "…" (**Kiểm kê**, **Nhân bản**, **Xóa**).
   - **Đang thực hiện**: Hoàn thành (chỉ khi chưa có phiếu hoặc phiếu còn Chưa thực hiện) · Nhân bản.
   - **Hoàn thành**: Nhân bản.
   Bấm Số yêu cầu: Chưa thực hiện thì sửa được; trạng thái khác mở **chỉ đọc** (chỉ còn Đóng và Nhật ký).
4. **Trường (form)**: Ngày yêu cầu\* (hôm nay), Số yêu cầu\* (tự sinh, sửa được, không trùng), **Kho kiểm kê\*** (chọn **một** kho), Chi nhánh (tự điền theo kho), **Kiểm kê đến ngày\*** (hôm nay), Mục đích (tự điền "Yêu cầu kiểm kê hàng hóa dd/MM/yyyy"), Trạng thái (mờ, mặc định Chưa thực hiện), Hạn kiểm kê (không bắt buộc), **Kiểm kê theo** (Tất cả VTHH / Theo nhóm VTHH / Vật tư hàng hóa), Chi tiết theo (không tích / Số lô, HSD / Mã quy cách / Số lô, HSD và Mã quy cách), Tham chiếu (chỉ xem).
5. **Quy tắc, chặn** (nguyên văn):
   - Hạn kiểm kê trước Ngày yêu cầu: "Hạn kiểm kê không được trước ngày yêu cầu".
   - Số yêu cầu trùng: "Số yêu cầu kiểm kê đã tồn tại. Vui lòng kiểm tra lại".
   - Sửa khi không còn Chưa thực hiện: "Chỉ sửa được yêu cầu kiểm kê ở trạng thái Chưa thực hiện".
   - Xóa khi không còn Chưa thực hiện: "Không xóa được yêu cầu kiểm kê ở trạng thái {trạng thái}" (ví dụ "...ở trạng thái Đang thực hiện").
   - Bấm Kiểm kê mà không có hàng đủ điều kiện: "Không có vật tư hàng hóa nào đủ điều kiện để lập phiếu kiểm kê theo yêu cầu này" (yêu cầu giữ nguyên Chưa thực hiện, không sinh phiếu).
   - Hoàn thành tay khi phiếu đang kiểm kê: "Phiếu kiểm kê {số phiếu} đang kiểm kê nên không hoàn thành yêu cầu bằng tay được. Hãy hoàn thành phiếu kiểm kê".
   - Người khác vừa đổi: "Yêu cầu kiểm kê vừa được người khác thay đổi. Vui lòng tải lại".
   - `[ĐÃ XÁC MINH]` quy tắc nút: `KhoApi/Services/StocktakeRequests/StocktakeRequestRules.cs:156-186`; thông báo: `MessageResources.Kho.cs:455-470`.
6. **Công thức**: không có số liệu; trạng thái yêu cầu đồng bộ ngược từ phiếu (bảng trong `dckklr-luong.md`, Luồng 4).
7. **Trường hợp**: Nhân bản (mở form Thêm điền sẵn, ngày hôm nay, số mới, bỏ tham chiếu); phiếu bị xóa → yêu cầu về Chưa thực hiện, bỏ tham chiếu; phiếu hoàn thành → yêu cầu tự Hoàn thành (kể cả yêu cầu đã Hoàn thành tay); phiếu lùi trạng thái hoặc bắt đầu → yêu cầu "Đang thực hiện". Xóa hàng loạt: yêu cầu không đủ điều kiện nằm trong danh sách "không xóa được".
8. **Liên kết**: tạo phiếu kiểm kê (M10) qua `POST {id}/stocktake`; cột Tham chiếu của yêu cầu là số phiếu kiểm kê, bấm để mở phiếu.

**Tình trạng triển khai**: chạy thật (BE có test thuần 38 test; FE chưa thử trình duyệt; chưa thử với dữ liệu thật theo Docs `Yeu-cau-kiem-ke.md` mục 8; Xuất Excel chưa làm).

---

## M10. Tab Kiểm kê: danh sách + hộp "Thêm phiếu kiểm kê"

1. **Mục đích**: danh sách các **phiếu kiểm kê** (số `PKK00001…`) và nơi tạo phiếu mới. Phiếu chụp danh sách hàng và **số liệu sổ sách đến một ngày** để người kiểm đối chiếu với số đếm thực tế.
2. **Ai dùng**: thủ kho, tổ kiểm kê, kế toán kho.
3. **Thao tác**:
   - Thanh công cụ: Tìm kiếm; **Thời gian** (theo Ngày kiểm kê; mặc định "Tất cả"); **Tình trạng thực hiện** (Chưa thực hiện, Đang kiểm kê, Hoàn thành kiểm kê); Làm mới; Xuất Excel (chưa làm); Thiết lập bảng; **Thêm**. Tích nhiều dòng → **Xóa** hàng loạt.
   - Cột: Số phiếu kiểm kê · Ngày kiểm kê · Mục đích · Kho kiểm kê (nhiều kho cách nhau dấu `;`) · Chi nhánh · Kiểm kê đến ngày · Kết luận · Tình trạng thực hiện · Trạng thái khóa kiểm kê (ổ khóa đỏ = Khóa, xanh = Không khóa) · Đã xử lý (ô tích) · Chi tiết theo · Tham chiếu; mặc định ẩn: Kiểm kê theo, Người tạo, Ngày tạo, Người sửa, Ngày sửa.
   - Nút cuối dòng theo tình trạng (do BE trả `allowedActions`, `StocktakeRules.cs:238-266`):

| Tình trạng | Nút |
|---|---|
| Chưa thực hiện | Bắt đầu kiểm kê · Đóng băng hàng hóa / Hủy đóng băng · Xóa (và Lập phiếu nhập/xuất nếu có dòng lệch) |
| Đang kiểm kê | Đóng băng / Hủy đóng băng · Nhập kết quả · Lấy lại số tồn (trong phiếu) · Hoàn thành kiểm kê · Xóa |
| Hoàn thành kiểm kê | Cập nhật tình trạng · Xóa (và Lập phiếu nhập/xuất nếu còn dòng lệch chưa có phiếu) |

   - Hộp **Thêm phiếu kiểm kê**: Chi nhánh, **Kho kiểm kê\*** (chọn nhiều), **Kiểm kê đến ngày\*** (hôm nay), Mục đích, **Kiểm kê theo** (Tất cả VTHH / Theo nhóm VTHH / Vật tư hàng hóa), ô Nhóm VTHH hoặc Vật tư hàng hóa tương ứng, **Chi tiết theo** (ô tích + chọn một). Nút Hủy/Lưu; lưu xong mở luôn phiếu vừa tạo.
4. **Trường quan trọng**: Kiểm kê đến ngày quyết định số sổ sách; Chi tiết theo quyết định **loại phiếu**: không tích = loại 0 (chỉ theo hàng), Số lô/HSD = loại 1, Mã quy cách = loại 2, cả hai = loại 3.
5. **Quy tắc, chặn** (nguyên văn):
   - Kho không thuộc chi nhánh: "Kho <X> không thuộc Chi nhánh <Y>. Vui lòng kiểm tra lại!".
   - Thiếu trường: "<Kho kiểm kê> không được để trống.", "<Kiểm kê đến ngày> không được để trống.", "<Chi nhánh> không được để trống.", "<Nhóm VTHH> không được để trống.", "<Vật tư hàng hóa> không được để trống.".
   - Xóa phiếu đã có phiếu xử lý: "Phiếu kiểm kê đã phát sinh xử lý chênh lệch {số phiếu}. Bạn phải xóa các phiếu nhập/xuất trước khi xóa phiếu kiểm kê." (FE hiện hộp "Xóa không thành công").
   - Lùi trạng thái khi đã có phiếu xử lý: "Phiếu kiểm kê đã phát sinh xử lý chênh lệch {số phiếu}. Bạn phải xóa các phiếu nhập/xuất trước khi cập nhật tình trạng." (hộp "Không thể cập nhật tình trạng", nút Đã hiểu).
   - Đóng băng/Hủy đóng băng phiếu đã Hoàn thành: "Phiếu đã hoàn thành kiểm kê nên không đóng băng hoặc hủy đóng băng được".
   - Bắt đầu sai tình trạng: "Chỉ bắt đầu kiểm kê được phiếu ở tình trạng Chưa thực hiện". Hoàn thành sai tình trạng: "Chỉ hoàn thành kiểm kê được phiếu ở tình trạng Đang kiểm kê".
   - Đóng băng: hộp "Cảnh báo!" nội dung "Chương trình sẽ tạm khóa nhập, xuất và chuyển kho đối với các mặt hàng đang kiểm kê để đảm bảo số lượng hàng hóa theo từng kho và vị trí không bị thay đổi trong quá trình kiểm kê. Bạn có chắc chắn muốn đóng băng hàng hóa trên chứng từ này không?" (nguồn: Docs `Kiem-ke.md` mục 3.2).
6. **Công thức**: hàng nào vào phiếu và số sổ sách (F8, F9).
7. **Trường hợp**: bộ lọc ra 0 hàng vẫn cho lưu; danh sách hàng **chụp lúc lưu** (hàng tồn 0 lúc tạo, sau này có tồn cũng không vào phiếu); cho tạo trùng phiếu; chọn nhóm VTHH không lấy nhóm con.
8. **Liên kết**: M9 (Yêu cầu), M11, M12, sổ tồn (đọc số sổ sách theo ngày), cơ chế đóng băng (chặn Nhập/Xuất/Điều chuyển/Lắp ráp-Tháo dỡ).

**Tình trạng triển khai**: chạy thật nhưng **chưa thử trên Mongo thật** (Docs `Kiem-ke.md` mục 7.6; FE chưa thử trình duyệt); Xuất Excel, Nhập kết quả từ Excel, In, Đính kèm, ghép Tham chiếu thủ công chưa làm.

---

## M11. Phiếu kiểm kê: xem và Nhập kết quả

1. **Mục đích**: nhập số đếm thực tế từng dòng, xem chênh lệch so với sổ, kết luận, rồi hoàn thành. Phiếu có 3 tab con: **Vật tư hàng hóa**, **Vật tư, hàng hóa ngoài danh sách**, **Thành viên tham gia**.
2. **Ai dùng**: tổ kiểm kê, thủ kho.
3. **Thao tác**: bấm **Bắt đầu kiểm kê** (hộp xác nhận) → tình trạng "Đang kiểm kê" → **Nhập kết quả** → nhập cột **Theo kiểm kê**, **Còn tốt 100%**, **Kém phẩm chất**, **Mất phẩm chất**, **Ghi chú**; đổi ĐVT (loại 0 và 1) → **Lưu** (được nhiều lần) → **Hoàn thành kiểm kê**. Nút **Lấy lại số tồn** (cập nhật lại cột Theo sổ sách đến Kiểm kê đến ngày, giữ số đã nhập). Công tắc **Đóng băng hàng hóa**. Chân phiếu: Hủy · Lưu · Hoàn thành kiểm kê; In (chưa làm); Tiện ích (Nhật ký truy cập, Xóa).
4. **Trường**:
   - Sửa được: Mục đích, Số phiếu kiểm kê\*, Ngày kiểm kê\*, Tham chiếu (chỉ khung), Kết luận, ô Đã xử lý (tích tay khi chưa có phiếu xử lý).
   - Không sửa sau khi tạo: Chi nhánh, Kho kiểm kê, Kiểm kê theo, Chi tiết theo, Kiểm kê đến ngày.
   - Bảng hàng: # · Mã hàng · Tên hàng · ĐVT · (loại 1, 3: Số lô · Hạn sử dụng) · (loại 2, 3: Mã quy cách 1-5) · Tình trạng kiểm kê (Chưa kiểm kê/Đã kiểm kê) · Theo sổ sách · Theo kiểm kê · Chênh lệch · (cột quy đổi ĐVT chính ở loại 0, 1) · Còn tốt 100% · Kém phẩm chất · Mất phẩm chất · Ghi chú · Xử lý (Nhập kho/Xuất kho/Không xử lý).
   - Thành viên tham gia: chọn từ danh mục nhân viên (không nhập tay), tự điền SĐT, Email; **Vị trí công việc luôn trống** vì danh mục nhân viên chưa có nguồn này.
5. **Quy tắc, chặn**:
   - Chỉ nhập kết quả khi "Đang kiểm kê": "Chỉ nhập kết quả được khi phiếu ở tình trạng Đang kiểm kê". Lấy lại số tồn: "Chỉ lấy lại số tồn được khi phiếu ở tình trạng Đang kiểm kê".
   - Số đếm âm hoặc sai: "Số lượng của vật tư hàng hóa {0} không hợp lệ (phải là số không âm)."
   - Hàng serial (loại 2, 3): "Vật tư hàng hóa {0} theo dõi theo mã quy cách không được phép trùng. Bạn chỉ được nhập số lượng theo kiểm kê bằng 1." (thực tế BE chấp nhận 0 hoặc 1).
   - Trùng mã hàng giữa bảng chính và bảng ngoài danh sách (kiểm khi Lưu): "Đã tồn tại Mã hàng {0}. Vui lòng kiểm tra lại."
   - Hàng ngoài danh sách không hợp lệ: "Vật tư hàng hóa {0} không hợp lệ (phải còn sử dụng và không phải combo)."; thiếu lô/quy cách: "Vật tư hàng hóa {0} chưa nhập Số lô (kiểm kê theo lô) hoặc mã quy cách (kiểm kê theo quy cách). Vui lòng kiểm tra lại."; phiếu chọn "Vật tư hàng hóa" không có bảng ngoài danh sách: "Phiếu kiểm kê theo vật tư hàng hóa chỉ định không có vật tư hàng hóa ngoài danh sách".
   - Phẩm chất: tổng ba cột phải bằng Theo kiểm kê, nếu lệch giao diện cảnh báo "…đang không khớp… Bạn có muốn Lưu không?" (Hủy/Lưu); BE **không chặn** lệch này.
   - Hoàn thành khi còn dòng chưa nhập: các dòng đó lấy 0 và thành "Đã kiểm kê" sau khi người dùng đồng ý hộp cảnh báo; hộp xác nhận "Khi chuyển trạng thái hoàn thành kiểm kê sẽ không thể sửa lại kết quả kiểm kê…" (Không/Đã kiểm kê).
   - Hoàn thành tự **mở đóng băng**; Hoàn thành không đóng băng lại khi lùi.
   - `[ĐÃ XÁC MINH]` `StocktakeRules.cs:271-300` (Start/Complete), `:302-310` (Revert), `:312-333` (Freeze/Delete), `StocktakeService.cs:240`.
6. **Công thức**: Chênh lệch = Theo kiểm kê (ĐVT chính) − Theo sổ sách (ĐVT chính), làm tròn 2 chữ số; Xử lý theo dấu chênh lệch; Đã xử lý tự tính theo phiếu (F8, F9, F14).
7. **Trường hợp**: Lùi trạng thái ("Cập nhật tình trạng", chọn Chưa thực hiện hoặc Đang kiểm kê) chỉ khi chưa có phiếu xử lý; lùi giữ nguyên mọi kết quả đã nhập, không tự đóng băng lại. Hai người cùng mở: ai lưu sau gặp "Phiếu kiểm kê vừa được người khác thay đổi. Vui lòng tải lại phiếu". Hủy ở chế độ nhập bỏ mọi thay đổi chưa lưu.
8. **Liên kết**: M12; Yêu cầu kiểm kê (đồng bộ ngược); cơ chế đóng băng ở sổ tồn.

**Tình trạng triển khai**: chạy thật (chưa thử Mongo thật/trình duyệt); Excel, In, Đính kèm chưa làm.

---

## M12. Lập phiếu Nhập khác / Xuất khác từ phiếu kiểm kê (xử lý chênh lệch)

1. **Mục đích**: làm cho **sổ tồn khớp thực tế** bằng cách tạo phiếu nhập (phần thừa) và/hoặc phiếu xuất (phần thiếu). Đây là **bước duy nhất làm đổi tồn** sau kiểm kê, và là tùy chọn.
2. **Ai dùng**: thủ kho/kế toán kho sau khi duyệt kết quả.
3. **Thao tác**: ở phiếu (tình trạng Chưa thực hiện hoặc Hoàn thành kiểm kê) bấm **Lập phiếu nhập** hoặc **Lập phiếu xuất** → mở form Nhập khác/Xuất khác điền sẵn: loại phiếu "Nhập khác"/"Xuất khác", diễn giải **"Kiểm kê phát hiện thừa"**/**"Kiểm kê phát hiện thiếu"**, Tham chiếu = số phiếu kiểm kê, chi nhánh theo phiếu kiểm kê, **kho để trống** (người dùng chọn), dòng hàng **gộp theo mã hàng** với SL = tổng |chênh lệch| và ĐVT chính. Người dùng chọn kho/lô (xuất chọn lô có tồn, nhập gõ lô mới) rồi Lưu.
4. **Trường**: kho (bắt buộc, tự chọn), lô, quy cách.
5. **Quy tắc**: phiếu không có dòng lệch: "Phiếu kiểm kê không có dòng chênh lệch cần nhập hoặc xuất kho" (`KHO_STOCKTAKE_ADJUSTMENT_EMPTY_NOT_ALLOWED`); hướng sai: "Hướng lập phiếu không hợp lệ (chỉ nhận in hoặc out)". Phiếu nhập/xuất tạo từ kiểm kê **được miễn** chặn đóng băng của chính phiếu kiểm kê đó (nhưng bị chặn bởi phiếu kiểm kê khác đang đóng băng cùng cặp hàng-kho). Phiếu chỉ được tham chiếu phiếu kiểm kê nếu là Nhập khác/Xuất khác: `KHO_RECEIPT_STOCKTAKE_REFERENCE_INVALID` / `KHO_ISSUE_STOCKTAKE_REFERENCE_INVALID`. Phiếu xuất vẫn qua kiểm tồn như thường: không xuất âm.
6. **Công thức**: F14 (gộp theo mã hàng, SL = |chênh lệch| theo ĐVT chính).
7. **Trường hợp**: hàng vừa có dòng thừa vừa có dòng thiếu nằm ở cả hai phiếu; "Đã xử lý" tự tích khi đã lập đủ các phiếu theo hướng cần (F9); xóa một trong hai phiếu → bỏ tích Đã xử lý và nút lập phiếu hiện lại; xóa hết phiếu thì phiếu kiểm kê xóa/lùi được.
8. **Liên kết**: Nhập kho/Xuất kho (phiếu Nhập khác = loại 3, Xuất khác = loại 3), sổ tồn.

**Tình trạng triển khai**: chạy thật (FE chưa thử trình duyệt; chip tham chiếu ở phiếu kiểm kê không bấm mở được phiếu nhập/xuất, Docs `Kiem-ke.md` mục 8.3).

---

## M13. Tab Quy trình (Kiểm kê)

Để trống hoàn toàn như M8. `[ĐÃ XÁC MINH]` `KiemKePage.tsx:173` (chú thích "Tab Quy trình để trống"). **Tình trạng triển khai**: chưa làm.

---

## M14. Tab Lệnh lắp ráp

1. **Mục đích**: ra lệnh "lắp **thành phẩm** từ **linh kiện**" (ví dụ lắp 3 bộ bàn ghế từ chân, mặt, ốc) và **theo dõi** đã xuất linh kiện, đã nhập thành phẩm bao nhiêu so với yêu cầu. Số lệnh `LLR00001…`. **Lệnh không đổi tồn**; tồn đổi khi lập phiếu Xuất khác (linh kiện ra) và Nhập khác (thành phẩm vào).
2. **Ai dùng**: quản lý sản xuất/lắp ráp, thủ kho.
3. **Thao tác**:
   - Danh sách: Tìm kiếm; **Thời gian** (theo Ngày lập lệnh); Làm mới; Xuất Excel (chưa làm); Thiết lập bảng; **Thêm**. Không có lọc tình trạng. Cột: Số lệnh lắp ráp · Ngày lập lệnh · Kho xuất · Kho nhập · Phiếu xuất kho · Phiếu nhập kho · Diễn giải · Tham chiếu · (ẩn) Ngày tạo, Người tạo, Ngày sửa, Người sửa. Rê chuột dòng: nút **Lập phiếu nhập**, **Lập phiếu xuất**, menu "…" (**Nhân bản**, **Xóa**). Tích nhiều: chỉ **Xóa**.
   - Khung Chi tiết hàng hóa: thành phẩm của lệnh (# · Mã thành phẩm · Tên thành phẩm · ĐVT · Số lượng yêu cầu · Số lượng đã nhập + cột theo ĐVT chính).
   - Form: **Kho xuất · Kho nhập · Số lệnh lắp ráp\* · Ngày lập lệnh\* · Diễn giải · Tham chiếu**; hai bảng cạnh nhau (kéo thanh giữa): **Thành phẩm** (bên trái) và **Linh kiện lắp ráp** (bên phải). Bấm dòng thành phẩm thì bảng linh kiện hiện linh kiện của dòng đó.
   - Màn xem: nút Lập phiếu xuất/nhập, Sửa, Tiện ích (Nhật ký truy cập, Nhân bản, Xóa).
4. **Trường quan trọng**: Thành phẩm phải là hàng còn sử dụng có tính chất **Thành phẩm**; linh kiện là mọi hàng còn sử dụng trừ Combo; SL yêu cầu lớn hơn 0 (tối đa 4 chữ số lẻ). **Số lượng đã nhập / đã xuất không sửa tay**: tự tính từ các phiếu tham chiếu lệnh.
5. **Quy tắc, chặn** (nguyên văn):
   - Lập phiếu nhập khi chưa có phiếu xuất: "Bạn phải lập chứng từ phiếu xuất kho hàng hóa để lắp ráp trước. Xin vui lòng chọn lại." (`AssemblyOrderRules.cs:426`).
   - Lập phiếu xuất khi lệnh chưa có linh kiện: "Lệnh lắp ráp chưa có linh kiện nào để lập phiếu xuất kho".
   - Đã xuất đủ/thừa: "Các hàng hóa đã xuất đủ, không còn hàng cần lập phiếu xuất"; đã nhập đủ/thừa: "Các hàng hóa đã nhập đủ, không còn hàng cần lập phiếu nhập".
   - Xóa lệnh đã có phiếu: "Lệnh lắp ráp đã phát sinh phiếu nhập <PNK00049;PNK00050>, phiếu xuất <PXK00024;PXK00025;PXK00026>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này." (hộp "Xóa không thành công"; xóa hàng loạt liệt kê lệnh không xóa được).
   - Sửa lệnh đã có phiếu: FE hỏi "Cảnh báo!" "Lệnh lắp ráp này đã phát sinh Phiếu nhập số <…>, Phiếu xuất số <…>. Bạn sẽ không sửa được các thông tin về thành phẩm. Bạn có muốn sửa chứng từ này không?"; đồng ý thì bảng Thành phẩm chỉ đọc. BE: `KHO_ASSEMBLY_PRODUCT_LOCKED_NOT_ALLOWED` "Lệnh lắp ráp đã phát sinh phiếu nhập hoặc phiếu xuất nên không sửa được các thông tin về thành phẩm"; xóa/đổi hàng dòng linh kiện đã xuất: "Linh kiện <{0}> đã có phiếu xuất nên không được xóa hoặc đổi hàng của dòng này"; hạ SL linh kiện dưới số đã xuất: "Số lượng yêu cầu của linh kiện <{0}> không được thấp hơn số lượng đã xuất".
   - Xuất/nhập vượt yêu cầu khi lưu phiếu: hộp "Số lượng xuất vượt quá yêu cầu của lệnh lắp ráp" / "Số lượng nhập vượt quá yêu cầu của lệnh lắp ráp" (Hủy/Tiếp tục; Tiếp tục thì vẫn lưu). Phiếu xuất vẫn bị chặn nếu thiếu tồn.
   - Người khác sửa trước: "Lệnh đã bị người khác sửa, vui lòng tải lại lệnh rồi thao tác lại".
   - Mã lỗi khác: xem bảng ở `dckklr-truong-hop.md`.
6. **Công thức**: SL linh kiện = SL thành phẩm (ĐVT chính) × SL định mức, làm tròn 4 chữ số (**do giao diện tính**, BE lưu đúng số giao diện gửi); đã xuất/đã nhập theo từng dòng; thừa/thiếu (F10, F11).
7. **Trường hợp**: xuất thiếu → lập thêm phiếu xuất cho linh kiện còn thiếu; hàng đủ/thừa bỏ khỏi phiếu mới; thành phẩm có thể thêm ở nhiều dòng; thành phẩm không bắt buộc có linh kiện (nhưng muốn lập phiếu xuất phải có ít nhất một linh kiện). Nhân bản: chép kho, diễn giải, thành phẩm, linh kiện; số đã nhập/xuất về 0, không chép tham chiếu phiếu. Xóa phiếu → lệnh tự tính lại số đã xuất/nhập (tính lúc đọc, không lưu cứng).
8. **Liên kết**: phiếu Xuất khác/Nhập khác (tham chiếu `AssemblyOrder`), định mức nguyên vật liệu ở Danh mục hàng hóa, sổ tồn.

**Tình trạng triển khai**: chạy thật (BE thử Mongo thật; FE chưa thử trình duyệt; Xuất Excel, Đính kèm chưa làm; "Thêm nhanh (F9)" không làm).

---

## M15. Tab Lệnh tháo dỡ

1. **Mục đích**: ngược với lắp ráp: **tháo một hàng hóa/thành phẩm ra các thành phần** (ví dụ tháo 2 bộ máy thành ốc, bo mạch). Số lệnh `LTD00001…`. Cùng nơi lưu với lắp ráp (thêm trường `Kind`).
2. **Ai dùng**: như M14.
3. **Thao tác**: giống M14. Khác: cột "Số lệnh tháo dỡ"; ô **Kho nhập** đứng trước **Kho xuất**; bảng trái **Hàng hóa** (bị tháo; có cột "Số lượng đã xuất"), bảng phải **Thành phẩm tháo dỡ** (thu được; có cột "Số lượng đã nhập"). Hàng hóa chọn hàng còn sử dụng có tính chất Hàng hóa hoặc Thành phẩm, không Combo. Thành phẩm tháo dỡ chọn mọi hàng còn sử dụng trừ Combo.
4. **Trường**: hàng hóa là thành phẩm có định mức thì bảng phải tự hiện thành phẩm tháo dỡ theo định mức; hàng không có định mức thì có **một dòng gợi ý trống** để tự chọn.
5. **Quy tắc, chặn**:
   - Hàng hóa chưa có thành phẩm tháo dỡ: "Hàng hóa <{0}> chưa có thành phẩm tháo dỡ. Vui lòng nhập." (tô đỏ dòng).
   - Lập phiếu nhập khi chưa có phiếu xuất: "Bạn phải lập chứng từ phiếu xuất kho hàng hóa để tháo dỡ trước. Xin vui lòng chọn lại."
   - Xóa: "Lệnh tháo dỡ đã phát sinh phiếu nhập <{0}>, phiếu xuất <{1}>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này."
   - Sửa khi đã có phiếu: bảng Hàng hóa khóa hoàn toàn (`KHO_DISASSEMBLY_GOODS_LOCKED_NOT_ALLOWED`), bảng Thành phẩm tháo dỡ sửa được nhưng không xóa/đổi hàng dòng đã nhận ("Thành phẩm tháo dỡ <{0}> đã có phiếu nhập nên không được xóa hoặc đổi hàng của dòng này") và không hạ SL dưới số đã nhập ("Số lượng yêu cầu của thành phẩm tháo dỡ <{0}> không được thấp hơn số lượng đã nhập").
   - Đã đủ: "Các hàng hóa đã xuất đủ, không còn hàng cần lập phiếu xuất" / "Các thành phẩm tháo dỡ đã nhập đủ, không còn hàng cần lập phiếu nhập".
   - Phiếu xuất khác xuất **Hàng hóa**; phiếu nhập khác nhập **Thành phẩm tháo dỡ**. Diễn giải mặc định: "Xuất kho để tháo dỡ" / "Nhập kho thành phẩm tháo dỡ" khi lệnh để trống diễn giải.
6. **Công thức**: SL thành phẩm tháo dỡ sinh từ định mức = SL hàng hóa (ĐVT chính) × định mức; chỉ dòng sinh từ định mức tự tính lại khi sửa SL hàng hóa, dòng thêm tay giữ nguyên (F10).
7. **Trường hợp**: số lệnh duy nhất trong cả hai loại (trùng với lệnh lắp ráp vẫn báo trùng); lệnh loại kia gọi nhầm tab trả "Không tìm thấy lệnh tháo dỡ" (404).
8. **Liên kết**: như M14, tham chiếu loại `DisassemblyOrder`.

**Tình trạng triển khai**: chạy thật (BE thử Mongo thật; FE chưa thử trình duyệt).

---

## M16. Sổ tác động tồn kho (cơ chế nền)

1. **Mục đích**: nơi **duy nhất** ghi, sửa, hoàn tác mọi thay đổi tồn kho. Mỗi lần chứng từ làm đổi tồn, sổ ghi lại "chứng từ nào, hàng nào, kho nào, lô/hạn/quy cách nào, tăng hay giảm bao nhiêu". Nhờ vậy **xóa chứng từ thì trả lại đúng như trước** và có lịch sử để xem lại.
2. **Ai dùng**: người dùng không thao tác trực tiếp; phần mềm tự dùng mỗi khi lưu/sửa/xóa Tồn đầu kỳ, Phiếu nhập, Phiếu xuất, Phiếu điều chuyển (và gián tiếp qua Kiểm kê, Lắp ráp, Tháo dỡ, Giao hàng nếu sinh phiếu nhập/xuất).
3. **Thao tác**: không có màn riêng. Người dùng thấy kết quả ở: cột **Số lượng tồn** của Vật tư hàng hóa, bộ lọc Sắp hết hàng/Hết hàng, "tồn còn lại của lô" khi chọn lô, hộp Chọn mã quy cách, Thẻ kho và các báo cáo tồn. `[ĐÃ XÁC MINH]` các báo cáo tồn đọc sổ/số dư: `KhoApi/Services/Reports/StockCardService.cs`, `InventorySummaryService.cs` dùng `StockMovementRepository`/`StockBalanceRepository` (kết quả Grep).
4. **Dữ liệu**:
   - **Dòng tác động** (`kho_stock_movements`): ngày chứng từ, số thứ tự ghi sổ trong domain `Seq`, mã lần ghi `PostingId`, loại + Id + số chứng từ, khóa dòng `LineKey`, hàng, kho, lô, hạn, giá trị quy cách, số lượng theo chứng từ, **số lượng theo ĐVT chính có dấu** (dương nhập, âm xuất), số dư sau khi ghi `BalanceAfter`, trạng thái **Hiệu lực/Đã hoàn tác**.
   - **Số dư** (`kho_stock_balances`): một dòng cho mỗi tổ hợp hàng × kho × lô × hạn × quy cách (kể cả serial, mỗi serial một dòng 0 hoặc 1), không phân biệt hoa thường, bỏ khoảng trắng hai đầu. Vị trí trong kho: **chưa làm**, khóa đã chừa chỗ.
   - `[ĐÃ XÁC MINH]` khóa: `KhoApi/Services/Stock/StockLogic.cs:29-37`; loại chứng từ: `Share/Enums/Kho/StockEnums.cs:4-16` (chỉ 4 loại: OpeningStock 0, InboundReceipt 1, OutboundReceipt 2, TransferReceipt 3); trạng thái dòng: `StockEnums.cs:20-26`.
5. **Quy tắc, chặn**:
   - **Không xuất âm tại mọi ngày chứng từ**: không chỉ tại hôm nay mà ở bất kỳ ngày nào trên dòng thời gian (`StockLogic.cs:44-53,115-130`). Lỗi: `KHO_STOCK_NEGATIVE_NOT_ALLOWED` "Không thể thực hiện vì làm tồn kho của hàng hóa {mã hàng} tại kho {mã kho} bị âm".
   - **Xóa/giảm/dời ngày chứng từ nhập mà chứng từ sau đã dùng hàng** bị chặn: `KHO_STOCK_REVERSE_NOT_ALLOWED` "Không thể hoàn tác vì hàng hóa {mã hàng} tại kho {mã kho} của chứng từ này đã được chứng từ {số chứng từ} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước". Phải xóa chứng từ sau trước. Không có nút "xóa gộp".
   - **Đóng băng kiểm kê**: cặp (hàng, kho) đang bị phiếu kiểm kê đóng băng thì Nhập, Xuất, Điều chuyển, Lắp ráp/Tháo dỡ (qua phiếu nhập/xuất khác) bị chặn: `KHO_STOCK_FROZEN_NOT_ALLOWED` "Vật tư hàng hóa {0} tại kho {1} đang bị đóng băng do phiếu kiểm kê {2}. Không thể nhập, xuất hoặc chuyển kho cho đến khi hoàn thành kiểm kê hoặc hủy đóng băng." **Tồn đầu kỳ được miễn** (`StockLedger.cs:107`).
   - **Hai người cùng thao tác**: trừ tồn bằng cập nhật có điều kiện nguyên tử ("chỉ trừ khi số dư đủ", `StockRepositories.cs:732-737`); nếu một khóa không đủ thì các khóa đã áp được hoàn lại (`StockLedger.cs:171-193`).
6. **Công thức**: F6 (tồn), F7 (kiểm tra không âm), F1 (quy đổi ĐVT chính), F5 (chia SL cho dòng quy cách).
7. **Trường hợp**: Ghi mới; Sửa = hoàn tác bản cũ và ghi bản mới trong một lần, **chỉ áp phần biến động ròng**; Xóa = đánh dấu "Đã hoàn tác" (giữ lịch sử, không xóa dòng). Chi tiết có ví dụ số ở `dckklr-luong.md` Luồng 6.
8. **Liên kết**: toàn bộ chứng từ làm đổi tồn; báo cáo tồn/Thẻ kho; cột tồn của Vật tư hàng hóa (`SumByItemAsync`, `StockRepositories.cs:766`).

Điểm cần lưu ý (xem `dckklr-lech.md`): Docs mục 5.2 liệt kê "Lắp ráp, Tháo dỡ, Kiểm kê" như có dòng sổ riêng, nhưng code **không có** loại chứng từ nào cho chúng; chúng đi qua phiếu Nhập khác/Xuất khác. Công cụ tính lại số dư từ sổ chưa có trong sản phẩm. Màn lịch sử tác động của từng hàng ("kiểu Thẻ kho") đã chốt làm cùng Nhập kho; hiện chỉ thấy qua báo cáo Thẻ kho (thuộc nhóm báo cáo).

**Tình trạng triển khai**: chạy thật (kèm 16 test thuần + thử Mongo thật theo Docs `So-tac-dong-ton-kho.md` mục 8); không có màn hình riêng; chưa có công cụ tính lại số dư.

---

*Chưa kiểm render Mermaid: file này không chứa sơ đồ.*
