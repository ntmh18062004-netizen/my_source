---
name: tao-trang-danh-muc
description: Tạo TOÀN BỘ 1 trang "danh mục" (category/master data) mới hoàn toàn trong KetoanApp — Master Page (danh sách) + Dialog/Drawer (form thêm/sửa) + Types + ApiService + Hooks + đăng ký Route/NavMenu/Permission. Dùng khi user yêu cầu "tạo trang danh mục X", "thêm danh mục mới", hoặc mô tả 1 danh mục qua danh sách field/hình ảnh mockup. Input: mô tả field cần có trong bảng/dialog (text hoặc ảnh). Bắt buộc resize cột + phím tắt + validate theo đúng pattern hiện có của hệ thống (tham khảo DonViTinhPage, NhanVienPage, KhachHangPage).
---

# Tạo Trang Danh Mục Mới — KetoanApp (Master Page + Dialog/Drawer)

> Skill này **gộp và chuẩn hóa** kiến thức từ nhiều skill nhỏ trong `.github/skills/` thành 1 quy trình duy nhất, đã đối chiếu với code THẬT đang chạy (không chỉ theo mô tả trong các skill cũ — một số skill cũ đã lỗi thời so với thực tế, xem ghi chú "⚠️ Lệch so với skill cũ" rải rác bên dưới).
>
> **3 file tham khảo mẫu bắt buộc đọc trước khi code** (đã verify là code thật, đúng chuẩn hiện tại):
> | Độ phức tạp | Feature | Page | Dialog | Hook form | Service |
> |---|---|---|---|---|---|
> | Đơn giản (2-3 field, không FK) | Đơn vị tính | `features/danh-muc/don-vi-tinh/pages/DonViTinhPage.tsx` | `dialogs/DVTFormDialog.tsx` | `hooks/useDVT.dlg.form.ts` | `services/DVTApiService.ts` |
> | Trung bình (nhiều field, FK combobox, tabs, thêm nhanh FK) | Nhân viên | `features/danh-muc/nhan-vien/pages/NhanVienPage.tsx` | `dialogs/NVFormDialog.tsx` | `hooks/useNV.dlg.form.ts` | `services/NVApiService.ts` |
> | Phức tạp (rất nhiều field, ẩn/hiện theo loại, Drawer) | Hàng hóa | `features/danh-muc/hang-hoa/pages/HangHoaPage.tsx` | `dialogs/HHDrawer.tsx` | `hooks/useHH.dlg.form.ts` | `services/HHApiService.ts` |
> | Có bộ lọc nâng cao + Excel Import | Khách hàng | `features/danh-muc/khach-hang/pages/KhachHangPage.tsx` | `dialogs/KHFormDialog.tsx` | `hooks/useKH.dlg.form.ts` | `services/KHApiService.ts` |

---

## 0. Quy tắc nền — đọc BE thật, không suy diễn

Trước khi định nghĩa field nào cho bảng/dialog, áp dụng đúng quy tắc gốc trong `CLAUDE.md`:

- **KHÔNG được giả định** cấu trúc field/DTO backend từ tên gọi, từ UI cũ, hay từ danh mục "giống giống". Phải đọc trực tiếp Document (Mongo) + Request/Response DTO tại `../Sasuco/sasuco-accounting/KetoanApi/` (hoặc portal BE tương ứng).
- Nếu 1 field trông giống module khác (VD: dòng Nợ/Có, TK thuế...) → kiểm tra xem BE có **tái dùng embedded class chung** không (VD `GLVoucherDetail`) trước khi tự định nghĩa field mới ở FE.
- Nếu **chưa có API/DTO cho danh mục mới** → phải tạo yêu cầu BE trước (xem `.github/skills/implement-api/SKILL.md`), KHÔNG tự chế field.

## 1. Input nhận từ user

Chấp nhận 1 trong 2 dạng, có thể kết hợp:

1. **Mô tả field bằng text**: tên danh mục + danh sách field (tên field, kiểu dữ liệu, bắt buộc/optional, có phải FK tới danh mục khác không, có cần tab riêng không).
2. **Hình ảnh mockup**: ảnh chụp màn hình bảng/form tương tự (Excel, hệ thống cũ, thiết kế Figma...) — đọc ảnh, tự suy ra danh sách field + kiểu dữ liệu, rồi **xác nhận lại với user** trước khi code nếu có field mơ hồ (đặc biệt: field nào là FK cần chọn từ danh mục khác, field nào chỉ là text tự do).

Nếu thiếu 1 trong các thông tin sau, **hỏi lại user** thay vì tự đoán:
- Danh mục này có API BE chưa? Nếu có, đường dẫn endpoint là gì (để đọc DTO thật theo mục 0)?
- Danh mục có phân cấp cha-con (cây) không, hay là bảng phẳng?
- Có field nào cần chọn nhanh/tạo nhanh 1 bản ghi ở danh mục khác ngay trong form không (FK quick-add)?
- Form phức tạp tới mức nào (xem bảng quyết định Dialog/Drawer ở mục 3.3)?

## 2. Skill liên quan — load thêm khi cần (không load hết ngay từ đầu)

Skill này đã tổng hợp đủ để làm 1 danh mục **thông thường**. Chỉ mở thêm skill dưới đây khi rơi vào đúng tình huống:

| Tình huống | Skill cần đọc thêm |
|---|---|
| Chưa có API BE cho danh mục này | `.github/skills/implement-api/SKILL.md`, `.github/skills/tao-apiservice/SKILL.md` |
| Danh mục dạng cây (cha-con, VD Tài khoản, Đơn vị tổ chức) | `.github/skills/tao-cay/SKILL.md` + Section 6 của `.github/skills/tao-master-page/SKILL.md` |
| Cần bộ lọc nâng cao (>=2 tiêu chí lọc rời rạc ngoài search) | `.github/skills/tao-bo-loc/SKILL.md` |
| Cần Nhập/Xuất Excel | `.github/skills/nhap-excel-danh-muc/SKILL.md`, `.github/skills/xuat-excel/SKILL.md` |
| Field kiểu bảng con lồng trong dialog (VD danh sách TK ngân hàng, địa chỉ giao hàng) | `.github/skills/tao-table-settings-form/SKILL.md`, `.github/skills/form-table-logic/SKILL.md` |
| Cần phân trang tùy biến sâu hơn mặc định | `.github/skills/filter-phan-trang/SKILL.md` |
| Đăng ký quyền/menu phức tạp, nhiều portal | `.github/skills/phan-quyen-portal/SKILL.md`, `.github/skills/export-menu-page-permission/SKILL.md` |
| Sau khi code xong, muốn tự kiểm tra lại | `.github/skills/checklist-sau-code/SKILL.md`, script `node .github/skills/tao-ui-master-page/check-master-page.cjs <path>` |

