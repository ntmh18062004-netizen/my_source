# Locator: Xã phường (Danh mục cơ sở)

- **URL:** /#/base-index/dia-ly/xa-phuong
- **File nguồn:** src/modules/BaseIndexApp/features/dia-ly/xa-phuong/pages/XaPhuongPage.tsx
- **Cập nhật:** 2026-03-21

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_lam_moi | Làm mới | Reset bộ lọc và tải lại danh sách |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm xã/phường theo tên |

## Ghi chú
- Trang chỉ đọc (không có Create / Edit / Delete)
- API: GET /api/base/v1/wards?page=1&pageSize=10
