# Sơ đồ tổng quan hệ thống: Hóa đơn đầu ra

> File này trả lời: ai và hệ thống nào tham gia, dữ liệu đi từ đâu tới đâu, phần nào tự động. Đây là sơ đồ mức cao; chi tiết từng luồng ở `03-luong-nghiep-vu-end-to-end.md`.

Chú thích: hình chữ nhật là bước, hình thoi là quyết định, nét đứt là đường dự phòng. Sơ đồ **chưa kiểm render** (không có mermaid-cli); tôi đã đọc lại cú pháp. Dựng từ báo cáo của 4 agent, người tổng hợp không tự đối chiếu lại từng dòng code.

```mermaid
flowchart LR
  subgraph NGOAI["Hệ thống hóa đơn điện tử và Cơ quan thuế"]
    E1["(1) Phát hành, ký hóa đơn, CQT chấp nhận"]
  end
  subgraph HT["Hệ thống - tác vụ tự động"]
    H1["(2) Nhận tin Kafka, ghi Hóa đơn đầu ra"]
    H2["(3) Đối soát: so hai bên, bù hóa đơn thiếu"]
    H3["(5) Job ghép mã và lập chứng từ"]
    H4{"(6) Đủ mã và có quy tắc?"}
    H5["(7) Lập chứng từ bán hàng, ghi sổ nếu chế độ Tự động"]
    H6["(8) Đánh dấu Thất bại, ghi lý do lỗi"]
  end
  subgraph KT["Kế toán"]
    K1["(4) Khai báo Quy tắc hạch toán, chọn chế độ"]
    K2["(9) Xử lý hóa đơn lỗi: Bảng ghép mã, Đặt lại, Lập chứng từ tay"]
    K3["(10) Theo dõi tab Tự động xử lý và Đối soát"]
  end
  subgraph SO["Sổ kế toán"]
    S1["(11) Chứng từ bán hàng, công nợ, thuế"]
  end
  E1 --> H1
  E1 -.->|"Kafka rơi tin"| H2
  H2 --> H1
  K1 --> H3
  H1 --> H3
  H3 --> H4
  H4 -->|Có| H5
  H4 -->|Không| H6
  H5 --> S1
  H6 --> K2
  K2 --> H3
  H5 --> K3
```

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Hóa đơn điện tử | Phát hành, CQT chấp nhận (trạng thái nguồn 9) | Hóa đơn sẵn sàng đẩy sang | `03-luong-nghiep-vu-end-to-end.md` (phần Đối soát và Đồng bộ), file `_phan-module/04-doi-soat-va-dong-bo.md` mục A, D.2 |
| 2 | Hệ thống | Tiến trình nền nhận Kafka | Ghi vào Hóa đơn đầu ra | `_phan-module/04-doi-soat-va-dong-bo.md` C.2 |
| 3 | Hệ thống | Đối soát (tab "Đối soát hóa đơn"; lịch tự động mặc định tắt) | Bù hóa đơn thiếu, lỗi, lệch tiền | `_phan-module/04-doi-soat-va-dong-bo.md` B.1, D.1 |
| 4 | Kế toán | Màn "Quy tắc hạch toán" | Quy tắc, chế độ, mốc ngày | `_phan-module/03-quy-tac-hach-toan-va-tu-dong-xu-ly.md` B1, B2 |
| 5 | Hệ thống | Job nền ghép mã (chu kỳ 300 giây) | Dòng ghép mã, chứng từ | `_phan-module/02-bang-ghep-ma.md` D.7 |
| 6 | Hệ thống | Kiểm tra đủ mã và có quy tắc | Rẽ nhánh | `_phan-module/03-quy-tac-hach-toan-va-tu-dong-xu-ly.md` D1, D4 |
| 7 | Hệ thống | Lập chứng từ bán hàng; chế độ Tự động ghi sổ luôn | Hóa đơn "Đã lập chứng từ" | `_phan-module/03-quy-tac-hach-toan-va-tu-dong-xu-ly.md` D2, D6 |
| 8 | Hệ thống | Đánh dấu Thất bại | Lý do lỗi | `_phan-module/03-quy-tac-hach-toan-va-tu-dong-xu-ly.md` E1, E2 |
| 9 | Kế toán | Bảng ghép mã, Đặt lại ghép mã, Lập chứng từ tay | Hóa đơn được xử lý lại | `_phan-module/01-danh-sach-hoa-don-dau-ra.md` B.5, C.2 |
| 10 | Kế toán | Tab "Tự động xử lý hóa đơn", "Đối soát hóa đơn" | Xem kết quả 30 ngày, lịch sử đối soát | `_phan-module/03-...` B3, `_phan-module/04-...` B.1 |
| 11 | Sổ | Chứng từ bán hàng | Doanh thu, thuế, công nợ phải thu | `_phan-module/03-...` D2 |

Các điểm sơ đồ này đơn giản hóa (chế độ Xác nhận vẫn có thể tự lập chứng từ khi đủ mã; chiết khấu trên hóa đơn không đi vào chứng từ) nằm trong `99-diem-lech-chua-lam-va-cau-hoi-mo.md`.
