---
name: tao-bang-data
description: 'Tạo hoặc chuyển đổi bảng dữ liệu có thể chỉnh sửa (EditableDataTable) trong KetoanApp. Đầu vào: danh sách cột (key, label, type: input|select|display, options, width) + vị trí hiển thị. Tự động sinh state rows, hàm updateCell, gắn component vào đúng chỗ trong dialog/page.'
argument-hint: 'Mô tả bảng cần tạo. VD: Bảng thành phần sản phẩm với 3 cột: Mã (input, 25%), Tên (input), Loại (select: "NVL"/"TPH"/"BTP"). Đặt trong DTTHCPFormDialog.tsx thay bảng cũ.'
---

# Tạo Bảng Dữ Liệu Có Thể Chỉnh Sửa (`EditableDataTable`)

> **Component:** `src/modules/KetoanApp/components/EditableDataTable.tsx`
> **Export từ:** `@/modules/KetoanApp/components`
> **Foundation:** Dùng `DmFormInput` (input) và Radix `Select` (select) inline trong cell

---

## 0. Tổng Quan

`EditableDataTable` là bảng dữ liệu chỉnh sửa trực tiếp (không cần toggle edit/view per-row).
Mỗi hàng có icon xóa ở cuối. Nút "Thêm dòng" ở dưới bảng.

| Tính năng | Mô tả |
|-----------|-------|
| **Loại cell** | `input` (mặc định), `select` (dropdown), `display` (read-only cố định) |
| **Read-only mode** | `isReadonly={true}` → ẩn icon xóa + nút thêm, cell hiện text |
| **Disable từng cell** | `disabled: true` trên column def → ô đó hiển thị text thay vì input/select |
| **Custom cell** | `render: (value, row, idx) => ReactNode` — override toàn bộ cell |
| **Generic type** | `EditableDataTable<MyRowType>` để type-safe |
| **Phân trang** | `pageSize` (default 20) — tự động hiện `DmTablePagination` khi `rows.length > pageSize` |

---

## 1. Phân Tích Input Người Dùng

Khi người dùng gọi `/tao-bang-data`, phân tích các thông tin sau:

### 1.1 Danh Sách Cột

| Thông tin cần lấy | Ví dụ |
|-------------------|-------|
| `key` — tên field trong object | `productCode`, `type` |
| `label` — tiêu đề cột | `"Mã thành phẩm"`, `"Loại"` |
| `type` — loại cell | `input` / `select` / `display` |
| `width` (tuỳ chọn) | `"25%"`, `"120px"` |
| `placeholder` (tuỳ chọn) | `"Nhập mã..."` |
| `disabled` (tuỳ chọn) | `true` — hiển thị text readonly |
| `options` — bắt buộc nếu `type=select` | `[{ value: 'NVL', label: 'Nguyên vật liệu' }]` |

### 1.2 Vị Trí Đặt Bảng

- **File đích**: đường dẫn đầy đủ
- **Chế độ**: `tạo mới` (thêm section mới) hoặc `chỉnh sửa` (thay bảng hiện có)
- **Vị trí cụ thể**: trong form, trong tab nào, sau field nào

---

## 2. Quy Trình Thực Hiện

### Bước 1 — Đọc file đích

Đọc file cần sửa để hiểu:
- Interface props + state hiện có
- Hook được dùng (nếu có)
- Vị trí chính xác để chèn bảng

### Bước 2 — Xác Định Row Type

Định nghĩa type cho một hàng trong bảng:

```typescript
// Nếu bảng là một phần của form dialog: thêm vào file types hoặc khai báo inline
interface MyTableRow {
  key: string          // dùng nội bộ để track row, tự sinh bằng crypto.randomUUID()
  productCode: string
  productName: string
  type: string
}
```

> ⚠️ Nếu rows cần sync với BE DTO, kiểm tra BE type trước. Không tự thêm field vào DTO.

### Bước 3 — Thêm State

Trong component chứa bảng, thêm state:

```typescript
const [myRows, setMyRows] = useState<MyTableRow[]>([])

function createEmptyRow(): MyTableRow {
  return { key: crypto.randomUUID(), productCode: '', productName: '', type: '' }
}
```

