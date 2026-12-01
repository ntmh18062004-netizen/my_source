---
name: pham-vi-trien-khai
description: 'Phạm vi đợt đồng nhất TaiSanApp ↔ KetoanApp: liệt kê CHÍNH XÁC các feature/trang TaiSanApp thuộc `danh-muc` và `van-hanh` (bao-duong-linh-kien, bao-tri, cap-phat-thu-hoi, bien-ban, sua-chua, sua-chua-linh-kien), `tai-san/danh-sach`, 3 feature cho mượn/cho thuê/đi thuê (`tai-san-cho-muon`, `tai-san-cho-thue`, `tai-san-di-thue`) và 14 báo cáo `tai-san/bao-cao` (bc-04, 09, 10, 12, 16, 17, 19–26) cần làm giống KetoanApp, kèm route/pageId, pages/dialogs hiện có và feature NGOÀI phạm vi. Phạm vi áp dụng cho cả UI, code, logic nghiệp vụ và test (không chỉ UI). Dùng khi: bắt đầu bất kỳ việc đồng nhất UI/kiến trúc/code/logic/test nào, cần biết "trang này có nằm trong phạm vi không", chọn trang để làm tiếp, kiểm tra tiến độ/độ phủ.'
---

# Phạm vi triển khai — Đồng nhất TaiSanApp với KetoanApp

> Mục tiêu đợt này: các feature dưới đây (TaiSanApp) phải **đồng nhất giao diện + kiến trúc**
> với KetoanApp (`src/modules/KetoanApp`). Chỉ làm trong phạm vi bảng ở mục 2 và 3;
> mọi thứ không có trong bảng = **ngoài phạm vi**, không đụng vào (mục 5).
> Luật bất biến của module: đọc `src/modules/TaiSanApp/CLAUDE.md` trước.
>
> **Phạm vi này áp dụng cho TOÀN BỘ, không chỉ UI:** giao diện, kiến trúc, code (hooks, services,
> types, constants, utils), logic nghiệp vụ, test (unit/E2E Playwright), tài liệu và đăng ký
> route/quyền của các feature trong bảng. Trang nằm trong bảng thì mọi thứ thuộc trang đó đều
> trong phạm vi; trang không nằm trong bảng thì không thứ gì của nó trong phạm vi (mục 5).

Gốc code: `src/modules/TaiSanApp/features/`

### 0. Phạm vi theo loại công việc

| Loại việc | Trong phạm vi nghĩa là |
|---|---|
| UI / layout | Làm giống KetoanApp (Ts* thay Dm*), nhãn tiếng Việt không đổi |
| Code (hooks/services/types/constants) | Đúng cấu trúc 6 thư mục, đặt tên `dat-ten`, `apiCall` + `buildApiUrlWithParams`, DTO tách `*.types.api.ts` |
| Logic nghiệp vụ | Rà/sửa validate, tính toán, điều kiện hiển thị, mapping FE↔BE của feature; giữ đúng nghiệp vụ + API TaiSanApi |
| Test | Viết/sửa/chạy test cho feature (Playwright E2E bám `data-qa`, test logic hook/util); sửa test hỏng do đồng nhất |
| Hạ tầng đăng ký | `routeConfig`, `pageIdToPath`, NavMenu, quyền (CLAUDE.md mục 5) |
| Tài liệu / tiến độ | `PROGRESS.md`, traceability matrix, cột "Trạng thái" bên dưới |

Việc đồng nhất không được làm đổi hành vi nghiệp vụ: nếu logic hiện tại khác KetoanApp vì
đặc thù tài sản thì giữ logic TaiSanApp, chỉ đồng nhất khung/pattern. Sửa gì ở code/logic
thì phải có test tương ứng chạy qua trước khi đánh dấu xong.

---

## 1. Quy trình khi nhận 1 trang trong phạm vi

1. Xác định trang ở mục 2/3 → lấy **feature mẫu KetoanApp** (cột "Mẫu KetoanApp").
2. Mở feature mẫu bên KetoanApp, so với feature TaiSanApp: `pages/`, `dialogs/`, `hooks/`,
   `components/`, `constants/`, `types/`, `services/`. Làm giống KetoanApp (CLAUDE.md mục 1).
