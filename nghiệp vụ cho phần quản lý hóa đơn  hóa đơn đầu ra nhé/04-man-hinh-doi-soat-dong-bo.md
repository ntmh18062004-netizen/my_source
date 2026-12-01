# Màn hình: Đối soát và Đồng bộ hóa đơn

> File này trả lời: từng màn hình/chức năng của phần "Đối soát và Đồng bộ hóa đơn" để làm gì, ai dùng, thao tác ra sao, có quy tắc và lỗi gì, đã làm thật hay chưa.

### B.1 Tab "Đối soát hóa đơn" (danh sách lịch sử lượt đối soát)

Vị trí: menu Hóa đơn → Hóa đơn đầu ra → tab thứ 3 "Đối soát hóa đơn" (`FE/hoa-don-dau-ra/pages/HoaDonDauRaPage.tsx:44,102-105,133-137`). Ba tab: "Danh sách hóa đơn", "Tự động xử lý hóa đơn", "Đối soát hóa đơn". Thành phần: `FE/hoa-don-dau-ra/doi-soat/components/comDoiSoat.page.LichSu.tsx`.

1. **Mục đích.** Xem lịch sử mọi lần hệ thống so khớp hóa đơn nguồn với kế toán, và kích hoạt thêm một lần quét thủ công. `[ĐÃ XÁC MINH]` comDoiSoat.page.LichSu.tsx:1-7.
2. **Ai dùng, khi nào.** Kế toán trưởng / người quản trị dữ liệu hóa đơn, khi nghi ngờ "thiếu hóa đơn so với bên phát hành", hoặc sau khi sửa cấu hình nhận hóa đơn. Quyền xem tab: `[CHƯA XÁC MINH]` (đã tìm trong `HoaDonDauRaPage.tsx`, không thấy kiểm quyền riêng cho tab; BE chỉ yêu cầu đăng nhập `[Authorize]`, `BE/Controllers/Business/Invoice/InvoiceReconcileController.cs:21`).
3. **Thao tác từng bước.**
   1. Mở tab. Bảng tải lịch sử, mới nhất trước (`InvoiceReconcileService.cs:166-195`).
   2. Lọc: ô chọn **Loại** ("Tất cả loại", "Vùng nóng (7 ngày)", "Toàn bộ"), ô chọn **Nguồn kích hoạt** ("Tất cả nguồn", "Tự động", "Thủ công"), hai ô ngày **Từ ... đến** (lọc theo ngày *bắt đầu lượt quét*, không phải ngày hóa đơn). Nút "Xóa lọc" khi có lọc (LichSu.tsx:300-385).
   3. Nút **Làm mới** (biểu tượng mũi tên xoay) tải lại.
   4. Nút **Đối soát toàn bộ** mở hộp thoại kích hoạt (xem B.2).
   5. Bấm cột "Bắt đầu", bấm đúp dòng, hoặc bấm biểu tượng mắt (hiện khi rê chuột, tooltip "Xem chi tiết") để mở "Chi tiết lượt đối soát" (B.3).
   6. Phân trang 10/20/50/100 dòng, đơn vị "lượt" (LichSu.tsx:574-582). Bảng rỗng hiện "Chưa có lượt đối soát nào".
4. **Cột của bảng** (LichSu.tsx:57-202): Bắt đầu; Loại; Nguồn kích hoạt; Ngày hóa đơn (cửa sổ quét); Nguồn (số hóa đơn bên hóa đơn điện tử); Kế toán (số hóa đơn đầu ra đang dùng ở kế toán); Thiếu; Lỗi đồng bộ; Lệch tiền; Thừa; Đã xóa; Đã bù; Còn lại; Đã khôi phục; Thời gian chạy; Trạng thái.
5. **Trạng thái và quy tắc.**

