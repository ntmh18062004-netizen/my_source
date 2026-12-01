---
description: Tạo Master Page (trang danh sách) pattern mới — dùng DmPageHeader + DmSearchToolbar + DmTable + DmTablePagination + DmRowActions + shared hooks. Đọc trước refactor-ketoan-crud-page/SKILL.md + tao-ui-giao-dien + filter-phan-trang.
---

# Tạo Master Page (Pattern Mới) — [Tên tính năng]

| Thuộc tính | Giá trị |
|------------|--------|
| Page file | `{Name}Page.tsx` |
| shortName | [VD: DonViTinh] |
| Portal | [KetoanApp/Business/Admin/...] |
| API list | `GET /api/{endpoint}` (params: keyword, page, pageSize, ...) |
| Cột | [tên cột + kiểu dữ liệu] |
| Thao tác | [View/Edit/Delete/Clone] |

---

## 1. Kiến Trúc Page Pattern Mới

### Layout tổng thể

```
┌──────────────────────────────────────────────────┐
│ DmPageHeader (title + mô tả + nút Thêm mới)       │
├──────────────────────────────────────────────────┤
│ ┌──────────────────────────────────────────────┐ │
│ │ DmSearchToolbar (search + Refresh/Export/⚙)  │ │
│ │ hoặc BulkActionBar (khi có dòng được chọn)    │ │
│ ├──────────────────────────────────────────────┤ │
│ │ DmTable (fixed layout, scroll sync, sticky)   │ │
│ │  ├── DmTableHeader (bg #f0f2f6)              │ │
│ │  │    ├── Checkbox column (sticky left)       │ │
│ │  │    └── DmTableHead (có pinned prop)        │ │
│ │  └── DmTableBody (bg white, hover gray-50)    │ │
│ │       ├── DmTableRow (group relative)          │ │
│ │       │    ├── DmTableCell (checkbox, sticky)  │ │
│ │       │    ├── DmTableCell (cell value)        │ │
│ │       │    └── Action overlay (hover hiện)     │ │
│ │       └── Loading / Empty state               │ │
│ ├──────────────────────────────────────────────┤ │
│ │ DmTablePagination (page size + nav)           │ │
│ ├──────────────────────────────────────────────┤ │
│ │ Ghost scrollbar (đồng bộ scroll ẩn)           │ │
│ └──────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────┘
```

### Container chính

```tsx
<div className='bg-[#e8ecf1] flex flex-col gap-1 h-full'>
  <DmPageHeader ... />
  <div className='flex-1 min-h-0 px-3 md:px-6 pb-3'>
    <div className='h-full flex flex-col bg-white rounded-xl overflow-hidden'>
      {/* Search toolbar / BulkActionBar */}
      {/* Table + scroll sync */}
      {/* Pagination */}
    </div>
  </div>
</div>
```

---

## 2. Component Shared (KetoanApp)

```tsx
import {
  DmPageHeader,          // Title + actions slot
  DmSearchToolbar,       // Search input + extra actions (Refresh, Export, Settings)
  DmTable,               // Table container (fixed layout)
  DmTableHeader,         // <thead>
  DmTableHeaderRow,      // Header row (bg #f0f2f6, no border)
  DmTableHead,           // <th> + pinned indicator
  DmTableBody,           // <tbody>
  DmTableRow,            // Body row (bg white, border, hover gray-100/30)
  DmTableCell,           // <td> (text 13px, padding)
  DmTablePagination,     // Phân trang (row count + page-size + nav)
  DmRowActions,          // Row action buttons (ghost, icon, variant color)
} from '@/modules/KetoanApp/components'
```

---

## 3. Shared Hooks

```tsx
import { useTableLayout, useDmRowActions, useExcelExport, useBulkSelection } from '@/shared/hooks'
import { useTableSettings } from '@/shared/hooks/useTableSettings'
```

### 3.1 `useTableSettings(tableId, allColumns, defaultVisibleCount?)`
- Quản lý cấu hình hiển thị cột (visible/hidden, thứ tự, độ rộng).
- Lưu vào localStorage key `table_settings_{tableId}`.
- Trả về: `{ columns, visibleColumns, saveSettings, restoreDefaults }`.

