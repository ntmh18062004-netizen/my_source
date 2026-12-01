---
name: them-nhanh-fk
description: 'Thêm nút "+" tạo nhanh và nút edit nhanh bên cạnh dropdown FK trong form/dialog. Dùng khi: dropdown chọn đơn vị tính, danh mục, thuế VAT, hoặc bất kỳ trường FK nào — để user tạo mới hoặc chỉnh sửa item mà không cần rời dialog. Không dùng cho enum cố định (loại sản phẩm, trạng thái, kiểu hóa đơn...).'
---

# Thêm Nhanh & Sửa Nhanh FK — Quick Create / Quick Edit Foreign Key

## Quy Tắc Dấu "+" Trong TableSearchCombobox

| Thành phần | Mặc định | Khi user yêu cầu thêm dấu "+" |
|-----------|---------|------------------------------|
| `SearchCombobox` | Không có "+" | Thêm nút "+" bên cạnh (pattern them-nhanh-fk) |
| `TableSearchCombobox` | **Không có "+"** | Dấu "+" nằm **TRONG** chính component `TableSearchCombobox` |
| Input text / textarea | Không có "+" | Không áp dụng |

> **Giải thích:** `TableSearchCombobox` mặc định không có dấu "+". Khi user yêu cầu "thêm dấu + trong TableSearchCombobox", nghĩa là bật tính năng quick-create **tích hợp sẵn bên trong** component (thường qua prop `showCreateButton` hoặc tương tự), không phải thêm nút riêng bên cạnh như `SearchCombobox`.

---

## Khi nào dùng / không dùng them-nhanh-fk (cho SearchCombobox)

| Dùng ✅ | Không dùng ❌ |
|---------|-------------|
| `SearchCombobox` load từ API (đơn vị tính, danh mục, thuế VAT...) | Enum cố định (`1|2|3`, `SanPhamType`, `InvoiceType`...) |
| FK có màn hình quản lý riêng | Dropdown có < 5 lựa chọn cố định |
| | `TableSearchCombobox` — dấu "+" nằm trong component, không dùng pattern này |

> **Quy tắc:** Nếu đã thêm nút tạo nhanh, **phải thêm luôn** nút edit nhanh — vì user cần sửa dữ liệu sai mà không rời form.

---

## Checklist Tạo Nhanh (4 Bước)

### Bước 1 — Thêm `reloadOptions` vào hook trả về options

```ts
// useSomethingFormOptions.ts
const reloadOptions = useCallback(async () => {
  // gọi API load lại options, setState
}, [])

useEffect(() => { reloadOptions() }, [reloadOptions])

return { options, loadingOptions, reloadOptions }  // ← export reloadOptions
```

### Bước 2 — Cập nhật `onSuccess` của form hook + dialog con TRUYỀN `createdId`

```ts
// useCreateXxxForm.ts
// Đổi: onSuccess: () => void  →  onSuccess: (createdId?: string) => void
const response = await XxxApiService.create(data)
onSuccess(response.data?.id)
```

```tsx
// CreateXxxDialog.tsx — props
interface Props {
  onSuccess: (createdId?: string) => void
}
// Truyền qua hook:
useCreateXxxForm({ onSuccess: (id) => { onOpenChange(false); onSuccess(id) } })
```

### Bước 3 — Thêm nút + Tooltip vào form cha

```tsx
// Trong dialog cha, thêm handler:
const handleXxxCreated = async (createdId?: string) => {
  await reloadOptions()
  if (createdId) setFormData(p => ({ ...p, xxxId: createdId }))
}

// CSS class chuẩn cho nút thêm nhanh
const quickCreateBtnClass = 'h-7 w-7 rounded-full p-0 text-[#1565C0] bg-blue-50 hover:bg-[#1565C0] hover:text-white hover:shadow-md hover:scale-105 transition-all duration-200'

// UI — label row:
<div className='flex items-center justify-between'>
  <Label>Đơn vị tính <span className='text-red-500'>*</span></Label>
  <Tooltip>
    <TooltipTrigger asChild>
      <Button type='button' variant='ghost' size='sm'
        className={quickCreateBtnClass}
        data-qa='btn_tao_nhanh_don_vi_tinh'
        onClick={() => setShowCreateDonViTinh(true)}>
        <Plus className='h-4 w-4' />
      </Button>
    </TooltipTrigger>
    <TooltipContent>Tạo mới đơn vị tính</TooltipContent>
  </Tooltip>
</div>
```

### Bước 4 — Mount dialog con SAU `</Dialog>` chính

```tsx
{/* Dialog con — đặt ngoài Dialog chính để tránh z-index conflict */}
<CreateXxxDialog
  open={showCreateXxx}
  onOpenChange={setShowCreateXxx}
  onSuccess={handleXxxCreated}
/>
```

---

## Checklist Sửa Nhanh (3 Bước bổ sung)

> Thực hiện SAU khi đã hoàn thành 4 bước tạo nhanh.

### Bước 5 — Thêm `fetchXxxForEdit` vào hook

Dùng `getById` của API service để lấy full document:

```ts
// Trong hook (ví dụ useMHDonMuaHangDetail.ts)
const fetchXxxForEdit = useCallback(async (id: string): Promise<XxxDocument | null> => {
  try {
    const res = await XxxApiService.getById(id)
    return (res as unknown as { data?: XxxDocument }).data ?? null
  } catch { return null }
}, [])

// Export ra return của hook
return { ..., fetchXxxForEdit }
```

> Nếu `XxxApiService` chưa có `getById`, phải thêm vào service trước:
> ```ts
> async getById(id: string): Promise<GetXxxByIdResponse> {
>   return (await apiGet(buildBaseIndexUrl(`${BASE_PATH}/${id}`))).json()
> },
> ```

### Bước 6 — Thêm state + nút edit vào UI

**Kỹ thuật hover:** wrap container bằng `group/[tên]` div, nút edit dùng `opacity-0 group-hover/[tên]:opacity-100`.

**Nút edit chỉ hiển thị khi đã có giá trị** (`form.xxxId` khác rỗng).

```tsx
// State trong component:
const [editXxxItem, setEditXxxItem] = useState<XxxDocument | null>(null)

// CSS class chuẩn cho nút edit nhanh (amber)
const quickEditBtnClass = 'h-6 w-6 rounded-full p-0 text-amber-600 bg-amber-50 hover:bg-amber-600 hover:text-white opacity-0 group-hover/xxx:opacity-100 transition-opacity'

// UI — label row (kết hợp cả edit + create):
<div className='space-y-1.5 group/xxx'>           {/* ← group wrapper */}
  <div className='flex items-center justify-between'>
    <Label>Đơn vị tính <span className='text-red-500'>*</span></Label>
    <div className='flex items-center gap-1'>

      {/* Nút edit — chỉ hiện khi có giá trị */}
      {form.xxxId && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type='button' variant='ghost' size='sm'
              data-qa='btn_sua_don_vi_tinh'
              className={quickEditBtnClass}
              onClick={async () => {
                const item = await fetchXxxForEdit(form.xxxId)
                if (item) setEditXxxItem(item)
              }}>
              <Pencil className='h-3 w-3' />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Chỉnh sửa đơn vị tính</TooltipContent>
        </Tooltip>
      )}

      {/* Nút tạo nhanh */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type='button' variant='ghost' size='sm'
            data-qa='btn_tao_nhanh_don_vi_tinh'
            className={quickCreateBtnClass}
            onClick={() => setShowCreateDonViTinh(true)}>
            <Plus className='h-3.5 w-3.5' />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Tạo mới đơn vị tính</TooltipContent>
      </Tooltip>

    </div>
  </div>
  <SearchCombobox ... />
</div>
```

> **Thứ tự nút:** edit (amber) trước → create (blue) sau.

### Bước 7 — Mount EditXxxDialog

```tsx
{/* Dialog chỉnh sửa — đặt ngoài Dialog chính, cùng chỗ với CreateXxxDialog */}
<EditXxxDialog
  open={!!editXxxItem}
  onOpenChange={open => { if (!open) setEditXxxItem(null) }}
  item={editXxxItem}
  onSuccess={() => setEditXxxItem(null)}
/>
```

> Nếu `EditXxxDialog` yêu cầu prop danh sách phụ (ví dụ `nhomNhaCungCapList`), load danh sách đó một lần khi mount trong hook, rồi truyền vào dialog.

---

## Import cần thêm vào dialog / page cha

```ts
import { Plus, Pencil } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip'
import { CreateXxxDialog } from '../../xxx/dialogs/CreateXxxDialog'
import { EditXxxDialog } from '../../xxx/dialogs/EditXxxDialog'
import type { XxxDocument } from '../../xxx/types/xxx.types'
```

---

## Quy Tắc

### Tạo nhanh
- **1 field FK → 1 state boolean** để mở dialog tạo: `showCreateXxx`
- **Auto-select sau tạo**: luôn `reloadOptions()` trước, rồi mới `setFormData()`
- **Tooltip text**: dùng `"Tạo mới [tên field]"` — không dùng "Thêm nhanh"
- **`data-qa`**: `btn_tao_nhanh_[ten_field]`
- **Dialog con mount ngoài `</Dialog>`** chính — tránh z-index bị che
- **Không dùng** nút này cho enum cố định — xác nhận bằng cách kiểm tra field có gọi API load không

### Sửa nhanh
- **1 field FK → 1 state `XxxDocument | null`** để mở dialog edit: `editXxxItem` (`null` = đóng, có giá trị = mở)
- **Không dùng state boolean riêng** cho edit dialog — dùng `!!editXxxItem` làm prop `open`
- **Nút edit chỉ render khi đã có giá trị** — `{form.xxxId && <button...>}`
- **Hover reveal** bằng `group/[tên]` trên wrapper + `opacity-0 group-hover/[tên]:opacity-100` trên nút
- **Thứ tự nút trong label row:** edit (amber, Pencil) → create (blue, Plus)
- **`data-qa`**: `btn_sua_[ten_field]`
- **`fetchXxxForEdit`** gọi `getById` — nếu service chưa có `getById` thì thêm vào service trước
- **Prop danh sách phụ** của EditDialog (ví dụ `nhomList`) → load một lần trong hook bằng `useEffect`, truyền qua props
