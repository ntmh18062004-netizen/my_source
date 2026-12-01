# Thuật ngữ

> File này trả lời: các từ chuyên môn nghĩa là gì (theo từng phần; một số từ có thể lặp giữa các phần).

---

## Phần: Danh sách Hóa đơn đầu ra

| Thuật ngữ | Giải thích |
|---|---|
| Hóa đơn đầu ra | Hóa đơn bán ra, đã phát hành cho khách |
| InvoiceApi | Hệ thống phát hành hóa đơn điện tử, nguồn đẩy dữ liệu sang kế toán |
| Kafka | Kênh nhắn tin giữa hệ thống; hóa đơn đến qua đây |
| Recheck | Cơ chế kéo lại hóa đơn từ InvoiceApi để bù thiếu |
| Đồng bộ (Sync) | Việc đưa hóa đơn về SASUCO; `SyncStatus` |
| Mapping / Ghép mã | Gắn tên khách/hàng trên hóa đơn với mã trong danh mục |
| Claim | Giành quyền xử lý một hóa đơn (chuyển Processing) để tránh lập trùng |
| CTBH / CTBDV | Chứng từ bán hàng / bán dịch vụ |
| Ghi sổ (Post) | Đưa chứng từ vào sổ cái; `IsPosted` |
| CQT | Cơ quan thuế; "Mã CQT cấp" là mã hóa đơn do cơ quan thuế cấp |
| TT | Trạng thái |
| Mốc ngày áp dụng | Ngày bắt đầu hệ thống tự hạch toán hóa đơn đầu ra (cấu hình AdminApi) |
| Chế độ Xác nhận / Tự động | Xác nhận: thiếu mã thì chờ người; Tự động: hệ thống tự ghép/tạo mã và ghi sổ (`InvoiceEnums.cs:~110-120`) |
| SAInvoice | Hóa đơn bán hàng (Bán hàng → Hóa đơn) |
| Xóa mềm | Đánh dấu đã xóa, không xóa khỏi DB |

---

---

## Phần: Bảng ghép mã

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

---

## Phần: Quy tắc hạch toán và Tự động xử lý

| Thuật ngữ | Nghĩa |
|---|---|
| HĐĐR | Hóa đơn đầu ra (hóa đơn công ty bán hàng xuất cho khách) |
| Quy tắc hạch toán | Khuôn điền sẵn thông tin chứng từ từ hóa đơn |
| Phạm vi áp dụng | Quy tắc dùng cho mọi hóa đơn hay chỉ một ký hiệu |
| Ký hiệu hóa đơn (trên màn quy tắc) | Thực chất là mẫu số hóa đơn (`InvoiceTemplateNo`), không phải seri |
| TK Nợ / TK Có | Tài khoản bên Nợ / bên Có của bút toán |
| TK công nợ | Tài khoản phải thu khách hàng, thường 131 |
| TK doanh thu | 5111 bán hàng hóa, 5113 bán dịch vụ (ví dụ phổ biến) |
| TK thuế GTGT đầu ra | Thường 33311 |
| TK giá vốn / TK kho | 632 / 156 (ví dụ phổ biến) |
| Ghi sổ | Đẩy chứng từ vào sổ cái và các sổ chi tiết; chưa ghi sổ thì chưa ảnh hưởng số liệu |
| Bảng ghép mã | Bảng nối "tên/mã trên hóa đơn" với "mã trong danh mục" |
| VTHH | Vật tư hàng hóa |
| Chế độ Xác nhận (Confirm) | Thiếu mã thì dừng, chờ người dùng |
| Chế độ Tự động (Auto) | Tự tạo/ghép mã, lập và ghi sổ |
| Mốc áp dụng | Ngày bắt đầu hóa đơn được xử lý tự động |
| NotMapped / Processing / Mapped / Failed | Chưa xử lý / Đang xử lý / Đã xong (hoặc không cần lập) / Thất bại (`InvoiceEnums.cs:92-105`) |
| Claim | Giành quyền xử lý hóa đơn nguyên tử để tránh lập trùng |
| Kiêm phiếu xuất kho | Chứng từ bán hàng đồng thời là phiếu xuất kho (`CheckOutward`) |
| JDX | Tên "trợ lý hạch toán" hiển thị trên giao diện (`AUTO_ACCOUNTING_NAME`) |

---

---

## Phần: Đối soát và Đồng bộ hóa đơn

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

