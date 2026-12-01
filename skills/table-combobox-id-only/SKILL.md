---
name: table-combobox-id-only
description: 'Quy tắc TableSearchCombobox: khi select 1 bản ghi → CHỈ update FK ID vào form state và CHỈ gửi ID lên payload BE. KHÔNG update/send code/name. Dùng khi: sửa onChange TableSearchCombobox, sửa build payload API, tạo dialog mới có FK combobox. Áp dụng cho MỌI dialog/form dùng TableSearchCombobox chọn FK.'
---

# TableSearchCombobox — Chỉ Truyền ID, Không Gửi Code/Name

## Nguyên Tắc Cốt Lõi

> **Khi người dùng select 1 bản ghi trong `TableSearchCombobox`, CHỈ update FK ID vào form state và CHỈ gửi ID đó lên payload BE. KHÔNG update các field code/name, KHÔNG gửi code/name lên BE.**

```
❌ SAI — onChange update cả ID + code + name:
onChange={(id, row) => {
  onFieldChange('employeeId', id)        // ✅ ID
  onFieldChange('employeeCode', row?.code ?? '')   // ❌ không cần
  onFieldChange('employeeName', row?.name ?? '')   // ❌ không cần
}}

✅ ĐÚNG — onChange CHỈ update ID:
onChange={(id) => {
  onFieldChange('employeeId', id)        // ✅ Chỉ ID
}}
```

## Lý Do

| Vấn đề | Giải thích |
|--------|-----------|
| **Payload dư thừa** | BE chỉ cần ID để lookup, code/name là thừa |
| **Dữ liệu không đồng bộ** | Nếu user đổi tên trên BE, FE gửi name cũ → BE có thể bị confused |
| **Single source of truth** | BE là nơi lưu trữ chính xác code/name, FE chỉ cần gửi ID |
| **Display vẫn đúng** | `TableSearchCombobox` dùng `initialLabel` hoặc tự resolve label từ `loadOptions` để hiển thị tên, không cần lưu tên vào form state |

## Quy Tắc Chung

### 1. `onChange` của TableSearchCombobox — CHỈ update ID

```tsx
// ❌ SAI — update nhiều field
onChange={(id, row) => {
  onFieldChange('accountObjectId', id)
  onFieldChange('accountObjectCode', row?.code ?? '')
  onFieldChange('accountObjectName', row?.name ?? '')
  onFieldChange('objectCode', row?.code ?? '')
  onFieldChange('objectName', row?.name ?? '')
}}

// ✅ ĐÚNG — CHỈ update ID
onChange={(id) => {
  onFieldChange('accountObjectId', id)
}}
```

### 2. `onChange` không cần tham số `row` thứ 2

```tsx
// ✅ ĐÚNG — bỏ tham số row
onChange={(id) => { onFieldChange('employeeId', id) }}

// ❌ SAI — dùng row để lấy code/name
onChange={(id, row) => {
  onFieldChange('employeeId', id)
  onFieldChange('employeeName', row?.name ?? '')
}}
```

### 3. `initialLabel` dùng để hiển thị label trong input (edit mode)

```tsx
// ✅ ĐÚNG — dùng initialLabel để hiển thị tên khi edit
<TableSearchCombobox
  value={formData.accountObjectId ?? ''}
  initialLabel={formData.objectCode ?? ''}   // DTO trả về code → hiển thị
  onChange={(id) => { onFieldChange('accountObjectId', id) }}
  loadOptions={loadEmployees}
  columns={NV_COLUMNS}
  displayField='code'
  searchPlaceholder='Tìm mã, tên...'
  dataQa='sel_nhan_vien'
/>
```

### 4. Build payload — CHỈ gửi ID

```ts
// ❌ SAI — gửi cả ID + code + name
function buildPayload(f: FormState): Record<string, unknown> {
  return {
    accountObjectID: f.accountObjectId ?? '',
    accountObjectCode: f.objectCode ?? '',    // ❌ không cần
    accountObjectName: f.objectName ?? '',    // ❌ không cần
  }
}

// ✅ ĐÚNG — chỉ gửi ID
function buildPayload(f: FormState): Record<string, unknown> {
  return {
    accountObjectID: f.accountObjectId ?? '',
  }
}
```

### 5. Validate form — CHỈ validate FK ID, KHÔNG validate name/code

> ⚠️ **QUAN TRỌNG:** Khi field được binding vào UI bằng FK ID (vd: `accountId`, `accountObjectId`), thì **validate cũng phải dùng chính FK ID đó**, không validate `accountNumber` hay `objectCode`. Nếu validate `accountNumber` (chuỗi cứng như "141") thì validate luôn pass vì đã có default value, trong khi `accountId` thực sự cần được resolve từ API.

```ts
// ❌ SAI — validate accountNumber (chuỗi cứng, luôn pass vì có default)
rules.accountNumber = () => validateRequired(formData.accountNumber, 'Tài khoản')

// ✅ ĐÚNG — validate accountId (FK ID thực sự từ API / useAccountId hook)
rules.accountId = () => validateRequired(formData.accountId, 'Tài khoản')
```

**Ví dụ thực tế — Công nợ nhân viên (TK 141):**