| Nhãn người dùng thấy | Giá trị (`InvoiceReconcileRunStatus`) | Ý nghĩa | Nguồn |
|---|---|---|---|
| Đang chạy | Running = 1 | Mỗi doanh nghiệp tối đa 1 lượt đang chạy | `BE/Share/Enums/InvoiceReconcileEnums.cs:32-33`; FE `DoiSoat.types.ui.ts` nhãn RUN_STATUS_LABELS |
| Hoàn thành | Completed = 2 | Quét xong, có thể vẫn còn "Còn lại" > 0 do giới hạn bù | InvoiceReconcileEnums.cs:35-36 |
| Lỗi | Failed = 3 | Lỗi giữa chừng (gọi hệ thống hóa đơn lỗi, node dừng...), rê chuột vào trạng thái xem lý do | InvoiceReconcileEnums.cs:38-39; LichSu.tsx:502-506 |
| Bỏ qua | SkippedSanityCheck = 4 | Nguồn trả 0 hóa đơn mà kế toán có dữ liệu: nghi nguồn lỗi nên không kết luận, không bù | InvoiceReconcileEnums.cs:41-42 |

   - Loại: "Vùng nóng (7 ngày)" = Hot = 1; "Toàn bộ" = Cold = 2. Nguồn kích hoạt: "Tự động" = Scheduled = 1; "Thủ công" = Manual = 2. Nhãn "7 ngày" **gán cứng ở FE**, còn BE lấy số ngày từ cấu hình (D.1).
   - Số "Còn lại" > 0 tô đỏ (LichSu.tsx:244-246).
   - Lỗi lọc ngày: BE trả "Từ ngày không được lớn hơn Đến ngày" (InvoiceReconcileController.cs:77-78).
6. **Công thức:** xem D.
7. **Trường hợp:** bảng xem được cả lượt tự động lẫn thủ công của cùng doanh nghiệp (lọc theo domain trong token). Lịch sử lưu 90 ngày rồi tự xóa (TTL) `[ĐÃ XÁC MINH]` `BE/Infrastructure/MongoDb/Repositories/Invoice/InvoiceReconcileRunRepository.cs:11-12`.
8. **Liên kết:** dữ liệu đối soát ghi vào danh sách Hóa đơn đầu ra (tab "Danh sách hóa đơn"); sau khi bù, bộ xử lý nền `IVOutputMappingJob` xử lý như hóa đơn thường (có thể tự lập chứng từ bán hàng).

**Tình trạng triển khai:** chạy thật (gọi API thật `api/accounting/v1/invoice-reconcile`, không có thư mục mock cho tab này). Lưu ý: lượt *tự động* chỉ có khi cấu hình `InvoiceReconcile:Enabled=true` (D.1).

### B.2 Hộp thoại "Đối soát toàn bộ hóa đơn đầu ra" (trigger)

Nguồn: `FE/.../doi-soat/dialogs/DoiSoatTriggerDialog.tsx`, hook `hooks/useDoiSoat.dlg.trigger.ts`.

1. **Mục đích.** Bắt đầu ngay một lượt quét loại Cold (toàn bộ) mà không chờ lịch.
2. **Ai dùng, khi nào.** Người dùng khi vừa phát hiện thiếu hóa đơn, hoặc sau thời gian dài tắt đồng bộ.
3. **Các bước.** Bấm "Đối soát toàn bộ" → (tùy chọn) chọn "Từ ngày hóa đơn", "Đến ngày hóa đơn" → bấm **Bắt đầu đối soát** (hoặc **Hủy**). Thành công: toast "Đã bắt đầu lượt đối soát, hệ thống đang quét nền", hộp đóng, bảng tải lại và tự mở "Chi tiết lượt đối soát" để theo dõi (LichSu.tsx:286-290).
4. **Trường.** Từ ngày hóa đơn, Đến ngày hóa đơn (đều không bắt buộc). Bỏ trống: từ ngày cấu hình (`InvoiceReconcile:FromDate`, mặc định 01-01-2026) đến hôm nay. Đến ngày được tính **bao gồm** cả ngày đó (BE cộng 1 ngày để thành cận nửa mở) `[ĐÃ XÁC MINH]` InvoiceReconcileService.cs:118-119.
5. **Chặn / lỗi (nguyên văn):**
   - FE: "Đến ngày phải lớn hơn hoặc bằng Từ ngày" (useDoiSoat.dlg.trigger.ts:36).
   - BE: "Từ ngày không được lớn hơn Đến ngày"; "Không xác định được đơn vị từ phiên đăng nhập" (InvoiceReconcileController.cs:46-49).
   - BE 409: "Đang có lượt đối soát khác đang chạy. Chờ lượt đó hoàn thành rồi thử lại." (InvoiceReconcileService.cs:126-128); FE hiện toast cảnh báo "Đang có lượt đối soát đang chạy, vui lòng chờ" (useDoiSoat.dlg.trigger.ts:12,84-86).
   - Lỗi hệ thống khác: hộp "Thông báo từ hệ thống". Mất kết nối: toast "Không thể kết nối đến máy chủ".
