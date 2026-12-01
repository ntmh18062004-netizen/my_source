# Locator: Loại phụ cấp

- **URL:** /#/base-index/tai-chinh/loai-phu-cap
- **File nguồn:** src/modules/BaseIndexApp/features/tai-chinh/loai-phu-cap/
- **Cập nhật:** 2026-03-20

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog thêm loại phụ cấp |
| btn_lam_moi | Làm mới | Reload danh sách |
| btn_luu | Lưu | Lưu form (dialog) |
| btn_huy | Hủy | Đóng dialog |
| btn_xoa_confirm | Xóa | Xác nhận xóa (alertdialog) |
| btn_huy_confirm | Hủy | Hủy xóa (alertdialog) |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm theo mã/tên |
| i_ma | Mã * | Nhập mã loại phụ cấp |
| i_ten | Tên * | Nhập tên loại phụ cấp |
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
- API: `GET/POST/PUT/DELETE /api/base/v1/allowance-types`
- Full CRUD: tất cả HTTP 200
- Columns: Mã, Tên, Mô tả, Trạng thái, Thao tác