```ts
// ❌ SAI — accountNumber = "141" (hardcode trong defaultForm) → luôn pass
case 'employees':
  rules.accountNumber = () => validateRequired(formData.accountNumber, 'Tài khoản')  // ❌ "141" always passes

// ✅ ĐÚNG — accountId do useAccountId('141') resolve từ API, cần validate
case 'employees':
  rules.accountId = () => validateRequired(formData.accountId, 'Tài khoản')  // ✅ Chỉ pass khi API trả về ID
```

**Đồng bộ `error` và `touched` trong UI cũng phải dùng FK ID:**

```tsx
// ❌ SAI — error/touched dùng accountNumber nhưng value binding là accountId
<Field error={errors.accountNumber} touched={!!touched.accountNumber} ...>
  <TableSearchCombobox value={formData.accountId} ... />
</Field>

// ✅ ĐÚNG — error/touched dùng accountId, khớp với value binding
<Field error={errors.accountId} touched={!!touched.accountId} ...>
  <TableSearchCombobox value={formData.accountId} ... />
</Field>
```

**Bảng đối chiếu validate cho từng segment:**

| Segment | Field cũ (SAI) | Field mới (ĐÚNG) | Lý do |
|---------|---------------|------------------|-------|
| `employees` | `accountNumber` = "141" | `accountId` từ `useAccountId('141')` | Chuỗi cứng luôn pass |
| `customers` | `accountNumber` = "131" | `accountId` từ `useAccountId('131')` | Chuỗi cứng luôn pass |
| `vendors` | `accountNumber` = "331" | `accountId` từ `useAccountId('331')` | Chuỗi cứng luôn pass |
| `accounts` | `accountNumber` từ input user | `accountId` từ `TableSearchCombobox` | User chọn TK → có FK ID |

## Các Trường Hợp Cụ Thể

### Case 1: TableSearchCombobox chọn Nhân viên / Khách hàng / NCC

```tsx
// LOAD: value = nv.id
const loadEmployees = useCallback(async (keyword: string): Promise<TableComboboxRow[]> => {
  const r = await NVApiService.list({ pageIndex: 1, pageSize: 30, keyword })
  if (r.success && r.data) {
    return r.data.items.map(nv => ({
      value: nv.id,                           // ← ID
      cells: {
        code: nv.code,
        name: nv.name,
        taxCode: nv.taxCode ?? '',
      },
    }))
  }
  return []
}, [])

// ONCHANGE: chỉ update accountObjectId
<TableSearchCombobox
  value={formData.accountObjectId ?? ''}
  initialLabel={formData.objectCode ?? ''}    // ← DTO trả về code → label
  onChange={(id) => {
    onFieldChange('accountObjectId', id)      // ← CHỈ ID
  }}
  loadOptions={loadEmployees}
  columns={NV_COLUMNS}
  displayField='code'
  dataQa='sel_nhan_vien'
/>

// PAYLOAD: chỉ gửi accountObjectID
function buildPayload(f: FormState): Record<string, unknown> {
  return {
    accountObjectID: f.accountObjectId ?? '',   // ← CHỈ ID
    // KHÔNG gửi: accountObjectCode, accountObjectName, objectCode, objectName
  }
}
```

### Case 2: TableSearchCombobox chọn TK Ngân hàng

```tsx
// CỘT HIỂN THỊ: Số tài khoản + Tên ngân hàng + Chi nhánh
const BANK_COLUMNS: TableComboboxColumn[] = [
  { field: 'accountNumber', title: 'Số tài khoản', width: 130 },
  { field: 'bankName', title: 'Ngân hàng', width: 150 },
  { field: 'bankBranch', title: 'Chi nhánh', width: 130 },
]

// LOAD: value = b.id
const loadBankAccounts = useCallback(async (keyword: string): Promise<TableComboboxRow[]> => {
  const r = await TKNHApiService.list({ pageIndex: 1, pageSize: 30, keyword })
  if (r.success && r.data) {
    return r.data.items.map(b => ({
      value: b.id,                             // ← ID
      cells: {
        accountNumber: b.accountNumber ?? '',
        bankName: b.bankName ?? '',
        bankBranch: b.bankBranch ?? '',        // ← Thêm chi nhánh
      },
    }))
  }
  return []
}, [])

// ONCHANGE: chỉ update bankId
<TableSearchCombobox
  value={(formData as any).bankId ?? ''}
  initialLabel={formData.bankAccountNumber ?? ''}  // ← DTO trả về accountNumber → label
  onChange={(id) => {
    onFieldChange('bankId', id)               // ← CHỈ ID
  }}
  loadOptions={loadBankAccounts}
  columns={BANK_COLUMNS}
  displayField='accountNumber'
  dataQa='sel_tk_ngan_hang'
/>

// PAYLOAD: chỉ gửi bankAccountID
function buildPayload(f: FormState): Record<string, unknown> {
  return {
    bankAccountID: (f as any).bankId ?? '',    // ← CHỈ ID
    // KHÔNG gửi: bankAccountNumber, bankName, bankBranch
  }
}
```

> **Quy tắc hiển thị TK Ngân hàng:** Khi field trong form là tài khoản ngân hàng, luôn dùng `TableSearchCombobox` gọi `TKNHApiService.list()`. Hiển thị tối thiểu 3 cột: **Số tài khoản** (`accountNumber`), **Tên ngân hàng** (`bankName`), **Chi nhánh** (`bankBranch`). Có thể thêm cột **Tên chủ TK** (`accountHolder`) nếu cần.