3. Skill cần load: `ketoanapp-architecture-guide`, `cau-truc-du-an`, `tao-master-page` /
   `tao-ui-master-page` (trang danh sách), `tao-dialog-new` + `tao-ui-dialog` (dialog),
   `hook-conventions`, `page-dialog-conventions`, `dat-ten`, `styling-table` (bảng trong dialog).
   Chọn thêm theo việc: `filter-phan-trang`, `table-combobox-id-only`, `them-nhanh-fk`,
   `validate-input`, `date-input`, `nhap-tu-excel`, `cdn-upload`.
4. Giữ nguyên **nghiệp vụ + nhãn tiếng Việt + API TaiSanApi**; chỉ đồng nhất khung/pattern
   (Ts* thay Dm*, 6 thư mục, 7 thứ bắt buộc ở CLAUDE.md mục 4).
5. Xong: `npm run lint`, `npm run check:taisan`, `npm run check:taisan-types`
   (KHÔNG dùng `npm run type-check`), rồi `checklist-sau-code` / `review-sau-code`.
6. Cập nhật cột "Trạng thái" ở mục 2/3 của file này + `docs/coding-plan/PROGRESS.md`.

---

## 2. Nhóm `danh-muc` — TOÀN BỘ thư mục (12 feature)

Route: `/#/tai-san/tai-san/danh-muc/{...}` (xem lặp `tai-san` ở CLAUDE.md mục 5).

| Feature (thư mục) | pageId | Route con | Page | Dialog hiện có | Mẫu KetoanApp | Trạng thái |
|---|---|---|---|---|---|---|
| `co-cau-to-chuc` | `co-cau-to-chuc` | `danh-muc/co-cau-to-chuc` | CoCauToChucPage | CoCauToChucDialog, QuanLyTaiSanPickerDialog | `danh-muc/don-vi-to-chuc` (dạng cây) | ◐ cây cha–con xong 2026-10-06 |
| `dinh-muc-cap-phat` | `dinh-muc-cap-phat` | `danh-muc/dinh-muc-cap-phat` | DinhMucCapPhatPage | DinhMucCapPhatDialog, ChonNhanhLoaiTaiSanDialog | `danh-muc/*` (master page + dialog) | ☐ |
| ↳ `dinh-muc-cap-phat/vi-tri-cong-viec` | `vi-tri-cong-viec` | `danh-muc/vi-tri-cong-viec` | ViTriCongViecPage | ViTriCongViecViewDialog | `danh-muc/*` | ☐ |
| ↳ `dinh-muc-cap-phat/nhom-vi-tri-su-dung` | — (sub-feature) | — | — | — | — | ☐ |
| `loai-tai-san` | `loai-tai-san` | `danh-muc/loai-tai-san` | LoaiTaiSanPage | LoaiTaiSanDialog, LoaiTaiSanPickerDialog | `danh-muc/loai-tscd` | ☐ (xem skill `man-hinh-loai-tai-san`) |
| `ly-do-cap-phat` | — (chỉ dialog) | — | — | LyDoCapPhatDialog, LyDoCapPhatPickerDialog | `danh-muc/*` (dialog + picker) | ☐ |
| `ly-do-thanh-ly` | — (chỉ dialog) | — | — | LyDoThanhLyDialog, LyDoThanhLyPickerDialog | như trên | ☐ |
| `ly-do-thu-hoi` | — (chỉ dialog) | — | — | LyDoThuHoiDialog, LyDoThuHoiPickerDialog | như trên | ☐ |
| `nha-cung-cap` | `nha-cung-cap` | `danh-muc/nha-cung-cap` | NhaCungCapPage | NhaCungCapDialog, NhaCungCapPickerDialog | `danh-muc/nha-cung-cap` | ☐ |
| ↳ `nha-cung-cap/nhom-nha-cung-cap`, `nha-cung-cap/chuc-danh` | — (sub-feature) | — | — | — | `danh-muc/nhom-kh-ncc` | ☐ |
| `nhom-tai-san` | `nhom-tai-san` | `danh-muc/nhom-tai-san` | NhomTaiSanPage | NhomTaiSanDialog, NhomTaiSanPickerDialog | `danh-muc/*` | ◐ cây cha–con xong 2026-10-06 |
| `template` | `template` | `danh-muc/template` | TemplatePage | TemplateDialog, RenameTemplateDialog | `danh-muc/mau-hoa-don` (tham khảo) | ☐ |
| `thanh-vien` | `thanh-vien` | `danh-muc/thanh-vien` | ThanhVienPage | (không có dialog) | `danh-muc/nhan-vien` | ☐ |
| `vi-tri` | `vi-tri-tai-san` | `danh-muc/vi-tri-tai-san` | ViTriPage | ViTriDialog, ViTriPickerDialog | `danh-muc/*` (dạng cây nếu có) | ◐ cây cha–con xong 2026-10-06 |

