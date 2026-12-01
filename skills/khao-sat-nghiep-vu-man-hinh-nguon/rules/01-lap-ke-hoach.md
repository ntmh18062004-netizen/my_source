# Rule 01 — Lập kế hoạch khảo sát (trước khi thao tác)

Mục tiêu: không bỏ sót phần tử nào của màn. Làm xong bước này mới được thao tác.

## Checklist phần tử phải liệt kê

| Loại | Cần ghi | Ví dụ MISA mua hàng |
|---|---|---|
| Tab | mọi tab ngang/dọc, tab đang chọn, số đếm trên tab | Đề nghị mua hàng / Đề nghị báo giá / Đề nghị duyệt báo giá / Đơn mua hàng |
| Thanh công cụ | nút chính, nút phụ, icon làm mới/xuất/cài đặt/lọc | Thêm, Làm mới, Xuất, Cài đặt cột, Bộ lọc |
| Tìm kiếm | ô tìm kiếm, phạm vi, có debounce không | ô "Tìm kiếm", lọc theo cột |
| Bảng | cột (kể cả cột ẩn ngoài khung), nút hành động từng dòng, dòng tổng | Số đề nghị, …, Chức năng |
| Phân trang | số dòng/trang, điều hướng | 20/trang, 1 - n |
| Dropdown | phẳng hay cây, số cột, có ô tìm kiếm, có chân liên kết | Đơn vị đề nghị mua (cây), Loại đề nghị (phẳng) |
| Dialog/drawer | mở từ nút nào, kích thước, footer, hộp xác nhận | form Thêm, hộp xác nhận, hộp xem trước in |
| Icon | từng icon: chức năng khi bấm, tooltip | icon in, icon xem, icon sao chép |
| Trạng thái | màu/chip, chuyển trạng thái, điều kiện hiển thị nút | Trạng thái ĐNMH, Trạng thái QT |

## Kế hoạch ghi thành file

`exports/khao-sat-<hệ-thống>/man-hinh/<màn>/ke-hoach.md` với mục:
- Danh sách phần tử ở bảng trên, mỗi phần tử một dòng trạng thái `⬜` (chưa) / `✅` (đã khảo sát) / `N/A` (kèm lý do).
- Thứ tự thao tác: chỉ đọc trước (rule 02), rồi nghiệp vụ (rule 03).
- Kịch bản nghiệp vụ dự kiến (tạo, sửa, hủy, nhân bản, in, gửi duyệt...) và dữ liệu thật sẽ nhập.

## Cổng sang bước 3

- Mọi phần tử đã có dòng trong kế hoạch.
- Có kịch bản nghiệp vụ cho từng luồng chính.
- Đã xác nhận hệ thống nguồn là tenant được phép ghi (nếu có thao tác ghi).
