---
name: man-hinh-loai-tai-san
description: 'Đặc tả + bản đồ skill cho màn "Loại tài sản" (TaiSanApp, danh-muc/loai-tai-san) — bảng danh sách, dialog Thêm mới/Sửa, sub-feature "Nhóm tài sản" (picker + quick add). Dùng khi: sửa/thêm field, sửa layout/logic dialog, sửa bảng/filter/Excel import, đổi rule hiển thị điều kiện (Bảo hành), đụng tới TableSearchCombobox/TsRecordPickerDialog/TsImageUpload trong màn này. KHÔNG thay thế các skill quy ước gốc — chỉ trỏ tới đúng skill + ghi lại quyết định/rule riêng của màn hình.'
---

# Màn "Loại tài sản" — Đặc Tả + Bản Đồ Skill

> Phạm vi: `src/modules/TaiSanApp/features/danh-muc/loai-tai-san/` (bảng + dialog) và
> `.../loai-tai-san/nhom-tai-san/` (sub-feature FK "Nhóm tài sản": picker + quick add).
> File này KHÔNG lặp lại nội dung các skill quy ước — chỉ trỏ đúng skill cần đọc (mục 1)
> và ghi các quyết định/business rule ĐẶC THÙ của riêng màn này (mục 2-5), thứ không nằm
> sẵn ở bất kỳ skill chung nào.

---

## 1. Bản đồ skill cần đọc theo từng việc

| Việc cần làm | Skill cần đọc |
|---|---|
| Hiểu cấu trúc thư mục chung TaiSanApp | `cau-truc-du-an` + `src/modules/TaiSanApp/CLAUDE.md` (đọc trước tiên, luôn luôn) |
| Sửa bảng danh sách (cột, filter, phân trang, bulk action) | `tao-master-page`, `tao-ui-master-page`, `filter-phan-trang` |
| Sửa dialog "Thêm mới/Sửa loại tài sản" hoặc "Thêm mới nhóm tài sản" | `tao-dialog-new`, `tao-ui-dialog`, `page-dialog-conventions` |
| Sửa hook state (`use*.dlg.form.ts`, `use*.page.fetchData.ts`) | `hook-conventions`, `quy-tac-code`, `ts-tsx-conventions` |
| Sửa field "Nhóm tài sản" (TableSearchCombobox + nút "..." + picker) | `table-combobox-id-only` (BẮT BUỘC — chỉ lưu/gửi `assetGroupId`, không gửi tên) + `them-nhanh-fk` |
| Sửa ảnh đại diện (`TsImageUpload`) | `cdn-upload` |
| Sửa validate field bắt buộc | `validate-input` |
| Đặt tên file/biến mới | `dat-ten` |
| Nhập/Xuất Excel | `nhap-tu-excel` |
| Sau khi sửa xong, trước khi báo Done | `checklist-sau-code` / `review-sau-code` |

Nếu 1 thay đổi chạm nhiều nhóm trên (vd: thêm field mới vào dialog → đụng cả hook + dialog +
validate + đặt tên), đọc **đủ tất cả** skill liên quan, không đọc 1 cái rồi bỏ qua các cái còn lại.

---

## 2. Cấu trúc file hiện có (đã build — copy đúng pattern, không tự sáng tạo lại)

```
features/danh-muc/loai-tai-san/
├── types/LoaiTaiSan.types.ts          LoaiTaiSanListItem, Create/UpdatePayload, FilterState
├── constants/LoaiTaiSan.constants.ts  cột bảng, STATUS_LABEL, MANAGEMENT_METHOD_LABEL
├── services/LoaiTaiSanApiService.ts   MOCK DATA (xem mục 4) — getList/create/update/delete
├── hooks/
│   ├── useLoaiTaiSan.page.fetchData.ts   state danh sách + filter + phân trang
│   └── useLoaiTaiSan.dlg.form.ts         state dialog Thêm mới/Sửa
├── dialogs/LoaiTaiSanDialog.tsx        dialog chính — xem mục 3 cho layout/field
├── pages/LoaiTaiSanPage.tsx            master page (export PAGE_ID, PAGE_FEATURES)
└── nhom-tai-san/                       sub-feature FK "Nhóm tài sản" — CHƯA có route/trang riêng
    ├── types/NhomTaiSan.types.ts       NhomTaiSanItem { id, code, name, parentId? }
    ├── services/NhomTaiSanApiService.ts  MOCK DATA riêng, seed 4 nhóm (ĐDVP/MM/PTVT/TBVP)
    ├── hooks/useNhomTaiSan.dlg.form.ts
    └── dialogs/
        ├── NhomTaiSanFormDialog.tsx    "Thêm mới/Sửa nhóm tài sản" (Tên*, Mã*, Thuộc nhóm)
        └── NhomTaiSanPickerDialog.tsx  danh sách đầy đủ (nút "..." mở) + Sửa/Xóa hover-only
```