6. **Ghi chú trên hộp thoại (nguyên văn):** "Hệ thống so khớp hóa đơn đã ký gửi CQT với hóa đơn đầu ra ở kế toán, tự bù phần thiếu, lỗi đồng bộ và lệch tiền. Bỏ trống khoảng ngày để quét từ 01-01-2026 đến hôm nay." và "Lượt quét chạy nền, có thể mất vài phút. Kết quả được cập nhật tự động trong màn hình chi tiết." (DoiSoatTriggerDialog.tsx:92-98,139-142). Ngày "01-01-2026" ở đây là chữ cố định, BE đọc từ cấu hình (H).
7. **Trường hợp:** lượt thủ công vẫn chạy được dù `InvoiceReconcile:Enabled=false` `[ĐÃ XÁC MINH]` (InvoiceReconcileOptions.cs:3-5). Lượt thủ công là loại **Cold**, nên bị giới hạn bù tối đa 2.000 hóa đơn/lượt (D.3).
8. **Liên kết:** dùng chung khóa "mỗi doanh nghiệp 1 lượt Running" với lượt tự động (D.1).

**Tình trạng triển khai:** chạy thật.

### B.3 Hộp thoại "Chi tiết lượt đối soát"

Nguồn: `FE/.../dialogs/DoiSoatChiTietDialog.tsx`, hook `useDoiSoat.dlg.detail.ts`.

1. **Mục đích.** Xem số liệu một lượt, mẫu hóa đơn có vấn đề, và khôi phục hóa đơn đã xóa.
2. **Ai dùng.** Như B.1.
3. **Các bước.** Mở hộp → xem huy hiệu trạng thái cạnh tiêu đề. Nếu đang chạy, hộp hiện "Lượt đối soát đang chạy nền, số liệu tự cập nhật mỗi 5 giây." (DoiSoatChiTietDialog.tsx:251-256; chu kỳ `DOI_SOAT_POLL_INTERVAL = 5_000`). Khi lượt kết thúc, bảng ngoài tự làm mới.
4. **Trường hiển thị:** Loại, Nguồn kích hoạt, Ngày hóa đơn, Thời gian chạy, Bắt đầu, Kết thúc; lưới số liệu (ô tooltip):

| Ô | Gợi ý (tooltip) |
|---|---|
| Nguồn | số hóa đơn nguồn |
| Kế toán | "Hóa đơn đầu ra ở kế toán" |
| Thiếu | "Có ở nguồn, chưa có ở kế toán" |
| Lỗi đồng bộ | "Đang lỗi / chờ đồng bộ" |
| Lệch tiền | "Tổng tiền khác nguồn" |
| Thừa (chỉ báo cáo) | "Có ở kế toán, không có ở nguồn" |
| Đã xóa (không tự khôi phục) | "Đã xóa ở kế toán, còn ở nguồn" |
| Đã bù | "Hệ thống đã tự xử lý" |
| Còn lại | "Chưa xử lý được" |

   Ba danh sách mẫu: "Mẫu hóa đơn thiếu", "Mẫu hóa đơn lệch tiền", "Mẫu hóa đơn thừa", định dạng `số hóa đơn/ký hiệu (id)`, **tối đa 50 dòng mỗi loại** (`MaxSampleIds = 50`, InvoiceReconcileService.cs:59,610-619). Với lượt tạo trước bản 2b (không có nhãn số/ký hiệu), hộp hiện danh sách id thô (`pickReconcileSamples`, DoiSoat.utils.ts:42-47).