Ghi chú:
- `ly-do-*` **không có Page** — chỉ là dialog CRUD + picker dùng làm FK cho trang khác
  (cấp phát/thu hồi/thanh lý). Đồng nhất ở mức dialog + `TableSearchCombobox` + `them-nhanh-fk`.
- Cột "Mẫu KetoanApp" ghi `danh-muc/*` = chọn feature danh mục KetoanApp gần dạng nhất
  (`src/modules/KetoanApp/features/danh-muc/`); quy trình refactor: skill `refactor-ketoan-crud-page`.
- Mẫu chuẩn tổng quát: `KetoanApp/features/nghiep-vu/tai-san/*` (ngoại lệ ghi-tang: CLAUDE.md mục 1).

---

## 3. Nhóm `van-hanh` — CHỈ 6 feature (7 feature còn lại ngoài phạm vi)

Route: `/#/tai-san/tai-san/van-hanh/{...}`.

| Feature (thư mục) | pageId | Route con | Pages | Số dialog | Mẫu KetoanApp | Trạng thái |
|---|---|---|---|---|---|---|
| `bao-tri` | `bao-tri` | `van-hanh/bao-tri` | BaoTriPage | ~27 (BaoTri*, GhiNhanBaoDuong*, HoanThanhBaoDuong*, QuyDinhBaoDuong*, các *PickerDialog, ThietLap*…) | `nghiep-vu/tai-san/*` + `nghiep-vu/*` (master page + dialog full-screen: `tao-dialog-full`) | ☐ |
| `bao-duong-linh-kien` | `bao-duong-linh-kien` | `van-hanh/bao-duong-linh-kien` | BaoDuongLinhKienPage | 9 (GhiNhan*/HoanThanh* [+HangLoat], QuyDinh*, NhacHan*, LinhKienPicker…) | như `bao-tri` | ☐ |
| `sua-chua` | `sua-chua` | `van-hanh/sua-chua` | SuaChuaPage + SuaChuaDetailPage (`sua-chua/:id`, pageId `sua-chua-detail`) | 15 (SuaChua*, BaoHanh, HoanThanh, Huy*, DeNghiThanhLy*, HangMuc*…) | như `bao-tri` | ☐ |
| `sua-chua-linh-kien` | `sua-chua-linh-kien` | `van-hanh/sua-chua-linh-kien` | SuaChuaLinhKienPage | 3 (SuaChuaLinhKien, …HangLoat, HoanThanh…) | như `sua-chua` | ☐ |
| `cap-phat-thu-hoi` | `cap-phat-thu-hoi` | `van-hanh/cap-phat-thu-hoi` | CapPhatThuHoiPage + 3 trang chi tiết: NhanVienDetailPage (`/nhan-vien/:employeeId`), PhongBanDetailPage (`/phong-ban/:departmentId`), ViTriDetailPage (`/vi-tri/:locationId`) | 5 (CapPhatThuHoi, CapPhatThuHoiTaiSan, …TheoNhanVien, CapPhatHangLoat, ThuHoiHangLoat) | `nghiep-vu/*` (xem memory: Cấp phát/Thu hồi hàng loạt đã xong GĐ3) | ☐ |
| `bien-ban` | — (KHÔNG có route/page/dialog riêng) | — | — | — | — | ☐ |

