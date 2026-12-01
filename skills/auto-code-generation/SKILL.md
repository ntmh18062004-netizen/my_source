---
name: auto-code-generation
description: 'Tích hợp sinh mã tự động (AutoCodeConfig) vào entity nghiệp vụ. Dùng khi: tạo mã nhân viên tự động, sinh mã khách hàng, mã hàng hóa tự động, tích hợp useAutoCodePreview, preview mã tiếp theo cho FE, FE có thể truyền hoặc không truyền mã (hybrid), BE tự sinh nếu FE không truyền.'
---

# FE Auto Code Generation — Sinh Mã Tự Động cho Entity

## Khi Nào Dùng

- Một entity cần có trường `Code` được sinh tự động (hoặc FE nhập tay, hoặc hỗn hợp cả hai)
- FE muốn hiển thị preview "Mã tiếp theo sẽ là NV005" khi mở form tạo mới
- BE hỗ trợ **hybrid**: FE có thể truyền mã vào body hoặc không — BE tự sinh nếu FE bỏ trống

## ⚠️ PHẠM VI ÁP DỤNG — QUAN TRỌNG

Skill này **CHỈ áp dụng** cho 52 loại danh mục trong `CatalogCodeType` enum tại:
`src/modules/BaseIndexApp/features/cai-dat/sinh-ma-tu-dong/types/sinh-ma-tu-dong.types.ts`

**KHÔNG áp dụng** cho các chứng từ kế toán KetoanHKD:
- ❌ `soPhieu` Phiếu Thu (`/api/receipt-vouchers`) — BE tự sinh số chứng từ riêng
- ❌ `soPhieu` Phiếu Chi (`/api/payment-vouchers`) — BE tự sinh số chứng từ riêng
- ❌ `refNoManagement` Tiền gửi (Phiếu thu/chi/Chuyển nội bộ) — **phải gọi API default từ BE**
- ❌ Bất kỳ `soPhieu` / `soChungTu` / `refNoManagement` / `refNoFinance` nào trong module KetoanHKD

