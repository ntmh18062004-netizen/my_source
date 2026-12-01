---
name: clone-ui-flow
description: 'Clone UI flow: vào trang → click nút "Thêm" → chỉ clone dialog/popup xuất hiện. Trích xuất: form fields, buttons, table trong dialog, tabs. Dùng khi: cần phân tích dialog tạo mới của một trang danh mục hoặc nghiệp vụ, không cần phân tích toàn bộ trang. Kế thừa clone-web-playwright/SKILL.md cho phần auth session và extract functions.'
argument-hint: 'URL trang + mô tả dialog cần clone. VD: https://actasp.misa.vn/app/DI/DIProjectWorkCategory'
---

# Clone UI Flow — Chỉ Clone Dialog Khi Bấm "Thêm"

> **Mục tiêu:** Vào trang đích → tự động bấm nút "Thêm" → chỉ clone dialog/popup xuất hiện → trích xuất fields, buttons, table, tabs.

---

## 🏗️ Component Catalog — SASUCO Invoice (Tham Chiếu Từ Code Thực Tế)

> **Nguồn tham khảo:** `PTDialog.tsx` (full-screen dialog Phiếu thu) + `KhachHangPage.tsx` (master page pattern mới)

### A. Dialog Pattern — PTDialog.tsx (Full-Screen, 3 Mode: View/Create/Edit)

**Dialog Wrapper:**
```tsx
import { Dialog, DialogContent } from '@/shared/components/ui/dialog'

<Dialog open={open} onOpenChange={onOpenChange}>
  <DialogContent
    maxWidth='none'
    className='w-[100vw] max-w-[100vw] h-[100vh] max-h-[100vh] p-0 gap-0 
      rounded-none shadow-[0_5px_20px_rgba(0,0,0,0.1)] border-0 
      flex flex-col bg-white overflow-hidden [&>button:first-child]:hidden'
  >
    {/* Header + Body + Footer */}
  </DialogContent>
</Dialog>
```
> `[&>button:first-child]:hidden` = ẩn nút X mặc định của Radix, tự làm nút close riêng.

**Dialog Header** (flex, title + select + tổng tiền + nút X):

> ⚠️ **Title:** Luôn `text-[20px]` cho toàn bộ dialog title.

```tsx
<div className='flex items-center justify-between px-5 py-3.5 bg-white flex-shrink-0 border-b border-[#B7BCC3]'>
  <div className='flex items-center gap-3'>
    <span className='font-semibold text-black text-[20px]'>Thu tiền {formData.refNo}</span>
    {isReadOnly ? <span>{label}</span> : <Select>...</Select>}
  </div>
  <div className='flex items-center gap-4'>
    <div className='text-right'>
      <div className='text-[11px] text-black leading-tight'>Tổng tiền</div>
      <div className='font-bold text-base text-black'>{formatCurrency(totalAmount)}</div>
    </div>
    <Button variant='ghost' size='sm' data-qa='btn_dong_dialog' 
      className='h-7 w-7 p-0 text-black hover:text-black hover:bg-gray-100' onClick={...}>
      <X className='h-4 w-4' />
    </Button>
  </div>
</div>
```

**Dialog Body** (2 cột: main flex-1 + sidebar w-[250px]):
```tsx
<div className='flex-1 min-h-0 overflow-y-auto bg-[#f4f5f7]'>
  <div className='p-5 space-y-4'>
    <div className='flex gap-6'>
      <div className='flex-1 space-y-3'>{/* Main form */}</div>
      <div className='w-[250px] flex-shrink-0 space-y-3'>{/* Sidebar */}</div>
    </div>
  </div>
</div>
```

**Form Field Tiêu Chuẩn:**
```tsx
<div className='space-y-1'>
  <Label className='text-[13px] font-semibold text-black'>
    Tên field <span className='text-red-500'>*</span>
  </Label>
  {isReadOnly ? (
    <div className='text-[13px] text-black'>{value || '-'}</div>
  ) : (
    <div className='space-y-0.5'>
      <Input data-qa='i_field' value={...} onChange={...} onBlur={() => handleBlur('field')}
        placeholder='...'
        className={cn('h-[30px] text-[13px] rounded-lg bg-white',
          touched.field && errors.field ? 'border-destructive' : 'border-[#B7BCC3]')} />
      {touched.field && errors.field && (
        <p className='text-xs text-destructive flex items-center gap-1'>
          <AlertCircle className='h-3 w-3' />{errors.field}</p>)}
    </div>
  )}
</div>
```

**SearchCombobox (FK đơn):**
```tsx
<SearchCombobox value={...} initialLabel={...}
  onChange={(val, label) => updateLine(...)}
  loadOptions={loadTaiKhoan}           // async (keyword) => ComboboxOption[]
  placeholder='TK Nợ' dataQa='sel_tk_no'
  className='h-6 text-[13px] border-0 bg-transparent' />
```

**TableSearchCombobox (FK nhiều cột):**
```tsx
<TableSearchCombobox value={...} initialLabel={...} displayField='name'
  onChange={(id, rowData) => { /* set nhiều field */ }}
  loadOptions={loadDoiTuong}           // async (keyword) => TableComboboxRow[]
  columns={doiTuongColumns}            // TableComboboxColumn[]
  placeholder='Chọn đối tượng...' dataQa='sel_doi_tuong'
  showQuickAdd debounceMs={800} />
```

**Column definitions:**
```tsx
const doiTuongColumns: TableComboboxColumn[] = [
  { field: 'code', title: 'Đối tượng', width: 100 },
  { field: 'name', title: 'Tên đối tượng', width: 220 },
  { field: 'taxCode', title: 'Mã số thuế', width: 130 },
  { field: 'address', title: 'Địa chỉ', width: 200 },
  { field: 'phone', title: 'Điện thoại', width: 110 },
]
```

**Dialog Footer:**
```tsx
<div className='flex items-center justify-between px-5 py-2.5 bg-white flex-shrink-0 border-t border-[#B7BCC3]'>
  <span className='text-xs text-black truncate max-w-[50%]'>Tên HKD</span>
  <div className='flex gap-2'>
    {/* View mode: Ghi sổ / Bỏ ghi và sửa / Đóng */}
    {/* Edit mode: Hủy (btn-secondary) / Lưu (btn-primary) / Lưu & Thêm mới (btn-primary) */}
    <Button className='btn-secondary h-8 text-[13px] rounded-lg' data-qa='btn_huy'>Hủy</Button>
    <Button className='btn-primary h-8 text-[13px] rounded-lg' data-qa='btn_luu'>Lưu</Button>
    <Button className='btn-primary h-8 text-[13px] rounded-lg' data-qa='btn_luu_va_them_moi'>Lưu & Thêm mới</Button>
  </div>
</div>
```