> ⚠️ **Lệch so với skill cũ:** `.github/skills/update-action/SKILL.md` mô tả pattern row-action mặc định là Button thủ công + `DropdownMenu` tự viết tay. Thực tế **~50 trang danh mục hiện tại** (Đơn vị tính, Khách hàng, Nhân viên, Tài khoản, Hàng hóa...) đều dùng `useDanhMucRowActions` + `<DmRowActionsMenu>` (component dùng chung, xem mục 6.5). Skill này **ưu tiên theo code thật** — dùng `useDanhMucRowActions`/`DmRowActionsMenu`, KHÔNG viết `DropdownMenu` thủ công trừ khi user yêu cầu rõ.

---

## 3. Quyết định kiến trúc trước khi code

### 3.1 Bảng phẳng hay bảng cây?

Dùng **bảng cây** (`SquarePlus`/`SquareMinus`, `parentId`/`children[]`, không phân trang) khi dữ liệu có quan hệ cha-con thật sự (Tài khoản, Đơn vị tổ chức, Nhóm KH/NCC, Khoản mục chi phí, Nhóm hàng hóa...). Ngược lại dùng **bảng phẳng + phân trang** (mặc định). Chi tiết → `tao-master-page/SKILL.md` Section 6.

### 3.2 Cột cố định (Pattern A) hay cột cấu hình được (Pattern B)?

| | Pattern A — `FIXED_COLS` | Pattern B — `ALL_COLUMNS` + `useTableSettings` |
|---|---|---|
| Khi nào | Danh mục ít field hiển thị trong bảng, không cần ẩn/hiện cột (VD Đơn vị tính: chỉ 2-3 cột) | Nhiều field có thể muốn hiển thị trong bảng, user cần bật/tắt cột (VD Khách hàng, Nhân viên, Hàng hóa) |
| Khai báo | Mảng `ColumnSetting[]` const ngay trong page | Thêm `{FEATURE}_ALL_COLUMNS` vào `src/modules/KetoanApp/shared/constants/table-settings.const.ts` (hoặc `.../danh-muc.const.ts`) |
| Hook | Không cần `useTableSettings`, truyền thẳng mảng cột vào `useTableLayout`/`useColumnResize` | `useTableSettings({ tableId, allColumns, defaultVisibleCount: 5 })` → dùng `visibleColumns` |
| Panel cài đặt cột | Không có | Có nút "Thiết lập bảng" mở `<TableSettingsPanel>` |

Không có ngưỡng số cột cứng — quyết định dựa trên: **DTO có bao nhiêu field có thể hữu ích hiển thị trong bảng liệt kê?** Nếu ≤4 field và không có nhu cầu mở rộng sau này → Pattern A. Nếu không chắc, hỏi user.

### 3.3 Dialog (giữa màn hình) hay Drawer (trượt từ phải)?

**Mặc định dùng Dialog.** Chỉ chuyển sang Drawer khi rơi vào 1 trong các trường hợp sau (tham khảo `HHDrawer.tsx` — danh mục Hàng hóa):

- Form có **rất nhiều field** (>25-30 field) hoặc nhiều section dài cần cuộn dọc thoải mái hơn khung Dialog `max-h-[85vh]`.
- Form có **field ẩn/hiện động** theo 1 lựa chọn đầu form (VD chọn "loại hàng hóa" → hiện/ẩn hẳn nhiều section) — Drawer cho không gian dọc rộng hơn để việc này mượt.
- User yêu cầu rõ dùng Drawer.

Nếu không chắc, **hỏi user** — đừng tự quyết khi ranh giới không rõ ràng.

| | Dialog | Drawer |
|---|---|---|
| Component | `Dialog, DialogContent, DialogHeader, DialogTitle` từ `@/modules/KetoanApp/shared/components/ui/dialog` | `Sheet, SheetContent` từ `@/modules/KetoanApp/shared/components/ui/sheet` |
| Container | `<DialogContent maxWidth='640px'…>` (danh mục đơn giản) hoặc `maxWidth='920px'` (nhiều field/tabs) | `<SheetContent side='right' className='w-[800px] sm:max-w-[800px] p-0 gap-0 flex flex-col h-full [&>button]:hidden'>` |
| Nút đóng (X) | Tự vẽ trong `DialogHeader` (xem template mục 7) | Tự vẽ trong header thủ công (Sheet ẩn nút X mặc định bằng `[&>button]:hidden`) |
| Footer | `<DmDialogFooter>` dùng chung được cho cả 2 | như Dialog |

Cả 2 loại đều **dùng chung** types/services/hooks — chỉ khác duy nhất file UI (`{SN}FormDialog.tsx` hay `{SN}Drawer.tsx`).

### 3.4 Danh mục có cần "Đổi trạng thái" (isActive) không?

Nếu DTO có field `isActive`: thêm mục **Đổi trạng thái** vào menu "..." (dùng `toggleActiveMenuItem`, xem mục 6.5) + `handleToggleActive` gọi `ApiService.update(id, { isActive: !item.isActive })`. Không tạo action "Xem chi tiết" riêng — xem mục 6.4.

---

## 4. Đặt tên & cấu trúc thư mục

### 4.1 Quy tắc đặt tên

