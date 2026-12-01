---
name: refactor-ketoan-crud-page
description: 'Refactor trang CRUD danh mục KetoanApp từ pattern cũ (shadcn Table + PagingUtils) sang pattern mới (DmPageHeader + DmSearchToolbar + DmTable + DmTablePagination + DmRowActions + shared hooks). Áp dụng UI convention từ LAYOUT_UI.md, tuân thủ KETOANAPP-ARCHITECTURE-GUIDE. Dùng khi: cần refactor các trang danh mục chưa được nâng cấp giao diện (Đơn vị tính, Loại hàng hóa, Tiền tệ, Kho, Ngân hàng, ...).'
---

# Refactor Trang CRUD KetoanApp — Pattern Mới

> **Mục tiêu:** Chuyển đổi các trang danh mục (CRUD master page) của KetoanApp từ pattern UI cũ (shadcn/ui Table + PagingUtils + inline layout) sang pattern UI mới dùng các component dùng chung (`DmPageHeader`, `DmSearchToolbar`, `DmTable`, `DmTablePagination`, `DmRowActions`) + shared hooks (`useTableSettings`, `useTableLayout`, `useDmRowActions`, `useExcelExport`, `useBulkSelection`).

---

## 1. Trang Đã Refactored (Tham Khảo)

Các trang đã được refactor theo pattern mới — dùng làm mẫu tham chiếu:

| # | Page | File |
|---|------|------|
| 1 | Khách hàng | `src/modules/KetoanApp/features/danh-muc/khach-hang/pages/KhachHangPage.tsx` |
| 2 | Nhà cung cấp | `src/modules/KetoanApp/features/danh-muc/nha-cung-cap/pages/NhaCungCapPage.tsx` |
| 3 | Hàng hóa | `src/modules/KetoanApp/features/danh-muc/hang-hoa/pages/HangHoaPage.tsx` |
| 4 | Nhân viên | `src/modules/KetoanApp/features/danh-muc/nhan-vien/pages/NhanVienPage.tsx` |

> **Tham chiếu chính:** `KhachHangPage.tsx` là trang refactored đầy đủ nhất, đọc file này trước khi bắt đầu.

---

## 2. Danh Sách Trang Cần Refactor

Các trang danh mục **CHƯA** refactored (dùng pattern cũ):

| # | Feature | Page file | Ghi chú |
|---|---------|-----------|---------|
| 1 | `don-vi-tinh` | `DonViTinhPage.tsx` | Đơn vị tính |
| 2 | `loai-hang-hoa` | `LoaiHangHoaPage.tsx` | Loại hàng hóa |
| 3 | `don-vi-to-chuc` | `DonViToChucPage.tsx` | Đơn vị tổ chức |
| 4 | `tien-te` | `TienTePage.tsx` | Tiền tệ |
| 5 | `ngan-hang` | `NganHangPage.tsx` | Ngân hàng |
| 6 | `tai-khoan-ngan-hang` | `TaiKhoanNganHangPage.tsx` | TK ngân hàng |
| 7 | `kho` | `KhoPage.tsx` | Kho |
| 8 | `phuong-thuc-thanh-toan` | `PhuongThucThanhToanPage.tsx` | Phương thức thanh toán |
| 9 | `khoan-muc-chi-phi` | `KhoanMucChiPhiPage.tsx` | Khoản mục chi phí |
| 10 | `khoan-muc-ngan-sach` | `KhoanMucNganSachPage.tsx` | Khoản mục ngân sách |
| 11 | `cong-viec` | `CongViecPage.tsx` | Công việc |
| 12 | `ky-hieu-cham-cong` | `KyHieuChamCongPage.tsx` | Ký hiệu chấm công |
| 13 | `loai-chung-tu` | `LoaiChungTuPage.tsx` | Loại chứng từ |
| 14 | `loai-tscd` | `LoaiTSCDPage.tsx` | Loại TSCĐ |
| 15 | `mau-hoa-don` | `MauHoaDonPage.tsx` | Mẫu hóa đơn |
| 16 | `thue-ttdb` | `ThueTTDBPage.tsx` | Thuế TTĐB |
| 17 | `thue-tncn` | `ThueTNCNPage.tsx` | Thuế TNCN |
| 18 | `thue-tai-nguyen` | `ThueTaiNguyenPage.tsx` | Thuế tài nguyên |