Nếu dùng hook form (pattern `useXxxDialogForm`), thêm state vào hook thay vì component.

### Bước 4 — Import và Đặt Component

```typescript
import { EditableDataTable, EditableColumnDef } from '@/modules/KetoanApp/components'
```

```tsx
// Khai báo columns (đặt ngoài component hoặc useMemo nếu cần)
const MY_TABLE_COLUMNS: EditableColumnDef<MyTableRow>[] = [
  { key: 'productCode', label: 'Mã thành phẩm', width: '25%' },
  { key: 'productName', label: 'Tên thành phẩm' },
  {
    key: 'type',
    label: 'Loại',
    type: 'select',
    width: '160px',
    options: [
      { value: 'NVL', label: 'Nguyên vật liệu' },
      { value: 'TPH', label: 'Thành phẩm' },
    ],
  },
]

// Trong JSX — thêm label section nếu cần:
<div className='space-y-2'>
  <span className='text-[13px] font-bold text-gray-700'>Tên section</span>
  <EditableDataTable<MyTableRow>
    columns={MY_TABLE_COLUMNS}
    rows={myRows}
    onChange={setMyRows}
    isReadonly={isReadonly}
    createEmptyRow={createEmptyRow}
    emptyText='Chưa có dữ liệu'
    data-qa='tbl_my_table'
  />
</div>
```

---

## 3. Chỉnh Sửa Bảng Hiện Có (Convert Mode)

Khi người dùng muốn chuyển bảng `<table>` hiện có sang `EditableDataTable`:

1. **Đọc bảng cũ** — lấy danh sách cột, key, type từ code hiện tại
2. **Giữ nguyên state/hook** — chỉ thay phần JSX `<table>...</table>` bằng `<EditableDataTable>`
3. **Map column defs** từ các `<th>` và `<td>` hiện tại
4. **Map `createEmptyRow`** từ hàm `addRow`/`addCostingItem` hiện có
5. **Map `onChange`** từ `setXxx` hiện có
6. **Xóa code bảng cũ** sau khi xác nhận đã map đủ

---

## 4. Style Reference

Bảng dùng style khớp với các bảng detail trong KetoanApp:

| Element | Class |
|---------|-------|
| Wrapper | `rounded-[8px] overflow-hidden` (không border) |
| Header row | `bg-[#f0f2f6] border-t border-b border-[#B7BCC3]` |
| Header cell | `text-left px-3 py-2 font-semibold text-black border-r border-dashed border-[#B7BCC3]/50 last:border-r-0` |
| Body row | `border-b border-[#e9ecef] last:border-b-0 hover:bg-gray-50/50` |
| Body cell | `px-2 py-1.5 text-gray-800 border-r border-dashed border-[#B7BCC3]/50 last:border-r-0` |
| Delete button | `h-6 w-6 p-0 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-[6px]` |
| Add button | `self-start rounded-[8px] text-primary border-primary/40 hover:bg-primary/5 h-7 text-[12px]` |
| Pagination | `DmTablePagination` — tự động hiện khi `rows.length > pageSize` (default 10) |

---

## 5. Ví Dụ Đầy Đủ — Bảng Thành Phần Sản Phẩm

```tsx
// types
interface ProductComponentRow {
  _key: string
  code: string
  name: string
  unitType: string
}

// columns (đặt ngoài component)
const PRODUCT_COMPONENT_COLS: EditableColumnDef<ProductComponentRow>[] = [
  { key: 'code', label: 'Mã', width: '25%' },
  { key: 'name', label: 'Tên thành phần' },
  {
    key: 'unitType',
    label: 'Đơn vị tính',
    type: 'select',
    width: '150px',
    options: [
      { value: 'cai', label: 'Cái' },
      { value: 'kg', label: 'Kg' },
      { value: 'lit', label: 'Lít' },
    ],
  },
]

// trong component
const [components, setComponents] = useState<ProductComponentRow[]>([])
function createEmptyComponent(): ProductComponentRow {
  return { _key: crypto.randomUUID(), code: '', name: '', unitType: '' }
}

// JSX
<div className='space-y-2'>
  <span className='text-[13px] font-bold text-gray-700'>Thành phần sản phẩm</span>
  <EditableDataTable<ProductComponentRow>
    columns={PRODUCT_COMPONENT_COLS}
    rows={components}
    onChange={setComponents}
    isReadonly={isReadonly}
    createEmptyRow={createEmptyComponent}
    data-qa='tbl_components'
  />
</div>
```