- **Folder feature**: kebab-case, tiếng Việt không dấu (`don-vi-tinh`, `khach-hang`, `nha-cung-cap`).
- **shortName (SN)**: viết tắt từ tên danh mục, lấy chữ cái đầu mỗi từ có nghĩa, viết HOA. VD: "Đơn vị tính" → `DVT`, "Khách hàng" → `KH`, "Nhân viên" → `NV`, "Nhà cung cấp" → `NCC`, "Hàng hóa" → `HH`, "Tài khoản" → `TK`. Nếu tên chỉ 1-2 từ, có thể giữ nguyên viết tắt thông dụng hơn là ghép 2 chữ cái (VD "Kho" → `KHO`, không phải `K`). Kiểm tra trùng với `SN` đã dùng ở feature khác trong cùng `features/danh-muc/` trước khi chốt.
- **Page**: `{SN}Page.tsx` hoặc `{TenFeaturePascalCase}Page.tsx` (dự án dùng cả 2 tùy độ dài tên — ưu tiên tên đầy đủ dễ đọc nếu SN quá ngắn/dễ nhầm, VD `DonViTinhPage.tsx` chứ không phải `DVTPage.tsx`).
- **Dialog**: `{SN}FormDialog.tsx` (Dialog) hoặc `{SN}Drawer.tsx` (Drawer).
- **Hook danh sách**: `use{SN}.page.list.ts`, export `use{SN}PageList()`.
- **Hook form**: `use{SN}.dlg.form.ts`, export `use{SN}DialogForm(...)`.
- **Hook export Excel** (nếu có): `use{SN}.page.export.ts`.
- **Service**: `{SN}ApiService.ts`, class `{SN}ApiService` (static methods).
- **PAGE_ID**: kebab-case, PHẢI khớp `id` khai báo trong NavMenu (VD `'don-vi-tinh'`).

### 4.2 Cấu trúc thư mục chuẩn

```
src/modules/KetoanApp/features/danh-muc/{ten-feature}/
├── types/
│   └── {SN}.types.ts            ← interface {SN}Dto (khớp 1:1 field BE)
├── services/
│   ├── {SN}ApiService.ts        ← class tĩnh: list/getById/create/update/delete(/getTree)
│   └── index.ts
├── hooks/
│   ├── use{SN}.page.list.ts     ← fetch + search + phân trang
│   ├── use{SN}.dlg.form.ts      ← state form + validate + submit + delete
│   ├── use{SN}.page.export.ts   ← (optional) export Excel
│   └── index.ts
├── dialogs/
│   ├── {SN}FormDialog.tsx       ← (hoặc {SN}Drawer.tsx)
│   └── index.ts
├── pages/
│   └── {SN}Page.tsx (hoặc {TenFeature}Page.tsx)
└── index.ts                      ← barrel export toàn bộ feature
```

Nếu danh mục là **bảng cây**: thêm `hooks/use{SN}.tree.ts`. Nếu cần **bộ lọc nâng cao**: không cần file riêng, khai `useBoLoc` ngay trong page (xem mục 9). Nếu cần **cột cấu hình được**: thêm entry `{FEATURE}_ALL_COLUMNS` vào `src/modules/KetoanApp/shared/constants/table-settings.const.ts` (hoặc file `.../danh-muc.const.ts` cùng thư mục nếu dự án đã tách theo nhóm).

---

## 5. Types

```ts
// types/{SN}.types.ts
/** Field PHẢI khớp 1:1 tên field trong Response DTO thật của BE — không tự đổi tên, không tự thêm field BE chưa có */
export interface {SN}Dto {
  id: string
  code: string
  name: string
  description: string | null
  isActive: boolean
  // ...các field khác đọc từ DTO thật
}
```

---

## 6. Master Page

### 6.1 Layout tổng thể (bắt buộc — không đổi)

```
<div className='bg-secondary flex flex-col gap-1 h-full'>
  <DmPageHeader title=… description=… actions={<Button className='btn-primary'>Thêm</Button>} />
  <div className='flex-1 min-h-0 px-3 md:px-6 pb-3'>
    <div className='h-full flex flex-col bg-card rounded-xl overflow-hidden'>
      {/* search/bulk toolbar — bọc trong <div className='h-[58px] shrink-0 overflow-hidden'> */}
      {/* Header table — <div ref={headerScrollRef} className='shrink-0 overflow-x-auto scrollbar-hidden'> */}
      {/* Body table  — <div ref={tableRef} className='flex-1 min-h-0 overflow-auto scrollbar-hidden' onScroll={handleTableScroll}> */}
      {/* DmTablePagination */}
      {/* Ghost scrollbar */}
    </div>
  </div>
  {/* Dialog + ConfirmDialog NGOÀI card */}
</div>
```

> Dùng token màu ngữ nghĩa (`bg-secondary`, `bg-card`, `bg-muted`, `border-border`, `text-black`/`text-foreground`) — KHÔNG dùng hex cứng (`bg-[#e8ecf1]`) trong trang mới. Header bảng dùng `bg-muted`.

**Bắt buộc:** header bảng và body bảng là **2 `<DmTable>` riêng biệt** (2 `<div>` scroll khác nhau), mỗi bảng có `<colgroup>` giống hệt nhau, đồng bộ scroll ngang qua `headerScrollRef` + `handleTableScroll`. Đây là lỗi hay gặp nhất — xem `tao-master-page/SKILL.md` mục "🔥 Lỗi Hay Gặp #3".

### 6.2 Import chuẩn

```tsx
import {
  DmPageHeader, DmSearchToolbar, DmTablePagination,
  DmTable, DmTableHeader, DmTableHeaderRow, DmTableHead,
  DmTableBody, DmTableRow, DmTableCell, DmRowActionsMenu,
} from '@/modules/KetoanApp/components'
import { ConfirmDialog, BulkActionBar } from '@/modules/KetoanApp/shared/components/common'
import { useColumnResize } from '@/modules/KetoanApp/hooks/useColumnResize'
import { useListShortcuts } from '@/modules/KetoanApp/shared/hooks/useKeyboardShortcuts'
import { useEnterAsTab } from '@/modules/KetoanApp/shared/hooks/useEnterAsTab'
import {
  useTableLayout, useBulkSelection, useSelectAllList,
  useDanhMucRowActions, toggleActiveMenuItem, useRowDoubleClick,
} from '@/modules/KetoanApp/shared/hooks'
import { cn } from '@/components/ui/utils'
```

### 6.3 Resize cột (bắt buộc)

```tsx
// Pattern A (FIXED_COLS):
const { colsForRender, minTableWidth, colSpanAll, tableRef, ghostRef, onTableScroll, onGhostScroll }
  = useTableLayout(FIXED_COLUMNS)
const { handleResizeStart, getColumnWidth } = useColumnResize(FIXED_COLUMNS, () => {})

// Pattern B (ALL_COLUMNS + useTableSettings):
const { columns, visibleColumns, saveSettings, restoreDefaults } = useTableSettings({
  tableId: '{ten-feature}', allColumns: {FEATURE}_ALL_COLUMNS, defaultVisibleCount: 5,
})
const { colsForRender, minTableWidth, colSpanAll, tableRef, ghostRef, onTableScroll, onGhostScroll }
  = useTableLayout(visibleColumns)
const { handleResizeStart, getColumnWidth } = useColumnResize(visibleColumns, saveSettings)
```

