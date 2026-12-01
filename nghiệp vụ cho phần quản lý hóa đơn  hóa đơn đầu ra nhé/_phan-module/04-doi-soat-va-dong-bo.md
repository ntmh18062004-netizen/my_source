# 04. Đối soát hóa đơn và Đồng bộ hóa đơn (nguồn dữ liệu đầu vào của Hóa đơn đầu ra)

Quy ước đường dẫn: `FE` = `accounting-fe/features/nghiep-vu/quan-ly-hoa-don/`, `BE` = `accounting-be/KetoanApi/`.
Nhãn: `[ĐÃ XÁC MINH]` = đã đọc đúng đoạn code; `[SUY RA]` = suy từ code, chưa thấy chạy thật; `[CHƯA XÁC MINH]` = không tìm thấy bằng chứng.

---

## A. Tổng quan phần này

- **Hóa đơn đầu ra không do kế toán gõ vào.** Hóa đơn được phát hành và ký ở một hệ thống khác, gọi là **hệ thống hóa đơn điện tử** (trong code là `InvoiceApi`). Khi hóa đơn được Cơ quan thuế (CQT) chấp nhận (trạng thái nguồn = 9, "đã ký CQT thành công"), hệ thống đó bắn một "tin nhắn" qua **Kafka** (đường ống chuyển tin nội bộ). Phần mềm kế toán có một tiến trình nền luôn lắng nghe và ghi hóa đơn vào danh sách **Hóa đơn đầu ra** (`IVOutput`). Đây là **đường chính, tự động, gần thời gian thực**.
- **Đường dự phòng** có hai loại. (1) **Đối soát** (tab "Đối soát hóa đơn" trong màn Hóa đơn đầu ra): hệ thống tự (hoặc người dùng bấm tay) so danh sách bên hóa đơn điện tử với danh sách bên kế toán, rồi tự bù hóa đơn thiếu, lỗi, lệch tiền. (2) **Đồng bộ hóa đơn** (màn riêng, **hiện không có trong menu**): kéo lại theo ngày hoặc theo mã.
- **Ví dụ đời thường:** Cửa hàng A xuất 1.000 hóa đơn trong tuần. Kafka giống như bưu tá giao thư mỗi khi có hóa đơn mới. Thỉnh thoảng bưu tá làm rơi thư. Đối soát giống như cuối buổi, thủ kho đối chiếu "sổ bên bưu điện" với "sổ nhận thư của mình", thấy thiếu 10 thư thì tự gọi bưu điện gửi lại.
- **Khái niệm chính:** nguồn (hệ thống hóa đơn điện tử) / đích (Hóa đơn đầu ra ở kế toán); lượt đối soát (một lần quét); vùng nóng (Hot) và vùng lạnh (Cold); xóa mềm (hóa đơn bị ẩn khỏi danh sách nhưng vẫn còn trong CSDL).
- **Phạm vi lệch so với brief:** menu "Đồng bộ hóa đơn" đang bị tắt (xem B.5 và H). Đối soát hiện chạy thật nhưng **tự động theo lịch đang tắt mặc định** (xem D.1).

---

## B. Mô tả màn hình/chức năng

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

## C. Luồng nghiệp vụ

### C.1 Kịch bản có tên

Chị Lan (kế toán) làm cho Cửa hàng An Phát, mã số thuế đã gắn với hệ thống hóa đơn điện tử. Sáng thứ Hai 09/11/2026:

1. Bộ phận bán hàng phát hành hóa đơn số 000123 (ký hiệu `C26TAA`), tổng thanh toán 11.000.000 đ. Hệ thống hóa đơn điện tử gửi lên CQT, được chấp nhận (trạng thái 9) và đẩy tin vào Kafka.
2. Trong vài giây, tiến trình nền của phần mềm kế toán nhận tin, ghi hóa đơn vào danh sách Hóa đơn đầu ra với trạng thái đồng bộ "Synced". Ít lâu sau, tin từ CQT mang "mã của cơ quan thuế" (mhdon) đến, hệ thống ghép theo số hóa đơn + mẫu số + ký hiệu + MST người bán và điền cột mã CQT.
3. Tuần trước mạng Kafka chập chờn, 10 hóa đơn không về. Lúc 14:00 lượt "Vùng nóng" tự chạy (nếu bật), thấy 10 hóa đơn thiếu, tự gọi hệ thống hóa đơn lấy bản đầy đủ và ghi vào. Chị Lan vào tab "Đối soát hóa đơn" thấy dòng "Hoàn thành", Thiếu 10, Đã bù 10, Còn lại 0.
4. Chị lỡ xóa hóa đơn 000099 (chưa ghi sổ). Đối soát xếp nó vào "Đã xóa" và **không tự khôi phục**. Chị mở Chi tiết, tích 000099, bấm "Khôi phục đã chọn", xác nhận. Hóa đơn trở lại danh sách và được xử lý tiếp như bình thường.

### C.2 Sơ đồ swimlane 1 — Từ hệ thống hóa đơn điện tử đến danh sách Hóa đơn đầu ra