### B. Bảng Hạch Toán Trong Dialog (Inline `<table>`)

```tsx
<div className='bg-white rounded-lg shadow-sm overflow-hidden'>
  {/* Tab header */}
  <div className='border-b border-[#B7BCC3] px-3'>
    <button type='button' 
      className='py-2.5 text-base font-normal text-primary border-b-2 border-primary -mb-[1px] px-1'
      data-qa='tab_hach_toan'>Hạch toán</button>
  </div>
  <div className='p-0'>
    <div className='overflow-x-auto border border-[#B7BCC3]'>
      <table className='w-full text-[13px] border-collapse'>
        <thead>
          <tr className='bg-[#ededf1]'>
            <th className='w-10 px-2 py-2 text-center text-black font-semibold border-r border-[#B7BCC3]'>#</th>
            <th className='px-2 py-2 text-left text-black font-semibold border-r min-w-[200px]'>Diễn giải</th>
            <th className='w-[110px] px-2 py-2 text-center text-black font-semibold border-r'>TK Nợ</th>
            <th className='w-[110px] px-2 py-2 text-center text-black font-semibold border-r'>TK Có</th>
            <th className='w-[130px] px-2 py-2 text-right text-black font-semibold border-r'>Số tiền</th>
            <!-- Các cột FK: Đối tượng, Tên đối tượng, Khoản mục CP -->
            {!isReadOnly && <th className='w-10 px-2 py-2 border-r'></th>}
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={index} className='hover:bg-gray-50/50 border-b border-[#B7BCC3] last:border-b-0'>
              <td className='px-2 py-1.5 text-center text-black border-r'>{index + 1}</td>
              <td className='px-2 py-1.5 border-r'>
                {isReadOnly ? <span>{line.description}</span> :
                  <Input className='h-6 border-0 p-0 text-[13px] bg-transparent focus-visible:ring-0 rounded-none' />}
              </td>
              <td className='px-2 py-1.5 border-r'><SearchCombobox className='h-6 text-[13px] border-0 bg-transparent' /></td>
              <td className='px-2 py-1.5 border-r text-right'>
                <Input type='text' inputMode='numeric' value={formatNumber(...)}
                  className='h-6 border-0 p-0 text-[13px] text-right bg-transparent focus-visible:ring-0 rounded-none' />
              </td>
              {!isReadOnly && (
                <td className='px-2 py-1.5 text-center'>
                  <Button variant='ghost' size='sm' className='h-6 w-6 p-0 icon-danger'><Trash2 className='h-3.5 w-3.5' /></Button>
                </td>
              )}
            </tr>
          ))}
          {/* Sum row */}
          <tr className='bg-[#f2f2f4] font-medium'>
            <td colSpan={4}></td>
            <td className='px-2 py-1.5 text-right font-semibold border-t'>{formatNumber(totalAmount)}</td>
            <td colSpan={isReadOnly ? 3 : 4}></td>
          </tr>
        </tbody>
      </table>
    </div>
    {/* Error message + nút Thêm dòng / Xóa hết dòng */}
    {!isReadOnly && (
      <div className='flex gap-2 mt-2.5'>
        <Button variant='ghost' size='sm' data-qa='btn_them_dong' onClick={addLine}
          className='text-[13px] font-medium text-black hover:text-black hover:bg-gray-100 h-7 px-2'>
          <Plus className='h-3.5 w-3.5 mr-1' /> Thêm dòng</Button>
        <Button variant='ghost' size='sm' data-qa='btn_xoa_het_dong' onClick={...} disabled={...}
          className='text-[13px] font-medium text-black hover:text-black hover:bg-gray-100 h-7 px-2'>
          <Trash2 className='h-3.5 w-3.5 mr-1' /> Xóa hết dòng</Button>
      </div>
    )}
  </div>
</div>
```

### C. Dialog Pattern Danh Mục CRUD — KHFormDialog.tsx (CustomerDetail)

> **Đặc điểm:** Dialog 920px, tabs, grid form, 2 chế độ Tổ chức/Cá nhân, DmFormField components.

**Dialog Wrapper (920px, có Tabs):**
```tsx
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { Tabs, TabsList, TabsContent } from '@/shared/components/ui/tabs'
import {
  DmFormField, DmFormInput, DmFormTextarea,
  DmFieldValue, DmTabFieldValue, DmGroupInput, DmDialogFooter,
  DmTaxCodeInput,
} from '@/modules/KetoanApp/components'
import DmTabTrigger from '@/modules/KetoanApp/components/DMTabTrigger'

<Dialog open={open} onOpenChange={onOpenChange}>
  <DialogContent maxWidth='920px' className='max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden'>
    {/* Header + Body(tabs) + Footer */}
  </DialogContent>
</Dialog>
```

**Dialog Header (title + radio Tổ chức/Cá nhân + checkbox NCC):**
```tsx
<DialogHeader className='flex-none px-5 py-3 border-b border-[#B7BCC3]'>
  <div className='flex items-center gap-2'>
    <DialogTitle className='text-[20px] font-bold text-gray-900 shrink-0'>Thông tin khách hàng</DialogTitle>
    {/* Radio: Tổ chức / Cá nhân */}
    <label className='flex items-center gap-1.5 cursor-pointer select-none text-[13px]'>
      <input type='radio' checked={orgType===0} onChange={...} className='accent-primary' data-qa='r_to_chuc' />
      Tổ chức
    </label>
    <label className='flex items-center gap-1.5 cursor-pointer select-none text-[13px]'>
      <input type='radio' checked={orgType===1} onChange={...} className='accent-primary' data-qa='r_ca_nhan' />
      Cá nhân
    </label>
    <div className='w-px h-5 bg-gray-200 mx-1' />
    {/* Checkbox: Là nhà cung cấp */}
    <label className='flex items-center gap-1.5 cursor-pointer select-none text-[13px]'>
      <input type='checkbox' checked={isNhaCungCap} onChange={...} className='rounded-[4px] accent-primary' data-qa='chk_nha_cung_cap' />
      Là nhà cung cấp
    </label>
    <Button variant='ghost' size='sm' className='ml-auto h-7 w-7 p-0 text-gray-400 hover:text-gray-600 rounded-[8px]'
      onClick={...} data-qa='btn_dong_dialog'><X className='h-4 w-4' /></Button>
  </div>
</DialogHeader>
```

