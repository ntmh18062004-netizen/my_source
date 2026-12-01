# Locators — Công cụ dụng cụ (KetoanHKD)

> URL: `/#/ketoan-hkd/danh-muc/ccdc`
> Cập nhật: 2026-03-26

## Page selectors

| Element | Selector / data-qa | Notes |
|---------|-------------------|-------|
| Tiêu đề trang | `h1` text "Công cụ dụng cụ" | |
| Nút Thêm công cụ | `button` text "Thêm công cụ" | |
| Input tìm kiếm | `input[placeholder*="Tìm mã, tên công cụ"]` | debounce search |
| Bảng dữ liệu | `table` | |
| Action Sửa (theo id) | `[data-qa="btn_sua_{id}"]` | |
| Action Xóa (theo id) | `[data-qa="btn_xoa_{id}"]` | |
| Phân trang | `button[title*="Trang"]`, `combobox` | |

## Dialog — Thêm / Cập nhật công cụ dụng cụ

| Field | data-qa | Type | Required |
|-------|---------|------|----------|
| Mã công cụ | `i_ma_cong_cu` | text | Không (tự sinh) |
| Tên công cụ | `i_ten_cong_cu` | text | ✅ |
| Ngày mua | `dt_ngay_mua` | date | ✅ |
| Nguyên giá | `i_nguyen_gia` | number | ✅ |
| Thời gian phân bổ (tháng) | `i_thoi_gian_phan_bo` | number | ✅ |
| Tài khoản CC | `i_tai_khoan_cc` | text | ✅ |
| Tài khoản phân bổ | `i_tai_khoan_phan_bo` | text | ✅ |
| Ghi chú | `i_ghi_chu` | textarea | Không |

Dialog role: `[role="dialog"]`  
Nút Lưu: button text "Lưu" / "Cập nhật"  
Nút Hủy: button text "Hủy"

## Dialog — Xác nhận xóa

| Element | Selector |
|---------|----------|
| Dialog | `alertdialog[aria-label="Xác nhận xóa"]` |
| Tiêu đề | `h2` text "Xác nhận xóa" |
| Nội dung | `p` text "Bạn có chắc muốn xóa công cụ dụng cụ này không?" |
| Nút Hủy | `button` text "Hủy" |
| Nút Xác nhận | `button` text "Xác nhận" |

## Bugs đã phát hiện

### BUG-01: POST /api/tools-equipment — DTO mapping sai tên field
- **Severity**: Critical
- **Endpoint**: `POST http://localhost:5300/api/tools-equipment`
- **Mô tả**: Server trả HTTP 200 OK nhưng dữ liệu không được lưu đúng. Client gửi `tenCongCu`, `nguyenGia`, `ngayMua` nhưng server lưu vào `tenCcdc`, `giaTriBanDau`, `ngayDuaVaoSuDung` — kết quả: các field này bị rỗng/0.
- **Payload gửi**: `{tenCongCu:"Bàn làm việc Test 01", nguyenGia:5000000, ngayMua:"2025-03-01", thoiGianPhanBo:24, taiKhoanCC:"153", taiKhoanPhanBo:"242"}`
- **Dữ liệu lưu thực tế**: `{tenCcdc:"", giaTriBanDau:0, ngayDuaVaoSuDung:"0001-01-01"}`

### BUG-02: Bảng hiển thị NaN ₫ cho cột tiền và sai trạng thái
- **Severity**: High
- **Mô tả**: Client đọc sai tên field từ API response — cột Nguyên giá, Phân bổ/tháng, Giá trị còn lại hiển thị `NaN ₫`. Trạng thái `DangSuDung` hiển thị là "Đã kết thúc".
- **Root cause**: Client đọc field `tenCongCu`/`nguyenGia` nhưng API trả về `tenCcdc`/`giaTriBanDau`.