**Mọi nơi dùng `col.width` phải thay bằng `getColumnWidth(col.id, col.width)`** (header + body + `<colgroup>`), và `<DmTableHead onResizeMouseDown={(e) => handleResizeStart(col.id, e)}>` chỉ gắn ở **header**, không gắn ở body.

### 6.4 Row actions — dùng `useDanhMucRowActions` + `DmRowActionsMenu`

```tsx
function handleEdit(item: {SN}Dto)  { setSelectedItem(item); setCloneFrom(null); setDialogOpen(true) }
function handleClone(item: {SN}Dto) { setCloneFrom(item); setSelectedItem(null); setDialogOpen(true) }
function handleDeleteRow(item: {SN}Dto) { setDeleteItem(item); setDeleteOpen(true) }

async function handleToggleActive(item: {SN}Dto) { // chỉ nếu DTO có isActive
  const res = await {SN}ApiService.update(item.id, { isActive: !item.isActive })
  if (res.success) { toast.success(item.isActive ? 'Đã ngừng sử dụng' : 'Đã kích hoạt'); refetch() }
  else toast.error('Không thể cập nhật trạng thái')
}

const getRowConfig = useDanhMucRowActions<{SN}Dto>({
  onEdit: handleEdit,
  onDelete: handleDeleteRow,
  onClone: handleClone,
  extraMenuItems: (item) => [toggleActiveMenuItem(item, handleToggleActive)], // bỏ dòng này nếu không có isActive
})

const onRowDoubleClick = useRowDoubleClick(PAGE_ID, handleEdit, () => {})
```

Render trong cột ghost (sticky right, `width: 0`, hiện khi hover row — xem template ghost column ở `tao-master-page/SKILL.md` mục 2.3):

```tsx
{(() => {
  const { actions, menuItems } = getRowConfig(item)
  return <DmRowActionsMenu actions={actions} menuItems={menuItems} data-qa-menu={`btn_khac_${item.id}`} />
})()}
```

`useDanhMucRowActions` LUÔN cho ra **Sửa + Xóa** (button, primary action) + menu "..." bắt đầu bằng **Nhân bản** (nếu truyền `onClone`) rồi tới các `extraMenuItems` tùy biến (Đổi trạng thái...). **KHÔNG có action "Xem chi tiết" riêng** cho danh mục — double-click hoặc click vào cột mã/tên mở thẳng Sửa (`handleEdit`).

### 6.5 Click vào cột định danh (code/name) = mở Sửa

```tsx
{col.field === 'code' ? (
  <span className='cursor-pointer hover:underline'
    onClick={(e) => { e.stopPropagation(); handleEdit(item) }}
    data-qa={`link_code_${item.id}`}>
    {cellValue}
  </span>
) : cellValue}
```
`CELL_CLASS.code` cần thêm `cursor-pointer hover:underline`. Luôn `e.stopPropagation()` để không trigger `onDoubleClick` của row.

### 6.6 Phím tắt (bắt buộc)

```tsx
const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
const searchToolbarRef = useRef<HTMLDivElement>(null)
useEnterAsTab({ containerRef: searchToolbarRef }) // gắn ref này lên wrapper toolbar

useListShortcuts({
  onFocusSearch: () => (document.querySelector('[data-qa="i_tim_kiem"]') as HTMLInputElement | null)?.focus(),
  onAdd: handleCreate,
  onEdit: () => { const it = items.find(i => i.id === selectedItemId); if (it) handleEdit(it) },
  onDelete: () => { const it = items.find(i => i.id === selectedItemId); if (it) handleDeleteRow(it) },
  onClone: () => { const it = items.find(i => i.id === selectedItemId); if (it) handleClone(it) },
  hasSelection: () => !!selectedItemId,
  canCreate: true, canEdit: true, canDelete: true, canClone: true,
  onArrowUp: () => { /* loop lên, xem DonViTinhPage.tsx dòng ~289 */ },
  onArrowDown: () => { /* loop xuống */ },
})

useEffect(() => { // auto-chọn dòng đầu khi có dữ liệu
  if (items.length > 0 && !items.some(i => i.id === selectedItemId)) setSelectedItemId(items[0].id)
}, [items, selectedItemId])
```

Phím tắt chuẩn: `Insert`/`Ctrl+1` Thêm, `Ctrl+E` Sửa, `Ctrl+D` Xóa, `Ctrl+Shift+C` Nhân bản, `Ctrl+F` focus search, `↑`/`↓` chọn dòng (loop đầu-cuối). Row đang chọn cần `selected={isRowSelected}` trên `DmTableRow`/`DmTableCell` (highlight nền `primary-tint`, xem DonViTinhPage/KhachHangPage).

### 6.7 Bulk selection (checkbox hàng loạt)

Dùng `useBulkSelection()` + `useSelectAllList()` + shift-click range select — copy nguyên khối logic checkbox từ `DonViTinhPage.tsx` (dòng ~115-132, ~496-520). Có `BulkActionBar` thay `DmSearchToolbar` khi `selection.selectedCount > 0`. Nếu KHÔNG có nhu cầu xóa hàng loạt thực sự, vẫn nên giữ pattern này để đồng nhất UI toàn hệ thống (checkbox cột sticky trái).

### 6.8 PAGE_ID + PAGE_FEATURES

```tsx
export const PAGE_ID = '{ten-feature}'
export const PAGE_FEATURES = [
  { label: 'Làm mới',  code: 'btn-refresh' },
  { label: 'Thêm mới', code: 'btn-create' },
  { label: 'Chỉnh sửa', code: 'row-edit' },
  { label: 'Xóa',       code: 'row-delete' },
  { label: 'Nhân bản',  code: 'row-clone' },
  // chỉ thêm nếu có isActive:
  { label: 'Ngừng sử dụng / Kích hoạt', code: 'row-toggle-active' },
]
```
KHÔNG khai `row-view` (Xem chi tiết) cho danh mục thuần — chỉ khai nếu bạn thật sự thêm 1 action Xem riêng biệt.

---

## 7. Hook `use{SN}.page.list.ts`