Ghi chú:
- **`bien-ban` không phải trang**: chỉ có `components/ constants/ hooks/ services/ types/`
  (+ `useBienBan.page.tab.ts`) — là **tab/khối "Biên bản"** được nhúng vào Bảo trì, Bảo dưỡng
  linh kiện và Cấp phát/Thu hồi (`BaoTriPage`, `BaoDuongLinhKienPage`, `CapPhatThuHoiPage`,
  `GhiNhanBaoDuongDialog`, `HoanThanhBaoDuongDialog`, `CapPhatThuHoiTaiSanDialog`).
  Đồng nhất ở mức component/hook dùng chung; thiếu `pages/`+`dialogs/` là **đúng thiết kế**,
  đừng tạo thêm trang. Sửa `bien-ban` = kiểm tra cả 3 nơi nhúng không vỡ.
- Trang chi tiết (`*-detail`, `*DetailPage`) vẫn tính trong phạm vi của feature cha, nhưng CLAUDE.md
  mục 3 quy định "master page + dialog, không dùng trang chi tiết riêng" cho feature MỚI — trang
  chi tiết hiện có giữ nguyên, chỉ đồng nhất giao diện; không tạo thêm trang chi tiết mới.
- `ChiTietHangMucDialog` xuất hiện ở cả `bao-tri` và `sua-chua` (cùng tên, khác feature): không
  gộp/đưa vào `shared/` trừ khi đã kiểm tra không phá feature còn lại (CLAUDE.md mục 6).

---

## 3b. Nhóm `tai-san` — CHỈ `danh-sach` (các thư mục còn lại ngoài phạm vi)

Gốc code: `features/tai-san/danh-sach`. Route: `/#/tai-san/tai-san/danh-sach-tai-san`.

| Feature (thư mục) | pageId | Route con | Pages | Dialog hiện có | Mẫu KetoanApp | Trạng thái |
|---|---|---|---|---|---|---|
| `danh-sach` | `danh-sach-tai-san` | `tai-san/danh-sach-tai-san` | TaiSanPage + TaiSanDetailPage (`/:id`, pageId `tai-san-detail`) | 11 (TaiSanDialog, TaiSanFormBody, TaiSanBulkAddDialog, TaiSanBulkAddByCodeDialog, TaiSanImportFromBaseDialog, TaiSanDanhDauHong*, TaiSanQRDialog, TaiSanTraLaiThueDialog) | `nghiep-vu/tai-san/*` (master page + dialog; ngoại lệ ghi-tang: CLAUDE.md mục 1) | ☐ |

Ghi chú:
- "Ghi tăng tài sản" của TaiSanApp chính là `TaiSanDialog` (thêm đơn) + `TaiSanBulkAddDialog` (hàng loạt) — KHÔNG port 1:1 `ghi-tang` của KetoanApp (ADR-TS004).
- `TaiSanDetailPage` là trang chi tiết hiện có: giữ nguyên, chỉ đồng nhất giao diện.
- Các thư mục anh em trong `features/tai-san/` (cho-muon, dieu-chuyen, kiem-ke, linh-kien, mat-huy-thanh-ly, tai-san, tong-quan, van-hanh, vat-tu) vẫn NGOÀI phạm vi. Riêng `bao-cao` chỉ nằm trong phạm vi ở **14 báo cáo** của mục 3c; 3 thư mục `tai-san-cho-muon`, `tai-san-cho-thue`, `tai-san-di-thue` nằm trong phạm vi ở mục 3e.

---

## 3c. Nhóm `tai-san/bao-cao` — CHỈ 14 báo cáo (các báo cáo còn lại ngoài phạm vi)

Gốc code: `features/tai-san/bao-cao`. Gồm 3 feature: `tong-hop` (trang danh sách báo cáo `BaoCaoPage`),
`bao-cao-chi-tiet` (trang xem 1 báo cáo `BaoCaoChiTietPage`), `bao-cao-chi-tiet-vat-tu` (ngoài phạm vi).
Route: danh sách `/#/tai-san/tai-san/dashboard/bao-cao` (pageId `bao-cao`); xem báo cáo
`dashboard/bao-cao/:id` (pageId `bao-cao-detail`) — **mọi báo cáo dùng chung 1 trang chi tiết**,
mỗi báo cáo chỉ khác ở mẫu cấu hình (`MAU_*`) trong `bao-cao-chi-tiet/constants/BaoCaoChiTiet.constants.ts`
(đăng ký theo id ở map cuối file: `'bc-xx': MAU_...`). Tên báo cáo + nhóm khai báo ở `MOCK_BAO_CAO` /
`DANH_MUC_BAO_CAO` trong `tong-hop/constants/baoCao.constants.ts`.

