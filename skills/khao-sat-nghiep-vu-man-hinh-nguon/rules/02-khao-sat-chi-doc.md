# Rule 02 — Khảo sát chỉ đọc (không ghi dữ liệu)

Làm trước mọi thao tác ghi. Mục tiêu: có số liệu đầy đủ của màn ở trạng thái hiện tại.

## Quy trình

1. **Tab**: với mỗi tab → chờ dữ liệu xong (spinner tắt) → ghi tiêu đề, số đếm, toàn bộ tiêu đề cột.
2. **Cuộn ngang lưới**: cuộn từng bước (khoảng khung nhìn − 150px), mỗi bước đọc tiêu đề + độ rộng; gộp tất cả, giữ thứ tự.
   Cuộn đến hết (`scrollLeft = scrollWidth`) và chụp ảnh đầu/cuối.
3. **Cuộn dọc** (khung nội dung, dòng dài): cuộn đến đáy, đọc phần cuối (dòng tổng, phân trang).
4. **Dropdown**: mở từng dropdown, ghi toàn bộ mục (kể cả cha/con), số cột, có ô tìm kiếm không, có chân liên kết không.
   Đóng bằng bấm ra vùng trống (không dùng Escape trong form).
5. **Tìm kiếm**: gõ một từ có thật trong dữ liệu → ghi số dòng; gõ từ không có → ghi thông báo rỗng; xóa → ghi lại số dòng.
6. **Nút/icon**: rê chuột để đọc tooltip; bấm từng nút an toàn (không ghi dữ liệu) → ghi thông báo/dialog hiện ra rồi đóng.
7. **Dòng dữ liệu**: mở menu hàng ("▾"/"⋮"), ghi các mục; mở chi tiết (Xem) ghi toàn bộ field + bảng con.
8. **Phân trang**: đổi số dòng/trang, sang trang cuối, ghi "x - y" và "Tổng số".

9. **Popup / dialog / drawer**: mở TẤT CẢ popup có thể mở (kể cả popup lồng nhau); ghi tiêu đề, field, nút, điều kiện đóng.
10. **Checkbox & hàng loạt**: tick từng dòng, tick "chọn tất cả" (trang hiện tại / toàn bộ kết quả), tick nhiều dòng khác
    trạng thái → ghi thanh bulk action xuất hiện gì, nút nào bật/tắt, số đếm "đã chọn", cách bỏ chọn.
11. **Icon chức năng**: mọi icon ở toolbar, header, cột chức năng, ô lưới → tooltip + hành vi khi bấm.
12. **Toast / thông báo**: ghi NGUYÊN VĂN mọi toast, hộp xác nhận, banner (loại, màu, thời gian tự tắt, có nút đóng không).
13. **Validate**: để trống từng trường bắt buộc, nhập sai định dạng/âm/vượt giới hạn/trùng mã → ghi thông báo lỗi nguyên văn,
    vị trí hiển thị (inline / toast / viền đỏ), thời điểm kiểm tra (onBlur / khi Lưu).
14. **Điều kiện kích hoạt chức năng**: với từng nút/menu/icon, ghi khi nào bật, ẩn, mờ (disabled) — theo trạng thái chứng từ,
    quyền, số dòng chọn, dữ liệu đã nhập, chứng từ liên quan. Lập bảng `điều kiện → chức năng`.
15. **Điều kiện thực thi thao tác**: điều kiện để Lưu/Gửi/Duyệt/Xóa/Hủy chạy được và điều kiện bị chặn (kèm thông báo chặn).
16. **Điều kiện giá trị đúng nghiệp vụ**: miền giá trị hợp lệ từng trường (min/max, bội số, ngày không trước/sau trường khác,
    phụ thuộc giữa các trường, công thức tự tính, trường tự khóa/tự điền khi chọn trường khác).

## Đọc số liệu đúng cách

- Chờ network xong mới đọc. Ưu tiên đọc **giá trị input** (`input.value`) hơn `innerText` khi là ô số.
- Ghi **đúng định dạng hiển thị** (`2.362,00`, `1.000.000`) — đây là chuẩn để so sánh với FE.
- Mỗi tab ghi một khối riêng; không gộp số liệu của tab này sang tab khác.

## Ghi kết quả

Mỗi phần tử: tên, vị trí, hành vi, số liệu, ảnh (nếu quan trọng). Cập nhật `ke-hoach.md` ngay sau mỗi phần tử
(đổi `⬜` → `✅`). Không để dồn cuối phiên.

## Cổng sang bước 4

- Mọi tab, mọi dropdown, mọi nút đã có `✅` hoặc `N/A` có lý do.
- Mọi cột lưới đã đủ (đối chiếu số lượng cột với đếm ở tiêu đề).
- Đã có bảng `điều kiện → chức năng`, danh sách toast/validate nguyên văn, miền giá trị từng trường (mục 9–16).
- Đã chụp ảnh các tab và dialog chính.
