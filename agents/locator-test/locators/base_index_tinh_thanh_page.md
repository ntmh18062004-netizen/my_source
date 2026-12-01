# Locator: Tỉnh thành (Danh mục cơ sở)

- **URL:** /#/base-index/dia-ly/tinh-thanh
- **File nguồn:** src/modules/BaseIndexApp/features/dia-ly/tinh-thanh/pages/TinhThanhPage.tsx
- **Cập nhật:** 2026-03-21

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_lam_moi | Làm mới | Reset bộ lọc và tải lại danh sách |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_tim_kiem | Tìm kiếm... | Tìm kiếm tỉnh/thành phố theo tên |

## Ghi chú
- Trang chỉ đọc (không có Create / Edit / Delete)
- API: GET /api/base/v1/provinces?page=1&pageSize=10
