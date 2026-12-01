# Locator: Nhân viên

- **URL:** /#/base-index/nhan-su/nhan-vien
- **File nguồn:** src/modules/BaseIndexApp/features/nhan-su/nhan-vien/
- **Cập nhật:** 2026-03-20

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog thêm nhân viên |
| btn_lam_moi | Làm mới | Reload danh sách |
| btn_luu | Lưu | Lưu form (dialog) |
| btn_huy | Hủy | Đóng dialog |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tên, mã, SĐT... | Tìm kiếm theo tên/mã/số điện thoại |
| i_ma | Mã NV * | Nhập mã nhân viên (bắt buộc) |
| i_ten | Họ tên * | Nhập họ tên nhân viên (bắt buộc) |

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
- API: `GET/POST/PUT/DELETE /api/base/v1/employees`
- Full CRUD: tất cả HTTP 200
- Columns: Mã, Họ tên, GT, SĐT, Email, Trạng thái, Thao tác
- Validation: "Mã nhân viên là bắt buộc" / "Họ tên là bắt buộc"
- Các field Giới tính, Điện thoại, Email không có data-qa (không bắt buộc)
