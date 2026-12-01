# Locator: Thực đơn (Danh mục cơ sở)

- **URL:** /#/base-index/hang-hoa/thuc-don
- **File nguồn:** src/modules/BaseIndexApp/features/hang-hoa/thuc-don/pages/ThucDonPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_them_moi | Thêm mới | Mở dialog tạo thực đơn mới |
| btn_lam_moi | Làm mới | Tải lại danh sách |
| btn_huy | Hủy | Đóng dialog form |
| btn_luu | Lưu | Submit form tạo/sửa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm thực đơn |
| i_ma | Mã | Mã thực đơn (required) |
| i_ten | Tên | Tên thực đơn (required) |
| i_mo_ta | Mô tả | Mô tả thực đơn |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_trang_thai | Lọc / chọn trạng thái (Tất cả / Hoạt động / Ngưng) |

## Table Row Actions
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa thực đơn |
| btn_xoa_{id} | Mở dialog xác nhận xóa thực đơn |

## ⚠️ Bugs đã phát hiện
1. **GET /api/base/v1/menus trả 405 Method Not Allowed** — Backend chưa implement endpoint GET danh sách
2. **Mismatch frontend/backend**: Frontend gửi {code, name}, backend yêu cầu {menuGroupId, productId}
   - Bug IDs: `69bc0d4d...` TD-01, TD-07

## API Endpoints (Spec)
| Method | URL | Mô tả |
|--------|-----|-------|
| GET | /api/base/v1/menus?page=1&pageSize=10 | Lấy danh sách — ⚠️ 405 |
| POST | /api/base/v1/menus | Tạo mới — ⚠️ 404 do mismatch |
| PUT | /api/base/v1/menus/{id} | Cập nhật |
| DELETE | /api/base/v1/menus/{id} | Xóa |