```ts
import { useState, useEffect, useCallback } from 'react'
import { useDebounce } from '@/shared/hooks/useDebounce'
import type { {SN}Dto } from '../types'
import { {SN}ApiService } from '../services'

export function use{SN}PageList() {
  const [items, setItems] = useState<{SN}Dto[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState<number>(50)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 800)

  const fetchData = useCallback(async (isRefresh?: boolean) => {
    if (isRefresh) setRefreshing(true); else setLoading(true)
    try {
      const r = await {SN}ApiService.list({ page, pageSize: limit, search: debouncedSearch || undefined })
      if (r.success && r.data) { setItems(r.data.items); setTotal(r.data.total) }
    } catch { /* apiCall tự log */ }
    finally { setLoading(false); setRefreshing(false) }
  }, [debouncedSearch, page, limit])

  useEffect(() => { fetchData() }, [fetchData])
  useEffect(() => { setPage(1) }, [debouncedSearch])

  return {
    items, total, page, limit, loading, refreshing, search,
    setSearch, setPage, setLimit: (s: number) => { setLimit(s); setPage(1) },
    handleRefresh: () => { setPage(1); fetchData(true) },
    refetch: () => fetchData(),
  }
}
```

> ⚠️ Tham số phân trang gửi lên API (`page`/`pageSize` hay `pageIndex`/`keyword`...) và field response (`items`/`total`/...) **phải khớp đúng BE thật** — đọc DTO/response mẫu trước khi code, không copy máy móc mẫu trên.

---

## 8. Hook `use{SN}.dlg.form.ts`

Mẫu đầy đủ (dựa trên `useDVT.dlg.form.ts` — đã verify chạy thật):

```ts
import { useState, useCallback, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { validateRequired } from '@/modules/KetoanApp/shared/utils/ValidationUtils'
import type { {SN}Dto } from '../types'
import { {SN}ApiService } from '../services'

export function use{SN}DialogForm(
  initialData?: {SN}Dto | null,
  onSuccess?: (createdId?: string) => void,
  onClose?: () => void,
  cloneMode?: boolean,
  open?: boolean,
) {
  const mode = cloneMode ? ('create' as const) : (initialData ? ('edit' as const) : ('create' as const))
  const [formData, setFormData] = useState<Record<string, unknown>>(() => buildInitial(initialData, cloneMode))
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<unknown>(null)
  const [serverErrorOpen, setServerErrorOpen] = useState(false)
  const lastCreatedIdRef = useRef<string | undefined>(undefined)

  function buildInitial(data?: {SN}Dto | null, clone?: boolean): Record<string, unknown> {
    if (!data) return {}
    if (clone) { const { id, ...rest } = data as Record<string, unknown>; return { ...rest } }
    return { ...data }
  }

  // BẮT BUỘC: reset form mỗi khi dialog mở lại — dialog KHÔNG unmount giữa các lần mở
  useEffect(() => {
    if (open === false) return
    setFormData(buildInitial(initialData, cloneMode))
    setErrors({}); setTouched({}); setServerError(null); setServerErrorOpen(false); setSubmitting(false)
  }, [initialData, cloneMode, open])

  const updateField = (field: string, value: unknown) => setFormData(prev => ({ ...prev, [field]: value }))
  const handleBlur = (field: string) => setTouched(prev => ({ ...prev, [field]: true }))
  const clearErrors = useCallback(() => { setErrors({}); setTouched({}); setServerError(null); setServerErrorOpen(false) }, [])

  const validateAll = useCallback((): boolean => {
    const errs: Record<string, string | null> = {
      name: validateRequired(formData.name as string, 'Tên'),
      // ...thêm validator khác: validateEmail/validatePhone/validateTaxCode từ ValidationUtils
    }
    setTouched(Object.keys(formData).reduce((a, k) => ({ ...a, [k]: true }), {}))
    setErrors(errs)
    const hasErr = Object.values(errs).some(e => e !== null)
    if (hasErr) { toast.error(Object.values(errs).filter(Boolean).join('\n')); return false }
    return true
  }, [formData])

  const handleSubmit = useCallback(async (): Promise<boolean> => {
    if (!validateAll()) return false
    setSubmitting(true); setServerError(null); setServerErrorOpen(false)
    try {
      const res = mode === 'create'
        ? await {SN}ApiService.create(formData)
        : await {SN}ApiService.update((initialData as {SN}Dto).id, formData)
      if (res.success) {
        toast.success(mode === 'create' ? 'Tạo thành công' : 'Cập nhật thành công')
        lastCreatedIdRef.current = mode === 'create' ? res.data?.id : undefined
        return true
      }
      setServerError(res); setServerErrorOpen(true); return false
    } catch { toast.error('Không thể kết nối đến máy chủ'); return false }
    finally { setSubmitting(false) }
  }, [formData, mode, initialData, validateAll])

  const doSubmit = useCallback(async (keepOpen: boolean) => {
    const ok = await handleSubmit()
    if (!ok) return
    onSuccess?.(lastCreatedIdRef.current)
    if (keepOpen) { clearErrors(); setFormData({}) } else { onClose?.() }
  }, [handleSubmit, onSuccess, onClose, clearErrors])

  const handleDelete = async (id: string): Promise<boolean> => {
    setSubmitting(true)
    try {
      const res = await {SN}ApiService.delete(id)
      if (res.success) { toast.success('Xóa thành công'); return true }
      setServerError(res); setServerErrorOpen(true); return false
    } catch { toast.error('Không thể kết nối đến máy chủ'); return false }
    finally { setSubmitting(false) }
  }

  const handleBulkDelete = async (ids: string[]): Promise<boolean> => {
    if (ids.length === 0) return true
    setSubmitting(true)
    try {
      const results = await Promise.all(ids.map(id => {SN}ApiService.delete(id).catch(() => ({ success: false }))))
      const failed = results.filter(r => !r.success).length
      if (failed === 0) toast.success(`Đã xóa ${ids.length} bản ghi`)
      else toast.warning(`Đã xóa ${ids.length - failed}/${ids.length} bản ghi`)
      return failed === 0
    } finally { setSubmitting(false) }
  }

  return {
    formData, setFormData, errors, touched, submitting, mode,
    serverError, serverErrorOpen, setServerErrorOpen,
    updateField, handleBlur, clearErrors,
    handleSubmit, doSubmit, handleDelete, handleBulkDelete,
  }
}
```

Nếu cần **kiểm tra trùng mã/tên trước khi tạo** (như `checkDuplicateName` trong `useDVT.dlg.form.ts`), thêm 1 hàm async gọi `{SN}ApiService.list({ search, page:1, pageSize:10 })` rồi so khớp chính xác (không chỉ substring) trước khi cho submit.

---

## 9. API Service

