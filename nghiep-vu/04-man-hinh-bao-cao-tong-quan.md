# Báo cáo, Tổng quan, Bàn làm việc: mô tả từng màn hình

File này trả lời các câu hỏi: nhóm Báo cáo - Tổng quan - Bàn làm việc có những màn hình nào, mỗi màn dùng để làm gì, ai dùng, bấm gì, số nào tự tính, và màn nào đang chạy thật hay chưa làm.
Nguồn: tài liệu `KhoApi/Docs/Bao-cao/*`, `Tong-quan.md`, `Ban-lam-viec.md`, `Nâng-cấp/20261109-nc_*`; đối chiếu code backend (BE) và giao diện (FE) ở nhánh `feature/20261104_longhh_bao-cao`, BE `7415193`, FE `869846a`, ngày 09/11/2026.
Nhãn: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]` = suy từ code/tài liệu; `[CHƯA XÁC MINH]` = chưa thấy trong code. Công thức chi tiết ở `baocao-cong-thuc.md`; ca đặc biệt và thông báo lỗi ở `baocao-truong-hop.md`.

## Danh sách màn hình của nhóm (31 màn)

| STT | Màn hình | Đường dẫn (FE) | Tình trạng |
|---|---|---|---|
| 1 | Tổng quan (4 thẻ) | `/dashboard` (menu Tổng quan > "Dashboard") | Chạy thật (chưa thử trên trình duyệt) |
| 2 | Bàn làm việc | `/ban-lam-viec` | Khung, số liệu giả bằng 0 (tạm hoãn) |
| 3 | Báo cáo (danh sách 26 mẫu) | `/bao-cao/bao-cao` | Chạy thật |
| 4 | Lịch gửi báo cáo định kỳ | `/bao-cao/lich-gui-bao-cao-dinh-ky` | Chưa làm (chỉ có tiêu đề) |
| 5 | Khung chung của trang báo cáo chi tiết | `/bao-cao/bc-chi-tiet/:reportCode` | Chạy thật |
| 6-31 | 26 mẫu báo cáo (20 đã làm, 6 chưa) | cùng đường dẫn mục 5 | Xem từng mục bên dưới |

Ghi chú nguồn: đường dẫn lấy từ `kho-portal/routes/routeConfig.tsx:54` (dashboard), `:55` (ban-lam-viec), `:74-77` (bao-cao); menu từ `kho-portal/layout/navConfig.ts:35-40, 75-80`. [ĐÃ XÁC MINH]

---

## A. Màn "Tổng quan" (trang chủ Kho)

1. **Mục đích**: nhìn ngay 4 danh sách cảnh báo tồn kho: hàng thiếu, hàng thừa, hàng sắp hết hạn, hàng quá hạn.
2. **Ai dùng, khi nào**: thủ kho, quản lý kho, mỗi khi mở phần mềm đầu ngày. Dữ liệu theo công ty (miền) của người đăng nhập. Chưa phân quyền thật: bất kỳ ai đăng nhập đều xem được (`KhoPermission("tong-quan")` chưa kiểm tra, `kho-backend/KhoApi/Middlewares/KhoPermissionAttribute.cs:25` còn ghi TODO). [ĐÃ XÁC MINH]
3. **Thao tác từng bước**:
   - Vào menu "Tổng quan" > "Dashboard". Trang tên "Tổng quan" hiện 4 thẻ xếp lưới 2 x 2 (hẹp màn hình thì 1 cột). 4 thẻ tải song song.
   - Mỗi thẻ có nút làm mới và chân thẻ "Số liệu tính đến: HH:mm" kèm liên kết "Tải lại". Bấm một thẻ chỉ làm mới thẻ đó.
   - Thẻ 3 có nút bánh răng, tên gợi ý "Chọn tham số": mở hộp có dòng "Số ngày trước hạn", chọn 5 / 10 / 15 / 20 / 25 / 30 ngày, bấm "Áp dụng" (hoặc "Hủy"). Tiêu đề thẻ đổi thành "Hàng hóa sắp hết hạn trong N ngày".
   - Bấm một dòng chỉ làm dòng đó sáng lên, không mở gì.
4. **Trường dữ liệu quan trọng**:

| Thẻ | Cột hiển thị | Ghi chú |
|---|---|---|
| 1. Tồn kho dưới mức tối thiểu | Tên hàng, Kho, SL tồn, SL tồn tối thiểu | tối thiểu lấy từ hàng hóa (`MinStock`), tự điền |
| 2. Tồn kho vượt mức tối đa | Tên hàng, Kho, SL tồn, SL tồn tối đa | tối đa từ hàng hóa (`MaxStock`) |
| 3. Hàng hóa sắp hết hạn trong N ngày | Tên hàng, Kho, Hạn dùng, Số lô, Số lượng | N mặc định 5, người dùng chọn |
| 4. Hàng hóa quá hạn sử dụng | Tên hàng, Kho, Hạn dùng, Số lô, Số lượng | |

   Nguồn cột: `kho-portal/features/dashboard/constants/dashboard.constants.ts` (khoảng dòng 18-40) và `pages/DashboardPage.tsx:33-46`. [ĐÃ XÁC MINH]
5. **Trạng thái, quy tắc, điều kiện chặn**:
   - Số ngày chỉ nhận 5, 10, 15, 20, 25, 30. Gửi số khác thì BE trả lỗi 400 `KHO_DASHBOARD_DAYS_INVALID`, thông báo: "Số ngày trước hạn không hợp lệ (chỉ nhận 5, 10, 15, 20, 25, 30)" (`Share/Resources/MessageResources/MessageResources.Kho.cs:409`; kiểm ở `Services/Dashboard/DashboardService.cs:74`). Giao diện chỉ cho chọn đúng các số này nên người dùng thường không gặp lỗi. [ĐÃ XÁC MINH]
   - Thẻ 1, 2: chỉ hàng "Đang sử dụng", bỏ hàng Combo (hàng ghép, không có tồn riêng); hàng chưa khai tồn tối thiểu/tối đa thì bỏ qua. (`Services/Dashboard/DashboardRules.cs:32, 41, 62`) [ĐÃ XÁC MINH]
   - Thẻ 3, 4: tính cả hàng ngừng sử dụng, vẫn bỏ Combo, bỏ dòng số lượng không dương (`DashboardRules.cs:99-102`). [ĐÃ XÁC MINH]
   - Mỗi thẻ tối đa 100 dòng, cuộn dọc (`DashboardRules.cs:17`). Còn nhiều hơn 100 dòng thì phần thừa không hiện; tổng số dòng đủ điều kiện có trong dữ liệu trả về (`total`) nhưng giao diện chưa hiển thị. [ĐÃ XÁC MINH]
6. **Công thức/cách tính**: xem `baocao-cong-thuc.md` mục 1 (4 thẻ). Tóm tắt: thẻ 1 hiện khi Tồn nhỏ hơn Tối thiểu; thẻ 2 khi Tồn lớn hơn Tối đa; thẻ 3 khi hôm nay <= Hạn dùng <= hôm nay + N ngày; thẻ 4 khi Hạn dùng < hôm nay.
7. **Các trường hợp**:
   - Phổ biến: hàng A tối thiểu 25, kho Cầu Giấy còn 10 và kho Hà Đông còn 20 thì hiện 2 dòng (mỗi kho một dòng, so cùng ngưỡng 25).
   - Biên: tồn đúng bằng 25 thì không hiện (bằng ngưỡng không tính). Hạn dùng đúng hôm nay thì thuộc thẻ 3, không thuộc thẻ 4.
   - Lỗi/ngoại lệ: một thẻ lỗi hiện thông báo ngắn trong thẻ kèm "Tải lại", các thẻ khác vẫn chạy. Chưa có dữ liệu thì hiện "Không có dữ liệu".
   - Chi tiết ca đặc biệt: `baocao-truong-hop.md` mục 1.
8. **Liên kết với màn khác**: dữ liệu đọc từ số dư tồn kho (do Nhập kho, Xuất kho, Điều chuyển, Tồn đầu kỳ tạo ra) và từ danh mục Hàng hóa (tồn tối thiểu/tối đa, loại Combo, trạng thái), Kho (tên kho). Xem `baocao-lien-ket.md`.

**Tình trạng triển khai**: chạy thật (BE + FE đã code, 29 ca kiểm thử logic; chưa thử bằng Mongo thật và chưa thử trên trình duyệt theo `Tong-quan.md` mục 8-9).

Lưu ý lệch: tài liệu `Tong-quan.md` ghi route `/` và có nút "Bắt đầu sử dụng"; thực tế route là `/dashboard`, menu hiện chữ "Dashboard", không có nút "Bắt đầu sử dụng" (đã bỏ theo chốt). Xem `baocao-lech.md`.

---

## B. Màn "Bàn làm việc"

1. **Mục đích**: gom công việc đang chờ xử lý của Kho vào 9 thẻ (lệnh nhập kho, lệnh xuất kho, đơn đặt hàng, đơn mua hàng, yêu cầu kiểm kê, phiếu kiểm kê, yêu cầu điều chuyển, phiếu điều chuyển, lệnh giao hàng).
2. **Ai dùng, khi nào**: dự kiến thủ kho/quản lý đầu ngày. **Hiện chưa dùng được**: tạm hoãn từ 30/10/2026.
3. **Thao tác từng bước (thực tế hiện nay)**: vào "Tổng quan" > "Bàn làm việc"; thấy 9 thẻ, mỗi thẻ có nút "Cần thực hiện N" (N luôn 0), 2-3 chỉ số (Quá hạn, Chưa thực hiện, Đang thực hiện...), chân thẻ "Số liệu tính đến" và liên kết "Tải lại"; góc trên có "Tải lại dữ liệu". Bấm "Cần thực hiện" không đi đâu cả. (`kho-portal/features/ban-lam-viec/pages/BanLamViecPage.tsx:73-122`) [ĐÃ XÁC MINH]
4. **Trường dữ liệu quan trọng**: tất cả chỉ số là 0 do hàm `fetchSummary` trả về 0 cứng (`BanLamViecPage.tsx` khoảng dòng 52-57). [ĐÃ XÁC MINH]
5. **Trạng thái, quy tắc**: chưa có quy tắc nào chạy. Backend không có API Bàn làm việc (không thấy tên gọi này trong `KhoApi/**/*.cs`). [ĐÃ XÁC MINH]
6. **Công thức**: chưa có. Đề xuất chưa chốt trong `Ban-lam-viec.md`: "Cần thực hiện = Chưa + Đang (không cộng Quá hạn)", huy hiệu số ở menu = tổng "Cần thực hiện" các thẻ. Đây chỉ là đề xuất, không phải hành vi hiện tại.
7. **Các trường hợp**: không áp dụng; trang luôn hiện toàn số 0. Lưu ý: tài liệu đề xuất ẩn thẻ không có dữ liệu, nhưng giao diện hiện tại hiện cả 9 thẻ.
8. **Liên kết**: sau này sẽ lấy từ Lệnh nhập/xuất kho, Đơn đặt hàng, Điều chuyển, Giao hàng, Kiểm kê (xem `baocao-lien-ket.md`).

**Tình trạng triển khai**: dữ liệu mẫu (khung giao diện, số 0 cứng); nghiệp vụ chưa chốt.

---

## C. Màn "Báo cáo" (danh sách mẫu báo cáo)

1. **Mục đích**: chọn một báo cáo để xem; đánh dấu sao các báo cáo hay dùng.
2. **Ai dùng, khi nào**: mọi người dùng cần số liệu kho. Hiện ai cũng thấy đủ 26 mẫu (`IReportPermissionChecker` cho phép tất cả: `Services/Reports/ReportPermissionChecker.cs:17-18`). [ĐÃ XÁC MINH]
3. **Thao tác từng bước**:
   - Menu trái: "Yêu thích", "Báo cáo quản trị", "Báo cáo phân tích", "Theo dõi thực hiện", "Giao hàng". Lần đầu mở vào "Báo cáo quản trị"; những lần sau vào đúng menu đã chọn lần cuối (nhớ trong trình duyệt, theo từng người).
   - Bên phải là các thẻ nhóm. Trong "Báo cáo quản trị" có 3 thẻ: "Báo cáo tổng hợp tồn kho" (9 mẫu), "Báo cáo chi tiết kho" (9 mẫu), "Báo cáo đối chiếu" (1 mẫu); mỗi thẻ có mũi tên thu gọn/mở (mỗi lần vào mở hết).
   - Bấm ngôi sao để thích/bỏ thích. Bấm cả dòng để mở báo cáo.
   - Ô tìm kiếm: gõ tên báo cáo, chờ 1 giây sau lần gõ cuối thì hiện thẻ "Kết quả tìm kiếm" gồm mọi báo cáo khớp (không phân biệt hoa thường/dấu); xóa chữ thì quay lại menu cũ ngay.
   - Bấm một mẫu chưa làm: hiện thông báo "Báo cáo này đang được phát triển", không chuyển trang (`kho-portal/features/bao-cao/constants/report.constants.ts:21`). [ĐÃ XÁC MINH]
4. **Trường dữ liệu quan trọng**: mã báo cáo (`reportCode`) là khóa cố định, tự có (xem danh sách 26 mã ở `baocao-man-hinh.md` các mục F). Yêu thích lưu: người dùng, mã báo cáo, thời điểm thích (collection `kho_report_favorites`).
5. **Trạng thái, quy tắc, lỗi**:
   - Mã báo cáo sai hoặc người dùng không có quyền: 400 `KHO_REPORT_CODE_INVALID` "Mã báo cáo không hợp lệ" (`MessageResources.Kho.cs:410`).
   - Thiếu mã người dùng trong phiên: 400 `KHO_REPORT_USER_REQUIRED` "Không xác định được người dùng" (`MessageResources.Kho.cs:412`).
   - Bấm thích hai lần không sinh dòng trùng; bỏ thích là xóa hẳn dòng yêu thích. Yêu thích xếp theo thời điểm thích (thích sau xuống cuối).
   - Báo cáo mất quyền xem thì ẩn khỏi mọi danh sách (nhưng quyền hiện tại luôn cho phép).
6. **Công thức**: không có.
7. **Các trường hợp**: chưa thích gì thì thẻ "Yêu thích" trống chỉ có tiêu đề; lỗi mạng khi bấm sao thì sao trả về trạng thái cũ và hiện thông báo ngắn; mất kết nối khi tải thì hiện thông báo kèm "Tải lại".
8. **Liên kết**: bấm một mẫu đã làm mở trang chi tiết (mục E và F).

**Tình trạng triển khai**: chạy thật. Mẫu biến thể (tạo từ mẫu gốc) chưa làm.

---

## D. Tab "Lịch gửi báo cáo định kỳ"

1. **Mục đích**: dự kiến để đặt lịch tự gửi báo cáo.
2. **Ai dùng**: chưa xác định.
3. **Thao tác**: vào menu "Báo cáo" > "Lịch gửi báo cáo định kỳ": chỉ thấy tiêu đề (`kho-portal/features/bao-cao/pages/LichGuiBaoCaoPage.tsx`, 5 dòng, "Trang để trống"). [ĐÃ XÁC MINH]
4-7. Không có.
8. Sau này liên quan các báo cáo ở mục F.

**Tình trạng triển khai**: chưa làm.

---

## E. Khung chung của mọi trang báo cáo chi tiết

Phần này áp dụng cho mọi báo cáo đã làm (mục F). Các báo cáo bên dưới chỉ nêu chỗ khác.

1. **Mục đích**: một cách dùng thống nhất: chọn tham số, xem bảng, chỉnh cột.
2. **Ai dùng, khi nào**: người xem báo cáo; đường dẫn `/bao-cao/bc-chi-tiet/<mã báo cáo>`. Mã chưa có trang thì hiện thông báo và nút quay lại.
3. **Thao tác từng bước**:
   1. Mở báo cáo. Nếu từng xem trước đó: báo cáo tự chạy lại theo tham số lần trước (hiện "Đang tải..."). Chưa xem lần nào: khung trống "Không có dữ liệu".
   2. Bấm nút xanh **"Chọn tham số"** (góc phải trên). Hộp hiện các ô (Kỳ báo cáo, Kho, Nhóm VTHH, Đơn vị tính, bảng chọn hàng... tùy báo cáo).
   3. Bấm **"Xem báo cáo"**. Các nút khác: **"Xóa điều kiện"** (đưa ô trong hộp về mặc định, không xóa tham số đã lưu), **"Hủy"**.
   4. Kết quả: tên báo cáo in hoa ở giữa, dòng nghiêng bên dưới ghi kỳ (và kho/tiêu chí nếu chọn một phần), bảng có hàng "Tổng" ở cuối cộng trên toàn bộ kết quả (mọi trang), chân bảng "Tổng số", "Số dòng/trang" (10, 20, 30, 50, 100) và phân trang.
   5. Nút góc trên: mũi tên quay lại ("Quay lại danh sách báo cáo"), "Làm mới", bánh răng "Thiết lập" với "Mẫu chuẩn", "Sửa mẫu hiện tại", "Thêm mẫu mới", "Quản lý mẫu". Hai mục sau chưa làm (hiện "Chức năng ... đang được phát triển").
   6. "Sửa mẫu hiện tại" mở hộp "Thiết lập mẫu báo cáo": đổi tên báo cáo, kéo thả đổi thứ tự cột, ẩn/hiện cột, đổi tên cột, độ rộng, ghim cột, "Đặt lại mặc định", "Hủy", "Lưu". Lưu riêng từng người ở trình duyệt (khóa `kho.bao-cao.settings.<mã báo cáo>.<mã người dùng>`, `hooks/useReportSettings.ts:6`). [ĐÃ XÁC MINH]
   7. Kéo mép phải tiêu đề cột để đổi độ rộng (100 đến 1000); rê chuột vào ô bị cắt chữ "…" thì hiện khung đen ghi đủ nội dung (`utils/reportSettings.ts:6-7`; `components/ReportTable.tsx`). Chỉ cột ở tầng dưới của tiêu đề hai tầng kéo được.
   8. Số chứng từ, số lệnh bấm được mở ở tab mới; đóng màn xem thì đóng tab.
4. **Trường dữ liệu quan trọng**: tham số lưu theo người dùng + báo cáo trong `kho_report_user_params` (chuỗi JSON <= 8 KB, phiên bản 1..1000: `Services/Reports/SavedReportParamsService.cs:17-20`). Kỳ báo cáo lưu theo mốc ("Tháng này" mở lại tháng sau ra tháng sau); riêng "Tùy chọn" giữ đúng ngày đã chọn. Số dòng/trang được nhớ, số trang thì không. [ĐÃ XÁC MINH]
5. **Quy tắc, điều kiện chặn** (thông báo nguyên văn):
   - Chưa chọn kho: "Bạn phải chọn ít nhất một kho" (`components/InventorySummaryParamDialog.tsx:161`).
   - Chưa chọn hàng: "Bạn chưa chọn vật tư, hàng hóa. Xin vui lòng chọn lại" (`constants/stockCard.constants.tsx:24`).
   - Chưa chọn tiêu chí: "Bạn chưa chọn tiêu chí. Xin vui lòng chọn lại!" (`constants/stockCard.constants.tsx:23`, `constants/inventorySummaryByCriteria.constants.tsx:16`).
   - Làm mới khi chưa có tham số: "Vui lòng chọn tham số trước khi xem báo cáo" (`pages/TongHopTonKhoPage.tsx:159`).
   - Kho đã lưu nay không còn: "Các kho đã chọn trước đó không còn. Vui lòng chọn lại tham số" (không tự chạy).
   - Tham số sai gửi tới BE: 400 `KHO_REPORT_PARAM_INVALID` "Tham số báo cáo không hợp lệ (kiểm tra kỳ báo cáo và các lựa chọn)" (`MessageResources.Kho.cs:411`). Không có quyền xem báo cáo: 403 (hiện không xảy ra vì ai cũng có quyền).
6. **Công thức**: xem `baocao-cong-thuc.md`.
7. **Trường hợp**: hai tab cùng lưu tham số thì lần lưu sau ghi đè; người dùng bấm "Xem báo cáo" trước khi tham số cũ tải xong thì tham số mới thắng.
8. **Liên kết**: bấm số chứng từ mở Nhập kho, Xuất kho, Điều chuyển, Giao hàng.

**Tình trạng triển khai**: chạy thật. Chưa làm: ô tìm kiếm/lọc/xuất file/in trên thanh công cụ, "Nhóm cột với", "+ Thêm cột", đơn vị tính chuyển đổi 1 và 2, mẫu biến thể (`Tong-ket-bao-cao.md` mục 5).

Quy ước chung cho 26 báo cáo dưới đây: **không có cột "Trường mở rộng"**; số 0 hiện "-"; số âm màu đỏ trong ngoặc; số lượng làm tròn đến 4 chữ số lẻ khi tính, hiện 2 chữ số lẻ; "Đơn vị tính" chỉ chọn được "Đơn vị tính chính" (các lựa chọn khác báo "đang phát triển"). Nguồn dữ liệu số lượng: sổ tác động tồn kho (mỗi lần nhập/xuất/điều chuyển ghi một dòng +/-).

---

## F. Các mẫu báo cáo (26)

Ghi chú: "Kỳ" = Kỳ báo cáo (Hôm nay, Tuần này, Tháng này, Quý này, Năm nay, Tháng 1-12, Quý 1-4, ..., Tùy chọn). "Sổ" = sổ tác động tồn kho. Nguồn chung của mọi báo cáo kho: `kho-backend/KhoApi/Services/Reports/<Tên>Rules.cs` (phần tính) và `<Tên>Service.cs` (nạp dữ liệu), endpoint ở `Controllers/Business/ReportsController.cs`.

### F1. Tổng hợp tồn kho (`tong-hop-ton-kho`)
1. **Mục đích**: mỗi kho và mỗi hàng, tồn đầu kỳ, nhập, xuất, tồn cuối kỳ. Trả lời: "Trong kỳ, kho nào nhập/xuất gì, cuối kỳ còn bao nhiêu?"
2. **Ai dùng**: thủ kho, kế toán kho, cuối tháng/quý. Menu: Báo cáo quản trị > Báo cáo tổng hợp tồn kho.
3. **Thao tác**: khung E; hộp tham số gồm Kỳ báo cáo (mặc định "Năm nay"), Nhóm VTHH (không chọn = không lọc), Đơn vị tính, bảng Kho (bắt buộc chọn ít nhất một).
4. **Trường quan trọng**: bảng 28 cột, tiêu đề hai tầng: Mã kho, Tên kho, Mã hàng, Tên hàng, Mô tả, ĐVT, ĐVT chính; nhóm **Đầu kỳ** (Số lượng); nhóm **Nhập kho** (SL mua hàng, SL bán trả lại, SL nhập kho thành phẩm, SL nhập xử lý chênh lệch điều chuyển, SL nhập khác, Số lượng); nhóm **Xuất kho** (SL mua trả lại, SL bán hàng, SL sản xuất, SL xuất khác, Số lượng); nhóm **Cuối kỳ**; Điều chuyển chưa nhập kho; SL tồn tối thiểu; Nhóm VTHH; Nguồn gốc. Cột "theo ĐVT chính" có cho Đầu kỳ, Nhập, Xuất, Cuối kỳ.
5. **Quy tắc**: mỗi dòng một cặp (kho, hàng); hiện khi Đầu kỳ, Nhập, Xuất hoặc Điều chuyển chưa nhập kho khác 0; bỏ hàng Combo. Lỗi tham số: `KHO_REPORT_PARAM_INVALID`; "Bạn phải chọn ít nhất một kho". [ĐÃ XÁC MINH: `InventorySummaryRules.cs:42-46, 174-197`]
6. **Công thức**: Cuối kỳ = Đầu kỳ + Nhập - Xuất; Đầu kỳ là số dư thật trước ngày bắt đầu; điều chuyển tính vào "SL nhập khác" (kho nhận, số thực nhận) và "SL xuất khác" (kho xuất, đủ số điều chuyển). Chi tiết ở `baocao-cong-thuc.md` mục 2.
7. **Trường hợp**: phiếu điều chuyển nhận thiếu: phần chưa nhận hiện ở cột "Điều chuyển chưa nhập kho" của dòng kho nhận. Hàng chưa có số liệu không hiện dòng.
8. **Liên kết**: cặp với Thẻ kho và Chi tiết tồn kho (khớp Cuối kỳ). Xem `baocao-bao-cao-so-lieu.md`.
**Tình trạng triển khai**: chạy thật (đã đối chiếu số MISA; chưa thử trên trình duyệt).

### F2. Tổng hợp tồn trên nhiều kho (dạng bảng chéo) (`tong-hop-ton-nhieu-kho-bang-cheo`)
1. **Mục đích**: so tồn của cùng một hàng giữa các kho. Trả lời: "Hàng này đang nằm ở kho nào, bao nhiêu?"
2. **Ai dùng**: điều phối kho, khi cần cân đối hàng giữa các kho.
3. **Thao tác**: Kỳ (mặc định Tháng này), Đơn vị tính, Nhóm VTHH, bảng hàng (bắt buộc), bảng kho, ô tích "Chỉ hiển thị các kho còn tồn".
4. **Trường quan trọng**: Mã hàng, Tên hàng, ĐVT, cột **Tổng**, rồi mỗi kho đã chọn một cột (tiêu đề là mã kho). Cột ẩn mặc định: Mô tả, Mã nhóm VTHH, Tên nhóm VTHH.
5. **Quy tắc**: mọi hàng đã chọn đều có dòng, sắp theo Mã hàng (`InventoryMatrixRules.cs:19-20`). [ĐÃ XÁC MINH]
6. **Công thức**: ô = tồn cuối kỳ của (hàng, kho). Ô "-" nếu cặp chưa từng có sổ; ô trống nếu có sổ nhưng tồn bằng 0; Tổng = cộng các kho (bằng 0 thì trống). Không cộng điều chuyển chưa nhập.
7. **Trường hợp**: tích "Chỉ hiển thị các kho còn tồn" thì cột kho mà mọi hàng đều 0 bị ẩn.
8. **Liên kết**: số trong ô phải bằng "Cuối kỳ" của Tổng hợp tồn kho cho cùng kho/hàng/kỳ.
**Tình trạng triển khai**: chạy thật.

### F3. Tổng hợp tồn kho theo thời gian (`tong-hop-ton-kho-theo-thoi-gian`)
1. **Mục đích**: hàng tồn đã nằm kho bao lâu (theo nguyên tắc nhập trước xuất trước). Trả lời: "Bao nhiêu hàng tồn trên 6 tháng?"
2. **Ai dùng**: quản lý kho, khi rà hàng tồn lâu/chậm luân chuyển.
3. **Thao tác**: Đến ngày (mặc định hôm nay), Kho (ô nhiều thẻ, mặc định "<<Tất cả>>"), Nhóm VTHH, nút "Tùy chọn khoảng thời gian lưu kho" (hộp có "Thêm dòng", "Xóa hết dòng", "Lưu", chọn theo tháng hoặc theo ngày), bảng chọn hàng.
4. **Trường quan trọng**: STT, Mã hàng, Tên hàng, ĐVT, **Tổng cộng**, các cột khoảng tuổi (mặc định theo tháng: 0-3, 3-6, 6-12, 12-24, 24-36, 36 tháng trở lên; theo ngày: 1-30, 31-60, 61-90, 91-120, 121-150, 151 ngày trở lên), Điều chuyển chưa nhập kho.
5. **Quy tắc**: chỉ hiện hàng có Tổng cộng khác 0 (hoặc điều chuyển chưa nhập khác 0); bỏ Combo. Hộp khoảng thời gian: dòng trên phải có "Đến" mới thêm được dòng: "Vui lòng nhập "Đến" của dòng trên trước khi thêm dòng"; không có dòng nào: "Phải có ít nhất một khoảng thời gian" (`components/TimeBasedRangesDialog.tsx:62, 74`). Chưa chọn hàng: thông báo chưa chọn hàng (mục E). [ĐÃ XÁC MINH]
6. **Công thức**: nhập trước xuất trước, gộp chung mọi kho đã chọn; tuổi theo ngày = Đến ngày - ngày chứng từ + 1; theo tháng = số tháng tròn (`TimeBasedInventoryRules.cs:132-141`). Ví dụ ở `baocao-cong-thuc.md` mục 3.
7. **Trường hợp**: phiếu điều chuyển chưa xử lý xong mà cả kho đi lẫn kho nhận đều được chọn thì bị bỏ khỏi phép tính (theo cách MISA; công tắc `IgnorePendingTransferWithinSelection = true`, dòng 40).
8. **Liên kết**: Tổng cộng phải bằng tổng Cuối kỳ cùng ngày của Tổng hợp tồn kho (kho chọn như nhau).
**Tình trạng triển khai**: chạy thật.

### F4. Tổng hợp tồn kho theo số lô, hạn dùng (`tong-hop-ton-kho-theo-lo-han-dung`)
1. **Mục đích**: như F1 nhưng chia nhỏ đến từng lô và hạn dùng. Trả lời: "Lô nào còn bao nhiêu, còn hạn bao lâu?"
2. **Ai dùng**: thủ kho hàng có hạn dùng.
3. **Thao tác**: giống F1 (Kỳ, Đơn vị tính, Nhóm VTHH, bảng Kho).
4. **Cột hiện mặc định (14)**: Mã kho, Tên kho, Mã hàng, Tên hàng, Số lô, Hạn sử dụng, ĐVT, Số lượng đầu kỳ, Số lượng nhập kho, Số lượng xuất kho, Số lượng cuối kỳ, Điều chuyển chưa nhập kho, Số ngày còn hạn, Số ngày quá hạn. Ẩn: Mô tả, Ngày nhập, Số ngày lưu kho, Nhóm VTHH, Nguồn gốc...
5. **Quy tắc**: mỗi dòng một (kho, hàng, số lô, hạn dùng); thứ tự: Mã hàng, Mã kho, Số lô. Mã quy cách không tách dòng.
6. **Công thức**: Số ngày còn hạn = Hạn - Đến ngày (khi Hạn > Đến ngày); Số ngày quá hạn = Đến ngày - Hạn (khi Hạn < Đến ngày); hạn trùng ngày Đến hoặc lô không hạn: cả hai "-" (`InventorySummaryByLotRules.cs:141-142`). Lưu ý: tính theo ngày cuối kỳ, không theo hôm nay. [ĐÃ XÁC MINH]
7. **Trường hợp**: cột ẩn "Số ngày lưu kho" tính theo hôm nay (dòng 144), khác cách tính còn hạn/quá hạn.
8. **Liên kết**: cộng các lô của một (kho, hàng) phải bằng dòng F1.
**Tình trạng triển khai**: chạy thật.

### F5. Tổng hợp tồn kho theo mã quy cách (`tong-hop-ton-kho-theo-ma-quy-cach`)
1. **Mục đích**: tồn chia theo tổ hợp mã quy cách (màu, cỡ... tối đa 5 mã). Trả lời: "Hàng màu Đỏ cỡ L còn bao nhiêu?"
2. **Ai dùng**: thủ kho hàng có quy cách.
3. **Thao tác**: Kỳ, Kho (ô nhiều thẻ), Nhóm VTHH, bảng hàng (bắt buộc). **Không có** ô Đơn vị tính.
4. **Cột hiện mặc định**: Tên kho, Mã hàng, Tên hàng, Mã quy cách 1 đến 4, ĐVT, SL tồn đầu kỳ, Số lượng nhập, Số lượng xuất, SL tồn cuối kỳ, Điều chuyển chưa nhập kho; có thêm cột "theo ĐVT chính"; ẩn: Mã kho, Mô tả, Mã quy cách 5, Nhóm VTHH.
5. **Quy tắc**: chỉ tính dòng sổ có mã quy cách; hiện cả dòng toàn "-" nếu từng có sổ đến Đến ngày.
6. **Công thức**: Cuối kỳ = Đầu kỳ + Nhập - Xuất, **tính theo đơn vị ghi trên phiếu** (Gói và Thùng cộng thẳng nhau như MISA); các cột "theo ĐVT chính" là số quy đổi thật (người dùng chốt 07/11/2026).
7. **Trường hợp**: ví dụ Tôm chua cay Hà Đông tháng 11: 7 Gói + 4 Thùng + 14 Gói hiện 25 (cộng thẳng). [Theo tài liệu `Tong-hop-ton-kho-theo-ma-quy-cach.md`.]
8. **Liên kết**: Chi tiết tồn kho theo mã quy cách (cùng số).
**Tình trạng triển khai**: chạy thật.

### F6. Tổng hợp tồn kho theo công trình (`tong-hop-ton-kho-theo-cong-trinh`)
1. Mục đích dự kiến: tồn theo công trình. 2. Chưa dùng được. 3. Bấm vào chỉ hiện "Báo cáo này đang được phát triển". 4-7. Chưa có. Lý do: "Mã công trình" trên phiếu mới chỉ là giao diện, chưa lưu dữ liệu (`Trang-bao-cao.md` mục 4). 8. Sẽ cần công trình trên phiếu nhập/xuất.
**Tình trạng triển khai**: chưa làm (có tên trong danh mục: `Services/Reports/ReportCatalog.cs:31`).

### F7. Tổng hợp tồn kho theo trạng thái lưu kho (`tong-hop-ton-kho-theo-trang-thai-luu-kho`)
Giống F6: **chưa làm**; chưa có trường "trạng thái lưu kho" trong dữ liệu (`ReportCatalog.cs:32`). Bấm vào hiện "Báo cáo này đang được phát triển".

### F8. Tổng hợp tồn kho theo nhiều tiêu chí (`tong-hop-ton-kho-nhieu-tieu-chi`)
1. **Mục đích**: như F5 và F4 nhưng cho phép chọn gộp theo mã quy cách, theo số lô-hạn, hoặc cả hai. Trả lời: "Tồn theo cách chia mà tôi chọn?"
2. **Ai dùng**: người cần một báo cáo gộp linh hoạt.
3. **Thao tác**: Kỳ (mặc định Tháng này), Kho, Đơn vị tính, Nhóm VTHH, hai ô tích **"Mã quy cách"** và **"Số lô, hạn sử dụng"**, bảng hàng.
4. **Cột**: Mã kho, Tên kho, Mã hàng, Tên hàng, Mã quy cách 1-5, Số lô, Hạn sử dụng, ĐVT, SL tồn đầu kỳ, Số lượng nhập, Số lượng xuất, SL tồn cuối kỳ, Điều chuyển chưa nhập kho.
5. **Quy tắc, lỗi**: bắt buộc tích ít nhất một ô, kiểm trước khi kiểm hàng: "Bạn chưa chọn tiêu chí. Xin vui lòng chọn lại!" (BE trả `KHO_REPORT_PARAM_INVALID` khi cả hai ô tắt: `InventorySummaryByCriteriaRules.cs:34`). [ĐÃ XÁC MINH] Khác F5: có cả hàng không dùng quy cách (mã quy cách hiện "-"); dòng toàn 0 thì bỏ.
6. **Công thức**: khóa gộp = (hàng, kho, quy cách nếu tích, lô+hạn nếu tích). Điều chuyển chưa nhập chỉ gắn vào cụm đã có ở kho nhận, một lần vào dòng phiếu cuối.
7. **Trường hợp**: phiếu nhận 0 vào lô chưa có cụm thì phần chưa nhập không hiện ở báo cáo này (quy tắc "H1", chưa có ca thực tế để kiểm chứng).
8. **Liên kết**: Chi tiết tồn kho theo nhiều tiêu chí.
**Tình trạng triển khai**: chạy thật.

### F9. Tổng hợp nhập xuất tồn trên nhiều kho (`tong-hop-nhap-xuat-ton-nhieu-kho`)
1. **Mục đích**: mỗi hàng một dòng, cộng các kho: Tồn đầu kỳ, Nhập kho, Xuất kho, Cuối kỳ. Trả lời: "Tổng thể công ty, mặt hàng này nhập bao nhiêu, xuất bao nhiêu?"
2. **Ai dùng**: quản lý, kế toán, báo cáo tháng/quý.
3. **Thao tác**: Kỳ (mặc định Tháng này), Đơn vị tính, Nhóm VTHH, bảng Kho (bắt buộc), nút chọn **"Hiển thị"**: "Có nhập xuất tồn" (mặc định) hoặc "Phát sinh nhập xuất".
4. **Cột hiện mặc định**: Mã hàng, Tên hàng, ĐVT, Tồn đầu kỳ, Nhập kho, Xuất kho, Cuối kỳ, Điều chuyển chưa nhập kho. Ẩn: Mô tả, SL tồn tối thiểu, SL tồn tối đa, Nhóm VTHH, Nguồn gốc.
5. **Quy tắc**: Khi chọn từ 2 kho trở lên, phiếu điều chuyển giữa hai kho đều được chọn bị bỏ khỏi Nhập, Xuất và Đầu kỳ (điều chuyển nội bộ); chọn một kho thì vẫn tính (`InventoryFlowRules.cs:19-62`). "Phát sinh nhập xuất" chỉ hiện hàng có Nhập hoặc Xuất khác 0. [ĐÃ XÁC MINH] Kỳ tối đa 3660 ngày (10 năm), tối đa 500 kho (dòng 85-90).
6. **Công thức**: Cuối kỳ = Đầu kỳ + Nhập - Xuất (dòng 28).
7. **Trường hợp**: nếu có phiếu điều chuyển nhận thiếu giữa hai kho cùng chọn thì Cuối kỳ của báo cáo này lệch với Tổng hợp tồn kho (xem `baocao-bao-cao-so-lieu.md`). Khác MISA có chủ đích: MISA tính phiếu Tồn đầu kỳ ngày 01/11 vào cả tháng 10 (lỗi biên), phần mềm này không bắt chước nên số tháng 10 của hàng Bộ tua vít khác MISA.
8. **Liên kết**: đối chiếu với Tổng hợp tồn kho và Thẻ kho.
**Tình trạng triển khai**: chạy thật.

### F10. Chi tiết tồn kho (`chi-tiet-ton-kho`)
1. **Mục đích**: Thẻ kho gom theo kho rồi hàng: từng phiếu, tồn chạy. Trả lời: "Tồn của hàng này ở kho này thay đổi qua những phiếu nào?"
2. **Ai dùng**: thủ kho, khi tra từng giao dịch.
3. **Thao tác**: Kỳ (Tháng này), Kho (ô nhiều thẻ), Đơn vị tính, Nhóm VTHH, bảng hàng (bắt buộc), nút chọn "Hiển thị": "Có nhập xuất tồn" / "Phát sinh nhập xuất".
4. **Cột hiện mặc định**: Mã kho (tiêu đề nhóm), Tên kho, Mã hàng (nhóm), Tên hàng, Ngày chứng từ, Số phiếu, Diễn giải, ĐVT, Số lượng nhập, Số lượng xuất, Số lượng tồn, Điều chuyển chưa nhập kho. Ẩn: Mô tả, Loại chứng từ, Mã/Tên nhóm VTHH...
5. **Quy tắc**: dòng "Số dư đầu kỳ" xuất hiện khi (kho, hàng) từng có sổ trước kỳ, kể cả tồn đầu bằng 0 (`StockDetailRules.cs:28`). [ĐÃ XÁC MINH] Một phiếu một dòng; điều chuyển mỗi kho một phía.
6. **Công thức**: Tồn chạy = Số dư đầu kỳ + Nhập lũy kế - Xuất lũy kế của riêng (kho, hàng). Dòng "Cộng" cuối nhóm.
7. **Trường hợp**: phân trang theo dòng; nhóm bị cắt giữa trang thì trang sau lặp tiêu đề nhóm.
8. **Liên kết**: Số tồn cuối phải bằng Cuối kỳ F1 cùng kho/hàng.
**Tình trạng triển khai**: chạy thật.

### F11. Chi tiết tồn kho theo nhiều tiêu chí (`chi-tiet-ton-kho-nhieu-tieu-chi`)
1. **Mục đích**: danh sách phẳng từng phiếu theo cụm (hàng, kho, quy cách, lô). Trả lời: "Biến động của cụm này qua từng phiếu".
2. **Ai dùng**: như F10.
3. **Thao tác**: Kỳ, Kho, Đơn vị tính, Nhóm VTHH, hai ô tích tiêu chí, bảng hàng, "Hiển thị".
4. **Cột**: Mã kho, Tên kho, Mã hàng, Tên hàng, Mã quy cách 1-5, Số lô, Hạn sử dụng, Ngày chứng từ, Số phiếu, Diễn giải, ĐVT, Nhập, Xuất, Tồn, Điều chuyển chưa nhập kho.
5. **Quy tắc, lỗi**: kiểm tiêu chí trước, rồi hàng: "Bạn chưa chọn tiêu chí. Xin vui lòng chọn lại!" và "Bạn chưa chọn vật tư, hàng hóa. Xin vui lòng chọn lại". Là bảng phẳng, không có Thu gọn/Mở rộng (người dùng chốt 07/11/2026; MISA có gom nhóm).
6. **Công thức**: tồn chạy theo từng cụm; cột "theo ĐVT chính" luôn quy đổi thật.
7. **Trường hợp**: cụm chỉ có tồn đầu, không phát sinh: có cả "Số dư đầu kỳ" và "Cộng".
8. **Liên kết**: F8.
**Tình trạng triển khai**: chạy thật.

### F12. Chi tiết tồn kho theo số lô, hạn dùng (`chi-tiet-ton-kho-theo-lo-han-dung`)
Như F10 nhưng thêm tầng nhóm lô: Mã kho > Mã hàng > Số lô (kèm Hạn sử dụng). Tham số như F10. Tồn chạy riêng từng lô. Lô có tồn đầu 0 và không phát sinh thì không hiện. **Tình trạng triển khai**: chạy thật. (Mục 1-8 tương tự F10; khác ở khóa nhóm.)

### F13. Chi tiết tồn kho theo mã quy cách (`chi-tiet-ton-kho-theo-ma-quy-cach`)
Như F10 nhưng theo từng tổ hợp mã quy cách; **không có** ô Đơn vị tính; số lượng gốc theo đơn vị trên phiếu kèm ba cột quy về ĐVT chính; chỉ dòng sổ có mã quy cách. Cụm chỉ có số dư đầu chỉ một dòng "Số dư đầu kỳ" (không có "Cộng", khác F11). **Tình trạng triển khai**: chạy thật.

### F14. Chi tiết tồn kho theo công trình (`chi-tiet-ton-kho-theo-cong-trinh`)
**Chưa làm** (lý do như F6). Bấm vào hiện "Báo cáo này đang được phát triển".

### F15. Bảng kê chứng từ nhập xuất (`bang-ke-chung-tu-nhap-xuat`)
1. **Mục đích**: liệt kê chứng từ nhập/xuất theo kho, mỗi chứng từ một dòng (không có tồn). Trả lời: "Tháng này kho X có những phiếu nào?"
2. **Ai dùng**: kế toán, thủ kho đối chiếu chứng từ.
3. **Thao tác**: chỉ Kỳ (Tháng này) và bảng Kho; không có Nhóm VTHH, Đơn vị tính, hàng.
4. **Cột hiện mặc định**: Tên kho (nhóm "Mã kho: ... (n)"), Số chứng từ (bấm mở phiếu), Ngày chứng từ, Tên đối tượng, Diễn giải, SL thực nhập, SL thực xuất. Ẩn: Loại chứng từ, Mã đối tượng, Tỉnh/Thành phố, Xã/Phường, các cột "theo ĐVT chính".
5. **Quy tắc**: số chứng từ sắp xếp coi "PNK00001" như "PNK-00001" (`Services/Reports/DocumentCodeOrder.cs:14`; công tắc `InsertHyphenBeforeNumber = true`). [ĐÃ XÁC MINH]
6. **Công thức**: dòng tiêu đề kho cộng số lượng nhập/xuất của các chứng từ trong kho.
7. **Trường hợp**: có phiếu chỉ tồn tại ở MISA nên số dòng MISA nhiều hơn (không phải lỗi).
8. **Liên kết**: mỗi dòng mở được phiếu ở Nhập kho / Xuất kho / Điều chuyển.
**Tình trạng triển khai**: chạy thật.

### F16. Bảng kê chứng từ nhập xuất (chi tiết theo hàng hóa) (`bang-ke-chung-tu-nhap-xuat-theo-hang-hoa`)
Như F15 nhưng mỗi dòng là một dòng hàng của phiếu. Tham số: Kỳ, Kho, Nhóm VTHH, bảng hàng, ô tích **"Xem theo mã quy cách"** (khi tích hiện 5 cột Mã quy cách). Cột chính: Tên kho, Số chứng từ, Ngày chứng từ, Tên đối tượng, Diễn giải, Mã hàng, Tên hàng, ĐVT (đơn vị của dòng phiếu), SL thực nhập, SL thực xuất, Số lô, Hạn sử dụng. Bảng phẳng có hàng Tổng. **Tình trạng triển khai**: chạy thật.

### F17. Thẻ kho (số lô, hạn sử dụng) (`the-kho-lo-han-dung`)
Thẻ kho chia thêm tầng lô: Mã hàng > Số lô - hạn dùng (số trong ngoặc) > dòng. Tham số như F18. Mỗi lô tồn chạy riêng và về 0 khi sang lô khác; cùng số lô khác hạn dùng là hai lô; lô sắp theo số lô tăng dần. Cột: Ngày tháng, Nhập (số hiệu chứng từ), Xuất (số hiệu chứng từ), Diễn giải, Ngày nhập xuất, Nhập (số lượng), Xuất (số lượng), Tồn (không có hai cột Đối tượng). **Tình trạng triển khai**: chạy thật.

### F18. Thẻ kho (`the-kho`)
1. **Mục đích**: sổ chi tiết một hàng: tồn đầu kỳ, từng phiếu nhập/xuất, tồn chạy, tổng. Trả lời: "Hàng này nhập xuất ngày nào, theo phiếu nào, tồn bao nhiêu?"
2. **Ai dùng**: thủ kho, kiểm kê, xử lý chênh lệch.
3. **Thao tác**: Kỳ (mặc định Tháng này), Kho (ô nhiều thẻ, mặc định "<<Tất cả>>"), Đơn vị tính, Nhóm VTHH, bảng chọn hàng (bắt buộc ít nhất một: "Bạn chưa chọn vật tư, hàng hóa. Xin vui lòng chọn lại").
4. **Cột**: Mã hàng (tiêu đề nhóm "Mã hàng: HH00030 (3)"), Ngày tháng, Nhập / Xuất (số hiệu chứng từ), Diễn giải, Đối tượng nhập, Đối tượng xuất (hai cột này ẩn mặc định), Ngày nhập xuất, Nhập, Xuất, Tồn.
5. **Quy tắc**: dòng "Số tồn đầu kỳ" chỉ có khi tồn đầu khác 0; mỗi phiếu một dòng (cộng mọi kho, mọi lô); phiếu điều chuyển một dòng cả hai bên (nhập = số thực nhận, xuất = số chuyển); cùng ngày xếp theo thứ tự ghi sổ. Phiếu "Tồn đầu kỳ" (TDK-...) chữ đen, không bấm. (Theo `The-kho.md`; công thức tồn chạy ở `StockCardRules.cs:33`.) 
6. **Công thức**: Tồn = tồn đầu kỳ + nhập lũy kế - xuất lũy kế; hàng Tổng: Nhập = Σ Cộng cuối kỳ, Xuất = Σ, Tồn = Σ tồn cuối kỳ các hàng (không có Tồn đầu kỳ riêng).
7. **Trường hợp**: chọn ít kho thì điều chuyển chỉ hiện phía thuộc kho đã chọn (đề xuất). Khác F9: điều chuyển giữa các kho đã chọn KHÔNG bị bỏ ở Thẻ kho.
8. **Liên kết**: dòng cuối khớp Cuối kỳ F1; số phiếu mở phiếu gốc.
**Tình trạng triển khai**: chạy thật.

### F19. Đối chiếu chênh lệch điều chuyển nội bộ (`doi-chieu-chenh-lech-dieu-chuyen-noi-bo`)
1. **Mục đích**: liệt kê từng dòng hàng của phiếu điều chuyển: chuyển bao nhiêu, nhận bao nhiêu, lệch bao nhiêu, đã xử lý chưa. Trả lời: "Phiếu điều chuyển nào còn thiếu hàng chưa xử lý?"
2. **Ai dùng**: thủ kho nhận, kế toán, hàng ngày/tuần.
3. **Thao tác**: Kỳ (lọc theo Ngày điều chuyển), Nhóm VTHH, bảng Kho (bắt buộc: "Bạn phải chọn ít nhất một kho"; dòng hiện khi kho xuất hoặc kho nhập thuộc kho đã chọn).
4. **Cột (24)**: Mã hàng, Tên hàng, Số phiếu điều chuyển (bấm mở), Ngày điều chuyển, Chi nhánh xuất, Tên kho xuất, Vị trí đi, Chi nhánh nhận, Tên kho nhập, Vị trí đến, Số lô, Hạn sử dụng, ĐVT, Số lượng điều chuyển, Số lượng thực nhận, Chênh lệch, Nguyên nhân, Tình trạng xử lý, Tham chiếu (số phiếu nhập xử lý, bấm mở) và các cột phụ.
5. **Quy tắc**: Tình trạng xử lý: "Đã xử lý" khi dòng đã có phiếu nhập xử lý chênh lệch; "Chưa xử lý" khi có chênh lệch, đã nhận lớn hơn 0 và chưa xử lý; còn lại "-" (không chênh lệch, hoặc chưa nhận gì) (`TransferDiscrepancyRules.cs:68-72`). [ĐÃ XÁC MINH]
6. **Công thức**: Chênh lệch = Số lượng điều chuyển - Số lượng thực nhận, làm tròn 4 chữ số lẻ (dòng 141). Hàng Tổng cộng ba cột số.
7. **Trường hợp**: ví dụ: chuyển 2 nhận 1, đã xử lý bằng phiếu nhập: chênh lệch 1, "Đã xử lý", Tham chiếu là số phiếu nhập. Phiếu chờ nhập (nhận 0): chênh lệch bằng cả số chuyển, tình trạng "-" (khác đề xuất ban đầu "Chưa xử lý").
8. **Liên kết**: Điều chuyển (phiếu), Nhập kho (phiếu xử lý chênh lệch), cột "Điều chuyển chưa nhập kho" của các báo cáo tồn.
**Tình trạng triển khai**: chạy thật. Vị trí đi/đến luôn "-" (chưa có vị trí trong kho).

### F20. Phân loại hàng tồn kho theo tần suất bán ra (`phan-loai-ton-kho-theo-tan-suat-ban-ra`)
1. **Mục đích**: xếp mỗi hàng vào nhóm Nhanh / Trung bình / Chậm theo số lượng bán N tháng gần nhất. Trả lời: "Hàng nào bán chậm, nên giảm nhập?"
2. **Ai dùng**: quản lý kho/mua hàng, rà soát hàng tháng.
3. **Thao tác**: Đến ngày (mặc định hôm nay), Kho (một, nhiều hoặc "<<Tất cả>>"), Đơn vị tính, Nhóm VTHH, bảng hàng (bắt buộc), nút **"Quy tắc phân loại hàng tồn kho"** (nhập "Số lượng bán ra trong N tháng liền kề" và bảng ngưỡng; "Thêm dòng", "Xóa hết dòng", "Lưu").
4. **Cột**: Mã hàng, Tên hàng, Phân loại, ĐVT, Số lượng bán, Số lượng tồn cuối kỳ; ẩn: Mô tả, SL tồn tối thiểu, Nhóm VTHH, Nguồn gốc.
5. **Quy tắc, lỗi**: Từ ngày tự tính. Bảng mặc định: 0-1 F (Chậm), 1-3 E (Chậm), 3-5 D (Trung bình), 5-11 C (Trung bình), 11-20 B (Nhanh), từ 20 A (Nhanh); biên Từ <= x < Đến. Số bán âm hoặc không khớp dòng nào: Phân loại "-" (`InventoryFrequencyRules.cs:185-189`). Chưa chọn hàng: "Phải chọn ít nhất một hàng". Thiếu "Đến ngày": "Vui lòng chọn "Đến ngày"" (`InventoryFrequencyParamDialog.tsx:182`). [ĐÃ XÁC MINH]
6. **Công thức**: Số lượng bán = Σ(xuất kho loại "Xuất kho bán hàng") - Σ(nhập kho loại "Hàng bán bị trả lại") trong N tháng (`:220-233`). Tồn cuối kỳ theo cách MISA: bỏ Tồn đầu kỳ và xuất sản xuất nên có thể thấp hơn tồn thật, thậm chí âm.
7. **Trường hợp**: HH00030 bán 3, trả lại 0,2: bán 2,8 thuộc dòng E. Chọn riêng Cầu Giấy: bán đúng 3 thuộc D (biên). Số tháng N 1..120.
8. **Liên kết**: nên dùng cùng Theo dõi tình hình xuất kho; "Số lượng tồn cuối kỳ" **không** dùng để đối chiếu với Thẻ kho vì khác cách tính.
**Tình trạng triển khai**: chạy thật (cách tính tồn kiểu MISA, đổi sang tồn thật chỉ đổi một hằng: `InventoryFrequencyRules.cs:74`).

### F21. Theo dõi tình hình xuất kho (`theo-doi-tinh-hinh-xuat-kho`)
1. **Mục đích**: với mỗi hàng (và kho): tồn đầu, nhập, xuất, tồn cuối cùng các chỉ số "hàng xuất đều hay ít". Trả lời: "Hàng này bao nhiêu ngày chưa xuất? mỗi ngày xuất mấy lần?"
2. **Ai dùng**: quản lý kho/bán hàng.
3. **Thao tác**: Kỳ, Kho, Đơn vị tính, Nhóm VTHH, bảng hàng (bắt buộc), hai ô Loại chứng từ nhập và Loại chứng từ xuất, ô tích **"Xem chi tiết theo kho"** (tích: mỗi dòng một kho + hàng; bỏ tích: gộp kho). Số (7) bấm mở hộp danh sách phiếu xuất.
4. **Cột (hai tầng)**: Mã kho, Tên kho, Mã hàng, Tên hàng, Mô tả, ĐVT; nhóm "Số lượng tồn thực tế": (1) Tồn đầu kỳ, (2) Nhập trong kỳ, (3) Xuất trong kỳ, (4) Tồn cuối kỳ; nhóm "Số lượng theo loại chứng từ": (5) SL nhập theo loại, (6) SL xuất theo loại, (7) Số lượng phiếu xuất kho, (8) Số ngày phát sinh phiếu xuất, (9) Số ngày không phát sinh, (10) Tổng số ngày trong kỳ, Ngày xuất gần nhất, (11) Số ngày chưa tiêu thụ, (12) Số lần xuất kho/ngày, (13) Số lượng xuất kho/ngày; SL tồn tối thiểu/tối đa (chỉ ở chế độ gộp kho), Nhóm VTHH.
5. **Quy tắc**: loại phiếu nhập tính (5): mua hàng, thành phẩm, hàng bán bị trả lại, nhập khác; loại phiếu xuất tính (6)-(13): bán hàng, sản xuất, trả lại hàng mua, xuất khác (`StockIssueTrackingRules.cs:94-100`). Lọc loại chứng từ chỉ ảnh hưởng (5)-(13), (1)-(4) vẫn là tồn thật. Chế độ gộp kho hiện mọi hàng đã chọn kể cả dòng toàn 0.
6. **Công thức**: (4) = (1)+(2)-(3); (9) = (10)-(8); (11) = ngày cuối kỳ - ngày xuất gần nhất; (12) = (7)/(10); (13) = (6)/(10) (`:246-250`). Tồn đầu kỳ theo cách MISA: "đặt lại" theo phiếu Tồn đầu kỳ gần nhất trước kỳ (`:31-70`), có thể khác số dư thật.
7. **Trường hợp**: HH00033 tháng 11 gộp kho: 5 phiếu xuất trong 5 ngày khác nhau, kỳ 30 ngày: (9) = 25, (12) = 0,17, (13) = 104/30 = 3,47. MISA có dòng trống CS-TX · HH00040 tháng 10-11 mà ta không hiện.
8. **Liên kết**: số phiếu mở Xuất kho. Cột (1)-(4) khớp F1 trừ hàng có phiếu Tồn đầu kỳ ghi sau.
**Tình trạng triển khai**: chạy thật.

### F22-F24. Tình hình thực hiện đơn mua hàng / đơn đặt hàng / yêu cầu xuất kho
(`tinh-hinh-thuc-hien-don-mua-hang`, `tinh-hinh-thuc-hien-don-dat-hang`, `tinh-hinh-thuc-hien-yeu-cau-xuat-kho`)
1. Mục đích dự kiến: theo dõi đơn đã giao/nhận đến đâu. 2. Chưa dùng. 3. Bấm vào chỉ hiện "Báo cáo này đang được phát triển". 4-7. Chưa có. 8. Cần chứng từ từ ứng dụng khác (Mua hàng) chưa tích hợp: "Chưa có BE nguồn" (`Tong-ket-bao-cao.md` mục 5; tên có trong `ReportCatalog.cs:65-67`).
**Tình trạng triển khai**: chưa làm (cả 3).

### F25. Tổng hợp lệnh giao hàng (`tong-hop-lenh-giao-hang`)
1. **Mục đích**: mỗi lệnh giao hàng một dòng với số đơn, tỷ lệ thành công, COD, tiền thu, còn thiếu. Trả lời: "Lệnh nào giao thành công bao nhiêu, thu đủ chưa?"
2. **Ai dùng**: điều phối giao hàng, kế toán thu tiền.
3. **Thao tác**: Kỳ (lọc theo Ngày lập lệnh, mặc định Tháng này), bảng Kho (bắt buộc: "Bạn phải chọn ít nhất một kho").
4. **Cột (26, hiện 23)**: Số lệnh giao hàng (bấm mở), Ngày lập lệnh, Kho xuất, Người giao hàng, Mã/Tên phương tiện, Biển kiểm soát, Tổng số đơn hàng, Tổng đơn hàng thực giao, Tổng đơn hàng chưa giao, Tỷ lệ giao hàng thành công (%), Số phiếu xuất kho, Tổng khối lượng (kg), Tiền COD, Số tiền thực thu, Tiền mặt, Chuyển khoản, Còn thiếu; ẩn: Thời gian bắt đầu/kết thúc, Người liên quan. "Số lệnh xuất kho" và "Tổng quãng đường" luôn trống (chưa có nguồn).
5. **Quy tắc**: Bấm các số đếm mở hộp liệt kê đơn.
6. **Công thức**: Thực giao = số đơn tình trạng "Giao hàng thành công"; Chưa giao = Tổng - Thực giao (đơn hủy tính vào); Tỷ lệ = Thực giao / Tổng x 100, 2 chữ số lẻ, bằng 0 hiện "-" (`DeliveryOrderSummaryRules.cs:49-50, 72-91`). [ĐÃ XÁC MINH]
7. **Trường hợp**: lệnh 4 đơn, 3 thành công: Chưa giao 1, Tỷ lệ 75,00.
8. **Liên kết**: Giao hàng (lệnh), Xuất kho (phiếu).
**Tình trạng triển khai**: chạy thật.

### F26. Chi tiết lệnh giao hàng (`chi-tiet-lenh-giao-hang`)
1. **Mục đích**: mỗi đơn (phiếu xuất) trong lệnh một dòng. Trả lời: "Đơn nào giao thất bại, lý do, thiếu tiền bao nhiêu?"
2. **Ai dùng**: như F25.
3. **Thao tác**: hộp tham số có Kỳ, Kho, Người giao hàng và bảng chọn lệnh (tối đa 1.000 lệnh mới nhất; chọn tất cả hoặc đúng các lệnh đã tích). Chưa chọn lệnh nào: "Bạn phải chọn ít nhất một lệnh giao hàng" (`DeliveryOrderDetailParamDialog.tsx:156`).
4. **Cột (26, ẩn Người liên quan)**: Người giao hàng, Số lệnh, Ngày lập lệnh, Thời gian bắt đầu/kết thúc, Kho xuất, Phương tiện, Số phiếu xuất kho, Tên khách hàng, SĐT khách hàng, Địa chỉ giao hàng, Trạng thái giao hàng, Lý do giao thất bại, Tiền COD, Số tiền thực thu, Tiền mặt, Chuyển khoản, Còn thiếu. Cột chưa có nguồn để trống/"-": Số đơn hàng, Số lệnh xuất kho, Ngày đặt hàng, Tổng tiền đơn hàng, Quãng đường.
5. **Quy tắc**: thứ tự lệnh mới nhất lên đầu.
6. **Công thức**: Còn thiếu (một đơn) = max(0, COD - thực thu); thực thu chỉ có ở đơn Giao hàng thành công; đơn không bật COD thì không thiếu (`DeliveryOrderDetailRules.cs:87`). [ĐÃ XÁC MINH]
7. **Trường hợp**: đơn thành công COD 150.000 thu 100.000: thiếu 50.000; đơn Đã hủy COD 100.000: thiếu 100.000; cả 10 đơn của 6 lệnh: COD 500.000, thực thu 320.000, thiếu 180.000.
8. **Liên kết**: như F25. Kỳ rất lớn có thể chậm vì phân trang làm trong bộ nhớ.
**Tình trạng triển khai**: chạy thật.