### 3.2 `useTableLayout(visibleColumns)`
- Tính toán sticky column offset (pinned `left`) và `minTableWidth`.
- Đồng bộ scroll giữa table và ghost scrollbar.
- Trả về: `{ colsForRender, minTableWidth, colSpanAll, tableRef, ghostRef, onTableScroll, onGhostScroll }`.

### 3.3 `useDmRowActions<T>(options)`
- Tạo row actions (View, Edit, Clone, Delete) với `data-qa` tự động.
- Hỗ trợ `canView`, `canEdit`, `canClone`, `canDelete`, `extraActions`.

### 3.4 `useExcelExport<T>({ fileName, columns, data, cellValue })`
- Xuất dữ liệu ra `.xlsx`, tự động lấy header từ `visibleColumns`.

### 3.5 `useBulkSelection()`
- Quản lý chọn nhiều dòng (checkbox).
- Trả về: `{ selectedIds, selectedCount, toggle, toggleAll, isSelected, isAllSelected, isIndeterminate, clear }`.

---

## 4. Quy Tắc Bắt Buộc

1. **Hook chứa toàn bộ logic** — page chỉ render UI
2. **Nút Làm mới** trong `DmSearchToolbar` extraActions với `RefreshCw` + `animate-spin`
3. **Phân trang** dùng `DmTablePagination` server-side
4. **Cột số** `text-right`, tiền `formatCurrency()`, ngày `formatDate()`
5. **`data-qa`** cho mọi input, button, row action
6. **Debounce 800ms**, reset page khi filter thay đổi, pageSize localStorage
7. **Bulk selection** qua checkbox column (sticky left)
8. **Action overlay** hiện khi hover row (không dùng cột Thao tác cố định)
9. **Sticky columns** cho các cột pinned (checkbox + code)
10. **Ghost scrollbar** đồng bộ scroll với table

---

## 5. Column Constants (`ALL_COLUMNS`)

Trong `src/shared/constants/table-settings.const.ts`:

```typescript
import { ColumnSetting } from "../hooks/useTableSettings"

export const XX_ALL_COLUMNS: ColumnSetting[] = [
  { id: 'code',  field: 'code',  title: 'Mã',       visible: true,  width: 180, order: 0, pinned: 'left' },
  { id: 'name',  field: 'name',  title: 'Tên',       visible: true,  width: 360, order: 1, pinned: null },
  { id: 'field3', field: 'field3', title: 'Cột 3',    visible: false, width: 200, order: 2, pinned: null },
  // ...
]
```

Quy tắc:
- `id`: unique (kebab-case nếu cần)
- `field`: tên field DTO (camelCase)
- `title`: tiêu đề hiển thị (tiếng Việt)
- `visible`: `true` cho 3-5 cột mặc định, `false` cho còn lại
- `width`: độ rộng cột (px)
- `order`: 0-based
- `pinned`: `'left'` nếu sticky trái, `null` nếu không

---

## 6. Cấu Trúc File

```
pages/{Name}Page.tsx                    ← layout + gọi hooks (CHỈ file này được sửa)
hooks/use{SN}.page.list.ts              ← filter, data, pagination, refresh (KHÔNG đụng)
hooks/use{SN}.dlg.form.ts              ← form submit, delete (KHÔNG đụng)
types/{SN}.types.api.ts / .ui.ts       ← DTO (KHÔNG đụng)
services/{SN}ApiService.ts             ← Gọi API (KHÔNG đụng)
dialogs/{SN}Dialog.tsx                 ← Dialog form (KHÔNG đụng)

shared/constants/table-settings.const.ts ← THÊM constant {FEATURE}_ALL_COLUMNS
```

---

## 7. Template Page Đầy Đủ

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
import { cn } from '@/shared/components/ui/utils'
import { useTableLayout, useDmRowActions, useExcelExport, useBulkSelection } from '@/shared/hooks'
import { useTableSettings } from '@/shared/hooks/useTableSettings'
import { XX_ALL_COLUMNS } from '@/shared/constants/table-settings.const'
import { TableSettingsPanel } from '@/shared/components/table-settings/TableSettingsPannel'
import type { XxDto } from '../types'

// ── Page ID & Permissions ──────────────────────────────────────────────────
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

// ── Cell value & class mappers ─────────────────────────────────────────────
const CELL_VALUE: Record<string, (item: XxDto) => string> = {
  code:        (i) => i.code || '-',
  name:        (i) => i.name || '-',
  description: (i) => i.description || '-',
  isActive:    (i) => i.isActive ? 'Đang dùng' : 'Ngừng dùng',
}

