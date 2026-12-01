# Checklist Kiểm Tra Giao Diện — Page Có Table

> Agent đọc file này khi nhận lệnh test giao diện một màn hình.

## Bố cục bắt buộc

Xác nhận page có đủ: `filters` · `table` · `pagination` · `action buttons` · `dialogs` · nút **Làm mới** · nút **Reset**

---

## 1. Filters

- [ ] Tất cả filter (text, dropdown, date range) hoạt động: nhập/chọn → API call → table phản ánh đúng
- [ ] Nút **Reset** → filter về mặc định → table hiển thị tất cả dữ liệu (xác nhận qua `network_requests`: `data.total` = tổng không filter)

## 2. Table

- [ ] Dữ liệu hiển thị đúng theo filter đang áp dụng
- [ ] Mỗi dòng: action buttons (Xem/Sửa/Xóa) click đúng → mở dialog với dữ liệu tương ứng

## 3. Pagination

- [ ] Click trang 2, 3... → API call với `page` đúng → table cập nhật
- [ ] Chọn items per page (10/20/50/100) → API call với `limit` đúng → table hiển thị đúng số dòng

## 4. Dialogs

### Form (Thêm / Sửa)
- [ ] Mở đúng, dữ liệu populate chính xác (với Sửa)
- [ ] Kích thước phù hợp, text/icon không chờm lên nhau
- [ ] Điền đủ → Lưu → API `success===true` → toast success + table cập nhật
- [ ] Để trống field bắt buộc → Lưu → lỗi inline + toast error (client-side validation)
- [ ] Lỗi từ backend (`success===false`) → hiển thị **ValidationErrorDialog** (không dùng toast)
- [ ] Nút **Hủy** → dialog đóng, không có thay đổi

### Confirm (Xóa)
- [ ] Nội dung dialog hiển thị đúng thông tin cần xác nhận
- [ ] Xác nhận → API `success===true` → toast success + dòng biến khỏi table
- [ ] Lỗi từ backend → hiển thị **ValidationErrorDialog**
- [ ] Nút **Hủy** → dialog đóng, dữ liệu không đổi

## 5. Làm mới

- [ ] Click **Làm mới** → API call với filter hiện tại (không reset filter) → table tải lại dữ liệu mới nhất

## 6. Reset

- [ ] Click **Reset** → filter về mặc định → API call không có filter → `data.total` = tổng toàn bộ

---

## Cách xác nhận kết quả (không dùng snapshot)

| Kiểm tra | Cách làm |
|---------|---------|
| Filter hoạt động | `network_requests` → query params đúng + `data.total` thay đổi |
| Phân trang | `network_requests` → `page`, `limit` đúng |
| Lưu thành công | `network_requests` → `success===true` |
| Lỗi validation client | `evaluate('[data-qa="..."]')` → kiểm tra text lỗi inline |
| Lỗi backend | `network_requests` → `success===false`, `errorDetails` có nội dung; xác nhận dialog hiện qua `evaluate` |
| Toast hiển thị | `evaluate('.toast, [role="status"]')?.textContent` |