**Dialog Body (grid form 5 cột + Tabs):**
```tsx
<div className='flex-1 min-h-0 overflow-y-auto px-5 py-4'>
  <form id='kh-form' onSubmit={...}>
    {/* Tổ chức: grid 5 cột */}
    <div className='grid grid-cols-5 gap-x-3 gap-y-3'>
      <DmTaxCodeInput value={...} onChange={...} onInfoFetched={...} isReadonly={isReadonly}
        tooltip='...' data-qa='i_tax_code' />

      <DmFormField label='Mã khách hàng' required error={errors.code}>
        {isReadonly ? <DmFieldValue value={...} />
          : <DmFormInput data-qa='i_code' value={...} onChange={...} onBlur={() => handleBlur('code')} />}
      </DmFormField>

      <DmFormField label='Tên khách hàng' required className='col-span-3' error={errors.name}>
        {isReadonly ? <DmFieldValue value={...} />
          : <DmFormInput data-qa='i_name' value={...} onChange={...} onBlur={() => handleBlur('name')} />}
      </DmFormField>

      <DmFormField label='Nhóm khách hàng' className='col-span-2'>
        {isReadonly ? <DmFieldValue value={...} />
          : <DmGroupInput withChevron value={...} onChange={...} placeholder='Chọn nhóm' dataQa='i_customer_group' />}
      </DmFormField>

      <DmFormField label='Địa chỉ' className='col-span-3'>
        {isReadonly ? <DmFieldValue value={...} />
          : <DmFormTextarea data-qa='i_address' rows={2} value={...} onChange={...} placeholder='VD: Số 82...' />}
      </DmFormField>
    </div>
  </form>

  {/* ── Tabs ── */}
  <div className='mt-4 rounded-[8px] overflow-hidden'>
    <Tabs defaultValue='lien-he' className='gap-0'>
      <TabsList className='w-full justify-start h-auto bg-transparent border-b border-[#B7BCC3] p-0 gap-1 overflow-x-auto rounded-none'>
        <DmTabTrigger value='lien-he'>Thông tin liên hệ</DmTabTrigger>
        <DmTabTrigger value='dieu-khoan'>Điều khoản thanh toán</DmTabTrigger>
        <DmTabTrigger value='ngan-hang'>Tài khoản ngân hàng</DmTabTrigger>
        <DmTabTrigger value='dia-chi-khac'>Địa chỉ khác</DmTabTrigger>
        <DmTabTrigger value='ghi-chu'>Ghi chú</DmTabTrigger>
      </TabsList>
      <TabsContent value='lien-he' className='m-0 p-4 h-[280px] overflow-y-auto border border-[#B7BCC3]'>
        {/* Nội dung tab */}
        {isReadonly
          ? <DmTabFieldValue label='Email' value={f.email as string} />
          : <DmFormInput data-qa='i_email' type='email' placeholder='Email' value={...} onChange={...} />}
      </TabsContent>
    </Tabs>
  </div>
</div>
```

**Dialog Footer (DmDialogFooter):**
```tsx
<DmDialogFooter
  onClose={() => onOpenChange(false)}
  onSubmit={() => doSubmit(false)}
  onSubmitAndNew={() => doSubmit(true)}
  isReadonly={isReadonly}
  submitLabel='Lưu'
  submitAndNewLabel='Lưu & Thêm mới'
  closeLabel='Đóng'
/>
```

**3 Mode xử lý:**
```tsx
const isView = viewOnly === true        // Xem chi tiết
const isCreate = !initialData            // Tạo mới
const editMode = !!initialData && !isView // Chỉnh sửa
const isReadonly = isView

// ⚠️ Reset state khi dialog đóng → mở lại với record khác
useEffect(() => {
  if (!open) { clearErrors(); return }
  if (editMode && initialData) {
    setFormData(buildFormState(initialData))  // Reset về data của record mới
  } else if (mode === 'create') {
    setFormData(INITIAL_FORM)                  // Reset về form trắng
    autoFillCode()
  }
}, [open, initialData?.id]) // key = id để detect khi chuyển record

// Submit logic
const doSubmit = async (keepOpen: boolean) => {
  const ok = await handleSubmit()
  if (!ok) return
  onSuccess?.()
  if (keepOpen) {
    clearErrors()
    setFormData(() => ({} as Record<string, unknown>))
    autoFillCode()
  } else {
    onOpenChange(false)
  }
}
```

**DmFormField Pattern (2 chế độ: view/edit):**
```tsx
<DmFormField label='Tên field' required error={errors.name} tooltip='Giải thích' className='col-span-2'>
  {isReadonly
    ? <DmFieldValue value={value} />           // View: text thuần
    : <DmFormInput data-qa='i_field' value={...} // Edit: input
        onChange={(e) => updateField('field', e.target.value)}
        onBlur={() => handleBlur('field')} />}
</DmFormField>
```

---

### C.1 Quy Tắc FK (Foreign Key) Fields — TableSearchCombobox vs DmGroupInput

> **FK = field tham chiếu đến danh mục khác** (Đơn vị, Nhóm KH, Chức danh...)

| Có API riêng? | Component | Ví dụ |
|-------------|-----------|-------|
| **CÓ** (có ApiService riêng) | `TableSearchCombobox` + loadOptions gọi API | Đơn vị → `DVTCApiService.list()`, Nhân viên → `NVApiService.list()` |
| **KHÔNG** (chưa có API) | `DmGroupInput withChevron` | Nhóm khách hàng, Chức danh (tạm thời) |

**Pattern FK có API (TableSearchCombobox):**
```tsx
import { TableSearchCombobox } from '@/shared/components/common'
import { DVTCApiService } from '../../don-vi-to-chuc/services'
import type { TableComboboxRow, TableComboboxColumn } from '@/shared/components/common'

// 1. Column definitions
const donViColumns: TableComboboxColumn[] = [
  { field: 'code', title: 'Mã đơn vị', width: 120 },
  { field: 'name', title: 'Tên đơn vị', width: 250 },
]

// 2. Loader function
const loadDonVi = useCallback(async (keyword: string): Promise<TableComboboxRow[]> => {
  const r = await DVTCApiService.list({ pageIndex: 1, pageSize: 20, keyword })
  if (r.success && r.data) return r.data.items.map(dv => ({
    value: dv.id,
    cells: { code: dv.code, name: dv.name },
  }))
  return []
}, [])

// 3. Component
<TableSearchCombobox
  value={organizationUnitId}
  initialLabel={organizationUnitName}
  displayField='name'
  onChange={(id, rowData) => {
    updateField('organizationUnitId', id)
    updateField('organizationUnitName', rowData.name || '')
  }}
  loadOptions={loadDonVi}
  columns={donViColumns}
  placeholder='Chọn đơn vị...'
  dataQa='sel_don_vi'
  debounceMs={800}
/>
```

