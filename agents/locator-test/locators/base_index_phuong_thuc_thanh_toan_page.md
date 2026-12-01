# Locator: Phương thức thanh toán

- **URL:** /#/base-index/tai-chinh/phuong-thuc-thanh-toan
- **File nguồn:** src/modules/BaseIndexApp/features/tai-chinh/phuong-thuc-thanh-toan/
- **Cập nhật:** 2026-03-20

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog thêm PTTM |
| btn_lam_moi | Làm mới | Reload danh sách |
| btn_luu | Lưu | Lưu form (dialog) |
| btn_huy | Hủy | Đóng dialog |
| btn_xoa_confirm | Xóa | Xác nhận xóa (alertdialog) |
| btn_huy_confirm | Hủy | Hủy xóa (alertdialog) |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm theo tên/mã |
| i_ma | Mã * | Nhập mã PTTM |
| i_ten | Tên * | Nhập tên PTTM |
| i_mo_ta | Mô tả | Nhập mô tả |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc danh sách theo trạng thái |
| sel_trang_thai_form | Chọn trạng thái trong form |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa |
| btn_xoa_{id} | Mở dialog xác nhận xóa |

## Ghi chú
- API: `GET/POST/PUT/DELETE /api/base/v1/payment-methods`
- Full CRUD: tất cả HTTP 200
- Columns: Mã, Tên, Trạng thái, Thao tác