### Case 3: TableSearchCombobox chọn Nhân viên trong mảng invoiceDetails

```tsx
// ONCHANGE trong mảng: chỉ update employeeId
<TableSearchCombobox
  value={inv.employeeId}
  initialLabel={inv.employeeName ?? ''}        // ← DTO trả về name → label
  onChange={(id) => {
    updateRowField(index, 'employeeId', id)    // ← CHỈ ID
  }}
  loadOptions={loadEmployees}
  columns={NV_COLUMNS}
  displayField='name'
/>

// PAYLOAD mảng: chỉ gửi employeeId
invoiceDetails: (f.invoiceDetails ?? []).map(inv => ({
  employeeId: inv.employeeId,                  // ← CHỈ ID
  // KHÔNG gửi: employeeName
  invoiceDate: ...,
  invoiceNumber: ...,
  ...
}))
```

### Case 4a: TableSearchCombobox chọn Tài khoản kế toán — KHÔNG cố định (user tự chọn)

> ✅ **QUY TẮC MỚI:** `accountNumber` có FK ID tương ứng (`accountId`). Khi select → update `accountId`, gửi `accountId` lên payload. `accountNumber` chỉ dùng làm `initialLabel` để hiển thị.

```tsx
// LOAD: value = tk.id, cells chứa accountNumber + accountName + accountCategoryKind
const loadAccounts = useCallback(async (keyword: string): Promise<TableComboboxRow[]> => {
  const r = await TKApiService.list({ pageIndex: 1, pageSize: 50, keyword })
  if (r.success && r.data?.items) {
    return r.data.items.map(tk => ({
      value: tk.id,                                    // ← FK ID
      cells: {
        accountNumber: tk.accountNumber,
        accountName: tk.accountName,
        accountCategoryKind: String(tk.accountCategoryKind),
      },
    }))
  }
  return []
}, [])

// ONCHANGE: chỉ update accountId (và accountCategoryKind nếu cần cho UI logic)
<TableSearchCombobox
  value={formData.accountId ?? ''}
  initialLabel={formData.accountNumber ?? ''}     // ← DTO trả về accountNumber → label
  onChange={(id) => {
    onFieldChange('accountId', id)                // ← CHỈ ID
    // accountCategoryKind có thể cần cho UI (enable/disable nợ/có)
  }}
  loadOptions={loadAccounts}
  columns={TK_COLUMNS}
  displayField='accountNumber'
  searchPlaceholder='Tìm số TK, tên TK...'
  dataQa='sel_so_tai_khoan'
/>

// PAYLOAD: chỉ gửi accountId
function buildPayload(f: FormState): Record<string, unknown> {
  return {
    accountId: f.accountId ?? '',                   // ← CHỈ ID
    // KHÔNG gửi: accountNumber, accountName
  }
}
```

> ⚠️ **Lưu ý:** Nếu UI cần `accountCategoryKind` để quyết định enable/disable trường Dư Nợ/Dư Có, có thể giữ lại field này trong form state (chỉ dùng cho UI, không gửi lên payload). Xem Case 4b để biết pattern dùng `initialLabel` từ DTO.

### Case 4b: Tài khoản kế toán CỐ ĐỊNH (VD: 131, 331, 141) — Dùng hook `useAccountId`

> ✅ **QUY TẮC MỚI:** Với các dialog có số TK cố định (Công nợ KH = 131, Công nợ NCC = 331, Công nợ NV = 141...), dùng hook dùng chung `useAccountId(accountNumber)` để resolve `accountId` từ API. KHÔNG cần `TableSearchCombobox` chọn TK nữa, KHÔNG gửi `accountNumber` lên payload.

**Hook dùng chung:** `src/modules/KetoanApp/hooks/useAccountId.ts`

```tsx
import { useState, useEffect } from 'react'
import { buildApiUrl, apiCall } from '@/shared/services/api'

/**
 * Hook resolve accountId từ accountNumber cố định.
 * Gọi GET /api/accounting/v1/master/accounts?AccountNumber=xxx
 * Trả về accountId của tài khoản khớp chính xác accountNumber.
 */
export function useAccountId(accountNumber: string): {
  accountId: string
  accountName: string
  loading: boolean
} {
  const [accountId, setAccountId] = useState('')
  const [accountName, setAccountName] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!accountNumber) {
      setLoading(false)
      return
    }
    setLoading(true)
    const url = buildApiUrl(`/api/accounting/v1/master/accounts?AccountNumber=${accountNumber}`)
    apiCall(url, { method: 'GET' })
      .then(r => {
        if (r.success && r.data?.items?.length) {
          const match = r.data.items.find((tk: any) => tk.accountNumber === accountNumber)
          if (match) {
            setAccountId(match.id)
            setAccountName(match.accountName ?? '')
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [accountNumber])

  return { accountId, accountName, loading }
}
```

**Cách dùng trong dialog:**