> ⚠️ **Nguyên tắc:** FK field có API riêng → luôn dùng `TableSearchCombobox` thay vì `DmGroupInput`. DmGroupInput chỉ dùng tạm khi chưa có API.

---

### D. Tổng Hợp Component & Quy Ước (Từ Cả 2 Dialog)

| Component | Source | Dùng ở |
|-----------|--------|--------|
| `Dialog` + `DialogContent` | `@/shared/components/ui/dialog` | PTDialog, KHFormDialog |
| `DialogHeader` + `DialogTitle` | `@/shared/components/ui/dialog` | KHFormDialog |
| `Tabs` + `TabsList` + `TabsContent` | `@/shared/components/ui/tabs` | KHFormDialog |
| `Input` | `@/shared/components/ui/input` | PTDialog |
| `Label` | `@/shared/components/ui/label` | PTDialog |
| `Select` | `@/shared/components/ui/select` | Cả 2 |
| `Button` | `@/shared/components/ui/button` | Cả 2 |
| `DatePicker` | `@/shared/components/common` | PTDialog |
| `SearchCombobox` | `@/shared/components/common` | PTDialog |
| `TableSearchCombobox` | `@/shared/components/common` | PTDialog |
| `ConfirmDialog` | `@/shared/components/common` | Cả 2 |
| `ValidationErrorDialog` | `@/shared/components/common` | Cả 2 |
| **DmFormField** | `@/modules/KetoanApp/components` | KHFormDialog |
| **DmFormInput** | `@/modules/KetoanApp/components` | KHFormDialog |
| **DmFormTextarea** | `@/modules/KetoanApp/components` | KHFormDialog |
| **DmFieldValue** | `@/modules/KetoanApp/components` | KHFormDialog |
| **DmTabFieldValue** | `@/modules/KetoanApp/components` | KHFormDialog |
| **DmGroupInput** | `@/modules/KetoanApp/components` | KHFormDialog |
| **DmDialogFooter** | `@/modules/KetoanApp/components` | KHFormDialog |
| **DmTaxCodeInput** | `@/modules/KetoanApp/components` | KHFormDialog |
| **DmTabTrigger** | `@/modules/KetoanApp/components` | KHFormDialog |
| `cn()` | `@/shared/components/ui/utils` | Cả 2 |
| `formatCurrency()` / `formatNumber()` | `@/shared/utils` | PTDialog |

| Quy ước | Pattern |
|---------|---------|
| data-qa prefix | `btn_`=button, `i_`=input, `sel_`=select, `dt_`=date, `chk_`=checkbox, `r_`=radio |
| Input height (dialog) | `h-[30px]` (PTDialog) / `h-8` (DmFormInput mặc định) |
| Input border default | `border-[#B7BCC3]` (PTDialog) / DmFormInput có sẵn |
| Input border error | `border-destructive` |
| Button height | `h-8` (primary/secondary), `h-7` (ghost close), `h-6` (small icon) |
| Button rounding | `rounded-lg` (PTDialog) / `rounded-[8px]` (KHFormDialog) |
| Body font size | `text-[13px]` |
| Dialog header bg | `bg-white border-b border-[#B7BCC3]` |
| Label style | `text-[13px] font-semibold text-black` (PTDialog) / DmFormField auto |
| Required | `<span className='text-red-500'>*</span>` (PTDialog) / `required` prop trong DmFormField |
| View mode | Check `isReadOnly` → `<div>` / `<DmFieldValue>` / `<DmTabFieldValue>` |
| Input số | `type='text' inputMode='numeric'` + `text-right` |
| Validate | `onBlur={() => handleBlur('field')}` + inline error message |
| Form grid (KH) | `grid grid-cols-5 gap-x-3 gap-y-3` (Tổ chức) / `grid-cols-3` (Cá nhân) |
| Tabs container | `rounded-[8px] overflow-hidden` (KHÔNG border ở container) |
| Tabs | `className='gap-0'` |
| TabsList | `border-b border-[#B7BCC3]` (border ở TabsList) |
| TabsContent | `border border-[#B7BCC3] h-[280px] overflow-y-auto` (border ở TỪNG tab content) |
| DialogFooter | DmDialogFooter: `onClose` + `onSubmit` + `onSubmitAndNew` + `isReadonly` |
| DmFormField colSpan | `className='col-span-3'`, `col-span-2` (grid 5 cols) |

---

### E. Bài Học Từ Clone — Tránh Sai Lầm Layout

> ⚠️ **MISA dùng div-based layout** → `EXTRACT_DIALOG_FIELDS` thường không bắt được label (label trả về rỗng). **Luôn xem ảnh `dialog.png` để xác nhận fields.**

| Sai lầm | Hậu quả | Cách tránh |
|---------|---------|-----------|
| **Ép tất cả danh mục vào grid-cols-5** | Layout sai, thiếu field, không giống MISA | Clone xong → xem ảnh → xác định layout trước khi chọn pattern |
| Không xem ảnh, chỉ dùng JSON | Labels rỗng → không biết field nào là gì | Dùng `view_image` để đọc ảnh chụp |
| **Clone dialog không click tab** | Thiếu fields trong tab, không biết nội dung mỗi tab | **Click từng tab → chụp ảnh riêng → extract fields riêng** |
| Dùng Pattern A cho mọi danh mục | Form 2 cột bị ép thành grid-cols-5 | Layout 2 cột → dùng flex gap-6 (Label+Input) |
| **Tab không cố định chiều cao** | Layout bị nhảy khi click qua lại giữa các tab | **TẤT CẢ TabsContent phải có `h-[280px] overflow-y-auto`** |
| **Sai nội dung tab so với MISA** | Tab chứa sai fields, thiếu field quan trọng | **Đối chiếu từng tab với ảnh MISA, KHÔNG tự ý phân phối fields** |
| **Không kiểm tra BE DTO** | Field có trên UI nhưng không có trong API → gửi sai | **Đối chiếu fields MISA với DTO BE, tạo inbox bổ sung field thiếu** |
| **Dùng chung 1 lần extract cho tất cả tab** | Fields bên ngoài tab nhiễu vào kết quả từng tab | **Tách riêng: form header (y < 400) + từng tab có extract riêng** |