| id | Báo cáo (nhãn hiển thị, KHÔNG đổi) | Nhóm (cột "Loại") | Mẫu cấu hình |
|---|---|---|---|
| `bc-04` | Báo cáo chi tiết chi phí sửa chữa | Sửa chữa - Bảo dưỡng tài sản | `MAU_CHI_TIET_CHI_PHI_SUA_CHUA` |
| `bc-25` | Tổng hợp chi phí bảo dưỡng | Sửa chữa - Bảo dưỡng tài sản | `MAU_TONG_HOP_CHI_PHI_BAO_DUONG` |
| `bc-26` | Tổng hợp chi phí sửa chữa | Sửa chữa - Bảo dưỡng tài sản | `MAU_TONG_HOP_CHI_PHI_SUA_CHUA` |
| `bc-09` | Báo cáo tài sản cho mượn | Cho thuê - mượn tài sản | `MAU_TAI_SAN_CHO_MUON` |
| `bc-10` | Báo cáo tài sản cho thuê | Cho thuê - mượn tài sản | `MAU_TAI_SAN_CHO_THUE` |
| `bc-19` | Thống kê tài sản biến động trong kỳ | Biến động tài sản | `MAU_THONG_KE_TAI_SAN_BIEN_DONG` |
| `bc-24` | Tổng hợp biến động tài sản | Biến động tài sản | `MAU_TONG_HOP_BIEN_DONG_TAI_SAN` |
| `bc-16` | Báo cáo tổng hợp tài sản | Tình trạng tài sản | `MAU_TONG_HOP_TAI_SAN` |
| `bc-17` | Báo cáo tổng hợp tình trạng tài sản | Tình trạng tài sản | `MAU_TONG_HOP_TINH_TRANG_TAI_SAN` |
| `bc-20` | Thống kê tài sản theo đơn vị quản lý | Tình trạng tài sản | `MAU_THONG_KE_TAI_SAN_THEO_DON_VI` |
| `bc-21` | Thống kê tài sản theo đơn vị sử dụng | Tình trạng tài sản | `MAU_THONG_KE_TAI_SAN_THEO_DON_VI_SU_DUNG` |
| `bc-22` | Thống kê tài sản theo phân nhóm | Tình trạng tài sản | `MAU_THONG_KE_TAI_SAN_THEO_PHAN_NHOM` |
| `bc-23` | Thống kê tài sản theo vị trí tài sản | Tình trạng tài sản | `MAU_THONG_KE_TAI_SAN_THEO_VI_TRI` |
| `bc-12` | Báo cáo thống kê tài sản | Tình trạng tài sản | `MAU_THONG_KE_TAI_SAN` |

Trạng thái từng báo cáo: ☐ (cập nhật cột này khi làm xong; ghi chú nếu đang nối BE/mock).

Ghi chú:
- Trong phạm vi = các `MAU_*` ở bảng + phần trang dùng chung bắt buộc phải sửa để chúng chạy
  (`BaoCaoChiTietPage`, hooks/services/utils của `bao-cao-chi-tiet`, `BaoCaoPage` ở `tong-hop`). Sửa phần
  dùng chung phải kiểm tra không vỡ các báo cáo khác (CLAUDE.md mục 6).
- Báo cáo có số liệu liên quan nhau phải khớp: tổng bc-20/21/22/23 khớp bc-12/bc-16 (xem comment ở `MAU_THONG_KE_TAI_SAN_THEO_VI_TRI`).
- bc-19 (đã fullstack, memory `project_bc19_thong_ke_bien_dong`), bc-04, bc-17: đang có việc dở với BE — xem memory trước khi đụng.
- bc-09/bc-10 (loại `cho-thue-muon`): số liệu phải khớp dữ liệu 2 trang `tai-san-cho-muon` / `tai-san-cho-thue` ở mục 3e; dữ liệu đăng ký ở `BaoCaoDuLieu.registry.ts` (`taiTaiSanChoMuon`, `taiTaiSanChoThue`).
- Báo cáo ngoài bảng (bc-01..03, 05..08, 11, 13..15, 18, 27..30 và nhóm Kiểm kê / Vật tư / Đi thuê) vẫn NGOÀI phạm vi.
- Các trang `features/bao-cao/*` (BaoCaoTaiSanPage, khấu hao, bảo hiểm, KPI, cấp phát) là feature khác, NGOÀI phạm vi.

