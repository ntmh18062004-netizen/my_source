# Locator: Tài khoản ngân hàng

- **URL:** /#/base-index/tai-chinh/tai-khoan-ngan-hang
- **File nguồn:** src/modules/BaseIndexApp/features/tai-chinh/tai-khoan-ngan-hang/
- **Cập nhật:** 2026-03-20

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog thêm tài khoản ngân hàng |
| btn_lam_moi | Làm mới | Reload danh sách |
| btn_luu | Lưu | Lưu form (dialog) |
| btn_huy | Hủy | Đóng dialog |
| btn_xoa_confirm | Xóa | Xác nhận xóa (alertdialog) |
| btn_huy_confirm | Hủy | Hủy xóa (alertdialog) |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm ngân hàng, số tài khoản... | Tìm kiếm theo tên ngân hàng/số TK |
| i_ten_ngan_hang | Tên ngân hàng * | Nhập tên ngân hàng |
| i_so_tai_khoan | Số tài khoản * | Nhập số tài khoản |
| i_chu_tai_khoan | Chủ tài khoản * | Nhập tên chủ tài khoản |
| i_chi_nhanh | Chi nhánh | Nhập chi nhánh |
| i_ghi_chu | Ghi chú | Nhập ghi chú |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc danh sách theo trạng thái |
| sel_trang_thai_form | Chọn trạng thái trong form |

## Checkboxes
| data-qa | Chức năng |
|---------|----------|
| chk_tai_khoan_mac_dinh | Đánh dấu tài khoản mặc định |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa |
| btn_xoa_{id} | Mở dialog xác nhận xóa |

## Ghi chú
- API: `GET/POST/PUT/DELETE /api/base/v1/bank-accounts`
- Full CRUD: tất cả HTTP 200
- Columns: Ngân hàng, Số tài khoản, Chủ tài khoản, Chi nhánh, Trạng thái, Thao tác
- Required fields: Tên ngân hàng, Số tài khoản, Chủ tài khoản