### Quy Trình Clone Tab (BẮT BUỘC)

> Khi dialog MISA có tabs, phải clone TỪNG TAB riêng biệt. LƯU Ý: MISA KHÔNG dùng `[role="tab"]` — dùng button/div custom. Phải tìm tab bằng text.

1. **Đọc tên tab** từ `EXTRACT_DIALOG_TABS` → biết có những tab nào
2. **Click vào từng tab bằng text**:
   ```ts
   // Thử nhiều selector vì MISA dùng custom button/div
   const sel = `button:has-text("${tabText}"), .ms-tabs-btn:has-text("${tabText}"), [class*="tab"]:has-text("${tabText}")`
   await page.locator(sel).first().click()
   ```
3. **Đợi 500ms** → `await page.waitForTimeout(500)`
4. **Trích xuất fields RIÊNG trong tab đó** → dùng scope là tab content container
5. **Chụp ảnh tab riêng** → `await page.screenshot({ path: ..., fullPage: false })`
6. **Lặp lại** cho từng tab còn lại
7. **Lưu kết quả từng tab riêng biệt** → `tab-snapshot.json`
8. **Sau khi clone** → đối chiếu fields MISA với BE DTO, nếu thiếu → tạo inbox BE

### Quy Tắc Tabs Trong SASUCO (Sau Khi Clone)

| Quy tắc | Pattern | Lý do |
|---------|---------|-------|
| **Tất cả TabsContent cùng chiều cao** | `h-[280px] overflow-y-auto` | Không bị nhảy layout khi đổi tab |
| **Border ở TabsContent** | `border border-[#B7BCC3]` | Phân biệt vùng nội dung với tab header |
| **Tab mặc định khớp MISA** | `defaultValue` = tab đầu tiên bên MISA | Giữ UX nhất quán |
| **Tên tab giữ nguyên từ MISA** | Không tự ý đổi tên tab | Tránh sai lệch nghiệp vụ |
| **Không tự phân phối fields giữa các tab** | Mỗi tab có fields riêng theo MISA | Ví dụ: tab Tiền lương chỉ có fields lương, không có phone/email |
| **Field MISA có nhưng BE chưa có** | Vẫn hiển thị trên UI, gửi lên API qua `formData` | Tạo inbox BE bổ sung field |

---

### F. Form Có Select Tổ Chức / Cá Nhân — Phân Tích Cả 2 Màn Hình

> ⚠️ **BẮT BUỘC:** Khi dialog có radio/select "Tổ chức / Cá nhân", phải clone & phân tích **CẢ 2 màn hình riêng biệt**. Mỗi chế độ có thể hiển thị fields KHÁC NHAU.

**Ví dụ:** Dialog Khách hàng, Nhà cung cấp:
- Chế độ **Tổ chức**: Hiển thị Mã, Tên tổ chức, MST, Người đại diện, Chức danh...
- Chế độ **Cá nhân**: Hiển thị Mã, Tên cá nhân, Ngày sinh, Giới tính, CMND/CCCD...

**Quy trình clone:**
1. Mở dialog → chụp ảnh chế độ mặc định (thường là Tổ chức)
2. Extract fields của chế độ 1
3. **Click vào radio "Cá nhân"** → `await page.locator('[data-qa="r_ca_nhan"], input[value="ca_nhan"], label:has-text("Cá nhân")').click()`
4. **Chụp ảnh lại** → extract fields của chế độ 2
5. **So sánh** 2 danh sách fields — liệt kê field chung & field riêng từng chế độ
6. Lưu 2 file snapshot riêng: `dialog-snapshot-to-chuc.json` và `dialog-snapshot-ca-nhan.json`

**Quy tắc ánh xạ sang SASUCO:**
- `orgType` state: `0` = Tổ chức, `1` = Cá nhân
- Radio trong header: `<input type='radio' checked={orgType===0} ... data-qa='r_to_chuc' />`
- Grid form **phải thay đổi theo orgType**:
  ```tsx
  // Tổ chức: grid-cols-5, hiển thị fields tổ chức
  // Cá nhân: grid-cols-3 hoặc bố cục riêng, ẩn fields tổ chức, hiện fields cá nhân
  {orgType === 0 ? (
    <div className='grid grid-cols-5 gap-x-3 gap-y-3'>...</div>
  ) : (
    <div className='grid grid-cols-3 gap-x-3 gap-y-3'>...</div>
  )}
  ```
- Fields riêng của Cá nhân (ngày sinh, giới tính, CMND...) thường nằm ở phần đầu form thay vì trong tab
- **Không tự ý bỏ fields** của 1 chế độ nếu MISA có

---

### G. Quy Tắc Field Thiếu — Không Tự Thêm Vào Type (BẮT BUỘC)

> ⚠️ **TUYỆT ĐỐI CẤM:** Tự ý thêm field vào `types.api.ts` (DTO) khi thấy UI có field mà type chưa có. Điều này gây **lệch hoàn toàn so với BE**, dẫn đến lỗi submit.

| Tình huống | Hành động đúng | Hành động sai |
|-----------|---------------|--------------|
| UI MISA có field X, BE DTO chưa có field X | **DỪNG** — tạo inbox/yêu cầu BE bổ sung field | ❌ Tự thêm `fieldX: string` vào DTO |
| UI cần field mới để hiển thị | Render UI với state tạm, **CHƯA map vào API** | ❌ Tự thêm field vào CreateDto/UpdateDto |
| Clone ra nhiều field hơn DTO | **Báo cáo danh sách field thiếu** → chờ BE xác nhận | ❌ Tự map hết vào type |

**Quy trình khi phát hiện field thiếu:**
1. Liệt kê danh sách field có trên UI mà **không có trong DTO BE**
2. Tạo inbox task hoặc question cho BE agent: "Cần bổ sung field X, Y, Z vào DTO {tên}"
3. **Chờ BE phản hồi** trước khi tiếp tục code mapping
4. Trong thời gian chờ: có thể render UI tĩnh (view-only) cho field đó, nhưng KHÔNG map vào API

> **Lý do:** BE và FE phải thống nhất DTO. Nếu FE tự thêm field vào type nhưng BE không có, API sẽ trả về lỗi hoặc bỏ qua field, gây mất dữ liệu hoặc lỗi runtime.