> **Các trang đặc biệt KHÔNG refactor theo pattern này:** `TaiKhoanPage` (dạng cây), `CapTaiKhoanPage` (dạng cây), `TaiKhoanNgamDinhPage` (cấu hình đặc thù), `TuDongHachToanPage` (cấu hình), `SoDuDauKyPage` (sub-page + tabs), `Dashboard`, `BaoCao`.

---

## 3. Shared Components — Vị Trí

Tất cả component dùng chung nằm trong chính module KetoanApp:

```typescript
import {
  DmPageHeader,          // Title + actions slot (có nút Back tuỳ chọn)
  DmSearchToolbar,       // Search input + extra actions (Refresh, Export, Settings)
  DmTable,               // Table container (fixed layout)
  DmTableHeader,         // <thead>
  DmTableHeaderRow,      // Header row (bg #f0f2f6, no border)
  DmTableHead,           // <th> với optional pinned indicator
  DmTableBody,           // <tbody>
  DmTableRow,            // Body row (bg white, border, hover gray-100/30)
  DmTableCell,           // <td> (text 13px, padding)
  DmTablePagination,     // Phân trang (chỉ số dòng + page-size select + nav buttons)
  DmRowActions,          // Row action buttons (icon, ghost, variant color)
} from '@/modules/KetoanApp/components'
```

---

## 4. Shared Hooks

```typescript
import { useTableLayout, useDmRowActions, useExcelExport, useBulkSelection } from '@/shared/hooks'
import { useTableSettings } from '@/shared/hooks/useTableSettings'
```

### 4.1 `useTableSettings(tableId, allColumns, defaultVisibleCount?)`

- Quản lý cấu hình hiển thị cột (visible/hidden, thứ tự, độ rộng, displayName).
- Lưu vào localStorage key `table_settings_{tableId}`.
- Trả về: `{ columns, visibleColumns, saveSettings, restoreDefaults }`.

### 4.2 `useTableLayout(visibleColumns)`

- Tính toán sticky column offset (pinned `left`) và `minTableWidth`.
- Đồng bộ scroll giữa table và ghost scrollbar.
- Trả về: `{ colsForRender, minTableWidth, colSpanAll, tableRef, ghostRef, onTableScroll, onGhostScroll }`.

### 4.3 `useDmRowActions<T>(options)`

- Tạo row actions (View, Edit, Clone, Delete) với vị trí `data-qa` tự động.
- Hỗ trợ `canView`, `canEdit`, `canClone`, `canDelete` để bật/tắt.
- Hỗ trợ `extraActions` để thêm action tùy chỉnh.

### 4.4 `useExcelExport<T>({ fileName, columns, data, cellValue })`

- Xuất dữ liệu ra file `.xlsx`.
- Tự động lấy header từ `visibleColumns`, map dữ liệu qua `cellValue`.

### 4.5 `useBulkSelection()`

- Quản lý chọn nhiều dòng (checkbox).
- Trả về: `{ selectedIds, selectedCount, toggle, toggleAll, isSelected, isAllSelected, isIndeterminate, clear }`.

---

## 5. Column Constants (ALL_COLUMNS)

Mỗi trang cần khai báo `{FEATURE}_ALL_COLUMNS: ColumnSetting[]` trong `src/shared/constants/table-settings.const.ts`:

```typescript
import { ColumnSetting } from "../hooks/useTableSettings"

export const DVT_ALL_COLUMNS: ColumnSetting[] = [
  { id: 'code',        field: 'code',        title: 'Mã ĐVT',       visible: true,  width: 180, order: 0, pinned: null },
  { id: 'name',        field: 'name',        title: 'Tên ĐVT',      visible: true,  width: 360, order: 1, pinned: null },
  { id: 'description', field: 'description', title: 'Mô tả',        visible: true,  width: 300, order: 2, pinned: null },
  { id: 'isActive',    field: 'isActive',    title: 'Trạng thái',   visible: true,  width: 120, order: 3, pinned: null },
]
```

Quy tắc:
- `id`: unique identifier (kebab-case nếu cần).
- `field`: tên field trong DTO (camelCase).
- `title`: tiêu đề hiển thị trên header bảng (tiếng Việt).
- `visible`: `true` cho 3-5 cột mặc định, `false` cho các cột còn lại.
- `width`: độ rộng cột (px).
- `order`: thứ tự hiển thị (0-based).
- `pinned`: `'left'` nếu cần sticky trái, `null` nếu không.

---

## 6. Quy Trình Refactor — Từng Bước

### Bước 0: Đọc trang mẫu

**BẮT BUỘC** — Trước khi refactor, đọc trang refactored mẫu để hiểu pattern:

```
src/modules/KetoanApp/features/danh-muc/khach-hang/pages/KhachHangPage.tsx
```

### Bước 1: Xác định DTO và fields

Đọc file types của feature để biết:
- Tên DTO (vd: `UnitDto`, `AccountObjectDto`).
- Danh sách fields và kiểu dữ liệu.
- Field `id: string` bắt buộc có.

### Bước 2: Thêm `{FEATURE}_ALL_COLUMNS` vào `table-settings.const.ts`

Trong `src/shared/constants/table-settings.const.ts`, thêm constant mới theo pattern trên.

### Bước 3: Refactor Page file

Thay thế toàn bộ UI render trong page component. **Giữ nguyên:**
- ✅ Hook `use{Feature}PageList` (business logic, fetch, search, pagination).
- ✅ Hook `use{Feature}DialogForm` (form submit, delete).
- ✅ Các state `dialogOpen`, `selectedItem`, `deleteItem`, `deleteOpen`.
- ✅ Dialog component (không cần sửa).
- ✅ `PAGE_ID` và `PAGE_FEATURES` export.
- ✅ API Services (không đụng đến).

**Thay đổi UI:**

| Cũ | Mới |
|----|-----|
| `<div className='space-y-6'>` | `<div className='bg-[#e8ecf1] flex flex-col gap-1 h-full'>` |
| Inline header `<h1>` + `<p>` | `<DmPageHeader title='...' actions={...} />` |
| Inline `<Input>` search | `<DmSearchToolbar search={...} onSearchChange={...} extraActions={...} />` |
| `<Table>` (shadcn/ui) | `<DmTable>` + `<DmTableHeader>` + `<DmTableBody>` |
| `<TableHead>` | `<DmTableHead>` (có thêm `pinned` prop) |
| `<TableRow>` | `<DmTableHeaderRow>` (header) / `<DmTableRow>` (body) |
| `<TableCell>` | `<DmTableCell>` |
| Inline icon buttons | `<DmRowActions actions={getRowActions(item)} />` |
| `<PagingUtils>` | `<DmTablePagination>` |
| STT column (cũ) | Checkbox column (mới) + `BulkActionBar` |
| Cột action (cũ: chiếm 140px, luôn visible) | **Bỏ hẳn cột Thao tác.** Action hiện dạng overlay khi hover row, neo vào cột sticky phải `width=0` |
| `colSpanAll` (cũ: +1 cho cột action) | `colSpanAll` (đã bao gồm checkbox + data columns + action column = `colsForRender.length + 2`) |

### Bước 4: Thêm các hooks mới vào page