```tsx
// Trong Dialog component:
const { accountId, accountName, loading } = useAccountId('131') // Công nợ KH

// Hiển thị số TK dạng readonly (không cần TableSearchCombobox)
<div className='w-[220px]'>
  <Label>Số tài khoản</Label>
  <div className='text-[13px] px-3 py-2 text-gray-900'>
    {loading ? 'Đang tải...' : `131 - ${accountName}`}
  </div>
</div>

// HOẶC nếu vẫn dùng TableSearchCombobox readonly:
<TableSearchCombobox
  value={accountId}
  initialLabel={`131 - ${accountName}`}
  onChange={() => {}}            // ← disabled, không cho đổi
  loadOptions={async () => [{ value: accountId, cells: { accountNumber: '131', accountName } }]}
  columns={TK_COLUMNS}
  displayField='accountNumber'
  dataQa='sel_so_tai_khoan'
  disabled
/>
```

**Build payload với accountId từ hook:**

```ts
function buildCustomerPayload(f: SoDuDauKyFormState, accountId: string): Record<string, unknown> {
  return {
    refDate: f.refDate ? new Date(f.refDate).toISOString() : '',
    accountId: accountId,                       // ← ID từ hook useAccountId('131')
    // KHÔNG gửi: accountNumber
    accountObjectID: f.accountObjectId ?? '',
    // ... các field khác
  }
}
```

## Phân Biệt: Khi Nào Gửi ID, Khi Nào Gửi Code

| Loại field | `value` của row | Có gửi lên BE? | Ví dụ |
|-----------|----------------|---------------|-------|
| **FK ID** (UUID/số) | `item.id` | ✅ Chỉ gửi ID | `employeeId`, `bankId`, `accountObjectId`, `warehouseId`, `departmentId`, `projectId`, **`accountId`** |
| **Mã code** (text) | `item.code` | ❌ Không gửi nếu đã có FK ID | `employeeCode`, `objectCode` (khi đã có `accountObjectId`) |
| **Tên** (text) | `item.name` | ❌ Không gửi nếu đã có FK ID | `employeeName`, `objectName`, `bankName` |
| **Account number** (mã TK) | `item.accountNumber` | ❌ Không gửi — dùng `accountId` thay thế | `accountNumber` = "131" → resolve `accountId` qua hook `useAccountId` |

## Edit Mode: Resolve Label Từ ID

Khi mở dialog edit, DTO từ BE thường trả về code/name nhưng **không trả về FK ID** (hoặc có trả về). Để `TableSearchCombobox` hiển thị đúng label:

```tsx
// ✅ ĐÚNG — DTO đã có code/name → dùng làm initialLabel
<TableSearchCombobox
  value={formData.accountObjectId ?? ''}
  initialLabel={formData.objectCode ?? ''}   // ← BE trả về code trong DTO
  onChange={(id) => { onFieldChange('accountObjectId', id) }}
  ...
/>

// Nếu DTO KHÔNG có code/name → cần resolve (pattern cũ, có thể giữ lại nếu BE chưa fix)
useEffect(() => {
  if (!open || mode !== 'edit') return
  if (formData.accountObjectId && !formData.objectCode) {
    XxxApiService.getById(formData.accountObjectId)
      .then(r => {
        if (r.success && r.data) {
          // Chỉ dùng để hiển thị label, không gửi lên payload
          // Không cần set formData, chỉ cần initialLabel
        }
      })
  }
}, [open, mode, formData.accountObjectId])
```

> **Lưu ý:** `initialLabel` chỉ dùng để hiển thị text trong input khi chưa mở dropdown. Khi user mở dropdown và gõ search, component sẽ tự load và resolve label từ kết quả API.

## Không Cần Form State Cho Code/Name

Sau khi áp dụng rule này, các field code/name trong form state trở nên không cần thiết:

```ts
// ❌ Form state cũ — dư thừa code/name
interface FormState {
  accountObjectId?: string
  accountObjectCode?: string      // ← Có thể bỏ
  accountObjectName?: string      // ← Có thể bỏ
  objectCode?: string             // ← Có thể bỏ
  objectName?: string             // ← Có thể bỏ
}

// ✅ Form state mới — gọn, chỉ có ID
interface FormState {
  accountObjectId?: string        // ← Đủ dùng
}
```

> ⚠️ **Tuy nhiên**, nếu BE DTO response có các field code/name, vẫn cần giữ chúng trong form state để map từ DTO → form khi edit. Nhưng khi build payload gửi đi, chỉ lấy ID.

## Edit Mode: Khởi Tạo Form Từ DTO Có FK ID

> **QUY TẮC QUAN TRỌNG:** Khi click Edit mở dialog, DTO từ BE trả về có thể chứa **cả FK ID lẫn code/name**. Các field `TableSearchCombobox` phải dựa vào **FK ID làm `value`** và **code/name làm `initialLabel`** để hiển thị đúng. KHÔNG tự ý bỏ qua FK ID nếu DTO đã có sẵn.

### Nguyên Tắc

| DTO field | Dùng làm gì trong form | Giải thích |
|-----------|------------------------|------------|
| `accountObjectId` (FK ID) | `value` của `TableSearchCombobox` | Đây là giá trị chính, xác định bản ghi nào đang được chọn |
| `objectCode` (code) | `initialLabel` của `TableSearchCombobox` | Hiển thị text trong input khi chưa mở dropdown |
| `objectName` (name) | `initialLabel` (fallback nếu không có code) | Dùng nếu không có code, hoặc hiển thị phụ |
| `accountId` (FK ID của TK) | `value` của combobox chọn TK | Xác định tài khoản kế toán |
| `accountNumber` (số TK) | `initialLabel` của combobox chọn TK | Hiển thị số TK trong input |