**Quy trình sau clone:**
1. Đọc `raw/dialog-snapshot.json` → biết số lượng fields, buttons, tabs
2. **Xem ảnh `screenshots/dialog.png`** → xác định layout (grid đều / 2 cột / full-width)
3. Layout 2 cột → dùng `flex gap-6` (Pattern A hybrid, như `NVFormDialog.tsx`)
4. Layout grid đều → dùng `grid-cols-5` + `DmFormField` (Pattern A, như `KHFormDialog.tsx`)
5. Có bảng hạch toán → dùng Pattern B full-screen (`PTDialog.tsx`)

```
[Pha 1] Vào trang + bấm "Thêm" → dialog mở
[Pha 2] Quét dialog → chụp ảnh + trích xuất → lưu kết quả
```

> **KHÔNG clone master page.** Chỉ clone dialog tạo mới.
> **KHÔNG đóng browser** sau khi clone xong — giữ mở để tái sử dụng.

---

## ⚠️ Hạn Chế Model

| Model | Hỗ trợ view_image? | Cách làm việc |
|-------|-------------------|---------------|
| **Claude Sonnet** | ✅ CÓ | Phân tích ảnh chụp trực tiếp |
| **DeepSeek V4 Pro** | ❌ KHÔNG | Chỉ phân tích dữ liệu text từ JSON |

---

## 🔑 Quản Lý Session

> **Dùng chung `exports/clone-results/auth.json`** với skill `clone-web-playwright`.
> Nếu đã clone trước đó → không cần đăng nhập lại.

---

## Pha 1 — Vào Trang & Bấm "Thêm"

### Bước 1.1: Kết nối browser (tái sử dụng session)

```typescript
// Luôn thử connect daemon trước
const daemonConn = await isDaemonRunning() ? await connectToDaemon() : null;

if (daemonConn) {
  // Dùng browser daemon có sẵn
  page = daemonConn.page;
} else {
  // Fallback: mở browser mới + dùng shared auth.json
  const storageState = existsSync(authFile) ? authFile : undefined;
  browser = await chromium.launch({ headless: false });
  context = await browser.newContext({ viewport, locale: 'vi-VN', storageState });
  page = await context.newPage();
}
```

### Bước 1.2: Vào trang đích

```typescript
await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
await page.waitForTimeout(3000);

// Nếu redirect login → đợi user đăng nhập
if (isLoginUrl(page.url())) {
  // Với daemon: browser đã có session → tự reload
  // Với standalone: báo user đăng nhập thủ công
  await page.waitForURL('**' + targetPath + '**', { timeout: 120_000 });
}
```

### Bước 1.3: Tìm & bấm nút "Thêm"

```typescript
const addBtnSelectors = [
  'button:has-text("Thêm (Ctrl")',           // MISA pattern
  '.ms-button-primary:has-text("Thêm")',      // MISA primary button
  'button:has-text("Thêm mới")',              // Chung
  '[data-qa="btn_them_moi"]',                 // SASUCO
];

for (const sel of addBtnSelectors) {
  const btn = page.locator(sel).first();
  if (await btn.count() > 0 && await btn.isVisible()) {
    await btn.click();
    break;
  }
}

await page.waitForTimeout(2000); // Đợi dialog mở
```

### Bước 1.4: Phát hiện loại dialog

```typescript
const dialogType = await page.evaluate(() => {
  if (document.querySelector('.modal, .dialog, [role="dialog"]')) return 'modal';
  if (document.querySelector('.drawer, [class*="drawer"]')) return 'drawer';
  if (document.querySelector('.popup, [class*="popup"]')) return 'popup';
  // URL thay đổi → sub-page
  return 'subpage';
});
```

- **Modal/Dialog**: chụp + trích xuất ngay, đóng sau khi xong
- **Sub-page**: chụp + trích xuất, navigate về sau

---

## Pha 2 — Quét Dialog

### Bước 2.1: Chụp ảnh dialog

```typescript
// Chỉ chụp dialog, không chụp toàn trang
const dialogEl = page.locator('.modal, .dialog, [role="dialog"], .popup, .drawer').first();
if (await dialogEl.count() > 0) {
  await dialogEl.screenshot({ path: join(outputDir, 'screenshots', 'dialog.png') });
} else {
  // Sub-page
  await page.screenshot({ path: join(outputDir, 'screenshots', 'dialog.png'), fullPage: true });
}
```

### Bước 2.2: Trích xuất fields (tối ưu key)

```javascript
// Chỉ trích xuất fields TRONG dialog
const EXTRACT_DIALOG_FIELDS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var fs = [];
  scope.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(function(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    var label = '', id = el.id;
    if (id) { var lbl = scope.querySelector('label[for="' + id + '"]'); if (lbl) label = lbl.textContent.trim(); }
    if (!label) {
      var p = el.closest('td,.field,.form-group,.form-item,.row,.ms-field');
      if (p) { var lbl = p.querySelector('label,.label'); if (lbl) label = lbl.textContent.trim(); }
    }
    if (!label) label = el.getAttribute('placeholder') || '';
    fs.push({
      l: label.substring(0, 60),
      t: el.getAttribute('type') || 'text',
      r: el.hasAttribute('required') ? 1 : 0,
      ro: (el.readOnly || el.getAttribute('aria-readonly')==='true') ? 1 : 0,
      ph: (el.getAttribute('placeholder') || '').substring(0, 40),
      y: Math.round(r.top), x: Math.round(r.left)
    });
  });
  fs.sort(function(a,b) { return Math.abs(a.y-b.y)<25 ? a.x-b.x : a.y-b.y; });
  return fs;
})()`;
```

### Bước 2.3: Trích xuất buttons trong dialog

```javascript
const EXTRACT_DIALOG_BUTTONS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var btns = [];
  scope.querySelectorAll('button,[role="button"]').forEach(function(el) {
    var t = (el.textContent||'').trim().replace(/[\\u0000-\\u001F]/g,'');
    if (!t || t.length>60) return;
    var r = el.getBoundingClientRect();
    if (r.width<10 || r.height<10) return;
    btns.push({ t: t, y: Math.round(r.top), x: Math.round(r.left) });
  });
  btns.sort(function(a,b) { return a.y-b.y || a.x-b.x; });
  return btns.map(function(b) { return b.t; });
})()`;
```

### Bước 2.4: Trích xuất table trong dialog (nếu có)