> **QUY TẮC MỚI — KHÔNG sinh mã client-side cho chứng từ KetoanHKD:**
> Thay vì dùng `refNoCounter` / `generateNextCode` / `padStart` ở FE, phải gọi **API default** từ BE để lấy số chứng từ tiếp theo.
> Xem chi tiết: [Form TẠO MỚI — KetoanHKD Voucher](#form-tạo-mới--ketoanhkd-voucher-phiếu-thuchi-tiền-gửi-chuyển-tiền--lấy-mã-từ-api-default)

> **Nếu task yêu cầu "sinh mã tự động soPhieu/orderNumber/voucherNumber" cho chứng từ KetoanHKD:**
> → Kiểm tra xem Backend có thêm `CatalogCodeType` mới vào enum chưa (value ≥ 52).
> → Nếu chưa có → skill này KHÔNG áp dụng, DỪNG LẠI và báo với user.
> → Nếu đã có value mới → dùng đúng value đó, đồng thời cập nhật bảng tra cứu trong skill này.
> → **Các value 52–65 đã được thêm** — dùng trực tiếp `CatalogCodeType.PurchaseOrder` (57), v.v.

---

## Kiến Trúc Tổng Quan — Luồng Hybrid (FE optional + BE auto-gen)

> **BaseIndexApi** là service dùng chung. FE gọi để lấy mã gợi ý, sau đó **có thể truyền hoặc không truyền** mã đó vào request nghiệp vụ. BE xử lý cả hai trường hợp.

```
FE Form                    BaseIndexApi               BE nghiệp vụ
 │                              │                          │
 ├── Mở form tạo mới           │                          │
 ├──→ GET /auto-code-configs/{type}/preview ───────────→  │
 ├──← nextCode = "NV005" (gợi ý, KHÔNG tăng counter)      │
 │                              │                          │
 ├── Pre-fill input mã (user có thể chỉnh sửa)            │
 │                              │                          │
 ├── [TH1] Submit CÓ truyền mã                            │
 ├──→ POST body: { code: "NV005", fullName, ... } ──────→  │
 │                                      if (code không trùng) → dùng luôn
 │                                      if (code trùng) → auto-gen mã mới
 ├──← Response: { id, code: "NV005", ... }                │
 │                              │                          │
 ├── [TH2] Submit KHÔNG truyền mã                         │
 ├──→ POST body: { fullName, ... } (không có code) ─────→  │
 │                                      → GenerateNextCodeAsync() tự sinh
 ├──← Response: { id, code: "NV006", ... }                │
```

> ⚠️ `/preview` **chỉ đọc — KHÔNG tăng counter.** FE có thể gọi nhiều lần mà không ảnh hưởng bộ đếm.

---

## Phía FE — Quy Tắc BẮT BUỘC

### 1. Sử Dụng Hook useAutoCodePreview

```typescript
import { useAutoCodePreview } from '@/modules/BaseIndexApp/features/cai-dat/sinh-ma-tu-dong/hooks'

function useCreateEmployeeForm({ onSuccess }) {
  // Fetch preview mã tự động
  const { preview, loading, error } = 
    useAutoCodePreview(0)  // CatalogCodeType.Employee

  return { preview, loading, error, ... }
}
```

**Tham số `catalogCodeType`:**
- `0` = Employee (Nhân viên)
- `1` = Customer (Khách hàng)
- `3` = Product (Hàng hóa)
- Xem bảng tra cứu cuối file để biết 52 loại

**Return values:**
- `preview: { catalogCodeType, catalogName, nextCode }`
- `loading: boolean` — đang fetch
- `error: string | null` — lỗi (nếu có)

### 2. Quy Tắc UI Khi Gọi Preview (BẮT BUỘC)

- ✅ Preview thành công (`preview?.nextCode` có dữ liệu): **chỉ pre-fill trực tiếp vào input mã tương ứng**
- ✅ Preview thất bại (`error` có dữ liệu): **toast nhanh** với thông điệp `Lấy mã tự động không thành công`
- ❌ **KHÔNG** hiển thị thêm thông báo/cảnh báo/tip bên dưới input
- ❌ **KHÔNG** render `AutoCodePreviewDisplay` hoặc component trạng thái tương đương
- ✅ Vẫn giữ input mã editable để user có thể sửa/xóa nếu nghiệp vụ cho phép

### 2.1. Chặn Toast Sai Ngữ Cảnh (BẮT BUỘC)

- ✅ Chỉ gọi preview khi form create đang mở thực sự (`open=true` hoặc `isActive=true`)
- ✅ Chỉ toast `Lấy mã tự động không thành công` khi form create đang mở
- ❌ Không để hook preview chạy từ master page/list page khi dialog chưa mở

Ví dụ xử lý lỗi preview trong hook:

```typescript
useEffect(() => {
  if (error) {
    toast.error('Lấy mã tự động không thành công')
  }
}, [error])
```

### 3. Form CÓ Field `code` (optional, pre-filled từ preview)

```typescript
// ✅ ĐÚNG — pre-fill mã từ preview vào input (user có thể chỉnh)
const [form, setForm] = useState({
  fullName: '',
  departmentId: '',
  code: '',  // ← field optional, pre-fill khi preview load xong
})

// Pre-fill khi preview có nextCode
useEffect(() => {
  if (preview?.nextCode && !form.code) {
    setForm(prev => ({ ...prev, code: preview.nextCode }))
  }
}, [preview?.nextCode])
```

### 4. Submit CÓ THỂ Truyền `code` (optional)

```typescript
// ✅ ĐÚNG TH1 — truyền mã (user đã nhập hoặc lấy từ preview)
await EntityApiService.create({
  fullName: '...',
  departmentId: '...',
  code: form.code,   // ← BE dùng mã này nếu không trùng, nếu trùng tự gen mới
})

// ✅ ĐÚNG TH2 — không truyền mã (bỏ trống hoặc field không có trong form)
await EntityApiService.create({
  fullName: '...',
  departmentId: '...',
  // ← BE tự sinh mã hoàn toàn (GenerateNextCodeAsync)
})

// ❌ SAI — gắn cứng preview.nextCode mà không cho user chỉnh sửa
await EntityApiService.create({
  code: preview?.nextCode ?? '',  // race condition khi 2 user cùng submit
})
```

### 5. Lấy Code Từ Response

```typescript
const response = await EmployeeApiService.create(formData)

if (response.success) {
  const generatedCode = response.data.code  // ← "NV005"
  toast.success(`Tạo thành công. Mã: ${generatedCode}`)
}
```

---

## Quy Tắc Theo Loại Form

### Form TẠO MỚI — BaseIndex (thuần auto-code, type 0–51)
- ✅ Gọi `useAutoCodePreview` với đúng `CatalogCodeType`
- ✅ Có field `code` trong form input để nhận giá trị pre-fill từ preview
- ✅ Preview thành công: tự điền `nextCode` vào input mã khi field đang trống
- ✅ Preview thất bại: toast nhanh `Lấy mã tự động không thành công`
- ❌ KHÔNG hiển thị bất kỳ cảnh báo/tip nào trên UI cho trạng thái preview
- ✅ Submit có thể truyền `code` hoặc để trống tùy nghiệp vụ backend
- ✅ Lấy `code` từ response sau khi tạo thành công

### Form TẠO MỚI — KetoanHKD Hybrid (type 57–65)
> **Áp dụng cho:** Đơn mua hàng, Hợp đồng mua, Đơn bán, Phiếu xuất... — các chứng từ KetoanHKD.
> **Đặc điểm:** Field mã số TỒN TẠI trong form (user có thể sửa/xóa), BE dùng nếu FE truyền, tự sinh nếu không.

**BẮT BUỘC — 3 quy tắc không được bỏ qua:**
1. ✅ **GỌI** `useAutoCodePreview(isCreate ? CatalogCodeType.XxxXxx : null)` — chỉ khi tạo mới
2. ✅ **DESTRUCTURE** tối thiểu: `{ preview, error }`
3. ✅ **PRE-FILL BẮT BUỘC** — `useEffect` tự điền `nextCode` trực tiếp vào input field khi preview load xong và field đang trống

> ❌ **KHÔNG** render `<AutoCodePreviewDisplay />` — field đã có giá trị được điền vào, component đó làm thừa, rối giao diện.
> ❌ **KHÔNG** hiển thị cảnh báo/tip dưới input cho trạng thái preview.
> ✅ Chỉ toast nhanh `Lấy mã tự động không thành công` khi preview lỗi.
> ✅ Chỉ dùng `preview.nextCode` để pre-fill vào `form.xxxNumber` qua `useEffect`.

```typescript
// BẮT BUỘC: destructure tối thiểu preview để pre-fill
const { preview: autoCodePreview, error: autoCodeError }
  = useAutoCodePreview(isCreate ? CatalogCodeType.PurchaseOrder : null)

// BẮT BUỘC: pre-fill trực tiếp vào field khi preview có dữ liệu
useEffect(() => {
  if (isCreate && autoCodePreview?.nextCode && !form.orderNumber) {
    setForm(f => ({ ...f, orderNumber: autoCodePreview.nextCode }))
  }
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [autoCodePreview?.nextCode])
```

```tsx
{/* Input field — giá trị được tự điền từ preview, user có thể sửa/xóa */}
<input type="text" data-qa="i_so_don_hang" className="invoice-input w-full"
  value={form.orderNumber}
  onChange={e => setForm(f => ({ ...f, orderNumber: e.target.value }))} />
{/* ❌ KHÔNG thêm <AutoCodePreviewDisplay /> ở đây */}
```

**Hành vi:**
- Khi form mở → gọi API preview → field tự điền mã gợi ý (VD: `DMH001`)
- User có thể chỉnh sửa hoặc xóa mã — đây là hybrid
- Nếu preview lỗi (`error`) → toast nhanh `Lấy mã tự động không thành công`
- Label: **KHÔNG** có dấu `*` (field không bắt buộc)
- Submit: truyền `form.orderNumber` (dù trống hay có) — BE xử lý cả hai TH
- **Giao diện gọn:** field tự điền mã, không có component phụ hoặc tip cảnh báo bên dưới

### Form TẠO MỚI — KetoanHKD Voucher (Phiếu thu/chi, Tiền gửi, Chuyển tiền) — Lấy Mã Từ API Default

> **Áp dụng cho:** Phiếu thu tiền mặt, Phiếu chi tiền mặt, Phiếu thu tiền gửi, Phiếu chi tiền gửi,
> Chuyển tiền nội bộ — tất cả các chứng từ KetoanHKD có `refNoManagement` / `soPhieu` / `refNoFinance`.
>
> **Nguyên tắc:** KHÔNG BAO GIỜ sinh mã client-side. Luôn gọi API default từ BE.

#### 🚫 CẤM — Những Pattern Client-Side Bị Cấm

| ❌ Pattern cấm | Ví dụ | Lý do |
|---|---|---|
| `refNoCounter` với `useRef` | `const refNoCounter = useRef(1)` | Không đồng bộ với BE, trùng số khi nhiều user |
| `generateNextCode()` | `generateNextCode(codes, 'VT', 5)` | FE không biết counter thực của BE |
| `padStart()` thủ công | `KH${String(n).padStart(6, '0')}` | Phải gọi BE để lấy counter |
| Prefix cứng + counter | `NTTK${String(n).padStart(5, '0')}` | Prefix phải do BE quản lý |

#### ✅ ĐÚNG — Gọi API Default Từ BE

```typescript
// ✅ Pattern đúng: gọi API BE để lấy số chứng từ mặc định
const initCreate = useCallback(async (tab: TienGuiTab) => {
  setMode('create')
  // ...
  
  // Gọi API lấy số chứng từ tiếp theo từ BE
  let defaultRefNo = ''
  try {
    const nextRes = await TGApiService.getNextRefNo(tab)
    if (nextRes.success && nextRes.data) {
      defaultRefNo = nextRes.data  // ← BE trả về "NTTK00001"
    }
  } catch {
    // Nếu API lỗi → để trống, BE sẽ tự sinh khi create
    toast.warning('Không lấy được số chứng từ, BE sẽ tự sinh')
  }
  
  setFormData({
    ...TG_INITIAL_FORM,
    refNoManagement: defaultRefNo,  // ← dùng giá trị từ BE
    // ...
  })
}, [])
```

#### 📋 API Default Pattern — Quy Ước Endpoint

| Module | Endpoint gợi ý | Method |
|--------|---------------|--------|
| Phiếu thu tiền mặt | `GET /api/accounting/v1/cash/receipts/default-refno` | GET |
| Phiếu chi tiền mặt | `GET /api/accounting/v1/cash/payments/default-refno` | GET |
| Phiếu thu tiền gửi | `GET /api/accounting/v1/bank/receipts/default-refno` | GET |
| Phiếu chi tiền gửi | `GET /api/accounting/v1/bank/payments/default-refno` | GET |
| Chuyển tiền nội bộ | `GET /api/accounting/v1/bank/transfers/default-refno` | GET |

> ⚠️ **Đây là quy ước gợi ý.** Endpoint thực tế do BE quyết định.
> FE cần kiểm tra docs API để biết endpoint chính xác.

#### 🔴 Khi BE CHƯA Có Endpoint Default

1. **DỪNG LẠI** — không tự sinh mã client-side
2. **Tạo inbox task** gửi BE yêu cầu thêm endpoint `default-refno` (hoặc `next-refno`)
3. **Tạm thời**: để trống field `refNoManagement`, BE sẽ tự sinh khi create
4. **KHÔNG** fallback về `refNoCounter` hay `generateNextCode`

```typescript
// ✅ ĐÚNG — Nếu BE chưa có API, để trống và gửi inbox request
const initCreate = useCallback(async (tab: TienGuiTab) => {
  // TODO: Gửi inbox request BE thêm endpoint GET /api/.../default-refno
  // Tạm thời để trống, BE tự sinh số khi create
  let defaultRefNo = ''
  
  setFormData({
    ...TG_INITIAL_FORM,
    refNoManagement: defaultRefNo,  // ← để trống
    // ...
  })
}, [])
```

#### 📨 Cách Gửi Inbox Request BE

Khi BE thiếu endpoint `default-refno`, dùng `inbox-create` để tạo task:

```
Tiêu đề: [FE Request] Thêm API default-refno cho [tên module]
Mô tả:
- Endpoint: GET /api/accounting/v1/bank/receipts/default-refno
- Response: { success: true, data: "NTTK00001" }
- Mục đích: FE lấy số chứng từ mặc định khi mở form tạo mới,
  thay vì tự sinh client-side (tránh trùng số)
```

### Form CHỈNH SỬA
- ❌ KHÔNG gọi `useAutoCodePreview` (entity đã có code rồi)
- ✅ Hiển thị `code` từ `item.code` (readonly, không cho chỉnh)
- ❌ KHÔNG cập nhật `code` khi submit (immutable)

### Form XEM CHI TIẾT
- ❌ KHÔNG gọi `useAutoCodePreview`
- ✅ Chỉ hiển thị `code` từ `item.code`

---

## Xử Lý Lỗi

| Lỗi | ErrorCode | Hiển thị |
|-----|-----------|---------|
| Chưa tạo cấu hình | `AUTO_CODE_CONFIG_NOT_FOUND` | Toast nhanh: `Lấy mã tự động không thành công` |
| Cấu hình bị tắt | `AUTO_CODE_CONFIG_INACTIVE` | Toast nhanh: `Lấy mã tự động không thành công` |
| Network lỗi | — | Toast nhanh: `Lấy mã tự động không thành công` |
| Submit fail | `AUTO_CODE_CONFIG_NOT_FOUND` | `ValidationErrorDialog` |

---

## Lỗi Phổ Biến & Cách Tránh

| ❌ Sai | ✅ Đúng | Hậu quả nếu sai |
|--------|--------|-----------------|
| Gắn cứng `preview.nextCode` vào body mà không cho user chỉnh sửa | Pre-fill vào input cho user xem/chỉnh, rồi submit `form.code` | Race condition: 2 user submit cùng lúc có thể bị trùng mã |
| Không cho user chỉnh sửa mã gợi ý | Field mã là input editable (optional) | User không thể tự đặt mã riêng |
| Fallback sinh mã tay khi preview lỗi | Báo lỗi, cho phép nhập thủ công | Dữ liệu không nhất quán với cấu hình |
| Gọi preview khi chỉnh sửa | Chỉ gọi khi tạo mới | Tăng request không cần thiết |
| Submit mà luôn bỏ trống `code` | Cho phép user giữ hoặc xóa mã gợi ý | Bỏ qua mã user đã nhập thủ công |

---

## Ví Dụ Hoàn Chỉnh

Xem folder `templates-for-skills/auto-code-generation/` để có các template markdown:
- `tpl.auto-code-generation.use-create-form.md` — hook form tạo mới
- `tpl.auto-code-generation.create-dialog.md` — dialog tạo mới
- `tpl.auto-code-generation.use-edit-form.md` — hook form chỉnh sửa
- `tpl.auto-code-generation.edit-dialog.md` — dialog chỉnh sửa

---

## Bảng Tra Cứu CatalogCodeType (65 loại)

| Value | Name | Entity | Value | Name | Entity |
|-------|------|--------|-------|------|--------|
| 0 | Employee | Nhân viên | 26 | PaymentMethod | PP Thanh toán |
| 1 | Customer | Khách hàng | 27 | BankAccount | TK Ngân hàng |
| 2 | Supplier | Nhà cung cấp | 28 | AllowanceType | Loại phụ cấp |
| 3 | Product | Hàng hóa | 29 | CostCenter | TTCP |
| 4 | Department | Phòng ban | 30 | Position | Chức vụ |
| 5 | Branch | Chi nhánh | 31 | ContractType | Loại hợp đồng LD |
| 6 | Store | Cửa hàng | 32 | WorkShift | Ca làm việc |
| 7 | Project | Dự án | 33 | WorkGroup | Tổ lao động |
| 8 | FixedAsset | TSCĐ | 34 | EmployeeLevel | Cấp bậc NV |
| 9 | Warehouse | Kho hàng | 35 | LeaveType | Loại nghỉ phép |
| 10 | ToolsEquipment | CCDC | 36 | Skill | Kỹ năng |
| 11 | Service | Dịch vụ | 37 | SkillGroup | Nhóm kỹ năng |
| 12 | RawMaterial | NVL | 38 | FixedAssetType | Loại TSCĐ |
| 13 | FinishedProduct | Thành phẩm | 39 | OfficeAssetType | Loại TS VP |
| 14 | CustomerGroup | Nhóm KH | 40 | AssetOrigin | Nguồn gốc TS |
| 15 | SupplierGroup | Nhóm NCC | 41 | WorkItem | HMCV |
| 16 | ProductCategory | Danh mục HH | 42 | EconomicContractType | Loại HĐKT |
| 17 | Unit | Đơn vị tính | 43 | PaymentTerm | DKTT |
| 18 | PriceList | Bảng giá | 44 | SaleArea | Khu bán |
| 19 | ProductAttribute | Thuộc tính SP | 45 | SaleChannel | Kênh bán |
| 20 | MenuGroup | Nhóm menu | 46 | CancelReason | Lý do hủy |
| 21 | Menu | Thực đơn | 47 | VoucherTemplate | Mẫu phiếu |
| 22 | Combo | Combo | 48 | TransactionType | Loại GD |
| 23 | AccountSystem | TK Kế toán | 49 | PromotionType | Loại KM |
| 24 | Currency | Tiền tệ | 50 | VoucherType | Loại voucher |
| 25 | VatTax | Thuế VAT | 51 | MemberRank | Hạng TM |
| 52 | CashReceiptVoucher | PT Tiền mặt | 53 | CashPaymentVoucher | PC Tiền mặt |
| 54 | BankReceiptVoucher | PT Tiền gửi | 55 | BankPaymentVoucher | PC Tiền gửi |
| 56 | BankInternalTransfer | Chuyển khoản nội bộ | — | — | — |

**Nghiệp vụ Mua/Bán Hàng KetoanHKD (thêm 2026-04-22):**

| Value | Name | Entity | Field trong request |
|-------|------|--------|---------------------|
| 57 | PurchaseOrder | Đơn mua hàng | `orderNumber` |
| 58 | PurchaseContract | Hợp đồng mua hàng | `contractNumber` |
| 59 | PurchaseReturn | Hàng trả về NCC | `voucherNumber` |
| 60 | PurchaseDiscount | Chiết khấu mua hàng | `voucherNumber` |
| 61 | SalesOrder | Đơn bán hàng | `orderNumber` |
| 62 | SalesContract | Hợp đồng bán hàng | `contractNumber` |
| 63 | SalesVoucher | Phiếu xuất bán hàng | `voucherNumber` |
| 64 | SalesReturn | Hàng bán bị trả lại | `voucherNumber` |
| 65 | SalesDiscount | Chiết khấu bán hàng | `voucherNumber` |

---

## Checklist Tích Hợp

### BaseIndex (type 0–51) — thuần auto-code
- [ ] Xác định `CatalogCodeType` cho entity
- [ ] Import `useAutoCodePreview` — gọi chỉ khi tạo mới
- [ ] Có field `code` trong form để pre-fill từ preview
- [ ] `useEffect` pre-fill `nextCode` vào field `code` khi trống
- [ ] Preview lỗi (`error`) thì toast nhanh `Lấy mã tự động không thành công`
- [ ] **KHÔNG** hiển thị cảnh báo/tip trên giao diện cho preview
- [ ] Lấy `code` từ `response.data.code` sau khi tạo
- [ ] Test preview khi mở form
- [ ] Test submit — lấy code từ response
- [ ] Form chỉnh sửa KHÔNG gọi preview

### KetoanHKD Hybrid (type 57–65) — field tồn tại trong form
- [ ] Xác định `CatalogCodeType` đúng (57–65)
- [ ] Import `useAutoCodePreview` (chỉ hook, KHÔNG import `AutoCodePreviewDisplay`)
- [ ] Destructure `preview` — chỉ cần `preview.nextCode`
- [ ] Gọi hook SAU khi `useMH...Detail(...)` đã chạy (cần `form`, `setForm`)
- [ ] `useEffect` pre-fill `nextCode` vào field khi trống
- [ ] Bỏ dấu `*` trên label — field KHÔNG bắt buộc
- [ ] **KHÔNG** render `<AutoCodePreviewDisplay />` — field đã tự điền, không cần component thừa
- [ ] Test: mở form → field tự điền mã gợi ý
- [ ] Test: xóa mã trong field → submit → BE tự sinh
- [ ] Test: sửa mã → submit → BE dùng mã FE truyền
- [ ] Form chỉnh sửa / view KHÔNG gọi preview (truyền `null`)

### KetoanHKD Voucher (Phiếu thu/chi, Tiền gửi, Chuyển tiền) — API Default
- [ ] **XÓA** `refNoCounter` / `generateNextCode` / `padStart` client-side nếu có
- [ ] Gọi API default từ BE để lấy số chứng từ (VD: `TGApiService.getNextRefNo(tab)`)
- [ ] Nếu BE chưa có endpoint → DỪNG, gửi inbox request BE, tạm để trống field
- [ ] Nếu API lỗi → để trống field, BE tự sinh khi create
- [ ] Số chứng từ hiển thị readonly trên form create (user KHÔNG được sửa)
- [ ] Submit: truyền `refNoManagement` (dù trống hay có) — BE xử lý cả hai TH
- [ ] Form edit: KHÔNG gọi API default, hiển thị số từ `item`

---

## References

- **BE Skill:** `.claude/skills/auto-code-generation-be` (phía Backend)
- **BE API Docs:** `BaseIndexApi` → group `AUTO_CODE_CONFIG` → 7 endpoints
- **FE Service:** `SinhMaTuDongApiService` tại `src/modules/BaseIndexApp/features/cai-dat/sinh-ma-tu-dong/services/`
- **FE Templates:** `.claude/skills/templates-for-skills/auto-code-generation/`
