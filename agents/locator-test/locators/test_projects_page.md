# Locator: Trang Dự án kiểm thử

- **URL:** /#/kiem-thu/projects
- **File nguồn:** src/modules/KiemThuApp/features/test-projects/pages/TestProjectsPage.tsx
- **Cập nhật:** 2026-03-19

## Buttons (trang chính)

| data-qa | Nhãn | Chức năng |
|---------|------|----------|
| `btn_lam_moi` | Làm mới | Reload danh sách, giữ nguyên filter |
| `btn_them_du_an` | Thêm dự án | Mở CreateTestProjectDialog |

## Inputs (trang chính)

| data-qa | Label | Chức năng |
|---------|-------|----------|
| `i_tim_kiem` | Tìm kiếm theo tên dự án | Filter realtime theo keyword |

## Table Row Actions

| data-qa pattern | Chức năng |
|----------------|----------|
| `btn_mo_{id}` | Mở dự án → điều hướng đến /kiem-thu/test-runs |
| `btn_sua_{id}` | Mở EditTestProjectDialog với dữ liệu dòng đó |
| `btn_xoa_{id}` | Mở ConfirmDialog xác nhận xóa |

---

## Dialog: Tạo dự án mới (CreateTestProjectDialog)

| data-qa | Loại | Chức năng |
|---------|------|----------|
| `i_ten_du_an` | input | Tên dự án — bắt buộc |
| `i_mo_ta` | textarea | Mô tả dự án |
| `i_nhom_tinh_nang` | input | Nhập tên nhóm tính năng (Enter để thêm) |
| `btn_them_nhom` | button | Thêm nhóm tính năng vào danh sách |
| `btn_huy` | button | Đóng dialog, không lưu |
| `btn_luu` | button (submit) | Gọi POST /api/kiemthu/v1/test-projects |

---

## Dialog: Chỉnh sửa dự án (EditTestProjectDialog)

| data-qa | Loại | Chức năng |
|---------|------|----------|
| `i_ten_du_an` | input | Tên dự án — bắt buộc |
| `i_mo_ta` | textarea | Mô tả dự án |
| `i_nhom_tinh_nang` | input | Nhập tên nhóm tính năng (Enter để thêm) |
| `btn_them_nhom` | button | Thêm nhóm tính năng vào danh sách |
| `btn_huy` | button | Đóng dialog, không lưu |
| `btn_luu` | button (submit) | Gọi PUT /api/kiemthu/v1/test-projects/:id |

---

## Dialog: Xác nhận xóa (ConfirmDialog)

> Không có `data-qa` tùy chỉnh. Dùng selector mặc định của ConfirmDialog.

---

## API endpoints liên quan

| Method | URL | Trigger |
|--------|-----|---------|
| GET | /api/kiemthu/v1/test-projects?keyword=&page=&pageSize= | Load / filter danh sách |
| POST | /api/kiemthu/v1/test-projects | Tạo dự án mới |
| PUT | /api/kiemthu/v1/test-projects/:id | Cập nhật dự án |
| DELETE | /api/kiemthu/v1/test-projects/:id | Xóa mềm dự án |