```typescript
// 1. Table settings
const { columns, visibleColumns, saveSettings, restoreDefaults } = useTableSettings({
  tableId: 'don-vi-tinh',  // unique ID, thường = pageId
  allColumns: DVT_ALL_COLUMNS,
  defaultVisibleCount: 5,
})

// 2. Table layout (sticky columns, scroll sync)
const { colsForRender, minTableWidth, colSpanAll, tableRef, ghostRef, onTableScroll, onGhostScroll } = useTableLayout(visibleColumns)

// 3. Row actions
const getRowActions = useDmRowActions<UnitDto>({
  onView:   (item) => { setSelectedItem(item); setDialogOpen(true) },
  onEdit:   (item) => { setSelectedItem(item); setDialogOpen(true) },
  onClone:  ()     => { setSelectedItem(null); setDialogOpen(true) },
  onDelete: (item) => { setDeleteItem(item); setDeleteOpen(true) },
})

// 4. Excel export
const { handleExport: handleExportToExcel, exporting } = useExcelExport({
  fileName: 'don-vi-tinh',
  columns: visibleColumns,
  data: items,
  cellValue: CELL_VALUE,
})

// 5. Bulk selection
const selection = useBulkSelection()

// 6. Table settings dialog state
const [settingsOpen, setSettingsOpen] = useState(false)
```

### Bước 5: Định nghĩa `CELL_VALUE` và `CELL_CLASS`

```typescript
const CELL_VALUE: Record<string, (item: UnitDto) => string> = {
  code:        (i) => i.code || '-',
  name:        (i) => i.name || '-',
  description: (i) => i.description || '-',
  isActive:    (i) => i.isActive ? 'Đang dùng' : 'Ngừng dùng',
}

const CELL_CLASS: Record<string, string> = {
  code: 'text-black',
  name: 'text-black uppercase',
}
```

---

## 7. Template Page Mới (Full)