```mermaid
flowchart LR
  subgraph HDDT["Hệ thống hóa đơn điện tử"]
    A1["(1) Hóa đơn được CQT chấp nhận - trạng thái 9"]
    A2["(2) Đẩy tin lên Kafka topic hóa đơn"]
    A3["(8) Cung cấp danh sách và chi tiết hóa đơn theo yêu cầu"]
  end
  subgraph HT["Hệ thống kế toán"]
    B1["(3) Nhận tin, kiểm tra có miền và có DomainId"]
    B2["(4) Xác định doanh nghiệp kế toán nhận hóa đơn"]
    B3["(5) Ghi hoặc cập nhật Hóa đơn đầu ra, giữ trạng thái đã ghi sổ"]
    B4["(6) Tin mã CQT cấp: ghép theo số mẫu số ký hiệu MST rồi điền mã CQT"]
    B5["(7) Đối soát theo lịch hoặc theo lệnh: so khớp rồi tự bù"]
    B6["(9) Bộ xử lý nền ghép mã và lập chứng từ bán hàng"]
  end
  subgraph ND["Người dùng kế toán"]
    C1["(10) Xem Danh sách hóa đơn đầu ra"]
    C2["(11) Bấm Đối soát toàn bộ, xem lịch sử, khôi phục hóa đơn đã xóa"]
  end
  A1 --> A2
  A2 --> B1
  B1 -->|Hợp lệ| B2
  B1 -->|Thiếu payload hoặc thiếu DomainId| X1["Bỏ qua, chỉ ghi log"]
  B2 --> B3
  B3 --> B6
  A2 -.-> B4
  B4 --> B3
  B5 -->|Lấy danh sách và chi tiết| A3
  A3 --> B5
  B5 -->|Bù hóa đơn thiếu lỗi lệch| B3
  B6 --> C1
  C2 --> B5
  B3 -.->|Mất tin hoặc lỗi nhiều lần| B5
  classDef ngoai stroke-dasharray: 5 5
  class X1 ngoai
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Hệ thống hóa đơn điện tử | Hóa đơn được ký và CQT chấp nhận (trạng thái nguồn = 9) | Đủ điều kiện đồng bộ | `InvoiceReconcileService.cs:64-65` |
| 2 | Hệ thống hóa đơn điện tử | Phát tin vào topic `jdx-topic.invoice.inv_invoices` | Tin chờ trong Kafka | `appsettings.json:99-101`; `InvoiceKafkaConsumerBackground.cs:63` |
| 3 | Hệ thống kế toán | Tiến trình `InvoiceKafkaConsumerBackground` đọc tin; tin thiếu nội dung hoặc thiếu DomainId bị bỏ (đã xác nhận đã xử lý) | Qua kiểm tra | `InvoiceKafkaConsumerBackground.cs:179-194` |
| 4 | Hệ thống kế toán | Chọn doanh nghiệp nhận: `AccountingDomainId` của tin → DomainId trên tin → DomainId của hóa đơn | Biết hóa đơn thuộc công ty kế toán nào | `:279-287` |
| 5 | Hệ thống kế toán | Ghi vào Hóa đơn đầu ra, khóa chính = mã hóa đơn nguồn; nếu đã có và đang "Posted" thì giữ "Posted"; trạng thái mới = "Synced", nguồn = Kafka | Hóa đơn xuất hiện trong danh sách | `:221-233,381-448` |
| 6 | Hệ thống kế toán | Tin từ CQT có loại bán ra: tìm hóa đơn đầu ra theo số + mẫu số + ký hiệu + MST người bán, điền "mã CQT cấp"; thử tối đa 3 lần, cách 2 giây; khớp nhiều hơn 1 hóa đơn thì bỏ để tránh gán nhầm | Cột mã CQT có giá trị | `CqtInvoiceKafkaConsumerBackground.cs:218-232,349-352,366-437` |
| 7 | Hệ thống kế toán | Đối soát: so khớp, tự bù (xem C.3) | Hóa đơn thiếu/lỗi/lệch được ghi lại | `InvoiceReconcileService.cs:551-640` |
| 8 | Hệ thống hóa đơn điện tử | Trả danh sách gọn (từng trang tối đa 1.000) và chi tiết theo lô tối đa 100 | Dữ liệu để so khớp/bù | `InvoiceApiClient.cs:121-140`; `InvoiceReconcileOptions.cs:28-31` |
| 9 | Hệ thống kế toán | `IVOutputMappingJob` chạy mỗi 300 giây, lô 1.000 hóa đơn | Ghép mã hàng/đối tượng, có thể lập chứng từ bán hàng | `appsettings.json:131-136` |
| 10 | Người dùng | Mở Hóa đơn đầu ra, tab "Danh sách hóa đơn" | Thấy hóa đơn | `HoaDonDauRaPage.tsx:90-96` |
| 11 | Người dùng | Tab "Đối soát hóa đơn" → "Đối soát toàn bộ" / chi tiết / khôi phục | Kích hoạt hoặc xem đối soát | B.1-B.4 |

Chú thích: nét liền = luồng tự động chính; nét đứt = đường điều kiện/dự phòng. Ô `Bỏ qua, chỉ ghi log` là tin bị bỏ (đóng nét đứt).

### C.3 Sơ đồ swimlane 2 — Một lượt đối soát (tự động hoặc thủ công) và khôi phục

```mermaid
flowchart LR
  subgraph ND["Người dùng kế toán"]
    U1["(1) Bấm Đối soát toàn bộ, chọn khoảng ngày"]
    U2["(10) Chọn hóa đơn đã xóa, bấm Khôi phục, xác nhận"]
  end
  subgraph HT["Hệ thống kế toán"]
    S0["(2) Job nền kiểm tra mỗi 5 phút: đến hạn chưa"]
    S1["(3) Giành khóa: mỗi doanh nghiệp 1 lượt Running"]
    S2["(4) Tải danh sách nguồn trạng thái 9 và danh sách kế toán cùng khoảng ngày"]
    S3["(5) Phân loại: Thiếu, Lỗi đồng bộ, Lệch tiền, Đã xóa, Thừa"]
    S4["(6) Bù theo thứ tự Thiếu, Lỗi, Lệch rồi ghi lịch sử"]
    S5["(11) Lọc id còn xóa, bỏ trùng số, lấy dữ liệu mới, ghi lại và gỡ cờ xóa"]
  end
  subgraph HDDT["Hệ thống hóa đơn điện tử"]
    H1["(7) Trả danh sách gọn và chi tiết theo lô"]
  end
  S0 -->|Đến hạn| S1
  U1 --> S1
  S1 -->|Đã có lượt Running| X1["Từ chối 409 hoặc bỏ qua chu kỳ"]
  S1 -->|Giành được| S2
  S2 --> H1
  H1 --> S2
  S2 --> S3
  S3 -->|Nguồn 0 mà kế toán có dữ liệu| X2["Trạng thái Bỏ qua, không bù"]
  S3 --> S4
  S4 --> H1
  S4 --> U2
  U2 --> S5
  S5 --> H1
  classDef ngoai stroke-dasharray: 5 5
  class X1,X2 ngoai