5. **Trạng thái và lỗi:** lượt Lỗi hoặc Bỏ qua hiện khung đỏ/vàng với `errorMessage`. Ví dụ nguyên văn của BE: "InvoiceApi trả 0 hóa đơn nhưng IVOutput có {N} bản ghi trong cửa sổ — bỏ qua, không bù" (InvoiceReconcileService.cs:570); "Lượt quét bị dừng do ứng dụng tắt" (:521); "Lease hết hạn: lượt quét không cập nhật heartbeat (node dừng giữa chừng)" (InvoiceReconcileRunRepository.cs:98); "Lỗi đọc danh sách hóa đơn InvoiceApi: ..." (:657); "Lỗi lấy chi tiết hóa đơn InvoiceApi (by-ids): ..." (:681). Không tìm thấy lượt: "Không tìm thấy lượt đối soát" (404, :206-207). Mã lượt sai định dạng: "Mã lượt đối soát không đúng định dạng" (Controller.cs:99).
6. **Công thức:** D.
7. **Trường hợp:** xem E.
8. **Liên kết:** khu "Hóa đơn đã xóa" bên dưới dẫn tới khôi phục (B.4).

**Tình trạng triển khai:** chạy thật.

### B.4 Khôi phục hóa đơn đã xóa

Nguồn: `FE/.../components/comDoiSoat.dlg.HoaDonDaXoa.tsx`, `hooks/useDoiSoat.dlg.restore.ts`, `dialogs/DoiSoatKhoiPhucKetQuaDialog.tsx`; BE `InvoiceReconcileService.RestoreDeletedAsync` (:234-370).

1. **Mục đích.** Hóa đơn nào người dùng đã xóa ở kế toán mà nguồn vẫn còn (đã ký CQT), đối soát **không tự khôi phục** mà chỉ liệt kê vào nhóm "Đã xóa". Khu này cho phép người dùng chủ động đưa chúng trở lại.
2. **Ai dùng, khi nào.** Người có trách nhiệm hóa đơn, khi phát hiện xóa nhầm hoặc cần lập lại chứng từ.
3. **Các bước.**
   1. Trong "Chi tiết lượt đối soát", khu "Hóa đơn đã xóa" liệt kê `số/ký hiệu (id)` kèm ô tích; ô "Chọn tất cả".
   2. Tích hóa đơn → bấm **Khôi phục đã chọn**; hoặc bấm **Khôi phục tất cả**.
   3. Hộp xác nhận "Khôi phục hóa đơn đã xóa" với nội dung (nguyên văn): "Khôi phục {N} hóa đơn đã chọn?" hoặc "Khôi phục toàn bộ {N} hóa đơn đã xóa của lượt này?" + "Hệ thống sẽ đồng bộ lại dữ liệu mới nhất của hóa đơn và xử lý như hóa đơn bình thường. Nếu doanh nghiệp đang bật tự động ghi nhận, hệ thống có thể TỰ LẬP CHỨNG TỪ BÁN HÀNG cho các hóa đơn này." Nút "Khôi phục"/"Hủy" (DoiSoatChiTietDialog.tsx:35-38,192-195,384-395).
   4. Xong, hộp kết quả: tiêu đề "Đã khôi phục xong" / "Khôi phục xong, một số hóa đơn chưa khôi phục được" / "Khôi phục bị dừng giữa chừng — kết quả dưới đây là phần đã xử lý"; ô "Yêu cầu", "Đã khôi phục", "Còn lại" và danh sách hóa đơn bị bỏ qua kèm lý do (DoiSoatKhoiPhucKetQuaDialog.tsx:77-92).