```tsx
import { useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { Plus, FileSpreadsheet, SettingsIcon, RefreshCw } from 'lucide-react'
import { ConfirmDialog, BulkActionBar } from '@/shared/components/common'
import { useXXPageList, useXXDialogForm } from '../hooks'
import { XXFormDialog } from '../dialogs'
import {
  DmPageHeader, DmSearchToolbar, DmTablePagination, DmRowActions,
  DmTable, DmTableHeader, DmTableHeaderRow, DmTableHead,
  DmTableBody, DmTableRow, DmTableCell,
} from '@/modules/KetoanApp/components'
import { cn } from '@/components/ui/utils'
import type { XxDto } from '../types'
import { useTableLayout, useDmRowActions, useExcelExport, useBulkSelection } from '@/shared/hooks'
import { useTableSettings } from '@/shared/hooks/useTableSettings'
import { XX_ALL_COLUMNS } from '@/shared/constants/table-settings.const'
import { TableSettingsPanel } from '@/shared/components/table-settings/TableSettingsPannel'

export const PAGE_ID = 'xx-feature'
export const PAGE_FEATURES = [
  { label: 'Làm mới', code: 'btn-refresh' },
  { label: 'Thêm mới', code: 'btn-create' },
  { label: 'Xem chi tiết', code: 'row-view' },
  { label: 'Chỉnh sửa', code: 'row-edit' },
  { label: 'Nhân bản', code: 'row-clone' },
  { label: 'Xóa', code: 'row-delete' },
  { label: 'Thiết lập bảng', code: 'btn-table-settings' },
]

const CELL_VALUE: Record<string, (item: XxDto) => string> = {
  code:        (i) => i.code || '-',
  name:        (i) => i.name || '-',
  // ... thêm các field khác
}

const CELL_CLASS: Record<string, string> = {
  code: 'text-black',
  name: 'text-black uppercase',
}

export default function XxFeaturePage() {
  const { items, total, page, limit, loading, refreshing, search, setSearch, setPage, setLimit, handleRefresh, refetch } = useXXPageList()

  const { columns, visibleColumns, saveSettings, restoreDefaults } = useTableSettings({
    tableId: 'xx-feature',
    allColumns: XX_ALL_COLUMNS,
    defaultVisibleCount: 5,
  })

  const { colsForRender, minTableWidth, colSpanAll, tableRef, ghostRef, onTableScroll, onGhostScroll } = useTableLayout(visibleColumns)

  const { handleExport: handleExportToExcel, exporting } = useExcelExport({
    fileName: 'xx-feature',
    columns: visibleColumns,
    data: items,
    cellValue: CELL_VALUE,
  })

  const selection = useBulkSelection()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState<XxDto | null>(null)
  const [deleteItem, setDeleteItem] = useState<XxDto | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { handleDelete, handleBulkDelete, submitting: deleting } = useXXDialogForm(null)

  const getRowActions = useDmRowActions<XxDto>({
    onView:   (item) => { setSelectedItem(item); setDialogOpen(true) },
    onEdit:   (item) => { setSelectedItem(item); setDialogOpen(true) },
    onClone:  ()     => { setSelectedItem(null); setDialogOpen(true) },
    onDelete: (item) => { setDeleteItem(item); setDeleteOpen(true) },
  })

  async function onConfirmDelete() {
    if (!deleteItem) return
    const ok = await handleDelete(deleteItem.id)
    if (ok) { setDeleteOpen(false); refetch() }
  }

  async function onBulkConfirmDelete() {
    const ok = await handleBulkDelete([...selection.selectedIds])
    if (ok) { setBulkDeleteOpen(false); selection.clear(); refetch() }
  }

  return (
    <div className='bg-[#e8ecf1] flex flex-col gap-1 h-full'>
      <DmPageHeader
        title='Danh sách XX'
        description='Mô tả ngắn về trang này'
        actions={
          <>
            <Button
              className='btn-primary h-8 text-sm px-3'
              data-qa='btn_them_moi'
              onClick={() => { setSelectedItem(null); setDialogOpen(true) }}
            >
              <Plus className='h-4 w-4 mr-1' />
              Thêm
            </Button>
          </>
        }
      />

      <div className='flex-1 min-h-0 px-3 md:px-6 pb-3'>
        <div className='h-full flex flex-col bg-white rounded-xl overflow-hidden'>

          {selection.selectedCount > 0 ? (
            <BulkActionBar
              selectedCount={selection.selectedCount}
              onClear={selection.clear}
              onDelete={() => setBulkDeleteOpen(true)}
            />
          ) : (
            <DmSearchToolbar
              search={search}
              onSearchChange={setSearch}
              extraActions={
                <>
                  <Button
                    variant='ghost' size='sm'
                    className='h-8 w-8 p-0 text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                    onClick={handleRefresh}
                    disabled={refreshing}
                    title='Làm mới'
                    data-qa='btn_lam_moi'
                  >
                    <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
                  </Button>
                  <Button
                    variant='ghost' size='sm'
                    className='h-8 w-8 p-0 text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                    onClick={handleExportToExcel}
                    disabled={exporting}
                    title='Xuất ra excel'
                    data-qa='btn_xuat_excel'
                  >
                    <FileSpreadsheet className={cn('h-4 w-4', exporting && 'animate-spin')} />
                  </Button>
                  <Button
                    variant='ghost' size='sm'
                    className='h-8 w-8 p-0 text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                    title='Thiết lập bảng'
                    data-qa='btn_thiet_lap_bang'
                    onClick={() => setSettingsOpen(true)}
                  >
                    <SettingsIcon className='h-4 w-4' />
                  </Button>
                </>
              }
            />
          )}

          {/* Vùng bảng */}
          <div ref={tableRef} className='flex-1 min-h-0 overflow-auto scrollbar-hidden' onScroll={onTableScroll}>
            <DmTable style={{ minWidth: minTableWidth }} data-qa='tbl_danh_sach'>
              <DmTableHeader>
                <DmTableHeaderRow>
                  {/* Cột checkbox — luôn sticky trái */}
                  <DmTableHead
                    className='w-10 text-center sticky left-0 z-30 bg-[#f0f2f6]'
                    style={{ width: 40, minWidth: 40 }}
                  >
                    <input
                      type='checkbox'
                      className='rounded border-gray-300 cursor-pointer'
                      checked={selection.isAllSelected(items.map(i => i.id))}
                      ref={(el) => { if (el) el.indeterminate = selection.isIndeterminate(items.map(i => i.id)) }}
                      onChange={() => selection.toggleAll(items.map(i => i.id))}
                    />
                  </DmTableHead>

                  {colsForRender.map(col => (
                    <DmTableHead
                      key={col.id}
                      pinned={col.pinned === 'left'}
                      style={{
                        width: col.width,
                        minWidth: col.width,
                        ...(col.stickyLeft !== undefined ? { left: col.stickyLeft } : {}),
                      }}
                      className={cn(
                        col.stickyLeft !== undefined && 'sticky z-30 bg-[#f0f2f6]',
                        col.pinned === 'left' && 'shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]',
                      )}
                    >
                      {col.displayName ?? col.title}
                    </DmTableHead>
                  ))}

                  {/* Cột neo sticky phải — width=0, không hiển thị */}
                  <DmTableHead className='sticky right-0 z-30 bg-[#f0f2f6]' style={{ width: 0, minWidth: 0, padding: 0, border: 'none' }} />
                </DmTableHeaderRow>
              </DmTableHeader>

              <DmTableBody>
                {loading ? (
                  <DmTableRow>
                    <DmTableCell colSpan={colSpanAll} className='text-center py-12 text-gray-400'>
                      Đang tải dữ liệu...
                    </DmTableCell>
                  </DmTableRow>
                ) : items.length === 0 ? (
                  <DmTableRow>
                    <DmTableCell colSpan={colSpanAll} className='text-center py-12 text-gray-400'>
                      Không có dữ liệu
                    </DmTableCell>
                  </DmTableRow>
                ) : items.map((item) => (
                  <DmTableRow key={item.id} data-qa='xx-feature-row' className='group'>
                    {/* Cột checkbox — sticky trái */}
                    <DmTableCell
                      className='text-center sticky left-0 z-20 bg-white group-hover:bg-gray-50'
                      style={{ width: 40, minWidth: 40 }}
                    >
                      <input
                        type='checkbox'
                        className='rounded border-gray-300 cursor-pointer'
                        checked={selection.isSelected(item.id)}
                        onChange={() => selection.toggle(item.id)}
                      />
                    </DmTableCell>

                    {colsForRender.map(col => (
                      <DmTableCell
                        key={col.id}
                        style={{
                          width: col.width,
                          ...(col.stickyLeft !== undefined ? { left: col.stickyLeft } : {}),
                        }}
                        className={cn(
                          CELL_CLASS[col.field] ?? 'text-black',
                          col.stickyLeft !== undefined && 'sticky z-20 bg-white group-hover:bg-gray-50',
                          col.pinned === 'left' && 'shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]',
                        )}
                      >
                        {(CELL_VALUE[col.field] ?? (() => '-'))(item)}
                      </DmTableCell>
                    ))}

                    {/* Cột neo sticky phải — width=0, action hiện khi hover row */}
                    <DmTableCell className='sticky right-0 z-20 bg-transparent' style={{ width: 0, minWidth: 0, padding: 0, border: 'none', overflow: 'visible' }}>
                      <div className='absolute right-0 top-0 bottom-0 flex items-center opacity-0 group-hover:opacity-100 transition-opacity duration-150 bg-gradient-to-l from-white via-white/90 to-transparent pl-12 pr-2'>
                        <DmRowActions actions={getRowActions(item)} />
                      </div>
                    </DmTableCell>
                  </DmTableRow>
                ))}
              </DmTableBody>
            </DmTable>
          </div>

          <DmTablePagination
            total={total}
            page={page}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(s) => { setLimit(s); setPage(1) }}
            pageSizeOptions={[10, 20, 50, 100]}
          />

          {/* Đồng bộ scroll thanh ẩn */}
          <div ref={ghostRef} className='overflow-x-auto shrink-0' onScroll={onGhostScroll}>
            <div style={{ minWidth: minTableWidth, height: 1 }} />
          </div>
        </div>
      </div>

      {/* Table Settings Panel */}
      {settingsOpen && (
        <TableSettingsPanel
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          columns={columns}
          onSave={saveSettings}
          onRestoreDefaults={restoreDefaults}
        />
      )}

      <XXFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialData={selectedItem}
        onSuccess={refetch}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={onConfirmDelete}
        variant='destructive'
        title='Xác nhận xóa'
        message='Bạn có chắc chắn muốn xóa?'
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        onConfirm={onBulkConfirmDelete}
        variant='destructive'
        title='Xác nhận xóa hàng loạt'
        message='Bạn có chắc chắn muốn xóa các mục đã chọn?'
      />
    </div>
  )
}
```