```javascript
const EXTRACT_DIALOG_TABLE = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  function extractGrid(hSel, rSel, ctx) {
    var hdrs=[];
    (ctx||scope).querySelectorAll(hSel).forEach(function(h){
      var t=(h.textContent||'').trim();
      if(t) hdrs.push(t);
    });
    if(!hdrs.length) return null;
    var cnt=0;
    (ctx||scope).querySelectorAll(rSel).forEach(function(row){
      if(row.querySelector('th,[role="columnheader"]')) return;
      cnt++;
    });
    return { cols: hdrs, rows: cnt };
  }
  return extractGrid('thead th','tbody tr','td') ||
         extractGrid('[role="columnheader"]','[role="row"]','[role="gridcell"],td');
})()`;
```

### Bước 2.5: Trích xuất tabs trong dialog (nếu có)

```javascript
const EXTRACT_DIALOG_TABS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var tabs=[];
  scope.querySelectorAll('[role="tab"],.tab,.ms-tabs-btn').forEach(function(el){
    var t=(el.textContent||'').trim();
    if(t && tabs.indexOf(t)===-1) tabs.push(t);
  });
  return tabs;
})()`;
```

---

## Template Script Hoàn Chỉnh

> **Luôn copy từ `e2e/clone-dialog-template.ts`** và sửa `CONFIG.targetUrl` + `CONFIG.outputDir`.

```typescript
// e2e/clone-dialog-<ten>.ts
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection } from 'node:net';

const CONFIG = {
  targetUrl: '<URL_TRANG>',
  outputDir: 'exports/clone-results/<ten-dialog>',
  authFile: 'exports/clone-results/auth.json',
  viewport: { width: 1440, height: 900 },
};

function isDaemonRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = createConnection({ port: 9222, host: '127.0.0.1' }, () => { sock.destroy(); resolve(true); });
    sock.on('error', () => resolve(false));
    sock.setTimeout(1000, () => { sock.destroy(); resolve(false); });
  });
}

async function connectToDaemon(): Promise<{ browser: Browser; context: BrowserContext; page: Page } | null> {
  try {
    const browser = await chromium.connectOverCDP('http://localhost:9222');
    const contexts = browser.contexts();
    if (contexts.length === 0) return null;
    const page = await contexts[0].newPage();
    return { browser, context: contexts[0], page };
  } catch { return null; }
}

function isLoginUrl(url: string): boolean {
  return url.includes('/login') || url.includes('/auth') || url.includes('/signin');
}

// ── Extract scripts ──────────────────────────────────────────────────────

const EXTRACT_DIALOG_FIELDS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var fs = [];
  scope.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(function(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    var label = '', id = el.id;
    if (id) { var lbl = scope.querySelector('label[for="' + id + '"]'); if (lbl) label = lbl.textContent.trim(); }
    if (!label) {
      var p = el.closest('td,.field,.form-group,.form-item,.row,.ms-field');
      if (p) { var lbl = p.querySelector('label,.label'); if (lbl) label = lbl.textContent.trim(); }
    }
    if (!label) label = el.getAttribute('placeholder') || '';
    fs.push({ l: label.substring(0,60), t: el.getAttribute('type')||'text', r: el.hasAttribute('required')?1:0, ro: (el.readOnly||el.getAttribute('aria-readonly')==='true')?1:0, ph: (el.getAttribute('placeholder')||'').substring(0,40), y: Math.round(r.top), x: Math.round(r.left) });
  });
  fs.sort(function(a,b) { return Math.abs(a.y-b.y)<25 ? a.x-b.x : a.y-b.y; });
  return fs;
})()`;

const EXTRACT_DIALOG_BUTTONS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var btns = [];
  scope.querySelectorAll('button,[role="button"]').forEach(function(el) {
    var t = (el.textContent||'').trim().replace(/[\\u0000-\\u001F]/g,'');
    if (!t || t.length>60) return;
    var r = el.getBoundingClientRect();
    if (r.width<10 || r.height<10) return;
    btns.push(t);
  });
  return [...new Set(btns)];
})()`;

const EXTRACT_DIALOG_TABLE = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  function extract(hSel, rSel) {
    var hdrs=[];
    scope.querySelectorAll(hSel).forEach(function(h){ var t=(h.textContent||'').trim(); if(t) hdrs.push(t); });
    if(!hdrs.length) return null;
    var cnt=0;
    scope.querySelectorAll(rSel).forEach(function(row){ if(!row.querySelector('th,[role="columnheader"]')) cnt++; });
    return { cols: hdrs, rows: cnt };
  }
  return extract('thead th','tbody tr') || extract('[role="columnheader"]','[role="row"]');
})()`;

const EXTRACT_DIALOG_TABS = `
(function() {
  var dialog = document.querySelector('.modal,.dialog,[role="dialog"],.popup,.drawer');
  var scope = dialog || document;
  var tabs=[];
  scope.querySelectorAll('[role="tab"],.tab,.ms-tabs-btn').forEach(function(el){ var t=(el.textContent||'').trim(); if(t && tabs.indexOf(t)===-1) tabs.push(t); });
  return tabs;
})()`;