### Flow Khởi Tạo Form Khi Edit

```
1. User click Edit → Page gọi API getById(id) → nhận DTO
2. Page map DTO → FormState:
   - FK ID (accountObjectId, bankId, accountId...) → map trực tiếp
   - Code/Name (objectCode, objectName, accountNumber...) → map để làm initialLabel
3. Dialog mở → TableSearchCombobox nhận:
   - value = formData.accountObjectId (FK ID từ DTO)
   - initialLabel = formData.objectCode (code từ DTO)
4. Combobox hiển thị đúng label mà không cần gọi API resolve thêm
```

### Ví Dụ Map DTO → FormState

```ts
// ✅ ĐÚNG — Map đầy đủ FK ID + code/name từ DTO sang FormState
function mapDtoToFormState(dto: SoDuDauKyDto): SoDuDauKyFormState {
  return {
    // FK ID — dùng làm value cho TableSearchCombobox
    accountObjectId: dto.accountObjectId ?? '',
    accountId: dto.accountId ?? '',
    bankId: dto.bankId ?? '',

    // Code/Name — dùng làm initialLabel cho TableSearchCombobox
    objectCode: dto.objectCode ?? '',
    objectName: dto.objectName ?? '',
    accountNumber: dto.accountNumber ?? '',
    accountName: dto.accountName ?? '',
    bankAccountNumber: dto.bankAccountNumber ?? '',
    bankName: dto.bankName ?? '',

    // Các field khác...
    refDate: dto.refDate ?? '',
    debitAmount: dto.debitAmount ?? 0,
    creditAmount: dto.creditAmount ?? 0,
    description: dto.description ?? '',
  }
}
```

### Pattern Đúng Trong Dialog Edit

```tsx
// ✅ ĐÚNG — value = FK ID từ DTO, initialLabel = code từ DTO
<TableSearchCombobox
  value={formData.accountObjectId ?? ''}       // ← FK ID từ DTO
  initialLabel={formData.objectCode ?? ''}      // ← Code từ DTO → hiển thị label
  onChange={(id) => {
    onFieldChange('accountObjectId', id)        // ← CHỈ update ID khi user đổi
  }}
  loadOptions={loadEmployees}
  columns={NV_COLUMNS}
  displayField='code'
  searchPlaceholder='Tìm mã, tên...'
  dataQa='sel_doi_tuong'
/>
```

### Pattern SAI — Bỏ Qua FK ID Từ DTO

```tsx
// ❌ SAI — DTO có accountObjectId nhưng không map vào formState
// Dẫn đến combobox hiển thị rỗng khi edit
function mapDtoToFormState(dto: SoDuDauKyDto): SoDuDauKyFormState {
  return {
    // ❌ Thiếu accountObjectId → combobox không có value
    objectCode: dto.objectCode ?? '',
    objectName: dto.objectName ?? '',
    // ...
  }
}

// ❌ SAI — DTO có FK ID nhưng không dùng làm value
<TableSearchCombobox
  value={formData.objectCode ?? ''}             // ❌ value là code, không phải FK ID
  initialLabel={formData.objectCode ?? ''}
  onChange={(id) => { onFieldChange('accountObjectId', id) }}
  ...
/>
```

### Trường Hợp DTO Thiếu FK ID — Resolve 2 Chiều

DTO từ BE có thể ở 1 trong 3 trạng thái: (A) có cả FK ID + code/name, (B) chỉ có code/name, (C) chỉ có FK ID. Cần resolve đủ cả 2 chiều để `TableSearchCombobox` có cả `value` (FK ID) và `initialLabel` (code/name).

```
      DTO có code/name  →  resolve FK ID (chiều 1)
      DTO có FK ID      →  resolve code/name (chiều 2 — làm initialLabel)
      DTO có cả 2       →  KHÔNG cần resolve, dùng trực tiếp
```

**Pattern đầy đủ dùng `useRef` chống chạy lại:**

```tsx
// ── Resolve FK ID ↔ code/name 2 chiều cho combobox chính (khách hàng / NCC / nhân viên) ──
const resolvedRef = useRef(false)
useEffect(() => {
  if (!open || mode !== 'edit') { resolvedRef.current = false; return }
  if (resolvedRef.current) return

  // Chiều 1: có code, thiếu FK ID → resolve FK ID từ code (BE cũ không trả FK ID)
  if (formData.objectCode && !formData.accountObjectId) {
    XxxApiService.list({ pageIndex: 1, pageSize: 1, keyword: formData.objectCode })
      .then(r => {
        if (r.success && r.data?.items?.length) {
          const match = r.data.items.find(x => x.code === formData.objectCode)
          if (match) {
            onFieldChange('accountObjectId', match.id)   // ← Set FK ID (value)
            onFieldChange('objectName', match.name)      // ← Set name (initialLabel fallback)
          }
        }
        resolvedRef.current = true
      })
      .catch(() => { resolvedRef.current = true })
    return
  }

  // Chiều 2: có FK ID, thiếu code → resolve code để làm initialLabel (BE mới trả accountObjectID)
  if (formData.accountObjectId && !formData.objectCode) {
    XxxApiService.getById(formData.accountObjectId)
      .then(r => {
        if (r.success && r.data) {
          onFieldChange('objectCode', r.data.code ?? '')   // ← Set code (initialLabel)
          onFieldChange('objectName', r.data.name ?? '')   // ← Set name (initialLabel fallback)
        }
        resolvedRef.current = true
      })
      .catch(() => { resolvedRef.current = true })
    return
  }

  resolvedRef.current = true
}, [open, mode, formData.objectCode, formData.accountObjectId])
```

