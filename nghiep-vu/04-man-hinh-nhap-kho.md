# Nhập kho, Tồn đầu kỳ và đơn mua hàng đồng bộ: mô tả từng màn hình

**File này trả lời câu hỏi gì?** Mỗi màn hình, tab hoặc chức năng của nhóm "Nhập kho" làm gì, ai dùng, bấm thế nào, có những ô nào, bị chặn khi nào và đang chạy thật hay mới là khung. Nhóm gồm: trang Nhập kho (6 tab), trang Tồn đầu kỳ, và phần nhận/gửi tin với phần mềm Mua hàng qua Kafka.

Nhãn dùng trong file: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]` = suy từ code/tài liệu, chưa thấy chạy; `[CHƯA XÁC MINH]` = không tìm thấy bằng chứng, có ghi đã tìm ở đâu. Nguồn code ghi dạng `đường/dẫn/file:dòng` (BE = `kho-backend/KhoApi/...`, FE = `kho-portal/features/...`). Mốc: nhánh `feature/20261104_longhh_bao-cao`, BE 7415193, FE 869846a, ngày 09/11/2026.

## 0. Bảng tổng quan các màn của nhóm

| STT | Màn / chức năng | Đường vào | Tình trạng triển khai |
|---|---|---|---|
| 1 | Trang Nhập kho (khung 6 tab) | Hoạt động kho → Nhập kho | Chạy thật (khung) |
| 2 | Tab Đơn mua hàng | Nhập kho → tab Đơn mua hàng | Chạy thật phần xem/Hoàn thành/Từ chối; nút Lập lệnh chưa làm |
| 3 | Hộp Từ chối đơn mua hàng | Tab Đơn mua hàng → nút Từ chối | Chạy thật (không có tệp đính kèm) |
| 4 | Hộp Xác nhận hoàn thành đơn / Bỏ đánh dấu hoàn thành | Tab Đơn mua hàng | Chạy thật |
| 5 | Tab Yêu cầu nhập kho | Nhập kho → tab Yêu cầu nhập kho | Dữ liệu mẫu (chỉ `?demo=1`) |
| 6 | Tab Đề nghị nhập kho hàng trả lại | Nhập kho → tab Đề nghị nhập kho hàng trả lại | Dữ liệu mẫu (chỉ `?demo=1`) |
| 7 | Tab Lệnh nhập kho (danh sách) | Nhập kho → tab Lệnh nhập kho | Chạy thật |
| 8 | Form Thêm/Sửa lệnh nhập kho (3 loại) | Tab Lệnh nhập kho → Thêm / Sửa | Chạy thật (ô "Nhập số đơn mua hàng" chỉ là khung) |
| 9 | Màn xem lệnh nhập kho | Bấm số lệnh | Chạy thật |
| 10 | Tab Nhập kho (danh sách phiếu) | Nhập kho → tab Nhập kho | Chạy thật |
| 11 | Form Thêm/Sửa phiếu nhập kho (4 loại + loại 5 do hệ thống sinh) | Tab Nhập kho → Thêm / Sửa | Chạy thật (ô "Nhập số lệnh nhập kho", Tham chiếu, Đính kèm là khung) |
| 12 | Màn xem phiếu nhập kho | Bấm số phiếu | Chạy thật |
| 13 | Hộp Nhật ký truy cập | Màn xem lệnh / phiếu → Tiện ích | Chạy thật |
| 14 | Hộp Nhập mã quy cách (dùng chung) | Form lệnh, form phiếu, form tồn đầu kỳ | Chạy thật |
| 15 | Hộp Chọn chứng từ tham chiếu | Form phiếu → Tham chiếu | Khung, danh sách luôn trống |
| 16 | Tab Quy trình | Nhập kho → tab Quy trình | Chưa làm (tab trống) |
| 17 | Trang Tồn đầu kỳ (danh sách) | Quản lý kho → Tồn đầu kỳ | Chạy thật |
| 18 | Form Thêm/Sửa tồn kho đầu kỳ | Trang Tồn đầu kỳ → Thêm / Sửa | Chạy thật |
| 19 | Tab Yêu cầu xuất kho (đề nghị trả lại hàng mua) | Hoạt động kho → Xuất kho → tab Yêu cầu xuất kho | Chạy thật phần xem/Hoàn thành; nút Lập lệnh chưa làm |
| 20 | Tiến trình nền nhận tin Kafka | Không có màn | Chạy thật nhưng **mặc định TẮT** |
| 21 | Tiến trình nền gửi tin Kafka lên Mua hàng | Không có màn | Chạy thật nhưng **mặc định TẮT** |

Tổng: 21 mục = 19 màn/tab/hộp (trong đó 4 mục là khung, dữ liệu mẫu hoặc chưa làm: mục 5, 6, 15 và 16) + 2 tiến trình nền. Các nút **Xuất Excel**, **Nhập từ Excel**, **Đọc phiếu giao hàng**, đính kèm tệp: chưa làm hoặc không làm (xem từng màn và file `nhapkho-lech.md`).

**Quyền:** mã quyền của trang Nhập kho là `hoat-dong-kho-nhap-kho`, của Tồn đầu kỳ là `quan-ly-kho-ton-dau-ky`, của tab Yêu cầu xuất kho là `hoat-dong-kho-xuat-kho`. `[ĐÃ XÁC MINH]` Hiện **chưa kiểm tra quyền**: ai đăng nhập cũng làm được mọi thao tác (BE `Middlewares/KhoPermissionAttribute.cs:22-25`; FE `kho-portal/shared/hooks/useKhoPermission.ts`, hàm luôn trả `canEdit: true`).

---

## 1. Trang Nhập kho (khung 6 tab)

1. **Mục đích.** Một trang gom mọi việc nhập hàng vào kho: nhận đơn mua từ phần mềm Mua hàng, lập lệnh nhập, lập phiếu nhập (phiếu mới làm tăng tồn).
2. **Ai dùng, khi nào.** Thủ kho, nhân viên kho. Dùng hằng ngày khi hàng về hoặc khi cần xem đơn mua đang chờ.
3. **Thao tác.** Menu **Hoạt động kho → Nhập kho** (`/hoat-dong-kho/nhap-kho`). Thanh tab: **Đơn mua hàng · Yêu cầu nhập kho · Đề nghị nhập kho hàng trả lại · Lệnh nhập kho · Nhập kho · Quy trình**. Trang mở sẵn ở tab **Nhập kho**. Địa chỉ có thể kèm `?tab=lenh-nhap-kho`… để mở thẳng một tab; `?demo=1` bật dữ liệu mẫu cho 3 tab chưa nối; `?xem=<id phiếu>` (khi mở từ báo cáo) mở thẳng màn xem phiếu, đóng màn xem thì đóng luôn tab trình duyệt. Khi mở form hoặc màn xem, thanh tab ẩn đi, các tab giữ nguyên trạng thái bên dưới.
4. **Trường dữ liệu.** Không có (chỉ khung). Nguồn: FE `nhap-kho/constants/nhapKhoTabs.constants.ts:1-17`, `nhap-kho/pages/NhapKhoPage.tsx:26-171`. `[ĐÃ XÁC MINH]`
5. **Quy tắc, điều kiện chặn.** Tab không có `?tab=` hợp lệ thì về tab Nhập kho. Không chặn theo quyền (xem mục 0).
6. **Công thức.** Không có.
7. **Các trường hợp.** Thường: chuyển tab qua lại, trạng thái lọc từng tab được giữ. Ngoại lệ: tab **Quy trình** không có nội dung (bảng 16). Lỗi thường gặp: mở địa chỉ không có `?demo=1` thì 2 tab Yêu cầu nhập kho / Đề nghị nhập kho hàng trả lại **luôn trống**.
8. **Liên kết.** Tab Đơn mua hàng đọc dữ liệu Kafka; tab Lệnh nhập kho → sinh phiếu ở tab Nhập kho; báo cáo có thể mở màn xem phiếu bằng `?xem=`.

**Tình trạng triển khai**: chạy thật (khung).

---

## 2. Tab Đơn mua hàng

1. **Mục đích.** Cho kho thấy các **đơn mua** (phía Kho gọi là "đơn đặt hàng") mà phần mềm Mua hàng đã đẩy sang, và cho kho báo ngược cho Mua hàng: đơn đã hoàn thành hoặc bị từ chối.
2. **Ai dùng, khi nào.** Thủ kho. Dùng khi Mua hàng vừa đẩy đơn đã duyệt sang, hoặc khi kho quyết định không nhận/đã nhận xong đơn.
3. **Thao tác từng bước.**
   - Mở tab. Ô **Thời gian** mặc định **Quý này** (lọc theo **Ngày đơn hàng**), ô tìm kiếm, chip **Tình trạng nhận hàng** (chọn nhiều: Chưa giao, Đang giao, Hoàn thành, Từ chối; không chọn gì là tất cả), nút **Làm mới**, **Xuất Excel** (báo "Chức năng xuất Excel đang được phát triển"), **Thiết lập bảng dữ liệu**.
   - Bảng có dòng đầu tự được chọn; bấm dòng khác thì khung **Chi tiết hàng hóa** bên dưới đổi theo (cột #, Mã hàng, Tên hàng, Kho, Đơn vị tính, SL yêu cầu, SL đã lập lệnh, SL đã nhận; dòng Tổng).
   - Rê chuột vào dòng thấy nút nổi: **Lập lệnh nhập kho**, **Hoàn thành**, **Từ chối**; đơn đã hoàn thành chỉ còn **Bỏ đánh dấu hoàn thành**; đơn đã từ chối không còn nút.
   - Bấm **số đơn hàng**: báo "Chức năng xem đơn mua hàng <số> đang được phát triển". Bấm **Lập lệnh nhập kho**: báo "Chức năng lập lệnh nhập kho (<số>) đang được phát triển".
4. **Trường dữ liệu (20 cột, `✓` = hiện mặc định).** Số đơn hàng ✓ · Ngày đơn hàng ✓ · Mã nhà cung cấp · Tên nhà cung cấp ✓ · Người liên hệ · Số điện thoại · Đơn vị đề nghị mua · Ngày giao hàng ✓ · Diễn giải ✓ · Mã hàng · Tên hàng · Kho · **Tình trạng nhận hàng** ✓ · **Tình trạng nhập kho** ✓ · **Tình trạng lập lệnh** ✓ · Tham chiếu ✓ · Người tạo · Ngày tạo · Người sửa · Ngày sửa. Tất cả **tự điền từ tin của Mua hàng**, kho không gõ tay. Nguồn: FE `nhap-kho/constants/purchaseOrder.constants.ts:71-90`; BE ánh xạ `Services/Kafka/PurchaseOrderService.cs:34-62`. `[ĐÃ XÁC MINH]`
   - Người tạo = tên đăng nhập bên Mua hàng gửi (không phải họ tên); tin cũ chưa có thì để trống, Ngày tạo = lúc Kho nhận đơn lần đầu. Người sửa/Ngày sửa **luôn trống** (Mua hàng không gửi). `[ĐÃ XÁC MINH]` `Services/Kafka/PurchaseOrderService.cs:48-51`.
5. **Trạng thái, quy tắc, điều kiện chặn.**
   - Chỉ đơn Mua hàng ở trạng thái **đã duyệt** (`da-duyet`) và đang ở mặc định mới Hoàn thành / Từ chối được. Đơn "đã lập", "chờ duyệt" chỉ để xem. Thông báo khi không đủ điều kiện: **"Đơn mua hàng không ở trạng thái cho phép thực hiện thao tác này"**. `[ĐÃ XÁC MINH]` `Services/Kafka/PurchaseOrderActionService.cs:103-104`, `Share/Resources/MessageResources/MessageResources.Kho.cs:250`.
   - Đơn đã bị Mua hàng thu hồi: **"Không tìm thấy đơn mua hàng hoặc đơn đã được thu hồi"** (`...Kho.cs:249`).
   - Hai người bấm cùng lúc: người sau nhận **"Đơn mua hàng vừa được thay đổi. Vui lòng làm mới danh sách rồi thử lại"** (`...Kho.cs:255`).
   - Bảng ba tình trạng: xem `nhapkho-luong.md` mục "Bảng trạng thái".
6. **Công thức.** Ba tình trạng là kết quả **tính ra** từ hai cờ (đã hoàn thành thủ công / đã từ chối), không lưu cứng. Xem `nhapkho-cong-thuc.md` mục 5. Dòng tổng ở khung chi tiết: cộng cột SL (chưa kiểm cách cộng; **SL đã lập lệnh và SL đã nhận luôn bằng 0** vì chưa có lệnh/phiếu sinh từ đơn).
7. **Các trường hợp.**
   - Thường: Mua hàng đẩy đơn → hiện ở tab với 3 tình trạng mặc định (Chưa giao / Chưa thực hiện / Chưa lập).
   - Không thấy đơn: kiểm tra ô Thời gian (mặc định chỉ Quý này), hoặc Kafka đang tắt (`Kafka:Enabled=false`), hoặc `domainId` của tenant chưa nằm trong `Kafka:AllowedDomainIds`.
   - Tối đa **2000 đơn** mỗi lần theo khoảng ngày; lọc cột/tìm kiếm làm ở trình duyệt. `[ĐÃ XÁC MINH]` `Infrastructure/MongoDb/Repositories/PurchaseOrderRepository.cs:13`.
   - Cột Kho thường trống vì Mua hàng ít khi ghi kho ở dòng đơn.
8. **Liên kết.** Nhận từ Mua hàng qua Kafka (màn 20); Hoàn thành/Từ chối gửi tin ngược (màn 21). **Chưa nối** với Lệnh nhập kho: lệnh tạo tay không gắn vào đơn nào.

**Tình trạng triển khai**: chạy thật (xem, Hoàn thành, Bỏ đánh dấu, Từ chối). Lập lệnh nhập kho từ đơn và xem chi tiết đơn: chưa làm. Chưa chạy thử chiều gửi tin sang Mua hàng với Kafka thật (tài liệu `Kafka/Tai-lieu/Tu-choi-va-hoan-thanh-don-mua-hang.md` mục 7.4).

---

## 3. Hộp "Từ chối đơn mua hàng"

1. **Mục đích.** Kho ghi nhận không nhận đơn và báo lý do cho Mua hàng.
2. **Ai dùng, khi nào.** Thủ kho, khi đơn đã duyệt nhưng kho không thể/không muốn nhập.
3. **Thao tác.** Rê vào dòng đơn → **Từ chối** → hộp **Từ chối đơn mua hàng** → gõ **Lý do** → **Xác nhận**.
4. **Trường.** **Lý do** (bắt buộc, tối đa 1000 ký tự, dài hơn thì bị cắt). **Bằng chứng từ chối (Chọn tệp)**: nút bị khóa, chưa làm. Người từ chối = họ tên người đăng nhập, tự ghi. `[ĐÃ XÁC MINH]` `PurchaseOrderActionService.cs:80-100`, FE `components/PurchaseOrderRejectDialog.tsx:43-66`.
5. **Quy tắc.** Lý do trống: ô báo đỏ **"Lý do từ chối không được để trống"** (FE), BE trả **"Lý do từ chối không được để trống"** (`MessageResources.Kho.cs:251`). **Không có nút hoàn tác** (không có "Bỏ từ chối"). Muốn gỡ: nhờ Mua hàng Thu hồi rồi Đẩy lại, đơn về mặc định. Từ chối không chặn Mua hàng thu hồi/sửa/xóa đơn.
6. **Công thức.** Không có. Kết quả: Nhận hàng = Từ chối, Nhập kho = **Từ chối nhập kho**, Lập lệnh giữ **Chưa lập**.
7. **Trường hợp.** Bình thường: một lần từ chối thành công, kho gửi tin sang Mua hàng. Lỗi: đơn không còn ở mặc định (đã hoàn thành/đã từ chối) → "Đơn mua hàng không ở trạng thái cho phép thực hiện thao tác này".
8. **Liên kết.** Ghi vào hộp thư đi → màn 21 gửi lên Mua hàng.

**Tình trạng triển khai**: chạy thật; không có tệp bằng chứng.

---

## 4. Hộp "Xác nhận hoàn thành" và nút "Bỏ đánh dấu hoàn thành"

1. **Mục đích.** Kho đánh dấu đơn đã xong (không cần đủ số lượng) hoặc bỏ đánh dấu khi bấm nhầm.
2. **Ai dùng.** Thủ kho.
3. **Thao tác.** **Hoàn thành** → hộp "Xác nhận hoàn thành": "Bạn có thực sự muốn xác nhận hoàn thành đơn mua hàng này không?" → **Hoàn thành**. Đơn đã hoàn thành: nút **Bỏ đánh dấu hoàn thành** chạy **ngay, không hỏi lại**. `[ĐÃ XÁC MINH]` FE `components/PurchaseOrderCompleteDialog.tsx:21-32`.
4. **Trường.** Không có; hệ thống ghi tên người và giờ hoàn thành.
5. **Quy tắc.** Hoàn thành chỉ cho đơn đã duyệt và đang ở mặc định; Bỏ đánh dấu chỉ khi đang "hoàn thành thủ công" và không bị từ chối (`PurchaseOrderActionService.cs:48-77`). Lỗi: cùng thông báo ở màn 2.
6. **Công thức.** Hoàn thành: Nhận hàng = Hoàn thành, Nhập kho = Chưa thực hiện, Lập lệnh = **Đã lập đủ**. Bỏ đánh dấu: về Chưa giao / Chưa thực hiện / Chưa lập.
7. **Trường hợp.** Hoàn thành **không** đòi đủ số lượng. Đơn đã hoàn thành thủ công không lập lệnh được (phải bỏ đánh dấu trước) — [SUY RA], vì nút Lập lệnh biến mất và nút đó chưa làm.
8. **Liên kết.** Mỗi lần bấm sinh một tin gửi Mua hàng (màn 21).

**Tình trạng triển khai**: chạy thật.

---

## 5. Tab Yêu cầu nhập kho

1. **Mục đích.** Dành cho yêu cầu nhập kho từ phần mềm Sản xuất hoặc Quy trình (nhập thành phẩm).
2. **Ai dùng.** Thủ kho (về sau).
3. **Thao tác.** Mở tab: bảng **trống** ("Không có dữ liệu"). Chỉ khi địa chỉ có `?demo=1` mới hiện dữ liệu mẫu (mọi chữ có "mock"). Có ô Tìm kiếm, Thời gian (Quý này; lọc theo Ngày yêu cầu), chip **Trạng thái nhập kho** (Chưa nhập, Đang nhập, Đã nhập đủ), Làm mới, Thiết lập bảng, khung Chi tiết hàng hóa (có cột Chiều dài, Chiều rộng, Chiều cao, Bán kính, Lượng).
4. **Trường.** 15 cột đến Ngày tạo (Số yêu cầu nhập kho, Ngày yêu cầu, Bộ phận yêu cầu, Người yêu cầu, Mã/Tên đối tượng giao hàng, Hạn nhập kho, Kho nhập, Trạng thái lập lệnh, Trạng thái nhập kho, Tham chiếu, Diễn giải, Loại yêu cầu, Người tạo, Ngày tạo). Nguồn: `Docs/Nhap-kho.md` mục 3.2.
5. **Quy tắc.** Không có (không có API). `[ĐÃ XÁC MINH]` thư mục `kho-portal/features/nhap-kho/services/` chỉ có `InboundOrderService.ts`, `InboundReceiptService.ts`, `PurchaseOrderService.ts`; `MaterialRequestTab` đọc `data/materialRequestDemo.ts`.
6. **Công thức.** Dòng Tổng cộng 3 cột SL yêu cầu / SL đã lập lệnh / SL đã nhận (làm tạm, tài liệu ghi cần chốt lại).
7. **Trường hợp.** Không có dữ liệu thật; không nên đưa cho khách xem như tính năng đã dùng được.
8. **Liên kết.** Dự kiến sinh Lệnh nhập kho (loại thành phẩm); chưa nối.

**Tình trạng triển khai**: dữ liệu mẫu (chỉ giao diện).

---

## 6. Tab Đề nghị nhập kho hàng trả lại

1. **Mục đích.** Dành cho đề nghị trả hàng bán bị trả lại từ phần mềm CRM, nhập thẳng thành phiếu nhập loại "Hàng bán bị trả lại".
2. **Ai dùng.** Thủ kho (về sau).
3. **Thao tác.** Giống tab 5: mặc định trống; `?demo=1` mới có dữ liệu mẫu. Chip **Tình trạng** (Chưa thực hiện, Đang thực hiện, Hoàn thành). Lọc Thời gian theo Ngày đề nghị.
4. **Trường.** 15 cột: Số đề nghị, Ngày đề nghị, Người đề nghị, Mã khách hàng, Tên khách hàng, Người trả hàng, Điện thoại, Diễn giải, Đơn đặt hàng, Tình trạng, Tham chiếu, Người tạo, Ngày tạo, Người sửa, Ngày sửa.
5. **Quy tắc.** Không có (không có API).
6. **Công thức.** Dòng Tổng: SL yêu cầu, SL đã nhận.
7. **Trường hợp.** **Đừng nhầm** với "Đề nghị trả lại hàng mua" (Kho trả hàng cho nhà cung cấp, đi qua Kafka, nằm ở tab **Yêu cầu xuất kho**, màn 19). Hai thứ khác chiều nhau.
8. **Liên kết.** Dự kiến sinh Phiếu nhập kho loại 3 (Hàng bán bị trả lại); chưa nối.

**Tình trạng triển khai**: dữ liệu mẫu (chỉ giao diện).

---

## 7. Tab Lệnh nhập kho (danh sách)

1. **Mục đích.** "Lệnh" là **yêu cầu/kế hoạch nhập hàng** do kho tự lập. Lệnh **không làm đổi tồn**; chỉ phiếu nhập mới làm tăng tồn. Lệnh theo dõi SL yêu cầu, SL thực nhập và sinh phiếu khi Hoàn thành.
2. **Ai dùng, khi nào.** Thủ kho/nhân viên được giao: lập lệnh khi biết sắp có hàng về, ghi số thực nhập dần, Hoàn thành khi nhập xong.
3. **Thao tác.**
   - Thanh công cụ: ô tìm kiếm ("Tìm kiếm hoặc quét mã", chờ 1 giây), **Thời gian** (mặc định Quý này, lọc theo Ngày lập lệnh), **Tình trạng thực hiện** (chọn nhiều + "Đặt lại mặc định"), **Làm mới**, **Xuất Excel**, **Thiết lập bảng dữ liệu**, **Nhập từ Excel**, nút **Thêm**.
   - Rê vào dòng: **Sửa**, **Hoàn thành**, menu "…" (**Nhân bản**, **Xóa**).
   - Chọn nhiều dòng: thanh công cụ đổi thành "Đã chọn N · Bỏ chọn · **Hoàn thành** · **Xóa**". Nút "Lập phiếu nhập kho" đã **gộp vào Hoàn thành** (cùng một việc).
   - Bấm số lệnh: mở màn xem (màn 9). Bấm **Xuất Excel / Nhập từ Excel**: báo "đang được phát triển".
   - Khung Chi tiết hàng hóa: #, Mã hàng, Tên hàng, ĐVT, SL yêu cầu, SL thực nhập, Đánh dấu đủ (khóa, không tích được ở đây), Số lô, Hạn sử dụng; dòng Tổng.
4. **Trường (16 cột, `✓` mặc định).** Số lệnh nhập kho ✓ · Ngày lập lệnh ✓ · Mã đối tượng · Tên đối tượng giao hàng · Hạn nhập kho ✓ · Kho nhập ✓ · Người thực hiện ✓ · Số lệnh sản xuất · Tham chiếu ✓ · Diễn giải · Loại lệnh ✓ · Tình trạng thực hiện ✓ · Người tạo · Ngày tạo · Người sửa · Ngày sửa. Nguồn: `Docs/Lenh-nhap-kho.md` mục 2.2; FE `nhap-kho/constants/inboundOrder.constants.ts`.
5. **Trạng thái, quy tắc, chặn.**
   - Xem bảng trạng thái trong `nhapkho-luong.md`. Lệnh mới chỉ có **Đang thực hiện** hoặc **Hoàn thành**; trạng thái **Chưa thực hiện** có trong bộ lọc nhưng **không bao giờ xuất hiện** vì chưa có lệnh sinh tự động từ đơn mua/yêu cầu nhập. `[ĐÃ XÁC MINH]` BE `Services/InboundOrders/InboundOrderService.cs:167,218` (chỉ gán InProgress/Completed).
   - Sửa lệnh đã Hoàn thành: hộp **"Cảnh báo!"** "Lệnh nhập kho đã phát sinh phiếu nhập kho. Bạn phải xóa phiếu nhập kho đã phát sinh trước khi sửa." (FE `components/InboundOrderTab.tsx:199`, BE `KHO_ORDER_EDIT_NOT_ALLOWED`).
   - Xóa lệnh đã Hoàn thành: hộp **"Xóa không thành công"** "Lệnh nhập kho đã sinh phiếu nhập <PNK…>, bạn phải xóa các phát sinh liên quan trước khi xóa phiếu này." (`MessageResources.Kho.cs:196`).
   - Hoàn thành lệnh đã hoàn thành: "Lệnh nhập kho đã hoàn thành" (`...Kho.cs:197`). Hoàn thành khi mọi dòng SL thực nhập = 0: "Chưa có dòng hàng nào có số lượng thực nhập lớn hơn 0 để lập phiếu nhập kho" (`...Kho.cs:198`).
   - Hoàn thành/Xóa hàng loạt: chọn từ 1 đến 100 lệnh, nếu không: "Yêu cầu hàng loạt không hợp lệ (chọn từ 1 đến 100 lệnh nhập kho)". Lệnh nào lỗi thì bị bỏ qua kèm lý do, lệnh khác vẫn chạy. `[ĐÃ XÁC MINH]` `InboundOrderService.cs:67,338-387`.
6. **Công thức.** Số lệnh tự sinh: xem `nhapkho-cong-thuc.md` mục 1.
7. **Trường hợp.** Thường: lập lệnh, Lưu tạm vài lần, Hoàn thành. Ngoại lệ: hàng loạt Hoàn thành một phần thành công. Lỗi thường gặp: quên rằng lệnh đã Hoàn thành không sửa được (phải xóa phiếu).
8. **Liên kết.** Hoàn thành → sinh Phiếu nhập kho (màn 10) và ghi nhật ký (màn 13). Kho/Nhà cung cấp/Khách hàng/Hàng hóa đã có lệnh thì không xóa được ở danh mục (`InboundOrderIntegration.cs:85-135`, `[ĐÃ XÁC MINH]` có lớp tra cứu nhưng không đọc kỹ từng điều kiện).

**Tình trạng triển khai**: chạy thật. Xuất/Nhập Excel: chưa làm.

---

## 8. Form Thêm / Sửa lệnh nhập kho (3 loại lệnh)

1. **Mục đích.** Lập hoặc sửa một lệnh; chọn loại lệnh để form đổi theo.
2. **Ai dùng.** Thủ kho.
3. **Thao tác.** Tab Lệnh nhập kho → **Thêm** (hoặc **Sửa** / **Nhân bản**). Form toàn trang, tiêu đề "Lệnh nhập kho <loại> <số lệnh>". Chọn **Loại lệnh** → điền Thông tin chung → bảng hàng hóa → **Lưu tạm** (ra Đang thực hiện) hoặc **Hoàn thành** (lưu + tạo phiếu một mạch) hoặc **Hủy**. Sau khi lưu, mở màn xem lệnh vừa lưu.
4. **Trường quan trọng.**

| Trường | Bắt buộc? | Tự điền / ghi chú |
|---|---|---|
| Loại lệnh | Có | Nhập kho mua hàng · Nhập kho thành phẩm · Nhập khác. Đổi loại: hộp cảnh báo, xóa Mã đối tượng, Tên đối tượng, Người giao nếu đã có |
| Số lệnh nhập kho | Có | Tự sinh `LNK` + 5 chữ số, sửa được, không trùng |
| Ngày lập lệnh | Có | Mặc định giờ hiện tại; ghi chú dưới ô: "Phiếu nhập kho sinh ra khi Hoàn thành sẽ lấy ngày này." |
| Hạn nhập kho | Không | Ngày; **không kiểm** so với Ngày lập lệnh |
| Mã đối tượng / Tên đối tượng giao hàng | Không | Loại mua hàng: nhà cung cấp; loại thành phẩm và nhập khác: nhân viên + nhà cung cấp + khách hàng. Chọn thì Tên tự điền |
| **Kho nhập** | **Có** | Chỉ kho đang hoạt động; **một kho cho cả lệnh** |
| Người thực hiện | Không | Nhân viên đang hoạt động, kể cả khi Hoàn thành |
| Diễn giải | Không | Mặc định: mua hàng "Lệnh nhập kho hàng hóa" (chọn nhà cung cấp thì thêm "của <tên>"); thành phẩm "Nhập kho thành phẩm sản xuất"; nhập khác "Lệnh nhập khác" |
| Số yêu cầu / Người yêu cầu / Bộ phận yêu cầu | Không | **Chỉ loại thành phẩm**; Bộ phận chọn theo cây cơ cấu tổ chức; chỉ lưu ở lệnh, **không chuyển sang phiếu** |
| Nhập số đơn mua hàng | — | **Chỉ khung, chỉ loại mua hàng**; bấm tìm báo "Chức năng chọn đơn mua hàng đang được phát triển" |
| Tham chiếu | Không | Khung; sau Hoàn thành tự có số phiếu đã sinh |
| Tình trạng thực hiện | — | Huy hiệu, tự động |

   Bảng hàng hóa (mỗi dòng): Mã hàng (còn sử dụng, **không Combo**) · Tên hàng · Mã quy cách (liên kết "Nhập mã quy cách") · ĐVT · **SL yêu cầu** (> 0, mặc định 1,00) · **SL thực nhập** (≥ 0) · Đánh dấu đủ · Số lô · Hạn sử dụng · (Đối tượng THCP chỉ loại thành phẩm, **chỉ giao diện, không lưu**). Nút: **Thêm dòng**, **Xóa hết dòng**, **Thêm ghi chú**, **Nhập đủ tất cả VTHH**, nút sao chép xuống các dòng dưới ở SL yêu cầu / Số lô / Hạn sử dụng. Tối đa 500 dòng; dòng ghi chú trống bị bỏ khi lưu. Đính kèm: báo "Chức năng đính kèm đang được phát triển".
   Nguồn: BE `Services/InboundOrders/InboundOrderRules.cs:81-202`; FE `nhap-kho/components/InboundOrderForm.tsx`, `OrderLinesSection.tsx`. `[ĐÃ XÁC MINH]`
5. **Quy tắc, thông báo lỗi (nguyên văn).** Xem đủ bảng trong `nhapkho-truong-hop.md`. Các lỗi hay gặp:
   - "Số lệnh nhập kho không được để trống"; "Số lệnh nhập kho đã tồn tại".
   - "Kho nhập không hợp lệ (bắt buộc, phải đang hoạt động)"; "Lệnh nhập kho phải có ít nhất một dòng hàng hóa".
   - "Số lượng yêu cầu phải lớn hơn 0 (tối đa 4 chữ số lẻ)".
   - Hàng có mã quy cách mà SL thực nhập ≠ tổng quy cách: **"Số lượng mã quy cách của mã hàng <HH00005; HH00013> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại."** (liệt kê **mọi** mã hàng lệch; BE chặn không cho lưu, cả Lưu tạm lẫn Hoàn thành).
   - "Lệnh nhập kho vừa được người khác thay đổi" (hai người cùng sửa).
   - Serial trùng: hộp "Một số mã quy cách nhập đã tồn tại. Vui lòng kiểm tra lại." kèm danh sách `<tên quy cách>: <giá trị>`.
   - **Cảnh báo thừa/thiếu chỉ ở Hoàn thành** (Hủy / Tiếp tục): tiêu đề "Số lượng thực nhập vượt quá yêu cầu", hoặc "Số lượng thực nhập chưa đủ so với yêu cầu", hoặc (vừa thừa vừa thiếu) "Số lượng thực nhập khác với yêu cầu"; nội dung nêu các mã hàng và "Việc nhập kho có thể dẫn đến sai lệch dữ liệu so với chứng từ nguồn, gây khó khăn cho việc kiểm soát dữ liệu sau này. Vui lòng kiểm tra lại trước khi tiếp tục!". **Lưu tạm không cảnh báo.** BE **không chặn** thừa/thiếu. `[ĐÃ XÁC MINH]` FE `InboundOrderForm.tsx:555-585`.
6. **Công thức.** Đánh dấu đủ, Chênh lệch, SL thực nhập theo quy cách: `nhapkho-cong-thuc.md` mục 2, 3.
7. **Các trường hợp.** Thường: Lưu tạm nhiều lần rồi Hoàn thành. Nhập một phần: SL thực nhập < SL yêu cầu, vẫn Hoàn thành được (sau cảnh báo "chưa đủ"). Hàng có mã quy cách: ô SL thực nhập **chỉ đọc**, bằng tổng quy cách; ô Đánh dấu đủ tự tính, không tích tay; "Nhập đủ tất cả VTHH" chỉ áp cho hàng **không** có quy cách.
8. **Liên kết.** Hoàn thành → màn 10/11 (phiếu) và 13 (nhật ký). Dùng danh mục Kho, Vật tư hàng hóa, Đơn vị tính, Nhà cung cấp, Khách hàng, Nhân viên, Cơ cấu tổ chức.

**Tình trạng triển khai**: chạy thật; ô "Nhập số đơn mua hàng", Tham chiếu, Đính kèm, cột Đối tượng THCP: khung/giao diện.

---

## 9. Màn xem lệnh nhập kho

1. **Mục đích.** Xem lệnh chỉ đọc và làm các việc tiếp theo.
2. **Ai dùng.** Thủ kho.
3. **Thao tác.** Bấm số lệnh, hoặc tự mở sau khi Lưu tạm/Hoàn thành. Chân trang: **In ▾** (báo đang phát triển), **Tiện ích ▾** (**Nhật ký truy cập**, **Nhân bản**, **Xóa**), **Sửa**, **Hoàn thành** (ẩn khi lệnh đã Hoàn thành).
4. **Trường.** Giống form, chỉ đọc; thêm Tham chiếu = số phiếu đã sinh.
5. **Quy tắc.** Như màn 7: lệnh Hoàn thành bấm **Sửa** → "Cảnh báo!"; **Xóa** → "Xóa không thành công". Hoàn thành ở đây cũng có hộp cảnh báo thừa/thiếu (Hủy / Tiếp tục).
6. **Công thức.** Như màn 8.
7. **Trường hợp.** Lệnh đã Hoàn thành vẫn còn nút Sửa (để hiện cảnh báo), khác thực tế BE chặn sửa.
8. **Liên kết.** Nhật ký (13); phiếu đã sinh (11).

**Tình trạng triển khai**: chạy thật. FE ghi chú "chưa thử trên trình duyệt" ở tài liệu `Docs/Lenh-nhap-kho.md` mục 14 (mốc 29/10).

---

## 10. Tab Nhập kho (danh sách phiếu nhập kho)

1. **Mục đích.** Xem và quản lý **Phiếu nhập kho**: chứng từ làm **tăng tồn** thật.
2. **Ai dùng.** Thủ kho. Dùng khi hàng thực sự nhập kho.
3. **Thao tác.** Tab mặc định khi vào trang. Thanh công cụ: tìm kiếm, **Thời gian** (mặc định Quý này, theo Ngày nhập kho), **Làm mới**, **Xuất Excel** / **Nhập từ Excel** (báo đang phát triển), **Thiết lập bảng dữ liệu**, **Thêm**. Rê vào dòng: **Sửa**, **Nhân bản**, **Xóa**. Chọn nhiều: chỉ có **Xóa** (kiểm tra trước, báo phiếu nào không xóa được và lý do). Bấm **số phiếu** mở màn xem. Phiếu loại 5 (xử lý chênh lệch) **ẩn nút Nhân bản**.
4. **Trường (15 cột).** Số phiếu nhập kho · Ngày nhập kho · Mã đối tượng · Tên đối tượng giao hàng · Kho nhập · Chi nhánh · Người giao · Diễn giải · Loại phiếu (lọc chọn một) · Tham chiếu · Số lệnh sản xuất (luôn trống) · Người tạo · Ngày tạo · Người sửa · Ngày sửa. Khung chi tiết: #, Mã hàng, Tên hàng, Kho, ĐVT, SL nhập, Số lô, Hạn sử dụng (hiện cả dòng ghi chú; Tổng không tính ghi chú).
5. **Quy tắc.** Xóa phiếu bị chặn khi tồn của phiếu đã được chứng từ sau dùng: **"Không thể hoàn tác vì hàng hóa {mã hàng} tại kho {mã kho} của chứng từ này đã được chứng từ {số chứng từ} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước"** (`MessageResources.Kho.cs:172`). Xóa phiếu đang bị phiếu khác tham chiếu: cho xóa. `[ĐÃ XÁC MINH]` `InboundReceiptService.cs:422-442`.
6. **Công thức.** Dòng Tổng = cộng cột SL nhập (không tính ghi chú, cộng lẫn đơn vị).
7. **Trường hợp.** Xóa hàng loạt tối đa 100 phiếu; phiếu vi phạm được liệt kê, phiếu hợp lệ vẫn xóa.
8. **Liên kết.** Sổ tồn (ghi/hoàn tác), Vật tư hàng hóa (cột tồn), báo cáo Thẻ kho/Tổng hợp tồn kho; lệnh nhập (trả về Đang thực hiện khi xóa phiếu sinh từ lệnh).

**Tình trạng triển khai**: chạy thật.

---

## 11. Form Thêm / Sửa phiếu nhập kho (4 loại + loại 5 do hệ thống)

1. **Mục đích.** Ghi nhận hàng đã nhập kho; **lưu là ghi sổ ngay, tồn tăng ngay, không có nháp**.
2. **Ai dùng.** Thủ kho.
3. **Thao tác.** **Thêm** → chọn **Loại phiếu** → điền → **Lưu** (hoặc **Lưu và Thêm**, **Hủy**). Sửa: mở được **mọi thông tin kể cả ngày nhập**.
4. **Trường.**

| Trường | Bắt buộc? | Ghi chú |
|---|---|---|
| Loại phiếu | Có | Nhập kho mua hàng · Nhập kho thành phẩm · Hàng bán bị trả lại · Nhập khác. Loại 5 "Nhập kho xử lý chênh lệch" **chỉ do hệ thống sinh**, không chọn được khi Thêm |
| Số phiếu nhập kho | Có | `PNK` + 5 chữ số, một dãy chung cho mọi loại, sửa được, không trùng |
| Ngày nhập kho | Có | Ngày giờ hiện tại, sửa được, **cho phép ngày tương lai**; tồn tính theo **phần ngày** |
| Mã đối tượng, Tên đối tượng giao hàng, Người giao | Không | Mua hàng: nhà cung cấp; Thành phẩm và Nhập khác: nhân viên + nhà cung cấp + khách hàng; Hàng bán bị trả lại: khách hàng |
| Kho nhập ngầm định, Chi nhánh | Không | Chọn kho thì chi nhánh tự điền (chi nhánh to nhất của kho) |
| Diễn giải | Không | Mặc định theo loại: "Nhập kho mua hàng [của <tên>]", "Nhập kho thành phẩm sản xuất", "Nhập kho hàng bán bị trả lại", "Nhập kho khác" |
| Tham chiếu | Không | Thẻ chọn nhiều; **chỉ lưu số chứng từ**, danh sách để chọn luôn trống |
| Nhập số lệnh nhập kho | — | **Khung, danh sách trống** (ẩn ở loại Hàng bán bị trả lại) |
| Dòng hàng: Mã hàng, Kho, Mã quy cách, ĐVT, SL nhập, Số lô, Hạn sử dụng | Mã hàng, Kho, ĐVT, SL nhập > 0 | Hàng còn sử dụng, **không Combo**; kho dòng mặc định theo kho ngầm định; thêm cột ẩn **Tỷ lệ chuyển đổi** và **SL theo ĐVT chính** |

   Tối đa 500 dòng (hàng + ghi chú); tối đa 1.000 dòng quy cách mỗi dòng hàng, 5.000 mỗi phiếu. Nguồn: BE `Services/InboundReceipts/InboundReceiptRules.cs:35-62,174-325`. `[ĐÃ XÁC MINH]`
5. **Quy tắc, lỗi.** Chi tiết ở `nhapkho-truong-hop.md`. Hay gặp: "Số phiếu nhập kho đã tồn tại"; **"Kho <A> không thuộc Chi nhánh <B>. Vui lòng kiểm tra lại!"**; "Phiếu phải có ít nhất một dòng hàng hóa"; "Số lượng nhập phải lớn hơn 0 và tối đa 4 chữ số thập phân"; serial trùng "Một số mã quy cách nhập đã tồn tại. Vui lòng kiểm tra lại."; **"Phiếu đã bị người khác sửa, vui lòng tải lại phiếu rồi thao tác lại"**; làm tồn âm: **"Không thể thực hiện vì làm tồn kho của hàng hóa {mã hàng} tại kho {mã kho} bị âm"** (khi sửa giảm số lượng); kho/hàng bị đóng băng kiểm kê: "Vật tư hàng hóa {…} tại kho {…} đang bị đóng băng do phiếu kiểm kê {…}. Không thể nhập, xuất hoặc chuyển kho cho đến khi hoàn thành kiểm kê hoặc hủy đóng băng."
   Đổi loại phiếu: hộp "Cảnh báo!" "Nếu chọn lại loại phiếu sẽ tự động xóa các trường thông tin Mã đối tượng, Tên đối tượng giao hàng, Người giao. Bạn có chắc chắn muốn thực hiện không?" (chỉ hiện khi ít nhất một trong ba trường có dữ liệu; nguồn Docs).
6. **Công thức.** SL theo ĐVT chính, ghi sổ nhiều dòng quy cách: `nhapkho-cong-thuc.md` mục 3, 4.
7. **Các trường hợp.** (a) Phiếu lập thẳng, không qua lệnh. (b) Phiếu sinh từ lệnh: vẫn sửa được trực tiếp, sửa phiếu **không** đổi lệnh. (c) **Nhân bản**: số phiếu và ngày mới, **không chép serial và không chép tham chiếu**. (d) Phiếu loại 5: chỉ sửa thông tin chung, loại/kho/chi nhánh/dòng hàng bị khóa.
8. **Liên kết.** Sổ tồn, serial (bảng serial dùng chung với Tồn đầu kỳ), nhật ký, lệnh nhập (nguồn), danh mục Kho/Chi nhánh.

**Tình trạng triển khai**: chạy thật (nhật ký FE ghi "tsc/vite build qua, chưa mở trên trình duyệt" ở mốc 29/10 — `[CHƯA XÁC MINH]` đã có ai thử trên trình duyệt sau đó). Ô "Nhập số lệnh nhập kho", Tham chiếu, Đính kèm: khung.

---

## 12. Màn xem phiếu nhập kho

1. **Mục đích.** Xem phiếu chỉ đọc.
2. **Ai dùng.** Thủ kho, kế toán kho; cũng mở từ báo cáo.
3. **Thao tác.** Bấm số phiếu. Chân trang: **In ▾** ("01-VT: Phiếu nhập kho", "In hàng loạt nhiều chứng từ", "Quản lý mẫu in": báo đang phát triển), **Tiện ích ▾** (Nhật ký truy cập · Nhân bản · Xóa), **Sửa**.
4. **Trường.** Giống form; phiếu loại 5 thêm cột "Phiếu điều chuyển".
5. **Quy tắc.** Xóa: hộp xác nhận rồi đóng modal; lỗi chặn tồn như màn 10.
6. **Công thức.** Dòng Tổng.
7. **Trường hợp.** Mở bằng `?xem=` từ báo cáo: đóng màn xem thì đóng tab.
8. **Liên kết.** Báo cáo (`INBOUND_RECEIPT_VIEW_PATH`), nhật ký.

**Tình trạng triển khai**: chạy thật; chức năng In: chưa làm.

---

## 13. Hộp "Nhật ký truy cập"

1. **Mục đích.** Cho biết ai đã Thêm, Sửa, Hoàn thành, Xóa lệnh/phiếu và đổi gì.
2. **Ai dùng.** Quản lý kho khi cần truy vết.
3. **Thao tác.** Màn xem → **Tiện ích → Nhật ký truy cập**; ô tìm kiếm; bảng Tên người dùng · Thời gian · Hành động · Mô tả chi tiết; phân trang.
4. **Trường.** Mô tả mẫu: lệnh Thêm "- Số dòng chi tiết: N."; Hoàn thành "- Đã tạo phiếu nhập kho <PNK…>."; Xóa "- Xóa lệnh nhập kho <số>. Số dòng chi tiết: N."; xóa phiếu sinh từ lệnh "- Phiếu nhập kho <số> đã bị xóa, lệnh trở về Đang thực hiện."; Sửa liệt kê "Chênh lệch <cũ> → <mới>". `[ĐÃ XÁC MINH]` `Services/InboundOrders/InboundOrderAudit.cs:14-23,104`.
5. **Quy tắc.** Không ghi "Xem". Ghi nhật ký lỗi không làm hỏng nghiệp vụ. Nhật ký của chứng từ đã xóa **vẫn giữ** nhưng chưa có màn xem riêng.
6. **Công thức.** Chênh lệch = SL thực nhập − SL yêu cầu.
7. **Trường hợp.** Mô tả quá 4.000 ký tự bị cắt ở ranh giới dòng, kết thúc "- ..." (nguồn Docs).
8. **Liên kết.** Bảng chung `kho_audit_logs`.

**Tình trạng triển khai**: chạy thật.

---

## 14. Hộp "Nhập mã quy cách" (dùng chung)

1. **Mục đích.** Khai báo **mã quy cách** (thông tin riêng từng lô/chiếc như số lô, màu, số khung) và số lượng cho từng mã, kể cả **serial** (mỗi chiếc một mã duy nhất).
2. **Ai dùng.** Người nhập lệnh, phiếu, tồn đầu kỳ cho hàng có quy cách.
3. **Thao tác.** Bấm liên kết "Nhập mã quy cách" ở dòng hàng → bảng các cột quy cách đang Sử dụng của hàng + cột **Số lượng nhập**; **Thêm dòng**, **Xóa hết dòng**, **Lưu**.
4. **Trường.** Giá trị mỗi ô là chữ tự do, **không rỗng**, tối đa 100 ký tự. Hàng có serial: mỗi dòng **số lượng đúng 1**, số dòng = số lượng.
5. **Quy tắc.** Tổng số lượng các dòng quy cách = SL của dòng hàng, nếu không: "Số lượng mã quy cách của mã hàng <HH00001> phải bằng số lượng của mã hàng. Vui lòng kiểm tra lại." Serial trùng (cùng hàng, mọi phiếu/lệnh chưa xóa): "Một số mã quy cách nhập đã tồn tại. Vui lòng kiểm tra lại." + danh sách. So sánh serial **bỏ khoảng trắng hai đầu và không phân biệt hoa thường** (`ABC-01` = `abc-01`). Tối đa 1.000 dòng quy cách mỗi dòng hàng. `[ĐÃ XÁC MINH]` `OpeningStockRules.cs:60-61,141-151`, `InboundOrderRules.cs:204-225`.
6. **Công thức.** Tổng = Σ số lượng dòng, làm tròn 4 chữ số lẻ.
7. **Trường hợp.** Hàng quy cách "Cho phép trùng": được hai dòng giống hệt nhau. Quy cách đã tích Sử dụng mà không tích "Cho phép trùng" cũng không tích "Là serial" → **coi là serial**.
8. **Liên kết.** Bảng serial dùng chung; sau khi hàng có phiếu thì **không đổi cấu hình quy cách** của hàng ("Vật tư hàng hóa đã có phát sinh. Không thể thêm, bớt, đổi tên quy cách hoặc đổi Cho phép trùng / Là serial.").

**Tình trạng triển khai**: chạy thật.

---

## 15. Hộp "Chọn chứng từ tham chiếu"

1. **Mục đích.** Gắn số chứng từ nguồn (đơn mua hàng, lệnh nhập kho, phiếu…) vào phiếu cho dễ truy vết.
2. **Ai dùng.** Thủ kho.
3. **Thao tác.** Form phiếu → nút tìm ở Tham chiếu → lọc Loại chứng từ, Đối tượng, Thời gian (Tháng này) → **Lấy dữ liệu**.
4. **Trường.** Bảng chọn nhiều: Số chứng từ, Ngày chứng từ, Mã đối tượng, Tên đối tượng, Diễn giải.
5. **Quy tắc.** Bấm **Lấy dữ liệu** luôn báo: "Chưa có chứng từ nào để lấy: các nguồn tham chiếu đang được phát triển". `[ĐÃ XÁC MINH]` FE `components/ReceiptReferenceDialog.tsx:75`.
6. **Công thức.** Không có.
7. **Trường hợp.** Không thể chọn gì; phiếu lưu `References` rỗng (phiếu sinh từ lệnh tự có tham chiếu tới lệnh).
8. **Liên kết.** Dự kiến nối đơn mua, lệnh, phiếu, đề nghị nhập hàng trả lại.

**Tình trạng triển khai**: khung (chưa làm nguồn dữ liệu).

---

## 16. Tab Quy trình

1. **Mục đích.** Dự kiến vẽ sơ đồ luồng chứng từ và tình trạng kết nối giữa các phần mềm (Mua hàng, Sản xuất, CRM, Kế toán).
2. **Ai dùng.** Quản trị.
3. **Thao tác.** Bấm tab: **không hiện gì**. `[ĐÃ XÁC MINH]` `NhapKhoPage.tsx:153-170` không có khối nội dung cho `quy-trinh`.
4–6. Không có.
7. Nếu khách hỏi "sơ đồ quy trình": chưa có trong phần mềm; dùng sơ đồ trong `nhapkho-luong.md`.
8. Dự kiến lối tắt tới Ứng dụng kết nối, Vật tư hàng hóa, Kho, Đối tượng, Tùy chọn nghiệp vụ (chưa làm).

**Tình trạng triển khai**: chưa làm.

---

## 17. Trang Tồn đầu kỳ (danh sách)

1. **Mục đích.** Nhập **số tồn lúc bắt đầu dùng phần mềm** cho từng hàng, từng kho (lô, hạn, quy cách). Đây là nghiệp vụ đầu tiên làm có tồn; mọi phiếu nhập/xuất sau cộng trừ từ đây.
2. **Ai dùng, khi nào.** Thủ kho/quản lý kho, **một lần lúc khai báo ban đầu** (hoặc khi bổ sung hàng cũ).
3. **Thao tác.** Menu **Quản lý kho → Tồn đầu kỳ** (`/quan-ly-kho/ton-dau-ky`). Thanh công cụ: ô **Tìm kiếm** (số phiếu nhập, mã/tên hàng, mã/tên kho, số lô; không tìm theo giá trị quy cách), ô chọn **Kho** (Tất cả + từng kho), liên kết **Danh mục vật tư hàng hóa**, **Làm mới**, **Xuất Excel**, **Thiết lập bảng dữ liệu**, **Nhập từ Excel** (hai nút Excel báo "đang phát triển"), **Thêm**. Rê vào dòng: **Sửa**, **Xóa**. Chọn nhiều: chỉ **Xóa** ("Bạn có thực sự muốn xóa N tồn kho đầu kỳ đã chọn không?"). Xóa một dòng: "Bạn có thực sự muốn xóa tồn kho đầu kỳ <mã hàng> không?".
4. **Trường (18 cột, 14 hiện, 4 ẩn).** Ngày nhập kho · Số phiếu nhập · Mã hàng · Tên hàng · Nhóm VTHH (mã nhóm cách nhau `;`) · Mã kho · ĐVT · Số lượng · Số lô · Hạn sử dụng · ĐVT Chính · Tỷ lệ chuyển đổi · Phép tính (Phép nhân/Phép chia) · SL theo ĐVT chính · (ẩn) Người tạo · Ngày tạo · Người sửa · Ngày sửa. Dòng cuối là **tổng cộng toàn bộ kết quả đã lọc** của Số lượng và SL theo ĐVT chính (cộng lẫn đơn vị như MISA). Nguồn: FE `ton-dau-ky/constants/openingStock.constants.ts`. `[ĐÃ XÁC MINH]`
5. **Quy tắc.** Xóa/sửa giảm phiếu mà tồn đã được chứng từ sau dùng: "Không thể hoàn tác vì hàng hóa {…} tại kho {…} của chứng từ này đã được chứng từ {…} sử dụng. Hãy xóa hoặc sửa chứng từ đó trước". Bộ lọc/từ khóa sai: "Bộ lọc hoặc từ khóa tìm kiếm không hợp lệ". Số dòng/trang chỉ nhận 10, 20, 30, 50, 100.
6. **Công thức.** `nhapkho-cong-thuc.md` mục 3.
7. **Trường hợp.** Cho nhiều phiếu cùng hàng-kho-lô, không gộp, không kiểm trùng. Hàng/kho đã ngừng sau khi lập phiếu: phiếu vẫn hiện.
8. **Liên kết.** Tồn tại cột "Số lượng tồn" của Vật tư hàng hóa, mọi báo cáo tồn, kho (không xóa được kho có phiếu: "Không thể xóa vì kho đã phát sinh nghiệp vụ").

**Tình trạng triển khai**: chạy thật.

---

## 18. Form Thêm / Sửa tồn kho đầu kỳ

1. **Mục đích.** Tạo một phiếu tồn đầu kỳ (một dòng = một hàng ở một kho).
2. **Ai dùng.** Thủ kho.
3. **Thao tác.** **Thêm** → hộp "Thêm tồn kho đầu kỳ" (Sửa: "Sửa tồn kho đầu kỳ") → chọn Hàng hóa (nút **+** thêm nhanh hàng) → Ngày nhập kho → Kho → Số lô, Hạn sử dụng → Đơn vị tính → Số lượng tồn → (Mã quy cách nếu hàng có) → **Lưu** / **Lưu và Thêm** (giữ lại Ngày nhập kho và Kho) / **Hủy**.
4. **Trường.**

| Trường | Bắt buộc? | Ghi chú |
|---|---|---|
| Hàng hóa | Có | Hàng đang sử dụng, **không Combo** |
| Ngày nhập kho | Có | Cho phép ngày tương lai; không kiểm thứ tự với ngày khác |
| Số phiếu nhập | Không | Chữ nhập tay, mặc định `OPN`, tối đa 50 ký tự, **cho trùng** |
| Kho | Có | Kho đang hoạt động; mặc định kho đang lọc hoặc kho đầu tiên |
| Số lô (≤ 100 ký tự), Hạn sử dụng | Không | Tự do, độc lập với mã quy cách |
| Đơn vị tính | Có | Tự lấy ĐVT chính; hàng chưa có ĐVT chính **không lập được** (`KHO_OPENING_STOCK_UNIT_INVALID`) |
| Số lượng tồn | Có, > 0 | Tối đa 4 số lẻ; hàng serial phải là số nguyên |
| Tỷ lệ chuyển đổi, SL tồn theo ĐVTC | — | Hiện khi ĐVT khác ĐVT chính; tỷ lệ sửa được (> 0), SL theo ĐVTC tự tính |
| Mã quy cách | Có nếu hàng có quy cách | Hộp ở màn 14 |

5. **Quy tắc, lỗi.** "Số lượng tồn phải lớn hơn 0 và tối đa 4 chữ số thập phân"; "Tỷ lệ chuyển đổi phải lớn hơn 0 và tối đa 4 chữ số thập phân"; "Hàng hóa có mã quy cách: phải nhập mã quy cách"; "Hàng hóa không hợp lệ (phải đang sử dụng và không phải Combo)"; "Kho không hợp lệ (phải đang hoạt động)"; "Một phiếu tối đa 1.000 dòng mã quy cách, vui lòng chia thành nhiều phiếu". Sửa mà **đổi hàng hóa**: hộp "Cảnh báo!" "Tất cả mã quy cách phát sinh của dòng mã hàng sẽ bị xóa nếu bạn thay đổi giá trị của ô này. Bạn có muốn tiếp tục không?"; thực chất phiếu cũ **xóa mềm**, tạo phiếu mới Id mới. `[ĐÃ XÁC MINH]` `OpeningStockService.cs:219-300`, FE `OpeningStockFormDialog.tsx:446-476`.
6. **Công thức.** SL theo ĐVT chính; ghi sổ: `nhapkho-cong-thuc.md` mục 3, 4.
7. **Trường hợp.** Lưu là **ghi sổ ngay**. Tồn đầu kỳ **không bị chặn bởi đóng băng kiểm kê** (`StockLedger.cs:107`). Không có đơn giá/thành tiền (thuộc kế toán).
8. **Liên kết.** Bảng serial dùng chung, sổ tác động tồn, Vật tư hàng hóa (khóa cấu hình quy cách khi đã có phiếu), Kho (không xóa).

**Tình trạng triển khai**: chạy thật. Dữ liệu mẫu đã nạp 03/11/2026 theo tài liệu `Seed-ton-dau-ky.md` (24 phiếu); `[CHƯA XÁC MINH]` hiện còn nguyên trong DB vì không có quyền truy cập DB.

---

## 19. Tab "Yêu cầu xuất kho" (đề nghị trả lại hàng mua, từ Mua hàng)

Tab này nằm ở trang **Hoạt động kho → Xuất kho** nhưng dữ liệu đến cùng đường Kafka với đơn mua nên được mô tả ở đây.

1. **Mục đích.** Hiện các **đề nghị trả lại hàng mua** (DNTL: Mua hàng đề nghị kho trả hàng lại cho nhà cung cấp) và cho kho đánh dấu hoàn thành, báo lại Mua hàng.
2. **Ai dùng.** Thủ kho.
3. **Thao tác.** Mở Xuất kho → tab **Yêu cầu xuất kho**; rê vào dòng: **Lập lệnh xuất kho** (chỉ báo đang phát triển) và **Hoàn thành** → hộp **"Cảnh báo!"** "Hành động này sẽ tự động cập nhật Trạng thái lập lệnh thành Đã lập đủ và trạng thái xuất kho thành Đã xuất đủ. Bạn có chắc chắn muốn thực hiện?" (Hủy / Đồng ý). Đã hoàn thành: chỉ còn **Bỏ đánh dấu hoàn thành** (chạy ngay, không hỏi). Chọn nhiều dòng: chưa có hành động hàng loạt.
4. **Trường.** Số yêu cầu xuất kho (= số đề nghị), Loại yêu cầu (cố định "Trả lại hàng mua"), Ngày yêu cầu, Bộ phận yêu cầu, Người yêu cầu, Mã/Tên đối tượng nhận hàng (= nhà cung cấp), Hạn xuất kho, Diễn giải (= lý do trả hàng), Tham chiếu (trống), Trạng thái lập lệnh, Trạng thái xuất kho, Người tạo, Ngày tạo; chi tiết: mã hàng, tên hàng, kho, ĐVT, SL yêu cầu, kích thước, đơn đặt hàng. Người sửa/Ngày sửa luôn trống. Nguồn: `Docs/Kafka/Tai-lieu/De-nghi-tra-lai-hang-chieu-kho-ve-mua-hang.md` mục 8.1.
5. **Quy tắc.** Không đủ điều kiện: **"Yêu cầu xuất kho không ở trạng thái cho phép thực hiện thao tác này"**; hai người cùng bấm: **"Yêu cầu xuất kho vừa được thay đổi. Vui lòng làm mới danh sách rồi thử lại"**; đã thu hồi: "Không tìm thấy yêu cầu xuất kho hoặc yêu cầu đã được thu hồi". `[ĐÃ XÁC MINH]` `MessageResources.Kho.cs:252-254`.
6. **Công thức.** Hoàn thành: Trạng thái xuất kho = Đã xuất đủ (`hoan-thanh`), lập lệnh = Đã lập đủ (`lap-du`). Bỏ đánh dấu: Chưa xuất (`chua-thuc-hien`), Chưa lập (`chua-lap`). `[ĐÃ XÁC MINH]` `Services/Kafka/PurchaseReturnProgress.cs`, `InwardInfoMessageBuilder.cs:73-99`.
7. **Trường hợp.** DNTL hiện **chỉ ghi nhận trạng thái**; chưa tạo lệnh xuất/phiếu xuất. Mọi DNTL đang đồng bộ đều bấm được Hoàn thành (không có bước "duyệt" như đơn mua).
8. **Liên kết.** Nhận từ Kafka (20), gửi tin (21).

**Tình trạng triển khai**: chạy thật phần xem + Hoàn thành/Bỏ đánh dấu; Lập lệnh/phiếu xuất từ đề nghị: chưa làm. Chưa chạy thử với Kafka thật chiều gửi.

---

## 20. Tiến trình nền "Nhận tin Mua hàng" (Kafka, Mua hàng → Kho)

1. **Mục đích.** Tự đọc tin Mua hàng gửi và lưu vào cơ sở dữ liệu Kho để hiện ở màn 2 và 19.
2. **Ai dùng.** Không ai bấm; chạy nền khi bật cấu hình. Người bật: kỹ thuật/quản trị (sửa cấu hình, khởi động lại).
3. **Thao tác (kỹ thuật).** Đặt `Kafka:Enabled = true`, `BootstrapServers`, và `AllowedDomainIds` (danh sách mã tenant được nhận) trong cấu hình rồi khởi động lại KhoApi. Mặc định `Enabled=false`, `AllowedDomainIds` rỗng nghĩa là **bỏ qua mọi tin**. `[ĐÃ XÁC MINH]` `appsettings.json:53-62`, `Infrastructure/Kafka/KafkaSettings.cs:10,24`, `Extensions/ServiceRegistrationExtensions.cs:275-283`. (Không đọc file cấu hình máy cá nhân.)
4. **Dữ liệu.** Nguồn: topic `jdx-topic.muahang.purchase_order`; nhóm đọc `jdx-group.kho.muahang.purchase_order`; lưu vào `kho_kafka_inbox` (bản gốc + phiên bản), `kho_kafka_purchase_orders` (đơn tách trường), `kho_kafka_purchase_returns` (đề nghị trả lại). Chi tiết ở `nhapkho-lien-ket.md` mục Kafka.
5. **Quy tắc.** Thứ tự kiểm tra tin và kết quả: xem `nhapkho-truong-hop.md` mục "Tin Kafka". Lỗi hạ tầng (mất kết nối DB): **không xác nhận tin**, chờ 1s, 2s, 4s… tối đa 30s rồi thử lại đúng tin đó. Topic chưa có: cảnh báo, thử lại sau 5 giây.
6. **Công thức.** So phiên bản bằng **tick UTC** (không so chuỗi, không so `timestamp`).
7. **Trường hợp.** Tin trùng, tin đến muộn, Thu hồi tới trước Đẩy cũ: không sinh đơn trùng, đơn đã thu hồi không "sống lại" (có "bia mộ").
8. **Liên kết.** Màn 2, 19; màn 21.

**Tình trạng triển khai**: chạy thật nhưng **tắt mặc định**. Đã chạy thử với broker dev ngày 06/11/2026 (đơn DMH00110) theo tài liệu; `[CHƯA XÁC MINH]` lại ở mốc 09/11.

---

## 21. Tiến trình nền "Gửi tin lên Mua hàng" (Kafka, Kho → Mua hàng)

1. **Mục đích.** Báo cho Mua hàng biết kho đã Hoàn thành / Bỏ đánh dấu / Từ chối đơn, hoặc Hoàn thành đề nghị trả lại.
2. **Ai dùng.** Chạy nền sau mỗi lần bấm nút ở màn 2, 3, 4, 19.
3. **Thao tác.** Không có. Mỗi lần bấm: Kho **lưu xong** trạng thái rồi ghi một "ảnh chụp đầy đủ" vào hộp thư đi `kho_kafka_outbox`; tiến trình nền quét mỗi 0,5 giây và gửi lên topic `jdx-topic.kho.inward_info` (khóa tin = mã tenant).
4. **Nội dung tin (đơn mua).** `donHangId`, `soDonHang`, `phienBan`, `tinhTrangNhapKho`, `tinhTrangNhanHang`, `tinhTrangLapLenh` (+ ba trường tên tùy chọn), `lenhNhapKho: []`, `phieuNhapKho: []`, `tuChoi[]` (id, ngày, họ tên người từ chối, lý do; **không có căn cứ**). Nguồn: `Services/Kafka/InwardInfoMessageBuilder.cs:32-67`. `[ĐÃ XÁC MINH]`
5. **Quy tắc.** Gửi với `acks=all`, idempotent; lỗi thì thử lại 2, 4, 8… tối đa 60 giây; mỗi đơn chỉ giữ **một** tin chờ gửi (bản mới thay bản cũ); Thu hồi đơn thì **hủy tin chờ gửi**. Nếu ghi hộp thư đi lỗi 3 lần: trạng thái đã đổi nhưng Mua hàng chưa biết, log "[Kafka] Đơn … đã đổi tình trạng nhưng KHÔNG ghi được hộp thư đi" và lỗi trả về người dùng (`PurchaseOrderActionService.cs:120-138`).
6. **Công thức.** `phienBan` tăng nghiêm ngặt: = max(giờ hiện tại UTC, bản trước + 1 mili giây). `InwardInfoMessageBuilder.cs:28-29`.
7. **Trường hợp.** Kafka tắt: nút vẫn lưu trạng thái ở Kho, tin nằm trong hộp thư đi chờ; **không có tiến trình gửi** nên Mua hàng không nhận gì cho tới khi bật Kafka. `[SUY RA]` từ `ServiceRegistrationExtensions.cs:276-283` (chỉ đăng ký tiến trình khi Enabled).
8. **Liên kết.** Màn 2, 3, 4, 19.

**Tình trạng triển khai**: chạy thật nhưng tắt mặc định; **chưa kiểm chứng** Mua hàng nhận và xử lý được tin của Kho (Docs ghi chưa chạy thử chiều này).

Chưa kiểm render sơ đồ: file này không có sơ đồ.