async function main() {
  for (const sub of ['screenshots', 'analysis', 'raw']) {
    mkdirSync(join(CONFIG.outputDir, sub), { recursive: true });
  }

  let browser: Browser, context: BrowserContext, page: Page, isDaemonMode = false;
  const daemonConn = await isDaemonRunning() ? await connectToDaemon() : null;

  if (daemonConn) {
    isDaemonMode = true;
    browser = daemonConn.browser; context = daemonConn.context; page = daemonConn.page;
    console.log('✅ Đã connect daemon.');
  } else {
    console.log('⚠️ Fallback: tự mở browser.');
    const storageState = existsSync(CONFIG.authFile) ? CONFIG.authFile : undefined;
    if (storageState) console.log('🔑 Dùng session:', CONFIG.authFile);
    browser = await chromium.launch({ headless: false });
    context = await browser.newContext({ viewport: CONFIG.viewport, locale: 'vi-VN', storageState });
    page = await context.newPage();
  }

  // Vào trang
  console.log(`🌐 Vào: ${CONFIG.targetUrl}`);
  await page.goto(CONFIG.targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(3000);

  // Xử lý redirect login
  if (isLoginUrl(page.url())) {
    if (isDaemonMode) {
      console.log('⏳ Đợi session refresh...');
      await page.waitForURL('**' + new URL(CONFIG.targetUrl).pathname + '**', { timeout: 60_000 }).catch(() => {});
    } else {
      console.log('🔐 Đăng nhập thủ công trên browser...');
      await page.waitForURL('**' + new URL(CONFIG.targetUrl).pathname + '**', { timeout: 120_000 }).catch(() => {});
    }
  }

  // Lưu session (standalone)
  if (!isDaemonMode) await context.storageState({ path: CONFIG.authFile });

  // ── BẤM NÚT "THÊM" ──
  console.log('🔍 Tìm nút "Thêm"...');
  const addSelectors = [
    'button:has-text("Thêm (Ctrl")',
    '.ms-button-primary:has-text("Thêm")',
    'button:has-text("Thêm mới")',
    'button:has-text("Thêm")',
  ];
  let clicked = false;
  for (const sel of addSelectors) {
    const btn = page.locator(sel).first();
    if (await btn.count() > 0 && await btn.isVisible().catch(() => false)) {
      await btn.click();
      clicked = true;
      console.log('   🖱️ Đã bấm "Thêm"');
      break;
    }
  }
  if (!clicked) { console.log('   ❌ Không tìm thấy nút Thêm!'); return; }

  await page.waitForTimeout(2000);

  // ── PHÁT HIỆN LOẠI DIALOG ──
  const dlgType = await page.evaluate(() => {
    if (document.querySelector('.modal,.dialog,[role="dialog"]')) return 'modal';
    if (document.querySelector('.drawer')) return 'drawer';
    if (document.querySelector('.popup')) return 'popup';
    return 'subpage';
  });
  console.log(`   📦 Loại: ${dlgType}`);

  // ── CHỤP ẢNH DIALOG ──
  await page.screenshot({ path: join(CONFIG.outputDir, 'screenshots', 'dialog.png'), fullPage: true });
  console.log('📸 Đã chụp dialog');

  // ── TRÍCH XUẤT ──
  const fields = await page.evaluate(EXTRACT_DIALOG_FIELDS);
  const buttons = await page.evaluate(EXTRACT_DIALOG_BUTTONS);
  const table = await page.evaluate(EXTRACT_DIALOG_TABLE);
  const tabs = await page.evaluate(EXTRACT_DIALOG_TABS);

  // Phân vùng fields: header vs detail (nếu có table)
  const DIALOG_HEADER_Y = 300;
  const headerFields = fields.filter(f => f.y < DIALOG_HEADER_Y);
  const detailFields = fields.filter(f => f.y >= DIALOG_HEADER_Y);

  const output = {
    url: page.url(),
    dialogType: dlgType,
    title: (await page.title()).substring(0, 100),
    headerFields: headerFields.map(f => ({ l: f.l, t: f.t, r: f.r, ro: f.ro, ph: f.ph })),
    detailFields: detailFields.map(f => ({ l: f.l, t: f.t, r: f.r })),
    table: table ? { cols: table.cols, rows: table.rows } : null,
    buttons,
    tabs,
    allFieldsRaw: fields.map(f => ({ l: f.l, t: f.t, r: f.r, ro: f.ro, ph: f.ph })),
  };

  writeFileSync(join(CONFIG.outputDir, 'raw', 'dialog-snapshot.json'), JSON.stringify(output, null, 2));

  // ── REPORT ──
  console.log(`\n📊 Kết quả:`);
  console.log(`   Fields header: ${headerFields.length}`);
  headerFields.forEach(f => console.log(`      - ${f.l || '(ẩn)'} [${f.t}]`));
  console.log(`   Fields detail: ${detailFields.length}`);
  console.log(`   Table: ${table ? table.cols.length + ' cols x ' + table.rows + ' rows' : 'không có'}`);
  if (table) table.cols.forEach(c => console.log(`      - ${c}`));
  console.log(`   Buttons: ${buttons.join(', ')}`);
  console.log(`   Tabs: ${tabs.join(', ') || 'không có'}`);
  console.log(`\n✅ Đã lưu vào: ${CONFIG.outputDir}`);

  // 🔄 Giữ browser mở
  console.log('🔄 Browser vẫn mở — tái sử dụng cho lần clone sau.');
  if (isDaemonMode) await page.close();
}

main().catch(console.error);
```

---

## Cấu Trúc Thư Mục Đầu Ra

```
exports/clone-results/<ten-dialog>/
├── screenshots/
│   └── dialog.png                    ← Ảnh dialog
├── analysis/
│   └── dialog-structure.md           ← Báo cáo phân tích dialog
└── raw/
    └── dialog-snapshot.json          ← Dữ liệu thô (fields + buttons + table + tabs)
```

---

## Hướng Dẫn Sử Dụng Cho Agent

### Khi user yêu cầu clone dialog:

1. **Xác định thông tin:**
   - URL trang có nút "Thêm"
   - Tên dialog để đặt thư mục output

2. **Tạo script clone dialog** — copy từ `e2e/clone-dialog-template.ts`, sửa `CONFIG.targetUrl` + `CONFIG.outputDir`.

3. **Chạy script:**
   ```powershell
   npx tsx e2e/clone-dialog-<ten>.ts
   ```

4. **Sau khi script chạy xong:**
   - Đọc `raw/dialog-snapshot.json`
   - Tạo báo cáo `analysis/dialog-structure.md`
   - Trình bày: fields, buttons, table columns, tabs

5. **KHÔNG đóng browser** — giữ mở cho lần clone sau.

---

## Báo Cáo Mẫu (`dialog-structure.md`)

```markdown
# Phân Tích Dialog: <Tên dialog>

**URL gốc:** `<url>`
**Ngày clone:** <date>
**Loại dialog:** modal / subpage

## 1. Fields (Header)

| # | Label | Kiểu | Required | ReadOnly | Placeholder |
|---|-------|------|----------|----------|-------------|
| 1 | Mã | text | ✅ | ❌ | |
| 2 | Tên | text | ✅ | ❌ | |

## 2. Table (nếu có)

| # | Cột | 
|---|-----|
| 1 | Diễn giải |
| 2 | Số tiền |

## 3. Buttons

| Nút | Vị trí | Hành động |
|-----|--------|-----------|
| Lưu | Footer | Lưu + đóng |
| Hủy | Footer | Hủy + đóng |

## 4. Tabs (nếu có)

- Tab 1
- Tab 2

## 5. Gợi Ý Ánh Xạ SASUCO

| Dialog field | SASUCO Component |
|-------------|-----------------|
| Input text | `<Input>` |
| Input date | `<DatePicker>` |
| Select enum | `<Select>` |
| Select FK | `<SearchCombobox>` |
| Bảng | `<table>` inline |
```