const CELL_CLASS: Record<string, string> = {
  code: 'font-medium text-black',
  name: 'font-medium text-black uppercase',
}

// ── Page Component ─────────────────────────────────────────────────────────
export default function XxFeaturePage() {
  // Business hooks (GIỮ NGUYÊN từ pattern cũ)
  const {
    items, total, page, limit,
    loading, refreshing, search,
    setSearch, setPage, setLimit,
    handleRefresh, refetch,
  } = useXXPageList()

  // Shared UI hooks (MỚI)
  const { columns, visibleColumns, saveSettings, restoreDefaults } = useTableSettings({
    tableId: 'xx-feature',
    allColumns: XX_ALL_COLUMNS,
    defaultVisibleCount: 5,
  })

  const {
    colsForRender, minTableWidth, colSpanAll,
    tableRef, ghostRef, onTableScroll, onGhostScroll,
  } = useTableLayout(visibleColumns)

  const { handleExport: handleExportToExcel, exporting } = useExcelExport({
    fileName: 'xx-feature',
    columns: visibleColumns,
    data: items,
    cellValue: CELL_VALUE,
  })

  const selection = useBulkSelection()

  // Dialog states (GIỮ NGUYÊN)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState<XxDto | null>(null)
  const [deleteItem, setDeleteItem] = useState<XxDto | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const { handleDelete, handleBulkDelete, submitting: deleting } = useXXDialogForm(null)

  // Row actions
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

  // ── Render ───────────────────────────────────────────────────────────────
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

          {/* Bulk action bar hoặc search toolbar */}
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
                  <DmTableRow key={item.id} data-qa='xx-feature-row' className='group relative'>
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

                    {/* Action overlay — floating trên row khi hover */}
                    <div className='absolute right-0 top-0 bottom-0 flex items-center pr-2 bg-gradient-to-l from-white via-white/90 to-transparent pl-12 opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-10'>
                      <DmRowActions actions={getRowActions(item)} />
                    </div>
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

          {/* Ghost scrollbar đồng bộ */}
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

## 8. Tổng Hợp Các Thay Đổi So Với Pattern Cũ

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
| STT column | Checkbox column + `BulkActionBar` |
| Cột action sticky right | Action overlay `absolute` khi hover (`opacity-0 group-hover:opacity-100`) |
| `colSpanAll + 1` (loading/empty) | `colSpanAll` (không còn +1) |
| Không có column settings | `useTableSettings` + `TableSettingsPanel` |
| Không có export excel | `useExcelExport` |
| Không có bulk selection | `useBulkSelection` + checkbox |

---

## 9. Những Thứ KHÔNG Được Thay Đổi

| Tầng | File | Lý do |
|------|------|-------|
| **Hooks** | `use{Feature}.page.list.ts` | Business logic: fetch, search, pagination |
| **Hooks** | `use{Feature}.dlg.form.ts` | Form submit, delete |
| **Services** | `{Feature}ApiService.ts` | Gọi API backend |
| **Types** | `{Feature}.types.api.ts` / `.ui.ts` | DTO, interfaces |
| **Dialogs** | `{Feature}Dialog.tsx` | Form dialog |
| **Route** | `routeConfig.tsx` | Route path |
| **Barrel exports** | `index.ts` | Export paths |

---

## 10. Checklist Before Commit

- [ ] Debounce 800ms trong hook list, reset page khi filter đổi
- [ ] `data-qa` đầy đủ: `btn_them_moi`, `btn_lam_moi`, `btn_xuat_excel`, `btn_thiet_lap_bang`, `tbl_danh_sach`
- [ ] `DmRowActions` tự sinh `data-qa` (không cần thêm thủ công)
- [ ] Empty state + Loading state
- [ ] Checkbox column sticky left
- [ ] Action overlay hover, không dùng cột Thao tác cố định
- [ ] Ghost scrollbar đồng bộ
- [ ] `CELL_VALUE` map đầy đủ các field trong `ALL_COLUMNS`
- [ ] `{FEATURE}_ALL_COLUMNS` đã thêm vào `table-settings.const.ts`
- [ ] `PAGE_ID` + `PAGE_FEATURES` export đúng
- [ ] `colSpanAll` không còn +1
- [ ] Compile không lỗi, TypeScript check pass
