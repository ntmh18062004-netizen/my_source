# Phụ lục khảo sát: MISA AMIS AMS (phân hệ Tài sản)

---

## Đã quét sẵn — không cần quét lại

Hệ thống này **đã được khảo sát đầy đủ 42 màn hình**. Trước khi chạy `quet-menu.mjs`, đọc:

> `Sasuco-web/src/modules/TaiSanApp/docs/misa-reference/README.md`

File đó có sẵn: tên màn hình, route, danh sách cột lưới, trạng thái crawl của từng màn.
Chỉ quét lại khi nghi ngờ MISA đã đổi menu, hoặc cần kiểm tra phân hệ khác ngoài Tài sản.

| Mục | Giá trị |
|---|---|
| Base URL | `https://amisapp.misa.vn/ams` |
| Session mẫu | `Sasuco-web/exports/clone-results/ams-asset/auth.json` |
| Số màn đã biết | 42 |
| Chạy script với cwd | `Sasuco-web` |

---

## Cấu trúc menu

Sidebar trái, các nhóm menu root:

`Tổng quan` · `Tài sản` · `Vật tư - Linh kiện` · `Cấp phát - Thu hồi` · `Điều chuyển` ·
`Sửa chữa` · `Bảo dưỡng` · `Mất - Hủy - Thanh lý` · `Việc cần làm` · `Kiểm kê` · `Kiểm đếm` ·
`Khấu hao - Phân bổ` · `Báo cáo` · `Quá trình sử dụng` · `Hệ thống` · `Thùng rác`

Nhóm có mũi tên `>` là nhóm cha, click để xổ menu con. Một số màn hình nằm trong **tab** của cùng
một route (vd `Mất - Hủy - Thanh lý` có 4 tab) — mỗi tab có bộ cột riêng, phải quét từng tab
(`--tabs` ở Phase 2).

---

## Bẫy khảo sát đã gặp

**Màn hình KHÔNG có trong sidebar.** `Kiểm kê linh kiện` (`/audit-component-asset-list`) **không hề
xuất hiện trong HTML sidebar** — đã kiểm chứng lại bằng script (`grep audit-component menu-raw.html`
= 0 kết quả), kể cả sau khi ghé trước màn `Danh sách linh kiện` để kích hoạt kiểm tra quyền
(MISA có gọi API `AuditComponentAsset/check-permission-show-menu-audit-component-asset`).

→ Màn này chỉ vào được từ trong màn khác. Quét menu **không thể** tìm ra nó. Phải dựa vào bước liệt
kê nút chức năng ở Phase 2 để phát hiện và bổ sung vào kế hoạch.

**Tên menu trùng nhau giữa các cấp.** `Kiểm kê` vừa là menu gốc (`/audit/audit-by-detail`) vừa là menu
con của `Vật tư - Linh kiện` (`/audit-material-list`) — hai màn hoàn toàn khác nhau. Script đã xử lý
bằng cách click theo tên + vị trí; nhưng khi đọc kết quả vẫn phải để ý cặp tên trùng này.

**Số lượng thực tế:** script quét được **41 màn** từ sidebar; tài liệu tham chiếu có **42** — chênh
đúng 1 màn `Kiểm kê linh kiện` nói trên.

**Gói dùng thử hết hạn.** Có banner "Thời gian sử dụng còn N ngày" — khi hết hạn, một số màn sẽ
không mở được. Nếu script báo lỗi hàng loạt, kiểm tra tình trạng tài khoản trước khi debug selector.

**Popup chào mừng/tour** che nút. Script đã tự đóng các nút `Đã hiểu` / `Bỏ qua` / `Để sau`.