```

| STT | Làn | Hành động | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Người dùng | "Đối soát toàn bộ" với Từ/Đến ngày tùy chọn | Gửi lệnh trigger-cold | `useDoiSoat.dlg.trigger.ts:71-74` |
| 2 | Hệ thống | Job nền thức dậy mỗi 5 phút (đợi 30 giây sau khi khởi động); mỗi doanh nghiệp chạy Hot rồi Cold nếu đến hạn | Quyết định có chạy | `InvoiceReconcileBackground.cs:28,58,60-91`; `InvoiceReconcileService.cs:377-410` |
| 3 | Hệ thống | Giải phóng lượt Running treo >15 phút (đánh dấu Lỗi), rồi tạo bản ghi Running; không tạo được thì dừng | Có khóa hoặc bị từ chối | `:475-504`, `:67-68` |
| 4 | Hệ thống | Gọi hệ thống hóa đơn lấy toàn bộ hóa đơn trạng thái 9 trong khoảng, phân trang; lỗi nguồn → lượt Lỗi, không kết luận | Bản đồ nguồn | `:646-670` |
| 5 | Hệ thống | Phân loại từng hóa đơn nguồn (D.2) | Các số đếm | `:581-609` |
| 6 | Hệ thống | Bù theo lô 100, nghỉ 200 ms giữa các lô; ghi kết quả cuối | Lượt Hoàn thành, "Đã bù", "Còn lại" | `:627-640,511-545` |
| 7 | Hệ thống hóa đơn điện tử | Trả dữ liệu theo yêu cầu | — | `InvoiceApiClient.cs:121-140` |
| 10 | Người dùng | Khôi phục (B.4) | Gửi lệnh | `useDoiSoat.dlg.restore.ts:123-194` |
| 11 | Hệ thống | Các bước kiểm tra ở B.4 mục 5 | Hóa đơn trở lại | `InvoiceReconcileService.cs:234-370` |

Hai nút `X1` (từ chối/bỏ qua) và `X2` (bỏ qua) vẽ nét đứt vì là nhánh dừng, không phải bước làm việc.

---

## D. Công thức và quy tắc tính

### D.1 Lịch chạy tác vụ nền

| Tác vụ | Lịch | Bật/tắt | Nguồn |
|---|---|---|---|
| Nhận Kafka hóa đơn đầu ra | Liên tục, xử lý tuần tự từng tin; chờ nhận phân vùng tối đa 15 giây lúc khởi động, rồi chờ 3 giây | Luôn đăng ký, không có cờ tắt | `InvoiceKafkaConsumerBackground.cs:93-101`; `ServiceRegistrationExtensions.cs:1127-1133` |
| Nhận Kafka CQT | Liên tục, như trên | Luôn đăng ký | `CqtInvoiceKafkaConsumerBackground.cs`; `ServiceRegistrationExtensions.cs:1134-1139` |
| Đối soát | Thức dậy mỗi **5 phút**; mỗi doanh nghiệp: Hot đến hạn mỗi **2 giờ** (cửa sổ **7 ngày** gần nhất), Cold đến hạn mỗi **7 ngày** (từ **2026-01-01**) | `InvoiceReconcile:Enabled`, **mặc định false** trong repo (`appsettings.json:119-130`): không chạy lượt tự động; thủ công vẫn dùng được | `InvoiceReconcileBackground.cs:28`; `InvoiceReconcileOptions.cs:13-25` |
| Đối chiếu đêm | Mỗi đêm **2:00 sáng**; kiểm tra lại mỗi 1 giờ | Chạy trên danh sách doanh nghiệp ở cấu hình `InvoiceSync:ReconciliationDomains` (dấu phẩy); cấu hình trống thì ghi cảnh báo "Không có domain nào được cấu hình" và bỏ qua. Không thấy cấu hình trong `appsettings.json` đọc được → `[CHƯA XÁC MINH]` có chạy thật không | `InvoiceReconciliationJob.cs:22-24,50,132-160` |
| Ghép mã/lập chứng từ (`IVOutputMappingJob`) | Mỗi **300 giây**, lô 1.000, cấu hình theo doanh nghiệp (`Domains`) | `IVOutputMapping:Enabled=true` trong repo | `appsettings.json:131-136` |
| Sổ đăng ký doanh nghiệp | Mỗi **6 giờ** (+ chạy khi khởi động) | Luôn chạy | `DomainRegistryReconcileBackground.cs:21,44-90` |

Cách xét "đến hạn" (`IsDueAsync`, InvoiceReconcileService.cs:442-459): không chạy nếu lượt **Hoàn thành** gần nhất của cùng loại bắt đầu chưa quá chu kỳ; không chạy nếu lượt gần nhất (bất kỳ) đang Lỗi/Bỏ qua mà bắt đầu chưa quá **30 phút** (`FailedRetryBackoff`). Kiểm tra hai lần (trước và sau khi giành khóa) để hai máy chủ không chạy trùng; nếu lần 2 phát hiện máy khác vừa xong thì xóa vật lý bản ghi khóa vừa tạo (:416-436).

Giới hạn cấu hình được ép về khoảng an toàn (InvoiceReconcileOptions.cs:45-57): HotIntervalHours ≥ 1; HotWindowDays 1–60; ColdIntervalDays ≥ 1; IndexPageSize 1–1000; ByIdsBatchSize 1–100; MaxRepairPerCycle ≥ 1; GraceMinutes ≥ 0.

Cửa sổ ngày của lượt tự động (GetScheduledWindow, :462-469): Hot = từ (hôm nay − HotWindowDays) đến hết hôm nay; Cold = từ FromDate đến hết hôm nay. Ví dụ ngày 09/11/2026: Hot quét hóa đơn lập từ 02/11/2026 đến 09/11/2026 (cận trên là 10/11 không gồm).

### D.2 Phân loại một hóa đơn nguồn

Chỉ xét hóa đơn nguồn có trạng thái 9 và ngày hóa đơn trong cửa sổ. Với mỗi hóa đơn nguồn (khóa so khớp = mã hóa đơn `InvoiceId`), theo thứ tự (InvoiceReconcileService.cs:581-600):

1. Có ở kế toán và bản ghi **đã xóa mềm** → **Đã xóa**.
2. Có ở kế toán, chưa xóa, trạng thái đồng bộ là **Failed hoặc Pending** → **Lỗi đồng bộ**.
3. Có ở kế toán, chưa xóa, bình thường nhưng `Tổng thanh toán (kế toán) ≠ Tổng sau thuế (nguồn)` (so sánh bằng số thập phân chính xác, không có dung sai) → **Lệch tiền**.
4. Không có ở kế toán:
   - nếu ngày ký trong vòng `GraceMinutes` (mặc định **15 phút**) gần đây → **bỏ qua lượt này** (có thể tin đang trên đường đi);
   - ngược lại → **Thiếu**.
5. **Thừa** = hóa đơn ở kế toán, chưa xóa, mà không có trong nguồn (:602-603). Chỉ báo cáo, **không tự xóa, không bù** (doc nâng cấp: "thừa → CHỈ báo cáo").

Ngoại lệ chú ý: nếu cùng mã hóa đơn có cả bản đã xóa và chưa xóa, ưu tiên bản chưa xóa (:560-562).

Số hiển thị: Nguồn = số hóa đơn nguồn trong cửa sổ; Kế toán = số hóa đơn đích **chưa xóa** (:563-564).

**Kiểm tra an toàn (Bỏ qua):** nếu Nguồn = 0 mà Kế toán > 0 thì dừng, trạng thái "Bỏ qua" (:567-572).

**Ví dụ tính tay.** Nguồn 1.000 hóa đơn. Phân loại: 10 thiếu (ký cách đây hơn 15 phút), 1 đã xóa, 3 lỗi đồng bộ, 2 lệch tiền, 984 khớp. Kế toán có thêm 2 hóa đơn không có ở nguồn. Khi đó: Nguồn = 1.000; Kế toán = 984 + 3 + 2 + 2 (thừa) = 991; Thiếu 10; Lỗi đồng bộ 3; Lệch tiền 2; Thừa 2; Đã xóa 1; sẽ bù 10 + 3 + 2 = 15.
**Trường hợp biên:** hóa đơn thiếu ký lúc 14:50, lượt chạy lúc 15:00 → chênh 10 phút < 15 → không tính Thiếu lượt này; nếu ký lúc 14:40 (chênh 20 phút) → tính Thiếu.

### D.3 Bù và con số "Còn lại"

- Thứ tự ưu tiên bù: **Thiếu → Lỗi đồng bộ → Lệch tiền** (:627).
- Lượt **Cold** (kể cả bấm tay) chỉ bù tối đa `MaxRepairPerCycle` = **2.000** hóa đơn; phần còn lại tự lộ ra ở lượt sau. Lượt **Hot** không giới hạn (:628-629; InvoiceReconcileOptions.cs:33-34).
- `Còn lại = Thiếu + Lỗi đồng bộ + Lệch tiền − Đã bù`, không âm (:534).
- Ví dụ biên: Cold có 2.500 hóa đơn cần bù, mỗi lô 100 → bù 2.000 (20 lô), Còn lại = 2.500 − 2.000 = 500. Người dùng cần bấm "Đối soát toàn bộ" thêm lượt nữa (hoặc chờ lượt tự động tới hạn 7 ngày) `[SUY RA]` từ code.
- "Đã bù" đếm hóa đơn được ghi thành công; nếu hệ thống hóa đơn trả thiếu thì cảnh báo log và "Đã bù" nhỏ hơn số yêu cầu (:697-700).
- Mỗi lô bù: lấy chi tiết đầy đủ rồi ghi lại bằng đường ghi chung (D.5), chỉ nhận hóa đơn thuộc doanh nghiệp đang đối soát (so `AccountingDomainId`, nếu trống thì dùng `DomainId` phát hành, :743-749). Hóa đơn tồn tại ở doanh nghiệp kế toán khác thì bỏ qua (:729-736).

### D.4 Khi nào "tự động xóa / khôi phục"

`[ĐÃ XÁC MINH]` Không có mã nào trong phạm vi đã đọc **tự xóa** hóa đơn đầu ra do đồng bộ hay đối soát:
- Xóa mềm hóa đơn đầu ra chỉ xảy ra khi **người dùng xóa** ở màn Hóa đơn đầu ra (`IVOutputService.DeleteAsync` → `SoftDeleteAsync`, đặt `IsDeleted = true`) và **chỉ khi chưa ghi sổ**; đã ghi sổ thì lỗi "Hóa đơn đầu ra đã ghi sổ — không thể sửa/xóa" (`BE/Services/Invoice/IVOutputService.cs:390-403`; `MessageResources.Others.cs:1054`). Xóa hàng loạt tối đa 200 (:381-388).
- Hóa đơn nguồn bị hủy/đổi trạng thái khác 9 → không còn trong danh sách nguồn → thành **Thừa** (chỉ báo cáo), kế toán không tự mất hóa đơn.
- **Khôi phục** là hành động thủ công (B.4). Đối soát cố ý không bù hóa đơn đã xóa (GetReconcileSnapshotAsync không lọc IsDeleted, comment: "để KHÔNG bù lại (tránh khôi phục ngoài ý muốn)", `IVOutputRepository.cs:1228`).
- **Cảnh báo đường Kafka (đã đọc code, ý nghĩa là suy luận `[SUY RA]`):** lệnh ghi dùng chung `UpsertByInvoiceIdAsync` tìm bản ghi theo `InvoiceId + DomainId` **không lọc `IsDeleted`**, rồi thay thế cả bản ghi bằng bản mới có `IsDeleted` mặc định false (`IVOutputRepository.cs:585-630`). Vì vậy nếu hệ thống hóa đơn điện tử phát lại tin cho hóa đơn đã bị xóa mềm (ví dụ tin cập nhật, tin gửi lại), hóa đơn có thể **hiện lại** ngoài ý muốn. Cần kiểm thử thực tế để khẳng định (xem H).

### D.5 Điều gì được giữ khi ghi lại hóa đơn (đường chung của Kafka, đối soát, đồng bộ tay)

`UpsertByInvoiceIdAsync` (IVOutputRepository.cs:585-630) giữ nguyên từ bản ghi cũ: mã nội bộ `_id`; trạng thái Posted (nếu đã ghi sổ); mã chứng từ + số chứng từ (nếu có); trạng thái ghép mã (`MappingStatus`, `MappingMemo`, `MappingErrorType`, `MappingAutoTried`); mã CQT cấp (nếu tin mới không có mã). Mọi trường khác (người mua, tiền, dòng hàng...) bị thay bằng dữ liệu mới nhất của nguồn. `[ĐÃ XÁC MINH]` Nghĩa là mọi chỉnh sửa tay của kế toán trên các trường khác sẽ bị ghi đè khi hóa đơn được đồng bộ lại.

Ánh xạ trường từ tin sang Hóa đơn đầu ra (InvoiceKafkaConsumerBackground.cs:381-448): Số hóa đơn = InvoiceNumber; Mẫu số = InvoicePattern; Ký hiệu = InvoiceSeries; Tiền hàng = TotalBeforeTax; Tiền thuế = TotalTax; Tổng thanh toán = TotalAfterTax; Tỷ giá = ExchangeRate hoặc 1 nếu trống; Mã CQT = MaCQT (để trống nếu tin không có để không xóa mã cũ).

### D.6 Quy tắc nhận tin Kafka và thử lại

- Chống trùng: nếu hóa đơn đã có và mã tin `KafkaMessageId` trùng thì bỏ, chỉ xác nhận đã xử lý (:212-219).
- Lỗi khi xử lý: ghi bản ghi trạng thái Failed (lần 1) hoặc tăng `SyncRetryCount`; tối đa **5** lần (`MaxKafkaRetry`), đến lần 5 đánh dấu "[DEAD: hết retry]" và vẫn xác nhận để không kẹt hàng đợi. Nếu bản ghi đã Posted thì **không hạ xuống Failed** (:293-374).
- Lỗi trùng khóa `_id` (hóa đơn đã có ở doanh nghiệp kế toán khác): ghi log `INVOICE_EXISTS_IN_OTHER_DOMAIN`, bỏ qua, không thử lại (:244-256).
- Cảnh báo kỹ thuật `[ĐÃ XÁC MINH qua doc]` (`BE/Docs/Nâng-cấp/20260925-nc_tu-dong-doi-soat-hoa-don-kafka.md:69`): việc "thử lại" theo cách chỉ không xác nhận tin có thể không thật sự đọc lại tin, vì tin kế tiếp thành công sẽ xác nhận vị trí lớn hơn. Đây là lý do cần lưới đối soát. Tôi chưa đối chiếu runtime để biết tình trạng đã được sửa hay chưa (code hiện tại vẫn như mô tả).

### D.7 Phía hóa đơn đầu vào qua CQT (để phân biệt)

Tin từ CQT có `InvoiceType`: 0 = mua vào → ghi vào **Hóa đơn đầu vào** (kèm tự gán nhà cung cấp theo MST nếu có, **không tự tạo** nhà cung cấp); 1 = bán ra → chỉ điền mã CQT cho hóa đơn đầu ra có sẵn; khác (ví dụ 2) → bỏ qua (CqtInvoiceKafkaConsumerBackground.cs:214-248,257-272). Hóa đơn đầu vào đã có dòng hàng thì không ghi đè dữ liệu tay của kế toán (:287-322). Trạng thái hóa đơn CQT quy đổi từ `tchat`: 1 Gốc, 2 Bị thay thế, 3 Thay thế, 4 Bị điều chỉnh, 5 Điều chỉnh, 6 Hủy, còn lại Bình thường (:576-588).

---

## E. Trường hợp đặc biệt và thông báo lỗi

| Tình huống | Hành vi | Thông báo / nguồn |
|---|---|---|
| Bấm "Đối soát toàn bộ" khi đang có lượt Running (kể cả lượt tự động) | Bị từ chối, 409 | BE: "Đang có lượt đối soát khác đang chạy. Chờ lượt đó hoàn thành rồi thử lại."; FE toast: "Đang có lượt đối soát đang chạy, vui lòng chờ" |
| Hai máy chủ cùng đến hạn một lượt tự động | Chỉ một máy giành khóa (chỉ mục duy nhất theo doanh nghiệp khi Running); máy còn lại kiểm tra lại hạn rồi trả khóa | InvoiceReconcileService.cs:416-436 |
| Máy chủ chết giữa lượt | Sau 15 phút không cập nhật nhịp, lượt chuyển Lỗi ở lần giành khóa kế | "Lease hết hạn: lượt quét không cập nhật heartbeat (node dừng giữa chừng)" |
| Ứng dụng tắt giữa lượt | Lượt Lỗi | "Lượt quét bị dừng do ứng dụng tắt" |
| Hệ thống hóa đơn điện tử lỗi/không trả lời | Lượt Lỗi, không kết luận "thiếu" từ dữ liệu dở dang; lượt kế thử lại sau tối thiểu 30 phút | ":657" "Lỗi đọc danh sách hóa đơn InvoiceApi: ..." |
| Nguồn trả 0 hóa đơn mà kế toán có dữ liệu | "Bỏ qua", không bù | "InvoiceApi trả 0 hóa đơn nhưng IVOutput có {N} bản ghi trong cửa sổ — bỏ qua, không bù" |
| Hóa đơn bị xóa ở kế toán | Không tự bù; liệt kê "Đã xóa"; chỉ khôi phục thủ công | B.4 |
| Hóa đơn nguồn bị hủy sau khi đã về kế toán | Thành "Thừa", không tự xóa, không cảnh báo riêng ngoài số liệu | D.2, D.4 |
| Khôi phục khi đang có lượt Running | 409 | "Domain đang có lượt đối soát đang chạy. Vui lòng chờ lượt đó hoàn thành rồi khôi phục."; FE toast "Đang có lượt đối soát đang chạy, vui lòng chờ" |
| Khôi phục: trùng số với hóa đơn đang hoạt động | Bỏ qua từng hóa đơn | "Đã có hóa đơn đầu ra khác đang hoạt động trùng số {số}/{ký hiệu}" |
| Khôi phục: hóa đơn nằm ở doanh nghiệp kế toán khác | Bỏ qua | "Hóa đơn đang tồn tại ở domain kế toán khác (cần xóa vật lý ở domain cũ trước khi đồng bộ lại)" |
| Hai người cùng khôi phục một hóa đơn | Người sau thấy bị bỏ qua vì không còn xóa | "Hóa đơn không còn ở trạng thái đã xóa (đã khôi phục trước đó)" (khi chọn tay). Với "Khôi phục tất cả" thì không báo lý do này (khi `restoreAll` các id đã khôi phục lặng lẽ bị lọc, Service.cs:281-282) |
| Khôi phục: lỗi nguồn giữa chừng | Dừng, trả phần đã làm | 503 "Đã khôi phục {x} hóa đơn, dừng do lỗi gọi hệ thống hóa đơn: {lý do}"; FE hộp kết quả "Khôi phục bị dừng giữa chừng — kết quả dưới đây là phần đã xử lý" |
| Hóa đơn đã Posted (có chứng từ bán hàng) được đồng bộ lại | Giữ Posted và liên kết chứng từ | D.5 |
| Hóa đơn đã ghi sổ bị người dùng xóa | Chặn | "Hóa đơn đầu ra đã ghi sổ — không thể sửa/xóa" |
| Trigger với Từ ngày > Đến ngày | Chặn | FE "Đến ngày phải lớn hơn hoặc bằng Từ ngày"; BE "Từ ngày không được lớn hơn Đến ngày" |
| Mất kết nối khi bấm | Toast | "Không thể kết nối đến máy chủ" |
| Dữ liệu cũ: lượt tạo trước bản 2b | Chi tiết hiện id thô thay vì `số/ký hiệu (id)` | DoiSoat.utils.ts:38-47 |
| Phân quyền | BE chỉ yêu cầu đăng nhập, dữ liệu lọc theo doanh nghiệp trong token | InvoiceReconcileController.cs:21,44; kiểm quyền theo chức năng `[CHƯA XÁC MINH]` |
| API nội bộ `internal/synced-invoices` | **Không cần đăng nhập** (`[AllowAnonymous]`), dựa vào cách ly mạng; lấy hóa đơn theo `invoiceId` + `domainId` truyền vào, `retry-failed` đặt các hóa đơn Failed về Pending | InvoiceSyncInternalController.cs:14-17,35-53; InvoiceSyncInternalService.cs:50-83 |

---

## F. Liên kết với màn/module khác

| Tạo/đổi gì | Ai dùng lại |
|---|---|
| Hóa đơn đầu ra mới (qua Kafka hoặc bù từ đối soát), SyncStatus = Synced, SyncSource = Kafka/RecheckApi | Tab "Danh sách hóa đơn" của Hóa đơn đầu ra; `IVOutputMappingJob` |
| Trạng thái đồng bộ Pending/Failed/Posted | Cột trạng thái trong danh sách; thống kê màn Đồng bộ hóa đơn; đối soát xếp "Lỗi đồng bộ" |
| Mã CQT cấp (mhdon) điền từ tin CQT bán ra | Cột mã CQT của Hóa đơn đầu ra |
| Hóa đơn khôi phục | Được xử lý lại như hóa đơn thường; có thể tự lập Chứng từ bán hàng nếu doanh nghiệp bật tự động ghi nhận (cảnh báo hiển thị khi xác nhận) |
| Hóa đơn đầu vào từ tin CQT (loại mua vào) | Màn Hóa đơn đầu vào; bộ ghép mã đầu vào `IVInputMappingJob` (ngoài phạm vi file này) |
| Lịch sử lượt đối soát (`accounting_invoice_reconcile_runs`, TTL 90 ngày) | Tab "Đối soát hóa đơn" |
| Xóa hóa đơn đầu ra (người dùng) | Đối soát sau đó đếm vào "Đã xóa" |
| Cấu hình nhận hóa đơn (`AccountingDomainId`, quyết định từ hệ thống hóa đơn theo "Cấu hình chung") | Chọn doanh nghiệp kế toán nhận hóa đơn ở Kafka, CQT và đối soát |

---

## G. Thuật ngữ

| Thuật ngữ | Giải nghĩa |
|---|---|
| Hệ thống hóa đơn điện tử / InvoiceApi | Hệ thống phát hành, ký, gửi CQT; là **nguồn chuẩn** của hóa đơn |
| CQT | Cơ quan thuế |
| Trạng thái nguồn 9 (`TctSignSuccess`) | Hóa đơn đã ký và CQT chấp nhận; chỉ loại này được đồng bộ/đối soát |
| Hóa đơn đầu ra (IVOutput) | Bản sao hóa đơn bán ra trong phần mềm kế toán |
| Kafka | Hệ thống chuyển tin nội bộ giữa các dịch vụ; ở đây là kênh đẩy hóa đơn |
| Topic `inv_invoices` / `inv_cqt_invoices` | Kênh tin hóa đơn từ hệ thống hóa đơn / từ CQT |
| Đối soát | So khớp danh sách nguồn với kế toán và tự bù |
| Vùng nóng (Hot) | Lượt quét ngắn, 7 ngày gần nhất, mỗi 2 giờ (mặc định) |
| Vùng lạnh (Cold) / "Toàn bộ" | Lượt quét dài từ 01-01-2026, mỗi 7 ngày; cũng là loại của nút "Đối soát toàn bộ" |
| Lượt đối soát (run) | Một lần quét, có bản ghi lịch sử |
| Thiếu / Lỗi đồng bộ / Lệch tiền / Thừa / Đã xóa | Các nhóm kết quả (D.2) |
| Thời gian chờ 15 phút (GraceMinutes) | Hóa đơn vừa ký chưa tính là thiếu |
| Bù (repair) | Lấy lại hóa đơn từ nguồn và ghi vào kế toán |
| Xóa mềm | Đánh dấu ẩn, dữ liệu còn trong CSDL (`IsDeleted`) |
| Khôi phục | Gỡ dấu xóa và đồng bộ lại dữ liệu mới nhất |
| Posted / Synced / Pending / Failed | Trạng thái đồng bộ: Posted = đã lập chứng từ bán hàng và ghi sổ; Synced = đã nhận; Pending = chờ; Failed = lỗi (`InvoiceEnums.cs:80-86`, giá trị 2 = Posted, 1 = Synced, 0 = Pending, 3 = Failed) |
| DLQ | Hàng đợi tin lỗi; tài liệu nâng cấp dự kiến nhưng chưa thấy trong code đã đọc |
| mhdon (mã CQT cấp) | Mã hóa đơn tra cứu do CQT cấp |

---

## H. Điểm lệch, chưa làm, câu hỏi mở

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

## Danh sách đã đọc

**FE** (`accounting-fe/`):
- `features/nghiep-vu/quan-ly-hoa-don/hoa-don-dau-ra/doi-soat/`: `components/comDoiSoat.page.LichSu.tsx` (toàn bộ), `components/comDoiSoat.dlg.HoaDonDaXoa.tsx` (đọc nhãn), `dialogs/DoiSoatTriggerDialog.tsx` (toàn bộ), `dialogs/DoiSoatChiTietDialog.tsx` (dòng 60-419), `dialogs/DoiSoatKhoiPhucKetQuaDialog.tsx` (nhãn), `hooks/useDoiSoat.dlg.trigger.ts`, `useDoiSoat.dlg.restore.ts`, `useDoiSoat.dlg.detail.ts`, `services/DoiSoatApiService.ts`, `types/DoiSoat.types.ui.ts`, `utils/DoiSoat.utils.ts`.
- `hoa-don-dau-ra/pages/HoaDonDauRaPage.tsx` (dòng 40-150).
- `features/nghiep-vu/quan-ly-hoa-don/dong-bo-hoa-don/`: `pages/DongBoHoaDonPage.tsx` (nhãn và các đoạn chính), `hooks/useDongBoHoaDon.ts`, `services/DongBoHoaDonApiService.ts`.
- `layout/NavMenuKetoan.tsx` (dòng 262-280), `layout/TopMenuKetoan.tsx` (205-214), `routes/routeConfig.tsx` (604, 925-940, 1640-1652), `features/trang-chu/config/homeQuickLinks.ts` (grep).

**BE** (`accounting-be/KetoanApi/`): `Controllers/Business/Invoice/InvoiceReconcileController.cs`, `SyncedInvoiceController.cs`, `Controllers/Internal/InvoiceSyncInternalController.cs`; `Services/Invoice/InvoiceReconcileService.cs`, `InvoiceReconcileOptions.cs`, `InvoiceRecheckService.cs`, `InvoiceSyncInternalService.cs`; `Background/InvoiceReconcileBackground.cs`, `InvoiceKafkaConsumerBackground.cs`, `CqtInvoiceKafkaConsumerBackground.cs`, `DomainRegistryReconcileBackground.cs`, `InvoiceReconciliationJob.cs` (dòng 1-200); `Share/Enums/InvoiceReconcileEnums.cs`, `InvoiceEnums.cs` (đoạn trạng thái); `DTOs/Request/Invoice/InvoiceReconcileRequests.cs`, đoạn `SyncInvoiceRecheckRequest`; `Infrastructure/MongoDb/Repositories/Invoice/IVOutputRepository.cs` (SoftDelete, Upsert, Snapshot, Duplicate), `InvoiceReconcileRunRepository.cs` (ExpireStale), `InvoiceReconcileRunDocument.cs` (tiêu đề); `Services/Invoice/IVOutputService.cs` (Delete); `Services/Integrations/InvoiceApiClient.cs` (grep route); `Extensions/ServiceRegistrationExtensions.cs` (1120-1170); `appsettings.json` (84-160); `Share/Resources/MessageResources/MessageResources.Others.cs` (dòng 1054); `Docs/Nâng-cấp/20260925-nc_tu-dong-doi-soat-hoa-don-kafka.md` (dòng 1-200).

**Chưa đọc:** `DTOs/Response/Invoice/InvoiceReconcileResponses.cs`, `InvoiceSyncResponses.cs`, `DTOs/Internal/Invoice/*Dtos.cs` (chỉ nhờ tên trường qua code); `InvoiceReconcileRunDocument.cs` nội dung đầy đủ; `IVOutputMappingJob`/`IVInputMappingJob` (thuộc phần khác); nửa sau tài liệu nâng cấp (dòng 200-459: DLQ, producer, kế hoạch); `Docs/Tai-lieu-goc/12.tich-hop-hoa-don/nc_kafka-dong-bo-hoa-don_22072026.md`; `accounting-be/KetoanApi.IntegrationTests`; `accounting-fe/e2e`; mã nguồn InvoiceApi (ngoài workspace); cơ chế phân quyền route/menu.