### Resolve FK ID Cho Nested Arrays (invoiceDetails / customerObjectDetails)

> **QUY TẮC:** Khi bảng chi tiết có các `TableSearchCombobox` trong mảng (VD: `invoiceDetails[i].employeeId`, `customerObjectDetails[i].departmentId`), DTO từ BE thường trả về FK ID nhưng thiếu name để làm `initialLabel`. Cần resolve tất cả FK ID → name trong 1 lần, dùng `Promise.all` để gọi song song nhiều API.

**Pattern resolve cho mảng `invoiceDetails`:**

```tsx
// ── Resolve employeeId → employeeName cho invoiceDetails ──
const invResolvedRef = useRef(false)
useEffect(() => {
  if (!open || mode !== 'edit') { invResolvedRef.current = false; return }
  if (invResolvedRef.current) return
  const invDetails = formData.invoiceDetails ?? []
  const needsResolve = invDetails.filter(inv => inv.employeeId && !inv.employeeName)
  if (needsResolve.length === 0) { invResolvedRef.current = true; return }

  NVApiService.list({ pageIndex: 1, pageSize: 200, keyword: '' })
    .then(r => {
      if (r.success && r.data?.items) {
        const updated = invDetails.map(inv => {
          if (inv.employeeId && !inv.employeeName) {
            const match = r.data!.items.find(nv => nv.id === inv.employeeId)
            if (match) return { ...inv, employeeName: match.name }
          }
          return inv
        })
        const hasChange = updated.some((inv, i) => inv.employeeName !== (invDetails[i]?.employeeName || ''))
        if (hasChange) onFieldChange('invoiceDetails', updated)
      }
      invResolvedRef.current = true
    })
    .catch(() => { invResolvedRef.current = true })
}, [open, mode, formData.invoiceDetails])
```

**Pattern resolve cho mảng `customerObjectDetails` (nhiều loại FK):**

```tsx
// ── Resolve FK ID → name cho customerObjectDetails (nhân viên, đơn vị, công trình) ──
const objResolvedRef = useRef(false)
useEffect(() => {
  if (!open || mode !== 'edit') { objResolvedRef.current = false; return }
  if (objResolvedRef.current) return
  const objDetails = (formData.customerObjectDetails ?? []) as CustomerObjectDetailForm[]
  if (objDetails.length === 0) { objResolvedRef.current = true; return }

  // Chỉ gọi API cho những loại thực sự cần resolve (tránh gọi thừa)
  const needsEmployee = objDetails.some(obj => obj.employeeId && !obj.employeeName)
  const needsDepartment = objDetails.some(obj => obj.departmentId && !obj.departmentName)
  const needsProject = objDetails.some(obj => obj.projectId && !obj.projectName)

  if (!needsEmployee && !needsDepartment && !needsProject) {
    objResolvedRef.current = true
    return
  }

  // Gọi song song các API cần thiết
  const promises: Promise<void>[] = []
  let nvItems: { id: string; name: string }[] = []
  let dvItems: { id: string; name: string }[] = []
  let cvItems: { id: string; name: string }[] = []

  if (needsEmployee) {
    promises.push(
      NVApiService.list({ pageIndex: 1, pageSize: 200, keyword: '' })
        .then(r => { if (r.success && r.data?.items) nvItems = r.data.items.map(nv => ({ id: nv.id, name: nv.name })) })
        .catch(() => {})
    )
  }
  if (needsDepartment) {
    promises.push(
      DVTCApiService.getAll()
        .then(r => { if (r.success && r.data?.items) dvItems = r.data.items.map(dv => ({ id: dv.id, name: dv.name })) })
        .catch(() => {})
    )
  }
  if (needsProject) {
    promises.push(
      CVApiService.list({ pageIndex: 1, pageSize: 200, keyword: '' })
        .then(r => { if (r.success && r.data?.items) cvItems = r.data.items.map(cv => ({ id: cv.id, name: cv.name })) })
        .catch(() => {})
    )
  }

  Promise.all(promises).then(() => {
    const updated = objDetails.map(obj => {
      let result = { ...obj }
      if (obj.employeeId && !obj.employeeName) {
        const match = nvItems.find(nv => nv.id === obj.employeeId)
        if (match) result = { ...result, employeeName: match.name }
      }
      if (obj.departmentId && !obj.departmentName) {
        const match = dvItems.find(dv => dv.id === obj.departmentId)
        if (match) result = { ...result, departmentName: match.name }
      }
      if (obj.projectId && !obj.projectName) {
        const match = cvItems.find(cv => cv.id === obj.projectId)
        if (match) result = { ...result, projectName: match.name }
      }
      return result
    })
    const hasChange = updated.some((obj, i) =>
      obj.employeeName !== (objDetails[i]?.employeeName || '') ||
      obj.departmentName !== (objDetails[i]?.departmentName || '') ||
      obj.projectName !== (objDetails[i]?.projectName || '')
    )
    if (hasChange) onFieldChange('customerObjectDetails', updated)
    objResolvedRef.current = true
  }).catch(() => { objResolvedRef.current = true })
}, [open, mode, formData.customerObjectDetails])
```