Component dùng chung liên quan (không sửa trừ khi lỗi thật sự, sửa thì phải kiểm tra không phá
các nơi khác đang dùng):
- `TaiSanApp/shared/components/common/TableSearchCombobox.tsx` — combobox dạng bảng, nút
  `showQuickAdd`("+")/`showExpandButton`("…")
- `TaiSanApp/components/TsRecordPickerDialog.tsx` — dialog picker danh sách đầy đủ (đã thêm class
  `group` trên `TsTableRow` để hỗ trợ action hover-only, xem mục 5)
- `TaiSanApp/components/TsImageUpload.tsx` — upload ảnh qua `MediaApiService.upload(file,
  'baseindex')` (lưu ý: `'taisan'` CHƯA có trong `MediaPortalAppType`, đang dùng tạm `'baseindex'`)
- `TaiSanApp/shared/components/common/ConfirmDialog.tsx` — xác nhận xóa

---

## 3. Layout dialog "Thêm mới/Sửa loại tài sản" (đã chốt — đối chiếu ảnh MISA)

```
┌─────────────────────────────────────────────┐
│ Thêm mới loại tài sản                    [X] │
├─────────────────────────────────────────────┤
│ Tên loại tài sản *      [___________]  ┌───┐ │
│ Mã loại tài sản *       [___________]  │IMG│ │  ← TsImageUpload, upload thật
│                                         └───┘ │
│ Nhóm tài sản *  [combobox bảng...........…]  │  ← TableSearchCombobox + nút "…"
│                                                │
│ Cách quản lý  ( ) Quản lý theo mã             │
│               ( ) Quản lý theo số lượng       │
│ [Bảo hành — CHỈ hiện khi "Quản lý theo        │
│  số lượng"]  ( ) Được bảo hành ( ) Không      │
│                                                │
│ Mô tả          [textarea]                     │
├─────────────────────────────────────────────┤
│           [Hủy]              [Lưu]            │
└─────────────────────────────────────────────┘
```

Rule bắt buộc:
- **KHÔNG có field Trạng thái trong dialog** (theo yêu cầu chủ dự án) — tạo mới luôn mặc định
  `status: 1` (Hoạt động); sửa thì giữ nguyên status hiện tại của bản ghi, dialog không cho đổi.
  Trạng thái vẫn còn ở bảng danh sách + filter toolbar (`LoaiTaiSanPage.tsx`) — KHÔNG xóa ở đó.