---

## 8. Những Thứ KHÔNG Được Thay Đổi

Khi refactor, tuyệt đối **GIỮ NGUYÊN**:

| Tầng | File | Lý do |
|------|------|-------|
| **Hooks** | `use{Feature}.page.list.ts` | Business logic: fetch, search, pagination, refresh |
| **Hooks** | `use{Feature}.dlg.form.ts` | Form submit, delete, bulk delete |
| **Services** | `{Feature}ApiService.ts` | Gọi API backend |
| **Types** | `{Feature}.types.api.ts` / `.ui.ts` | DTO, interfaces |
| **Dialogs** | `{Feature}Dialog.tsx` | Form dialog (giữ nguyên UI dialog) |
| **Route** | `routeConfig.tsx` | Route path, lazy import |
| **Barrel exports** | `index.ts` trong từng thư mục | Export paths |

**Chỉ thay đổi file page (`{Feature}Page.tsx`) và thêm `ALL_COLUMNS` vào `table-settings.const.ts`.**

---

## 9. Tuân Thủ KETOANAPP-ARCHITECTURE-GUIDE

Khi refactor, đảm bảo:

| Nguyên tắc | Cách tuân thủ |
|------------|---------------|
| **Pages KHÔNG gọi API** | ✅ Giữ nguyên hook `useXXPageList` để gọi service |
| **KHÔNG business logic trong UI** | ✅ Logic nằm trong hooks, page chỉ render |
| **data-qa attributes** | ✅ `DmRowActions` tự sinh `data-qa`, thêm thủ công cho các nút khác |
| **PAGE_ID + PAGE_FEATURES** | ✅ Giữ nguyên export |
| **Import order** | ✅ React → Shared → Feature-local |
| **Không dùng `any`** | ✅ Dùng DTO type cụ thể cho `useDmRowActions<T>()` |
| **Không hardcode URL** | ✅ Giữ nguyên service gọi `buildKetoanApiUrl()` |