> **Nguyên tắc chung cho resolve nested arrays:**
> - Dùng `useRef` chống chạy lại
> - Chỉ gọi API cho loại FK thực sự thiếu name (kiểm tra `needsXxx`)
> - Dùng `Promise.all` để gọi song song nhiều API
> - So sánh `hasChange` trước khi gọi `onFieldChange` để tránh render thừa
> - Reset `ref` khi dialog đóng (`!open`)

### Bảng Đối Chiếu: DTO Field → Form Field

| DTO Field | Form Field (`value`) | Form Field (`initialLabel`) | Gửi lên payload? |
|-----------|---------------------|---------------------------|------------------|
| `accountObjectId` | `accountObjectId` | — | ✅ `accountObjectID` |
| `objectCode` | — | `objectCode` | ❌ |
| `objectName` | — | `objectName` (fallback) | ❌ |
| `accountId` | `accountId` | — | ✅ `accountId` |
| `accountNumber` | — | `accountNumber` | ❌ |
| `accountName` | — | `accountName` (fallback) | ❌ |
| `bankId` | `bankId` | — | ✅ `bankAccountID` |
| `bankAccountNumber` | — | `bankAccountNumber` | ❌ |
| `bankName` | — | `bankName` (fallback) | ❌ |
| `employeeId` | `employeeId` | — | ✅ `employeeId` |
| `employeeCode` | — | `employeeCode` | ❌ |
| `employeeName` | — | `employeeName` (fallback) | ❌ |

> **Tóm tắt:** FK ID → `value`, Code → `initialLabel`, Name → `initialLabel` (fallback). Chỉ FK ID được gửi lên payload.

## Checklist Khi Sửa Dialog

- [ ] `onChange` của `TableSearchCombobox` → chỉ gọi `onFieldChange('xxxId', id)`, bỏ tất cả `onFieldChange` cho code/name
- [ ] `onChange` bỏ tham số `row` thứ 2 nếu không cần
- [ ] `initialLabel` dùng code hoặc name từ DTO (để hiển thị khi edit)
- [ ] **Map DTO → FormState: FK ID làm `value`, code làm `initialLabel`** (không bỏ sót FK ID nếu DTO đã có)
- [ ] **`initialLabel` PHẢI khớp `displayField`** — nếu `displayField='accountNumber'` thì `initialLabel` phải là số TK, không phải tên NH

---

## ⚠️ View Mode: `initialLabel` Phải Khớp `displayField` (BẮT BUỘC)

> **Vấn đề:** Khi `disabled={true}` (view mode), `TableSearchCombobox` không mở được dropdown → `rows` rỗng → `selectedLabel` rỗng → **chỉ còn `initialLabel` làm fallback**. Nếu `initialLabel` không khớp `displayField`, UI hiển thị **sai dữ liệu**.

### Ví Dụ Lỗi Phổ Biến

```tsx
// ❌ SAI: displayField='accountNumber' nhưng initialLabel là bankName
// → View mode hiển thị "Vietcombank" thay vì "1234567890"
<TableSearchCombobox
  value={formData.bankAccountID}
  initialLabel={formData.bankName}          // ❌ Không khớp displayField!
  displayField='accountNumber'
  disabled={isReadOnly}
/>

// ✅ ĐÚNG: displayField='accountNumber' → initialLabel là bankAccountNumber
<TableSearchCombobox
  value={formData.bankAccountID}
  initialLabel={formData.bankAccountNumber} // ✅ Khớp displayField
  displayField='accountNumber'
  disabled={isReadOnly}
/>
```

### Nguyên Nhân Gốc

```
View mode: disabled={true}
  → handleFocus() return sớm (if (disabled) return)
  → handleContainerClick() return sớm
  → Dropdown không bao giờ mở
  → loadOptions() không bao giờ được gọi
  → rows = []
  → selectedLabel = '' (useEffect tìm trong rows nhưng rows rỗng)
  → Fallback về initialLabel
  → Nếu initialLabel khác loại với displayField → SAI!
```

### Cách Fix

1. **Thêm field display value vào form state** (vd: `bankAccountNumber: string`)
2. **Resolve FK ID → display value khi edit/view** bằng `useEffect`
3. **Dùng display value làm `initialLabel`** → khớp `displayField`
4. **Khi onChange, update cả display value** để giữ đồng bộ