```ts
// services/{SN}ApiService.ts
import { apiCall, buildKetoanApiUrl, buildKetoanApiUrlWithParams, type ApiResponse } from '@/modules/KetoanApp/shared/services/api'
import type { {SN}Dto } from '../types'

export class {SN}ApiService {
  private static readonly BASE_PATH = '/api/accounting/v1/master/{ten-endpoint-be}' // đọc đúng path BE thật

  static async list(params?: { page?: number; pageSize?: number; search?: string }): Promise<ApiResponse<{ items: {SN}Dto[]; total: number; page: number; pageSize: number; totalPages: number }>> {
    const q: Record<string, unknown> = {}
    if (params?.page) q.page = params.page
    if (params?.pageSize) q.pageSize = params.pageSize
    if (params?.search) q.search = params.search
    const r = await apiCall(buildKetoanApiUrlWithParams(this.BASE_PATH, q), { method: 'GET' })
    return r.json()
  }

  static async getById(id: string): Promise<ApiResponse<{SN}Dto>> {
    const r = await apiCall(buildKetoanApiUrl(`${this.BASE_PATH}/${id}`), { method: 'GET' })
    return r.json()
  }

  static async create(data: Record<string, unknown>): Promise<ApiResponse<{SN}Dto>> {
    const r = await apiCall(buildKetoanApiUrl(this.BASE_PATH), { method: 'POST', body: JSON.stringify(data) })
    return r.json()
  }

  static async update(id: string, data: Record<string, unknown>): Promise<ApiResponse<{SN}Dto>> {
    const r = await apiCall(buildKetoanApiUrl(`${this.BASE_PATH}/${id}`), { method: 'PUT', body: JSON.stringify(data) })
    return r.json()
  }

  static async delete(id: string): Promise<ApiResponse<void>> {
    const r = await apiCall(buildKetoanApiUrl(`${this.BASE_PATH}/${id}`), { method: 'DELETE' })
    return r.json()
  }
}
```

Cấm: `buildApiHeaders`/`handleApiError`/`ApiLogger`, try-catch thủ công bọc `apiCall`, tự viết fetch thô. Nếu danh mục có cấu trúc cây, thêm `static async getTree(): Promise<ApiResponse<{SN}Dto[]>>`.

---

## 10. Dialog Form (mặc định: giữa màn hình)

Mẫu tối giản, đầy đủ chức năng — dựa trên `DVTFormDialog.tsx`:

```tsx
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/modules/KetoanApp/shared/components/ui/dialog'
import { Button } from '@/modules/KetoanApp/shared/components/ui/button'
import { X } from 'lucide-react'
import { ValidationErrorDialog } from '@/modules/KetoanApp/shared/components/common'
import { useDialogShortcuts } from '@/modules/KetoanApp/shared/hooks/useKeyboardShortcuts'
import { useFormEnterAsTab, useAutoFocusFirstField } from '@/modules/KetoanApp/shared/hooks'
import { DmFormField, DmFormInput, DmFormTextarea, DmDialogFooter } from '../../../../components'
import { use{SN}DialogForm } from '../hooks'
import type { {SN}Dto } from '../types'

interface Props {
  open: boolean; onOpenChange: (v: boolean) => void
  initialData?: {SN}Dto | null; cloneFrom?: {SN}Dto | null
  onSuccess?: (createdId?: string) => void
}

export function {SN}FormDialog({ open, onOpenChange, initialData, cloneFrom, onSuccess }: Props) {
  const isClone = !!cloneFrom
  const isCreate = !initialData || isClone

  const { formData, updateField, handleBlur, errors, submitting, serverError, serverErrorOpen, setServerErrorOpen, doSubmit }
    = use{SN}DialogForm(isClone ? cloneFrom : initialData, (id) => { onOpenChange(false); onSuccess?.(id) }, () => onOpenChange(false), isClone, open)

  const f = formData as Record<string, unknown>
  const { handleFormKeyDown } = useFormEnterAsTab()
  const { containerRef } = useAutoFocusFirstField(open, true)

  useDialogShortcuts({
    enabled: open, isCreate,
    onSave: () => doSubmit(false),
    onSaveAndAdd: () => doSubmit(true),
    onClose: () => onOpenChange(false),
  })

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent maxWidth='640px' className='ketoan-app max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden'>
          <DialogHeader className='flex-none px-5 py-3'>
            <div className='flex items-center gap-2'>
              <DialogTitle className='text-title font-bold text-gray-900 shrink-0'>
                {isClone ? 'Nhân bản {tên danh mục}' : isCreate ? 'Thêm {tên danh mục}' : 'Chỉnh sửa {tên danh mục}'}
              </DialogTitle>
              <Button variant='ghost' size='sm' className='ml-auto h-7 w-7 p-0 text-gray-400 hover:text-gray-600 rounded-[8px]'
                onClick={() => onOpenChange(false)} data-qa='btn_dong_dialog'>
                <X className='h-4 w-4' />
              </Button>
            </div>
          </DialogHeader>

          <div className='flex-1 min-h-0 overflow-y-auto px-5 py-4' ref={containerRef} onKeyDownCapture={handleFormKeyDown}>
            <form id='{sn}-form' onSubmit={(e) => { e.preventDefault(); doSubmit(false) }}>
              <div className='grid grid-cols-2 gap-x-3 gap-y-3'>
                <DmFormField label='Tên' required error={errors.name}>
                  <DmFormInput data-qa='i_name' value={(f.name as string) ?? ''}
                    onChange={(e) => updateField('name', e.target.value)} onBlur={() => handleBlur('name')} />
                </DmFormField>
                {/* ...thêm field khác theo mục 11 (cheatsheet field) */}
              </div>
              <DmFormField label='Mô tả' className='mt-3'>
                <DmFormTextarea data-qa='i_description' rows={2} value={(f.description as string) ?? ''}
                  onChange={(e) => updateField('description', e.target.value)} />
              </DmFormField>
            </form>
          </div>

          <DmDialogFooter isCreate={isCreate} submitting={submitting}
            onClose={() => onOpenChange(false)} onSave={() => doSubmit(false)} onSaveAndAdd={() => doSubmit(true)} />

          <ValidationErrorDialog open={serverErrorOpen} onOpenChange={setServerErrorOpen}
            title='Thông báo từ hệ thống'
            message={typeof serverError === 'object' && serverError !== null && 'message' in (serverError as Record<string, unknown>) ? (serverError as Record<string, unknown>).message as string : undefined}
            rawError={serverError} />
        </DialogContent>
      </Dialog>
    </>
  )
}
```

