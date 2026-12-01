# Locator: Nhóm menu (Danh mục cơ sở)

- **URL:** /#/base-index/hang-hoa/nhom-menu
- **File nguồn:** src/modules/BaseIndexApp/features/hang-hoa/nhom-menu/pages/NhomMenuPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo nhóm menu mới |
| btn_lam_moi | Làm mới | Tải lại danh sách |
| btn_huy | Hủy | Đóng dialog form |
| btn_luu | Lưu | Submit form tạo/sửa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm nhóm menu |
| i_ma | Mã | Mã nhóm menu (required) |
| i_ten | Tên | Tên nhóm menu (required) |
| i_mo_ta | Mô tả | Mô tả nhóm menu |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc / chọn trạng thái (Tất cả / Hoạt động / Ngưng) |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa nhóm menu |
| btn_xoa_{id} | Mở dialog xác nhận xóa nhóm menu |

## Ghi chú
- errorCode DUPLICATE_CODE: message backend "Mã nhóm thực đơn '{code}' đã tồn tại" (dùng thuật ngữ "nhóm thực đơn")

## API Endpoints
| Method | URL | Mô tả |
|--------|-----|-------|
| GET | /api/base/v1/menu-groups?page=1&pageSize=10 | Lấy danh sách |
| POST | /api/base/v1/menu-groups | Tạo mới |
| PUT | /api/base/v1/menu-groups/{id} | Cập nhật |
| DELETE | /api/base/v1/menu-groups/{id} | Xóa |