### Cấu trúc feature sau refactor (KHÔNG thay đổi):

```
features/{nhom}/{ten-feature}/
├── types/           ← KHÔNG đụng
├── services/        ← KHÔNG đụng
├── hooks/           ← KHÔNG đụng
├── pages/
│   └── {Feature}Page.tsx   ← CHỈ sửa file này
├── dialogs/         ← KHÔNG đụng
├── components/      ← KHÔNG đụng (trừ khi cần thêm)
├── utils/           ← KHÔNG đụng
└── index.ts         ← KHÔNG đụng
```

---

## 10. Kiểm Tra Sau Refactor

Sau khi refactor một trang, kiểm tra:

- [ ] Page render đúng layout: Header → SearchToolbar → Table → Pagination
- [ ] Search hoạt động (debounce 800ms, reset page=1)
- [ ] Phân trang hoạt động (đổi page, đổi pageSize)
- [ ] Làm mới hoạt động
- [ ] Thêm mới / Sửa / Xem / Nhân bản / Xóa hoạt động
- [ ] Chọn nhiều dòng + Xóa hàng loạt hoạt động
- [ ] Xuất Excel hoạt động
- [ ] Thiết lập bảng (ẩn/hiện cột) hoạt động + lưu localStorage
- [ ] Sticky columns (checkbox trái, actions phải) hoạt động khi scroll ngang
- [ ] `data-qa` attributes đúng cho testing
- [ ] Không thay đổi behavior của dialog
- [ ] Không thay đổi API calls

