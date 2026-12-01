# Locator: Phiếu Thu (KetoanHKD)

**URL:** `/#/ketoan-hkd/thu-chi/phieu-thu`  
**Cập nhật:** 2026-03-27

## Page Selectors

| data-qa | Mô tả |
|---------|-------|
| `btn_refresh` | Nút "Làm mới" |
| `btn_create` | Nút "Tạo phiếu thu" |
| `i_keyword` | Input tìm kiếm (số phiếu, tên người nộp) |
| `dt_tu_ngay` | Filter từ ngày |
| `dt_den_ngay` | Filter đến ngày |
| `sl_loai_filter` | Select filter loại phiếu (native select) |
| `btn_sua_{id}` | Nút sửa theo ID |
| `btn_xoa_{id}` | Nút xóa theo ID |

## Dialog PTDialog (Tạo mới / Chỉnh sửa)

| data-qa | Mô tả |
|---------|-------|
| `dt_ngay_lap_phieu` | Input ngày lập phiếu (date) |
| `sl_loai_phieu_thu` | Select loại phiếu thu (native select) |
| `i_ten_nguoi_nop` | Input tên người nộp |
| `i_so_tien` | Input số tiền (number) |
| `sl_hinh_thuc_thu` | Select hình thức thu (native select) |
| `ta_ghi_chu` | Textarea ghi chú |
| `btn_huy` | Nút Hủy |
| `btn_submit` | Nút Tạo phiếu / Cập nhật |

## Notes
- Loại phiếu: ThuTienBanHang | ThuCongNo | ThuKhac
- Hình thức thu: TienMat | NganHang
- Validate: ngay (required), tenNguoiNop (required), soTien (1..999_999_999_999)
- Lỗi client: inline + toast | Lỗi server: ValidationErrorDialog
- Endpoint: POST/PUT /api/receipt-vouchers | DELETE /api/receipt-vouchers/{id}
- Filter loại là native select — dùng browser_select_option