```tsx
// Step 1: Types — thêm field display value
interface TGFormState {
  bankAccountID: string       // FK ID
  bankAccountNumber: string   // Display value (← thêm mới)
  bankName: string
}

// Step 2: Resolve FK ID khi edit/view
useEffect(() => {
  if (!open || mode === 'create') return
  if (formData.bankAccountID && !formData.bankAccountNumber) {
    TKNHApiService.list({ pageIndex: 1, pageSize: 1, keyword: formData.bankAccountID })
      .then(r => {
        if (r.success && r.data?.items?.length) {
          const match = r.data.items.find(x => x.id === formData.bankAccountID)
          if (match) setField('bankAccountNumber', match.accountNumber ?? '')
        }
      })
      .catch(() => {})
  }
}, [open, mode, formData.bankAccountID, formData.bankAccountNumber])

// Step 3: Combobox — initialLabel khớp displayField
<TableSearchCombobox
  value={formData.bankAccountID}
  initialLabel={formData.bankAccountNumber}  // ← Khớp displayField='accountNumber'
  displayField='accountNumber'
  disabled={isReadOnly}
  onChange={(id, rowData) => {
    setField('bankAccountID', id)                          // ← FK ID
    setField('bankAccountNumber', rowData.accountNumber ?? '') // ← Display value
    setField('bankName', rowData.bankName ?? '')           // ← OK vì dùng cho field khác
  }}
/>
```

### Bảng Khớp `displayField` ↔ `initialLabel`

| `displayField` | `initialLabel` PHẢI là | Sai nếu dùng |
|---|---|---|
| `accountNumber` | `formData.bankAccountNumber` | ~~`formData.bankName`~~ |
| `code` | `formData.objectCode` | ~~`formData.objectName`~~ |
| `name` | `formData.accountObjectName` | ~~`formData.objectCode`~~ |

> **Quy tắc ngón tay cái:** `initialLabel` = giá trị sẽ hiển thị trong input khi không có dropdown. Nó phải cùng "đơn vị" với `displayField`. Nếu `displayField` là số TK, `initialLabel` phải là số TK.
- [ ] `buildPayload` → chỉ gửi ID field, bỏ code/name
- [ ] `handleXxxCreated` (tạo nhanh) → chỉ set ID, không set code/name
- [ ] `validate` → validate FK ID (`accountId`, `accountObjectId`...), KHÔNG validate code/name (`accountNumber`, `objectCode`...)
- [ ] `error` và `touched` trong UI → đồng bộ với FK ID field đang được validate, khớp với `value` của `TableSearchCombobox`
- [ ] Resolve FK ID trong `useEffect` edit mode → **resolve 2 chiều**: code→ID và ID→code, dùng `useRef` chống chạy lại
- [ ] **Resolve FK ID cho nested arrays** (invoiceDetails, customerObjectDetails...) → `Promise.all` song song nhiều API, chỉ gọi API cho loại FK thực sự thiếu name
- [ ] KHÔNG xóa field code/name khỏi form state nếu chúng đến từ DTO (cần để map edit), nhưng KHÔNG gửi lên payload

## Ví Dụ Sửa Toàn Diện: SDDK Nhân Viên

### Trước khi sửa

```tsx
// Dialog — onChange cập nhật 5 field
<TableSearchCombobox
  value={formData.accountObjectId ?? ''}
  initialLabel={formData.objectCode ?? ''}
  onChange={(id, row) => {
    onFieldChange('accountObjectId', id)
    onFieldChange('accountObjectCode', row?.code ?? '')     // ❌ bỏ
    onFieldChange('accountObjectName', row?.name ?? '')     // ❌ bỏ
    onFieldChange('objectCode', row?.code ?? '')            // ❌ bỏ
    onFieldChange('objectName', row?.name ?? '')            // ❌ bỏ
  }}
  ...
/>

// Hook — build payload gửi cả ID + code + name
function buildCustomerPayload(f: FormState): Record<string, unknown> {
  return {
    accountObjectID: f.accountObjectId ?? '',
    accountObjectCode: f.objectCode ?? '',    // ❌ bỏ
    accountObjectName: f.objectName ?? '',    // ❌ bỏ
    ...
  }
}

// Hook — handleXxxCreated cập nhật cả code + name
const handleNhanVienCreated = async (createdId?: string) => {
  const r = await NVApiService.getById(createdId)
  if (r.success && r.data) {
    onFieldChange('accountObjectId', r.data.id)
    onFieldChange('accountObjectCode', r.data.code)   // ❌ bỏ
    onFieldChange('accountObjectName', r.data.name)   // ❌ bỏ
    onFieldChange('objectCode', r.data.code)          // ❌ bỏ
    onFieldChange('objectName', r.data.name)          // ❌ bỏ
  }
}
```

### Sau khi sửa

```tsx
// Dialog — onChange CHỈ cập nhật ID
<TableSearchCombobox
  value={formData.accountObjectId ?? ''}
  initialLabel={formData.objectCode ?? ''}    // ← vẫn cần để hiển thị label
  onChange={(id) => {
    onFieldChange('accountObjectId', id)      // ← CHỈ ID
  }}
  ...
/>

// Hook — build payload CHỈ gửi ID
function buildCustomerPayload(f: FormState): Record<string, unknown> {
  return {
    accountObjectID: f.accountObjectId ?? '',   // ← CHỈ ID
    ...
  }
}

// Hook — handleXxxCreated CHỈ set ID
const handleNhanVienCreated = async (createdId?: string) => {
  if (createdId) {
    onFieldChange('accountObjectId', createdId)   // ← CHỈ ID
  }
}
```
