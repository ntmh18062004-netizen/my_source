# MISA AMIS Nhân viên (Employee Self-Service)

- URL vào: `https://amisapp.misa.vn/employee/overview` (bài trợ giúp `helpamis.misa.vn/...` KHÔNG phải app — đừng dùng làm `--url`).
- `quet-menu.mjs` chạy tốt không cần tham số: tự dò `nav.ms-sidebar > div.ms-sidebar__menu`, ra 7 mục gốc / 22 màn.
- Mục `Tổng quan` luôn bị gắn `canKiemTraTay` vì script đứng sẵn ở `/employee/overview` → URL đúng là `/employee/overview`.
- **Nội dung màn nằm trong iframe** (micro-frontend `amisapp.misa.vn/timesheet/...`, `amisplatform.misacdn.net/apps/...`).
  Quét nút/DOM phải dùng `page.frames()`; DOM trang ngoài chỉ thấy sidebar. Chờ ≥ 7 giây sau `goto`.
- Form thêm/sửa mở **toàn trang, URL không đổi**; nút thường tên `Thêm`. Dò "modal vs trang riêng" bằng URL/selector dialog sẽ nhận sai — xem ảnh.
- `/employee/lending` (Kết nối vay vốn): nạp trực tiếp bị chuyển về `/employee/timesheet/timekeeping-remote`; bấm sidebar kẹt "Đang tải…".
- Màn "Chấm công trên ứng dụng" / "Quản lý chấm công cho nhân viên" hiển thị "không được thiết lập" nếu HR chưa bật → cần tài khoản có cấu hình.
- Kết quả quét 20/10/2026: `sasuco-nhanvien/Docs/Khao-sat/ke-hoach-khao-sat-amis-nhan-vien.md`.
