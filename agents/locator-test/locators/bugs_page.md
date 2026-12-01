# Locator: Quản Lý Bugs

- **URL:** /#/kiem-thu/bugs
- **File nguồn:** src/modules/KiemThuApp/features/bugs/pages/BugsPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons
| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| btn_lam_moi | Làm mới | Refresh danh sách |
| btn_them_bug | Thêm bug | Mở dialog tạo mới |
| btn_xoa_bo_loc | Xóa bộ lọc | Xóa filter (hiện khi có filter) |
| btn_sua_{id} | (icon Pencil) | Mở dialog chỉnh sửa bug |
| btn_xoa_{id} | (icon Trash2) | Mở dialog xác nhận xóa |

## Inputs
| data-qa | Label | Chức năng |
|---------|-------|----------|
| i_keyword | Tìm kiếm theo tiêu đề | Filter theo từ khóa |
| i_bug_title | Tiêu đề | Input tiêu đề trong dialog tạo mới |
| i_bug_description | Mô tả chi tiết | Textarea mô tả trong dialog tạo mới |
| i_edit_title | Tiêu đề | Input tiêu đề trong dialog chỉnh sửa |
| i_edit_description | Mô tả chi tiết | Textarea mô tả trong dialog chỉnh sửa |
| i_edit_fixnote | Ghi chú sửa lỗi | Textarea ghi chú fix trong dialog chỉnh sửa |

## Selects
| data-qa | Chức năng |
|---------|----------|
| sel_status | Filter theo trạng thái (Open/InProgress/Fixed/Closed/Rejected) |
| sel_bug_source | Chọn nguồn phát hiện khi tạo bug (Manual/Agent) |
| sel_edit_status | Chọn trạng thái khi chỉnh sửa bug |

## Dialog tạo mới (CreateBugDialog)
| data-qa | Chức năng |
|---------|----------|
| btn_huy_create | Hủy — đóng dialog không lưu |
| btn_tao_bug | Tạo bug — submit form |

## Dialog chỉnh sửa (EditBugDialog)
| data-qa | Chức năng |
|---------|----------|
| btn_huy_edit | Hủy — đóng dialog không lưu |
| btn_luu_bug | Lưu thay đổi — submit form |

## Table Row Actions (pattern)
| data-qa pattern | Chức năng |
|----------------|----------|
| btn_sua_{id} | Mở dialog chỉnh sửa dòng tương ứng |
| btn_xoa_{id} | Mở dialog xác nhận xóa dòng tương ứng |