---

## 6. Custom Cell — Dùng `render`

Khi cần hiển thị component phức tạp hơn trong cell (VD: `TableSearchCombobox`, checkbox, badge):

> ⚠️ **Không dùng `compact`** với `TableSearchCombobox` trong cell — để input giữ chiều cao `h-8` mặc định, đồng bộ với các ô `DmFormInput` khác.

```typescript
{
  key: 'accountCode',
  label: 'Tài khoản',
  width: '200px',
  render: (value, row, idx) => (
    isReadonly
      ? <span>{String(value ?? '-')}</span>
      : <TableSearchCombobox
          value={String(value ?? '')}
          onSelect={(v) => updateRow(idx, 'accountCode', v)}
          // ...
        />
  ),
}
```

> **Readonly behavior:** Khi `isReadonly={true}`, tất cả ô input/select tự động hiển thị dạng text (không hiển thị input disabled). `render` tự kiểm tra `isReadonly` để quyết định render text hay component tương tác.
> **Disable từng cell:** Set `disabled: true` trong column def để vô hiệu hóa từng ô — ô đó hiển thị dạng text thay vì input/select.

---

## 7. Checklist Trước Khi Kết Thúc

- [ ] Import `EditableDataTable`, `EditableColumnDef` từ `@/modules/KetoanApp/components`
- [ ] Row type có đủ field khớp với `columns[].key`
- [ ] `createEmptyRow` trả về object khớp row type với giá trị rỗng
- [ ] `data-qa` đặt trên `<EditableDataTable>` (format: `tbl_<ten_bang>`)
- [ ] `isReadonly` được truyền từ prop/context
- [ ] `pageSize` được set nếu muốn phân trang (mặc định 20)
- [ ] Nếu convert bảng cũ: đã xóa code `<table>` cũ

---

## 8. Tách Bảng Thành Component Tái Sử Dụng

Khi bảng cần được dùng ở nhiều nơi (nhiều dialog/page), tách thành component riêng:

### Cấu trúc file

```
feature/
  dialogs/
    CostingItemsTable.tsx   ← component bảng
    DTTHCPFormDialog.tsx    ← dialog dùng component
```

### Pattern component

```tsx
// CostingItemsTable.tsx
import { EditableDataTable, EditableColumnDef } from '@/modules/KetoanApp/components'
import type { MyRowType } from '../types'

/** Cột — export để nơi khác tái sử dụng nếu cần */
export const MY_TABLE_COLUMNS: EditableColumnDef<Record<string, unknown>>[] = [
  { key: 'code', label: 'Mã', width: '25%' },
  { key: 'name', label: 'Tên' },
]

/** Tạo dòng rỗng */
export function createEmptyRow(): Record<string, unknown> {
  return { _key: crypto.randomUUID(), code: '', name: '' }
}

interface Props {
  rows: MyRowType[]
  onChange: (rows: MyRowType[]) => void
  isReadonly?: boolean
}

export function MyTableName({ rows, onChange, isReadonly }: Props) {
  return (
    <EditableDataTable
      columns={MY_TABLE_COLUMNS}
      rows={rows as unknown as Record<string, unknown>[]}
      onChange={(r) => onChange(r as unknown as MyRowType[])}
      isReadonly={isReadonly}
      createEmptyRow={createEmptyRow}
      emptyText='Chưa có dữ liệu'
      data-qa='tbl_my_table'
    />
  )
}
```

### Sử dụng trong dialog

```tsx
import { MyTableName } from './MyTableName'

// Trong JSX — gọn, không cần columns/createEmptyRow inline
<MyTableName rows={items} onChange={setItems} isReadonly={isReadonly} />
```

> **Lưu ý:** Component bảng chỉ wrap `EditableDataTable` với columns cố định. Không chứa label section (`<span>Tiêu đề</span>`) — để dialog tự quyết định layout.