Ghi chú:
- Danh mục thuần **không cần** props `viewOnly`/`isView` — chỉ 2 mode `create`/`edit`. (Ngoại lệ: 1 số danh mục tự khóa read-only khi bản ghi `isActive === false`, xem `DVTFormDialog.tsx` — đây là quyết định nghiệp vụ riêng từng feature, không phải chuẩn bắt buộc.)
- Footer dùng `<DmDialogFooter>` — mặc định `[Hủy] [Lưu]`, thêm `[Lưu & Thêm]` tự động khi `isCreate=true` và có truyền `onSaveAndAdd`.
- `maxWidth`: `'640px'` cho danh mục ít field; `'880px'`–`'960px'` khi có nhiều field/2 cột/Tabs (xem `NVFormDialog.tsx` dùng `920px`).
- Nếu form có nhiều nhóm field → dùng `Tabs/TabsList/TabsContent` (`@/modules/KetoanApp/shared/components/ui/tabs`) + `DmTabTrigger` (`../../../../components/DMTabTrigger`), mỗi `TabsContent` cùng chiều cao cố định (VD `h-[190px] overflow-y-auto`).

### 10b. Biến thể Drawer (khi rơi vào mục 3.3)

Chỉ đổi phần khung ngoài, giữ nguyên hook form/service/types:

```tsx
import { Sheet, SheetContent } from '@/modules/KetoanApp/shared/components/ui/sheet'
// ...
<Sheet open={open} onOpenChange={onOpenChange}>
  <SheetContent side='right' className='ketoan-app w-[800px] sm:max-w-[800px] p-0 gap-0 flex flex-col h-full [&>button]:hidden'>
    <div className='flex items-center justify-between px-5 py-3 border-b border-border flex-shrink-0'>
      <h2 className='text-title font-bold'>Thêm {tên danh mục}</h2>
      <Button variant='ghost' size='sm' onClick={() => onOpenChange(false)} data-qa='btn_dong_drawer'><X className='h-4 w-4' /></Button>
    </div>
    <div className='flex-1 min-h-0 overflow-y-auto px-5 py-4'>{/* form fields */}</div>
    <DmDialogFooter isCreate={isCreate} submitting={submitting} onClose={...} onSave={...} onSaveAndAdd={...} />
  </SheetContent>
</Sheet>
```

---

## 11. Cheatsheet render field trong dialog

| Loại field | Component | Ghi chú |
|---|---|---|
| Text ngắn | `DmFormInput` (từ `@/modules/KetoanApp/components`) | |
| Text dài (mô tả, địa chỉ) | `DmFormTextarea rows={2}` | |
| Số nguyên đơn giản | `DmFormInput type='number'` | Chỉ dùng cho số đếm đơn giản (hệ số, số lượng phụ thuộc) |
| Tiền/số thập phân | `CurrencyInput` (`@/modules/KetoanApp/shared/components/common`) hoặc input `text`+`inputMode='decimal'` + `formatEditDisplay`/`filterNumericInput` (`@/modules/KetoanApp/shared/utils/moneyFormat`) | Hiển thị `text-right`; KHÔNG dùng `type='number'` cho tiền (mất định dạng nghìn) |
| Ngày tháng | `DatePicker` (`@/shared/components/common/DatePicker`) — `value`/`onChange` luôn là ISO `yyyy-MM-dd`, tự hiển thị `dd-MM-yyyy` | KHÔNG dùng `<input type='date'>` cho field nghiệp vụ quan trọng (dự án vẫn còn vài chỗ cũ dùng `type='date'`, nhưng `DatePicker` là chuẩn mới nên ưu tiên) |
| Chọn 1 trong danh sách cố định | `Select/SelectTrigger/SelectValue/SelectContent/SelectItem` (`@/modules/KetoanApp/shared/components/ui/select`) | |
| Checkbox | `<input type='checkbox' className='rounded-[4px] accent-primary'>` | |
| FK — chọn 1 bản ghi từ danh mục khác | `TableSearchCombobox` (`@/modules/KetoanApp/shared/components/common`) | Props chính: `value` (ID), `initialLabel`, `displayField`, `onChange(id, rowData)`, `loadOptions`, `columns` (`TableComboboxColumn[]`), `dataQa`, `debounceMs`. **Chỉ gửi `{field}Id` lên payload, KHÔNG gửi code/name** — các field hiển thị (`{field}Name`/`{field}Code`) chỉ để show lại trên UI, set riêng trong `onChange`. |
| FK — chọn nhiều | `TableSearchComboboxMultiple` | cùng nhóm component với trên |
| FK — "thêm nhanh" ngay trong form | `<TableSearchCombobox showAddButton onQuickAdd={() => setShowXDialog(true)}>` + render `<XFormDialog open={showXDialog} onOpenChange={setShowXDialog} onSuccess={handleXCreated} />` cạnh dialog cha | Trong `handleXCreated`: gọi lại API/`reloadOptions` của combobox rồi `updateField('{field}Id', id)` — reload TRƯỚC, set giá trị SAU. Xem `NVFormDialog.tsx` dòng 76-99. |
| Tabs (nhóm field) | `Tabs/TabsList/TabsContent` + `DmTabTrigger` | Mỗi tab cùng chiều cao cố định |
| Mảng con lồng trong form (VD TK ngân hàng) | Component chuyên biệt kiểu `DmBankAccountsTab` — xem `.github/skills/tao-table-settings-form/SKILL.md` nếu cần bảng con có thể ẩn/hiện cột | |
| Chế độ chỉ xem field (khi cần) | `DmFieldValue` (thay vì input, dùng khi có nhu cầu khóa field cụ thể) | |

**Validate**: `validateRequired`, `validateEmail`, `validatePhone`, `validateTaxCode`... từ `@/modules/KetoanApp/shared/utils/ValidationUtils`, tổng hợp qua `validateAllFields({...})` + `hasAnyError(errors)` khi form có nhiều field cần validate cùng lúc. Validate on-blur cho từng field (`handleBlur`) + validate toàn bộ khi submit (`validateAll` trong hook dlg.form). Lỗi field hiển thị `<p className='text-xs text-red-500 mt-0.5'>{errors.x}</p>` ngay dưới input; lỗi từ server hiển thị qua `<ValidationErrorDialog>`.

---

## 12. Bộ lọc nâng cao (chỉ khi cần — xem mục 3)

