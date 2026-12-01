# Locator: Phiếu Chi (KetoanHKD)

**URL:** `/#/ketoan-hkd/thu-chi/phieu-chi`  
**Cập nhật:** 2026-03-27

## Page Selectors

| data-qa | Mô tả |
|---------|-------|
| `btn_refresh` | Nút "Làm mới" |
| `btn_create` | Nút "Tạo phiếu chi" |
| `i_keyword` | Input tìm kiếm |
| `dt_tu_ngay` | Filter từ ngày |
| `dt_den_ngay` | Filter đến ngày |
| `btn_sua_{id}` | Nút sửa theo ID |
| `btn_xoa_{id}` | Nút xóa theo ID |

## Dialog PCDialog (Tạo mới / Chỉnh sửa)

| data-qa | Mô tả |
|---------|-------|
| `dt_ngay_lap_phieu` | Input ngày lập phiếu (date) |
| `sl_loai_phieu_chi` | Select loại phiếu chi (native select) |
| `i_ten_nguoi_nhan` | Input tên người nhận |
| `i_so_tien` | Input số tiền (number) |
| `sl_hinh_thuc_chi` | Select hình thức chi (native select) |
| `ta_ghi_chu` | Textarea ghi chú |
| `btn_huy` | Nút Hủy |
| `btn_submit` | Nút Tạo phiếu / Cập nhật |

## Notes
- Loại phiếu: ChiTienMuaHang | TraCongNo | ChiPhiSXKD | ChiKhac
- Hình thức chi: TienMat | NganHang
- Validate: ngay (required), tenNguoiNhan (required), soTien (1..999_999_999_999)
- Lỗi client: inline + toast | Lỗi server: ValidationErrorDialog
- Endpoint: POST/PUT /api/payment-vouchers | DELETE /api/payment-vouchers/{id}
- PCFilter KHÔNG có filter loại (chỉ keyword + tuNgay + denNgay)