4. **Dữ liệu.** Nút khôi phục bị khóa khi lượt đang chạy hoặc đang gửi (DoiSoatChiTietDialog.tsx:364). Chọn 0 hóa đơn rồi bấm "Khôi phục đã chọn": toast "Vui lòng chọn ít nhất 1 hóa đơn để khôi phục" (useDoiSoat.dlg.restore.ts:110).
5. **Quy tắc BE khi khôi phục (theo thứ tự)** `[ĐÃ XÁC MINH]` InvoiceReconcileService.cs:234-370:
   1. Lượt phải thuộc doanh nghiệp, nếu không: "Không tìm thấy lượt đối soát" (404).
   2. Nếu doanh nghiệp đang có lượt Running: "Domain đang có lượt đối soát đang chạy. Vui lòng chờ lượt đó hoàn thành rồi khôi phục." (409).
   3. Ứng viên = toàn bộ danh sách đã xóa của lượt (nếu không truyền danh sách) hoặc các id truyền lên. Id không thuộc danh sách đã xóa của lượt bị bỏ qua: "Không thuộc danh sách hóa đơn đã xóa của lượt đối soát".
   4. Chỉ giữ id còn đang bị xóa mềm hiện tại. Nếu đã khôi phục trước đó: "Hóa đơn không còn ở trạng thái đã xóa (đã khôi phục trước đó)" (chỉ hiện khi chọn tay).
   5. Mỗi request tối đa 500 hóa đơn (`MaxPerRequest = 500`); phần dư báo ở "Còn lại" (`Remaining`). BE chặn danh sách > 500: "Danh sách hóa đơn tối đa 500 phần tử"; id sai định dạng: "Danh sách hóa đơn chứa giá trị không đúng định dạng" (Controller.cs:127-130).
   6. Bỏ qua nếu đã có hóa đơn khác **đang hoạt động** trùng Số + Mẫu số + Ký hiệu: "Đã có hóa đơn đầu ra khác đang hoạt động trùng số {số}/{ký hiệu}".
   7. Lấy dữ liệu mới nhất từ hệ thống hóa đơn điện tử. Không thấy: "Không tìm thấy hóa đơn ở hệ thống hóa đơn (InvoiceApi)". Nguồn không còn trạng thái 9: "Hóa đơn nguồn không còn ở trạng thái đã ký CQT (Status={n})".
   8. Ghi lại (upsert) với cờ xóa gỡ bỏ. Nếu hóa đơn tồn tại ở doanh nghiệp kế toán khác: "Hóa đơn đang tồn tại ở domain kế toán khác (cần xóa vật lý ở domain cũ trước khi đồng bộ lại)".
   9. Tăng bộ đếm "Đã khôi phục" của lượt, ghi người và thời điểm khôi phục.
   - Thông báo thành công: "Đã khôi phục {x}/{y} hóa đơn". Dừng giữa chừng do nguồn lỗi (503): "Đã khôi phục {x} hóa đơn, dừng do lỗi gọi hệ thống hóa đơn: {lý do}".
6. **Công thức:** Còn lại = số cần khôi phục − 500 (nếu dương). FE "Khôi phục tất cả" tự gọi lặp tối đa 50 vòng, dừng khi hết hoặc một vòng không khôi phục thêm được (useDoiSoat.dlg.restore.ts:19-21,165-178).
7. **Trường hợp phổ biến/ngoại lệ:** xem E.
8. **Liên kết:** hóa đơn được khôi phục có `MappingStatus` được **giữ nguyên** nếu bản ghi cũ còn (xem D.5), nếu bản ghi cũ đã bị ghi đè thì xử lý bình thường tiếp bởi `IVOutputMappingJob`.

**Tình trạng triển khai:** chạy thật.

**Giới hạn đáng chú ý (đã xác minh):** danh sách trên màn chỉ hiện **tối đa 50 hóa đơn** đã xóa (`sampleDeletedIds` = `DeletedSkipIds.Take(50)`, Service.cs:217), nhưng "Khôi phục tất cả" áp dụng cho toàn bộ danh sách lưu của lượt (tối đa 10.000, `MaxDeletedSkipIds`, :62,622-623; cờ `deletedSkipTruncated` báo cắt bớt). Chọn tay chỉ chọn được trong 50 dòng đang hiện.

### B.5 Màn "Đồng bộ hóa đơn" (đang ẩn khỏi menu)