- **Mã loại tài sản bắt buộc**, không còn auto-gen-nếu-để-trống (đã bỏ tooltip "để trống để tự
  sinh mã"). Disabled khi ở mode sửa (không cho đổi mã sau khi tạo).
- **Nhóm tài sản**: field FK thật, KHÔNG còn là `<Select>` tĩnh từ mảng string. Chọn qua
  `TableSearchCombobox` (bảng 2 cột Mã/Tên) hoặc bấm nút "…" mở `NhomTaiSanPickerDialog`. Theo
  `table-combobox-id-only`: `onChange`/`onSelect` chỉ set `assetGroupId` (FK thật) + cache
  `assetGroup` (tên, chỉ để hiển thị cột/filter/Excel — xem mục 4).
- **Bảo hành**: chỉ render (và chỉ có ý nghĩa) khi `managementMethod === 'quantity'`. Khi
  submit, nếu không phải `'quantity'` thì gửi `warranty: undefined` (xem
  `useLoaiTaiSan.dlg.form.ts` → `handleSubmit`).

---

## 4. Data model & trạng thái Mock/BE — ĐỌC KỸ TRƯỚC KHI SỬA FIELD

Toàn bộ `LoaiTaiSanApiService` và `NhomTaiSanApiService` dùng **MOCK DATA** (quyết định chủ dự
án — BE `/api/base/v1/office-asset-types` chưa hỗ trợ đủ field, chưa có API "Nhóm tài sản").
KHÔNG tự ý đổi sang gọi API thật khi chưa được xác nhận lại.

`LoaiTaiSanListItem` — 2 field cho FK Nhóm tài sản (pattern giống `baseAssetTypeId`/
`baseAssetTypeName` ở `TaiSanFormBody.tsx`, giữ để KHÔNG phải sửa bảng/filter/Excel import khi
đổi cấu trúc FK):
- `assetGroupId: string` — FK thật, dùng để chọn lại đúng dòng trong combobox/picker
- `assetGroup: string` — tên cache tại thời điểm chọn, dùng cho cột bảng + `COLUMN_FILTER_DEFS`
  + `EXCEL_IMPORT_FIELDS` trong `LoaiTaiSanPage.tsx` — **sửa field này thì phải đồng bộ cả 2 nơi
  gọi nó trong cùng 1 lượt**, không sửa lệch.

`MOCK_ASSET_GROUPS` (export từ `LoaiTaiSanApiService.ts`) = snapshot tên các nhóm tại thời điểm
module load, lấy từ `NHOM_TAI_SAN_SEED_NAMES` (export từ `NhomTaiSanApiService.ts`). Nhóm tạo
mới sau đó qua dialog KHÔNG tự xuất hiện trong filter dropdown/Excel option tĩnh này (hạn chế đã
biết, chấp nhận được cho mock — không cố sửa trừ khi được yêu cầu).

Field ảnh: `imageUrl` + `imageFileId` (cả 2 đều optional, lưu cùng lúc theo `cdn-upload`).

---

## 5. Quyết định UI đã chốt (tránh hỏi lại / tự suy đoán khác)

- Icon Sửa/Xóa trong `NhomTaiSanPickerDialog` chỉ hiện khi **hover vào dòng** (`opacity-0
  group-hover:opacity-100`), không phải cột luôn hiển thị — khớp convention "ghost action
  column" đang dùng ở `LoaiTaiSanPage.tsx`. `TsRecordPickerDialog.tsx` (shared) đã được thêm
  class `group` lên `TsTableRow` để hỗ trợ việc này ở MỌI nơi dùng component đó.
- Trong `NhomTaiSanFormDialog.tsx` (dialog con "Thêm mới nhóm tài sản"), field "Thuộc nhóm" VẪN
  hiển thị nút "…" (đồng bộ UI với mọi combobox khác) nhưng **không truyền `onExpand`** → bấm vào
  không làm gì (tránh mở picker lồng bên trong chính picker).
- Cột "Thuộc nhóm" trong `NhomTaiSanPickerDialog` hiển thị mã của **chính nó** nếu là nhóm gốc
  (không có `parentId`) — khớp cách MISA hiển thị root category, không phải bug.

---

## 6. Trước khi báo Done

1. `npx tsc --noEmit -p tsconfig.app.json` sạch cho mọi file đã sửa (KHÔNG dùng `npm run
   type-check` — lệnh rỗng, xem `TaiSanApp/CLAUDE.md` mục 2).
2. `npx eslint <file đã sửa>` — bỏ qua noise `prettier/prettier` đã tồn tại toàn repo từ trước
   (không phải lỗi do bạn gây ra), nhưng PHẢI sạch các rule khác (unused-vars, react-hooks...).
3. Nếu sửa field ảnh hưởng `assetGroup`/`assetGroupId`: kiểm tra cả 3 chỗ dùng
   `MOCK_ASSET_GROUPS`/`COLUMN_FILTER_DEFS`/`EXCEL_IMPORT_FIELDS` trong `LoaiTaiSanPage.tsx` còn
   khớp nhau.
4. Test bằng Playwright thật nếu có thể (mở dialog → chọn Nhóm tài sản → bấm "…" → Thêm mới →
   Chọn → Lưu) — nếu không có tool trình duyệt trong phiên, nói rõ với user thay vì báo "đã test".
