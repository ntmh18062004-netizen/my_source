# 02. Sơ đồ tổng quan hệ thống

File này trả lời: ai khởi phát việc gì, dữ liệu nào đi từ làn này sang làn kia, phần nào do hệ thống tự làm, và hệ thống bên ngoài nằm ở đâu.
Chi tiết từng luồng nằm ở [03](03-luong-nghiep-vu-end-to-end.md).

## 1. Sơ đồ mức cao

```mermaid
flowchart LR
  subgraph NGOAI["Hệ thống bên ngoài"]
    X1["(1) BaseIndex: tổ chức, nhân viên, danh mục gốc"]
    X2["(2) Mua hàng: đơn mua, đề nghị trả lại hàng (Kafka)"]
  end
  subgraph DM["Người quản lý danh mục"]
    D1["(3) Khai Kho, Hàng hóa, ĐVT, Nhóm, Phương tiện"]
  end
  subgraph TK["Thủ kho"]
    T1["(4) Lệnh và phiếu Nhập, Xuất, Điều chuyển"]
    T2["(5) Kiểm kê, Lắp ráp, Tháo dỡ"]
  end
  subgraph GH["Điều phối giao hàng"]
    G1["(6) Lệnh giao hàng"]
  end
  subgraph HT["Hệ thống"]
    H1[("(7) Sổ tác động tồn kho và Số dư tồn")]
    H2["(8) Báo cáo, Dashboard"]
  end
  subgraph QL["Quản lý kho"]
    Q1(["(9) Xem báo cáo, cảnh báo"])
  end
  X1 --> D1
  X2 -->|Đơn mua| T1
  D1 --> T1
  T1 --> H1
  T2 -->|Sinh phiếu Nhập khác, Xuất khác| T1
  T1 --> G1
  H1 --> H2 --> Q1
  T1 -.->|Gửi trạng thái đơn mua| X2
  classDef ngoai stroke-dasharray: 5 5
  class X2 ngoai
```

Chú thích: chữ nhật là bước; hình trụ là nơi lưu dữ liệu; nét đứt là chiều gửi tin Kho → Mua hàng (đã lập trình nhưng **chưa chạy thử** và Mua hàng chưa xác nhận nhận được).

## 2. Bảng bước

| STT | Làn | Hành động / màn hình | Kết quả | Nguồn |
|---|---|---|---|---|
| 1 | Bên ngoài | BaseIndex cung cấp Cơ cấu tổ chức, Nhân viên, và danh mục gốc | Kho có bản sao riêng, thêm field đặc thù | Docs/Co-cau-to-chuc.md, Docs/Nhan-vien.md |
| 2 | Bên ngoài | Mua hàng gửi đơn mua qua Kafka | Hiện ở tab Đơn đặt hàng nhập kho (chỉ xem, ghi nhận) | Docs/Kafka/Nhan-don-mua-hang-giai-doan-1.md |
| 3 | Danh mục | Màn Kho, Vật tư hàng hóa, Đơn vị tính, Nhóm, Phương tiện | Có danh mục để chứng từ chọn | 04-man-hinh-danh-muc |
| 4 | Thủ kho | Màn Nhập kho, Xuất kho, Điều chuyển | Lệnh (kế hoạch) và phiếu (đổi tồn) | 04-man-hinh-nhap-kho, 04-man-hinh-xuat-kho-giao-hang |
| 5 | Thủ kho | Màn Kiểm kê, Lắp ráp - Tháo dỡ | Sinh phiếu Nhập khác, Xuất khác; bản thân không đổi tồn | 04-man-hinh-dieu-chuyen-kiem-ke-lap-rap |
| 6 | Giao hàng | Màn Giao hàng tự vận chuyển | Lệnh giao hàng, theo dõi giao, thu COD; không đụng tồn | 04-man-hinh-xuat-kho-giao-hang |
| 7 | Hệ thống | Ghi và hoàn tác sổ tác động tồn kho (`kho_stock_movements`), cập nhật số dư (`kho_stock_balances`) | Tồn tăng/giảm, không cho âm | 06-cong-thuc, mục sổ tồn |
| 8 | Hệ thống | Báo cáo cộng lại sổ; Dashboard đọc số dư | Số liệu để xem | 08-bao-cao-va-so-lieu |
| 9 | Quản lý | Mở Báo cáo, Dashboard | Quyết định nhập, xuất, xử lý hết hạn | 04-man-hinh-bao-cao-tong-quan |

## 3. Tác vụ tự động và tích hợp

| Thành phần | Làm gì | Tình trạng |
|---|---|---|
| Kafka nhận đơn mua | Nhận tin đơn mua, lưu bản sao để hiển thị | Đã chạy thử chiều nhận trên broker dev ngày 06/11/2026; **tắt mặc định**, danh sách `AllowedDomainIds` rỗng nghĩa là bỏ mọi tin |
| Kafka gửi trạng thái | Gửi Hoàn thành / Từ chối đơn mua và trạng thái đề nghị trả lại hàng sang Mua hàng | Chưa chạy thử |
| Đồng bộ BaseIndex | Kéo danh mục về bản sao Kho | Chưa chạy thử với BaseIndex thật; khóa đồng bộ nằm trong bộ nhớ một máy chủ |
| Kế toán | Dự kiến nhận dữ liệu kho sau khi chốt | **Chưa làm** (`kho-backend/CLAUDE.md`) |
| Việc nền khác | Không tìm thấy bộ lập lịch nghiệp vụ ngoài Kafka | `[CHƯA XÁC MINH]` (đã đọc Docs, chưa duyệt toàn bộ Services) |

## 4. Sơ đồ con theo module

Mỗi module có sơ đồ riêng trong [03](03-luong-nghiep-vu-end-to-end.md): Danh mục (thiết lập, đồng bộ), Nhập kho (9 luồng A–I), Xuất kho và giao hàng (7 luồng), Điều chuyển/Kiểm kê/Lắp ráp (7 luồng), Báo cáo (5 luồng). Tổng 31 khối Mermaid; **chưa kiểm render** bằng công cụ.