Nguồn: `FE/dong-bo-hoa-don/pages/DongBoHoaDonPage.tsx` (521 dòng), hook `hooks/useDongBoHoaDon.ts`, service `services/DongBoHoaDonApiService.ts`.

**Trạng thái menu/route `[ĐÃ XÁC MINH]`:**

| Nơi | Tình trạng | Nguồn |
|---|---|---|
| Menu trái | **Bị comment**: `// { id: 'dong-bo-hoa-don', label: 'Đồng bộ hóa đơn', icon: RefreshCw }` trong nhóm "Hóa đơn đầu vào" | `accounting-fe/layout/NavMenuKetoan.tsx:272` |
| Route | **Còn**: `hoa-don/dong-bo-hoa-don` → `DongBoHoaDonPage`, pageId `dong-bo-hoa-don` | `accounting-fe/routes/routeConfig.tsx:604,933,1646-1650` |
| Menu trên | Còn ánh xạ `dong-bo-hoa-don` → nhóm `hoa-don` | `accounting-fe/layout/TopMenuKetoan.tsx:210` |
| Trang chủ | Còn trong danh sách lối tắt "Đồng bộ hóa đơn" nhóm "Hóa đơn" (và danh sách mặc định) | `accounting-fe/features/trang-chu/config/homeQuickLinks.ts:68,110` |

Hệ quả: người dùng **không thấy** mục trong menu trái, nhưng gõ đường dẫn `#/hoa-don/dong-bo-hoa-don` hoặc dùng lối tắt trang chủ (nếu được bật) vẫn mở được `[SUY RA]`; quyền truy cập theo pageId chưa kiểm tra (`[CHƯA XÁC MINH]`, chưa đọc cơ chế phân quyền route).

Nội dung màn (tiêu đề "Đồng bộ hóa đơn", mô tả "Đồng bộ dữ liệu hóa đơn từ nguồn bên ngoài"):

1. **Mục đích.** Xem thống kê đồng bộ và kéo lại hóa đơn từ hệ thống hóa đơn điện tử theo ngày, theo mã, hoặc toàn bộ.
2. **Ai dùng.** Quản trị/hỗ trợ kỹ thuật; không còn lối vào menu.
3. **Các bước.**
   - Mục "Tổng quan đồng bộ" (nhãn "Auto-refresh 30s"): ba thẻ "Đã đồng bộ" (kèm "Lần cuối: ..."), "Đang chờ" (kèm "Kafka cuối: ..."), "Lỗi". Nút "Làm mới". Lỗi tải: khung đỏ + nút "Thử lại".
   - Mục đồng bộ tức thì, hai tab "Theo ngày" (Từ ngày, Đến ngày) và "Theo mã hóa đơn" (ô nhập "Danh sách mã hóa đơn (mỗi dòng 1 mã, hoặc cách nhau dấu phẩy)", nút "Đồng bộ"). Kết quả: Tổng đã fetch / Mới insert / Cập nhật / Lỗi, danh sách lỗi có "Thu gọn" / "Xem tất cả (N)".
   - Mục "Đồng bộ toàn bộ": nút "Đồng bộ toàn bộ" → hộp "Xác nhận đồng bộ toàn bộ" ("Quá trình đồng bộ toàn bộ hóa đơn sẽ chạy ngầm và có thể mất vài phút. Bạn có chắc chắn muốn tiếp tục?") → thanh tiến độ, FE hỏi trạng thái mỗi 2,5 giây (`POLL_INTERVAL = 2_500`, useDongBoHoaDon.ts).