---

## 3e. Nhóm `tai-san` — Cho mượn / Cho thuê / Đi thuê (thêm 2026-10-21 theo yêu cầu user)

> Đây là 3 thư mục `tai-san-*`, KHÁC thư mục `features/tai-san/cho-muon` và route `van-hanh/cho-muon` (vẫn NGOÀI phạm vi).

Gốc code: `features/tai-san/{thư mục}`. Route: `/#/tai-san/tai-san/{pageId}` (path khai báo `tai-san/{pageId}` trong `routeConfig`).

| Feature (thư mục) | pageId | Route con | Page | Dialog hiện có | Mẫu KetoanApp | Trạng thái |
|---|---|---|---|---|---|---|
| `tai-san-cho-muon` | `tai-san-cho-muon` | `tai-san/tai-san-cho-muon` | TaiSanChoMuonPage | TaiSanChoMuonDialog, TaiSanChoMuonThuHoiDialog, TaiSanChoMuonBienBanDialogs, TaiSanChoMuonInVanBanDialog, TaiSanChoMuonPhongBanPickerDialog | `nghiep-vu/tai-san/*` (master page + dialog) | ☐ |
| `tai-san-cho-thue` | `tai-san-cho-thue` | `tai-san/tai-san-cho-thue` | TaiSanChoThuePage | TaiSanChoThueDialog, TaiSanChoThueThuHoiDialog, TaiSanChoThueBienBanDialogs, TaiSanChoThueInVanBanDialog, TaiSanChoThueKhachHangPickerDialog | như trên | ☐ |
| `tai-san-di-thue` | `tai-san-di-thue` | `tai-san/tai-san-di-thue` | TaiSanDiThuePage | TaiSanDiThueNhacHanDialog, TaiSanDiThueTraLaiDialog | như trên | ☐ |

Ghi chú:
- `tai-san-di-thue` chưa có `components/` (thiếu 1 trong 6 thư mục) — bổ sung khi đồng nhất nếu cần.
- Báo cáo đi kèm: bc-09 (cho mượn), bc-10 (cho thuê) ở mục 3c. `TaiSanTraLaiThueDialog` nằm ở `danh-sach` (mục 3b), không thuộc nhóm này.
- Sửa `tai-san-cho-muon`/`tai-san-cho-thue` thì kiểm tra bc-09/bc-10 vẫn khớp số liệu.

---

## 3d. Nhóm `tai-san/van-hanh/viec-can-lam` — 5 tab đã đồng nhất (thêm 2026-10-16 theo yêu cầu user)

> Thư mục CÓ route là `features/tai-san/van-hanh/viec-can-lam`. Bản cũ `features/tai-san/viec-can-lam` KHÔNG gắn route, không sửa.
> Mỗi tab có doc riêng `docs/Nang-cap/nc-viec-can-lam-tab-{bao-hong|bao-mat|de-nghi-cap-phat|de-nghi-thu-hoi|de-nghi-sua-chua}-...-2026-10-16.md`; khung bảng/Drawer/bulk bar dùng chung, cấu hình theo tab.

Gốc code: `features/tai-san/van-hanh/viec-can-lam`. Route: `/#/tai-san/van-hanh/viec-can-lam` (pageId `viec-can-lam`).

| Tab | Pages / component | Mẫu | Trạng thái |
|---|---|---|---|
| Đề nghị cấp phát | `ViecCanLamCapPhatTab` + `comViecCanLam.capPhat.*` | `tai-san/danh-sach` (bảng, hover action, bulk bar) + tab Đề nghị thu hồi | ◐ code + test util xong 16/10, dữ liệu MOCK; tài liệu `docs/Nang-cap/nc-viec-can-lam-tab-de-nghi-cap-phat-2026-10-16.md`; chờ e2e + UI + sync mapping + commit |
| Báo mất | `ViecCanLamBaoMatTab` + `comViecCanLam.baoMat.*` + `dialogs/ViecCanLamBaoMatThemMoiDialog` | `tai-san/danh-sach` (bảng, hover action, bulk bar, dialog Đánh dấu mất) + tab Báo hỏng (dialog Thêm mới, Từ chối hàng loạt) | ✔ FE + BE xong 17/10, BE thật e2e 7/7; tài liệu `docs/Nang-cap/nc-viec-can-lam-tab-bao-mat-them-moi-2026-10-17.md`; chờ sync mapping quyền `btn-add-bao-mat` + commit |