Dùng khi có **≥2 tiêu chí lọc rời rạc** ngoài ô search tự do (VD Khách hàng: Loại, Nhóm KH, Tình trạng công nợ, Trạng thái, Tỉnh/TP...).

```tsx
const boLoc = useBoLoc<{SN}Filter, {SN}Dto>({
  storageKey: '{ten-feature}',
  defaultFilter: DEFAULT_FILTER,
  mode: 'FE', // hoặc 'BE' nếu API hỗ trợ filter server-side / dữ liệu quá lớn (>5000 bản ghi)
  feFilter: (row, filter) => { /* trả false nếu row không khớp filter */ return true },
})
```

UI: `BoLocIconButton` đặt trong `DmSearchToolbar.extraActions` → mở `BoLocDrawer` (Sheet phải 420px, có `onApply={boLoc.applyFilter}` `onReset={boLoc.resetToDefault}` `isDirty={boLoc.isDirty}`) → form field dùng `boLoc.draftFilter`/`boLoc.updateDraftField`. `BoLocActiveFilterBar` đặt ngay dưới toolbar hiển thị chip filter đang bật (`onRemove(field)`/`onClearAll`). Chi tiết đầy đủ → `.github/skills/tao-bo-loc/SKILL.md`.

---

## 13. Excel Import/Export (optional — chỉ khi user yêu cầu)

- Export: `useExcelExport({ fileName, columns: visibleColumns, data: items, cellValue: CELL_VALUE })` (từ `@/modules/KetoanApp/shared/hooks` hoặc hook riêng `use{SN}.page.export.ts`) → `{ handleExportToExcel, exporting }`.
- Import: `<ExcelImportWizard>` + `exportFieldTemplate` (từ `@/modules/KetoanApp/components`) — cần khai `ExcelImportFieldConfig[]`, hàm `checkExistence`, `onCreateRow`, `onUpdateRow`. Xem đầy đủ ở `DonViTinhPage.tsx` (đơn giản) hoặc `KhachHangPage.tsx` (phức tạp, có resolve FK từ code sang id).

Không bắt buộc cho mọi danh mục mới — chỉ thêm khi user yêu cầu rõ.

---

## 14. Đăng ký Route + NavMenu + Permission

1. **`src/modules/KetoanApp/routes/routeConfig.tsx`**: thêm `lazy(() => import('../features/danh-muc/{ten-feature}/pages/{SN}Page'))`; thêm entry vào `pageIdToPath` (`'{ten-feature}': '/ketoan/danh-muc/{ten-feature}'`) và vào mảng route chính (`{ path: 'danh-muc/{ten-feature}', element: <{SN}Page/>, pageId: '{ten-feature}', mainMenu: 'danh-muc' }`).
2. **NavMenu** (`NavMenuKetoan.tsx` hoặc tương đương): thêm item vào `menuItems['danh-muc']` với `id` **khớp chính xác** `PAGE_ID` đã export ở page.
3. **Permission**: page phải export `PAGE_ID` + `PAGE_FEATURES` (mục 6.8) — đây là nguồn để sinh quyền theo action (`btn-*`/`row-*`). Sau khi thêm route+page xong, chạy:
   ```bash
   node .github/skills/export-menu-page-permission/scripts/export-menu-page-permission.cjs --portal ketoan --sync-mapping
   ```
   để đồng bộ `PermissionMapping.Ketoan.ts`.

---

## 15. Checklist hoàn thành

**Kiến trúc & dữ liệu**
- [ ] Đã đọc BE Document/DTO thật, không suy diễn field (mục 0)
- [ ] `{SN}Dto` khớp 1:1 field response BE thật
- [ ] Đã chọn đúng: bảng phẳng/cây, Pattern A/B cột, Dialog/Drawer — có lý do rõ ràng, không đoán bừa

**Master Page**
- [ ] Header bảng tách riêng khỏi vùng scroll dọc, có `<colgroup>` đồng bộ 2 bảng, scroll ngang đồng bộ qua `headerScrollRef`
- [ ] Resize cột hoạt động (`useColumnResize` + `getColumnWidth` ở cả header/body)
- [ ] Row actions dùng `useDanhMucRowActions` + `DmRowActionsMenu` (KHÔNG viết `DropdownMenu` tay trừ khi có lý do)
- [ ] Không có action "Xem chi tiết" riêng cho danh mục thuần; double-click và click cột mã/tên đều mở Sửa
- [ ] Có `useListShortcuts` + `useEnterAsTab`, mũi tên lên/xuống chọn dòng, auto-chọn dòng đầu
- [ ] Bulk selection (checkbox sticky trái) nếu có `BulkActionBar`
- [ ] `PAGE_ID` + `PAGE_FEATURES` đầy đủ, khớp NavMenu
- [ ] Giá trị rỗng trong `CELL_VALUE` dùng `''`, không dùng `'-'`
- [ ] Màu nền dùng token (`bg-secondary`/`bg-card`/`bg-muted`/`border-border`), không hex cứng

**Dialog/Drawer**
- [ ] Reset form đúng cách mỗi lần mở lại (`useEffect([initialData, cloneMode, open])`, không chỉ dựa `initialData`)
- [ ] Chỉ 2 mode create/edit (trừ khi có lý do nghiệp vụ khóa read-only)
- [ ] `useDialogShortcuts({ enabled: open, ... })` — luôn truyền `enabled: open`
- [ ] `useFormEnterAsTab` + `useAutoFocusFirstField` đã gắn
- [ ] FK combobox chỉ gửi `{field}Id` lên payload, không gửi code/name
- [ ] Validate onBlur + onSubmit, lỗi hiển thị inline dưới field, lỗi server qua `ValidationErrorDialog`
- [ ] Footer dùng `DmDialogFooter`, đúng thứ tự `[Hủy] [Lưu] [Lưu & Thêm?]`
- [ ] Kiểm tra trùng mã/tên trước khi tạo mới (nếu nghiệp vụ yêu cầu)

**Route & Permission**
- [ ] Đã thêm route + NavMenu, `PAGE_ID` khớp id NavMenu
- [ ] Đã chạy script sync permission mapping

**Kiểm thử**
- [ ] `node .github/skills/tao-ui-master-page/check-master-page.cjs <path-to-page>`
- [ ] Mở trang thật trên trình duyệt: thêm/sửa/xóa/nhân bản, resize cột, phím tắt, phân trang, (nếu có) bộ lọc/Excel — không chỉ tin vào type-check