4. **Trường dữ liệu / API:** `GET synced-invoices/stats`, `POST synced-invoices/recheck`, `POST synced-invoices/recheck/full`, `GET synced-invoices/recheck/{taskId}/status` (`BE/Controllers/Business/Invoice/SyncedInvoiceController.cs:30,42,58,80`).
5. **Quy tắc/ngoại lệ.** Stats: "Đã đồng bộ" = số hóa đơn chưa xóa (`CountAllNotDeletedAsync`), "Đang chờ" = SyncStatus Pending, "Lỗi" = Failed (InvoiceRecheckService.cs:228-247). Tác vụ ngầm lưu ở bảng `accounting_recheck_tasks`, tồn tại qua khởi động lại (TTL 7 ngày theo comment, :19,142). Báo lỗi FE: "Đồng bộ toàn bộ thất bại", "Full-sync thất bại ngay khi khởi tạo", "Lỗi khi đồng bộ".
6. **Công thức:** tiến độ % = đã lấy ÷ tổng × 100 (làm tròn xuống, `(int)(totalFetched * 100.0 / total)`, InvoiceRecheckService.cs:182-184).
7. **Hai lỗi nghiệp vụ nghi ngờ lớn (đọc code):**
   - Đường gọi sang hệ thống hóa đơn điện tử là `POST /api/invoice/internal/ketoan-recheck/{domainId}` (`BE/Services/Integrations/InvoiceApiClient.cs:21,84`). Tài liệu nâng cấp `BE/Docs/Nâng-cấp/20260925-nc_tu-dong-doi-soat-hoa-don-kafka.md:76` ghi route này **không tồn tại** ở InvoiceApi và khi lỗi chỉ ghi log rồi trả `null`, tức recheck có thể trả 0 hóa đơn mà không báo lỗi. Tôi không kiểm được mã nguồn InvoiceApi (ngoài phạm vi), nên `[CHƯA XÁC MINH]` việc route hiện đã được sửa hay chưa; code KetoanApi vẫn gọi route cũ.
   - Nhánh "Theo mã hóa đơn": với mỗi mã, code gửi request `Limit = 1`, không có bộ lọc theo mã, rồi lấy hóa đơn đầu tiên trả về (InvoiceRecheckService.cs:73-95). Danh sách mã người dùng nhập **không được dùng để lọc** `[ĐÃ XÁC MINH]` (tài liệu nâng cấp :77 cũng xác nhận). Nghĩa là nhập 5 mã có thể ghi 5 lần cùng một hóa đơn.
8. **Liên kết:** ghi vào cùng bảng Hóa đơn đầu ra như Kafka (`SyncSource = RecheckApi`, :271).

**Tình trạng triển khai:** màn đã code đầy đủ, route còn, **menu bị ẩn**; hai chức năng đồng bộ theo ngày/mã có nghi ngờ lỗi (mục 7). Thay thế thực tế: tab "Đối soát hóa đơn" (B.1).

### B.6 Các tiến trình nền và API nội bộ (không có màn hình)

| Thành phần | Việc làm | Nguồn |
|---|---|---|
| `InvoiceKafkaConsumerBackground` | Nhận tin hóa đơn đầu ra, ghi vào Hóa đơn đầu ra | `BE/Background/InvoiceKafkaConsumerBackground.cs` |
| `CqtInvoiceKafkaConsumerBackground` | Nhận tin hóa đơn từ CQT: đầu vào → Hóa đơn đầu vào; đầu ra → chỉ bổ sung "mã CQT cấp" | `BE/Background/CqtInvoiceKafkaConsumerBackground.cs` |
| `InvoiceReconcileBackground` | Chạy đối soát theo lịch | `BE/Background/InvoiceReconcileBackground.cs` |
| `InvoiceReconciliationJob` | Mỗi đêm 2h: đưa Failed về Pending, Pending quá 24 giờ thành Failed | `BE/Background/InvoiceReconciliationJob.cs:6-12,40-45` |
| `DomainRegistryReconcileBackground` | Bổ sung sổ đăng ký doanh nghiệp có hóa đơn (không liên quan trực tiếp nghiệp vụ người dùng) | `BE/Background/DomainRegistryReconcileBackground.cs` |
| `InvoiceSyncInternalController` | API nội bộ không đăng nhập: xem hóa đơn đồng bộ theo mã; "retry-failed" | `BE/Controllers/Internal/InvoiceSyncInternalController.cs:14-53` |
| `IVOutputMappingJob` (ngoài phạm vi file này) | Sau khi hóa đơn vào, tự ghép mã và lập chứng từ bán hàng | `BE/Extensions/ServiceRegistrationExtensions.cs:1145-1148` |

---