---

## 11. Thứ Tự Refactor Ưu Tiên

Refactor theo thứ tự từ dễ đến khó (dựa trên độ phức tạp của DTO):

| Ưu tiên | Trang | Lý do |
|---------|-------|-------|
| 1 | `DonViTinhPage` | DTO đơn giản (4-5 fields) |
| 2 | `LoaiHangHoaPage` | DTO đơn giản |
| 3 | `TienTePage` | DTO đơn giản |
| 4 | `NganHangPage` | DTO đơn giản |
| 5 | `PhuongThucThanhToanPage` | DTO đơn giản |
| 6 | `KhoPage` | DTO đơn giản |
| 7 | `KyHieuChamCongPage` | DTO đơn giản |
| 8 | `LoaiChungTuPage` | DTO đơn giản |
| 9 | `LoaiTSCDPage` | DTO đơn giản |
| 10 | `MauHoaDonPage` | DTO đơn giản |
| 11 | `ThueTTDBPage` | DTO đơn giản |
| 12 | `ThueTNCNPage` | DTO đơn giản |
| 13 | `ThueTaiNguyenPage` | DTO đơn giản |
| 14 | `TaiKhoanNganHangPage` | DTO trung bình |
| 15 | `CongViecPage` | DTO trung bình |
| 16 | `DonViToChucPage` | DTO trung bình |
| 17 | `KhoanMucChiPhiPage` | DTO dạng cây (có parentId) |
| 18 | `KhoanMucNganSachPage` | DTO dạng cây (có parentId) |

---

## 12. Câu Hỏi Thường Gặp

### Q: Dialog có cần refactor không?
**A:** KHÔNG. Chỉ refactor page. Dialog giữ nguyên UI hiện tại (vẫn dùng shadcn/ui form components).

### Q: Hook `useXXPageList` có cần sửa không?
**A:** KHÔNG. Hook đã trả về đầy đủ `{ items, total, page, limit, loading, refreshing, search, setSearch, setPage, setLimit, handleRefresh, refetch }`. Pattern mới dùng chính xác các props này.

### Q: Làm sao kiểm tra sticky columns hoạt động?
**A:** Thu hẹp trình duyệt hoặc thêm nhiều cột visible qua Table Settings để kích hoạt scroll ngang. Cột checkbox phải luôn thấy bên trái, cột actions luôn thấy bên phải.

### Q: Có cần thêm `handleBulkDelete` vào hook form không?
**A:** Nếu hook `useXXDialogForm` chưa có `handleBulkDelete`, cần thêm method này. Pattern: gọi API delete nhiều id, trả về boolean.

### Q: Trang có trạng thái (isActive) thì hiển thị thế nào?
**A:** Dùng `CELL_VALUE` để map: `isActive: (i) => i.isActive ? 'Đang dùng' : 'Ngừng dùng'`. Nếu muốn giữ badge màu, dùng `CELL_CLASS` và render trong `DmTableCell` với `cn()` conditional.