Ghi chú: phạm vi gồm cả 5 tab (Báo hỏng, Báo mất, Đề nghị cấp phát, Đề nghị thu hồi, Đề nghị sửa chữa) theo yêu cầu trực tiếp của user; mỗi tab chỉ đổi hành vi theo doc của tab đó, tab khác giữ nguyên khi chưa tới lượt.

---

## 4. Checklist đồng nhất cho MỖI trang (đánh dấu khi xong)

- [ ] Đủ 6 thư mục (`constants types services hooks components dialogs pages`), `pages/*Page.tsx` có `export { PAGE_ID, PAGE_FEATURES }`
- [ ] Header/toolbar/bảng/phân trang dùng `TsPageHeader`, `TsSearchToolbar`, `TsTable`, `TsTablePagination`, `TsRowActions`
- [ ] Đủ 7 thứ bắt buộc: `useTableSettings`, `useServerColumnFilter`, `useBulkSelection`+`BulkActionBar`, `use{X}SelectAll`, `useExcelExport`, `useEnterAsTab`+`useListShortcuts`, `data-qa`
- [ ] Dialog: header/body/footer chuẩn, `maxWidth`, nút X, validate onBlur, reset state khi mở lại
- [ ] FK combobox chỉ gửi ID (`table-combobox-id-only`); nút "+" tạo nhanh (`them-nhanh-fk`)
- [ ] Bảng trong dialog theo `styling-table`; ngày theo `date-input`
- [ ] Import đúng alias `@/modules/TaiSanApp/...`, không `../../`, không import chéo module
- [ ] `PAGE_ID` ↔ `routeConfig` ↔ `pageIdToPath` ↔ `NavMenuTaiSanApp` ↔ `PermissionMapping.TaiSan` khớp
- [ ] `lint` + `check:taisan` + `check:taisan-types` sạch; nhãn tiếng Việt/UI hiển thị không đổi
- [ ] Logic nghiệp vụ (validate, tính toán, điều kiện hiển thị, mapping FE↔BE) đã rà, không đổi hành vi ngoài ý muốn
- [ ] Test của trang đã viết/cập nhật và chạy qua (E2E bám `data-qa`; test hook/util nếu có logic)

---

## 5. NGOÀI phạm vi (không đụng trong đợt này)

- `features/van-hanh/`: `kiem-ke` (KiemKePage/DetailPage/ExecutePage), và các route
  `dieu-chuyen`, `cho-muon`, `thanh-ly`, `ke-hoach-mua-sam`, `thanh-toan`, `bao-hiem`, `bao-cao-cap-phat`.
- `features/tai-san/` (TRỪ `danh-sach` ở mục 3b, 14 báo cáo ở mục 3c và 3 feature `tai-san-cho-muon`/`tai-san-cho-thue`/`tai-san-di-thue` ở mục 3e), `features/mua-sam/`, `features/phe-duyet/`, `features/bao-cao/`,
  feature đang dùng (CLAUDE.md mục 6). Không sửa `KetoanApp` (chỉ đọc làm mẫu).
- File tự sinh `PermissionMapping.TaiSan.ts`: không sửa tay (chạy `export-menu.cjs --sync-mapping`).

Nếu yêu cầu của user chạm 1 trang không có trong mục 2/3 → hỏi lại user trước khi làm.

---

## 6. Cập nhật file này

Khi thêm/xóa feature trong 2 nhóm trên hoặc đổi route: sửa bảng mục 2/3 cho khớp
`routes/routeConfig.tsx` (nguồn sự thật). Kiểm nhanh:
```powershell
Get-ChildItem src/modules/TaiSanApp/features/danh-muc, src/modules/TaiSanApp/features/van-hanh -Directory
```
