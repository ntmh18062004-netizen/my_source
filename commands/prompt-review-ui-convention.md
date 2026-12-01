---
description: Review UI convention của page/dialog/form KetoanApp — đối chiếu với tao-ui-giao-dien-new Section 12 + tao-phieu-thu. Kiểm tra format, alignment, CELL_VALUE, CELL_CLASS, màu sắc, badge, truncate, button, data-qa, DmTable.
---

# Review UI Convention — KetoanApp

> **Mục đích:** Kiểm tra 1 file page/dialog/form có tuân thủ đầy đủ quy tắc UI của KetoanApp không.
> **Quy tắc nguồn:** `tao-ui-giao-dien-new/SKILL.md` Section 12 + `tao-phieu-thu/SKILL.md` Section 1.
> **Đầu vào:** Đường dẫn file `.tsx` cần review (page hoặc dialog).

---

## A — Quét Nhanh: Phân Loại File

`read_file` file cần review. Xác định:

| Hạng mục | Cách nhận diện |
|----------|---------------|
| **Loại file** | Có `DmTable` & `DmPageHeader` → Master Page; Có `Dialog` & `DialogContent` → Dialog/Form; Khác → Sub Page |
| **Có `isPosted`?** | Có `getCellClass` với `isPosted` → Trang phiếu thu/chi (áp dụng thêm `tao-phieu-thu`) |
| **Có `ALL_COLUMNS`?** | Tìm `const ALL_COLUMNS` → Master Page có cấu hình cột |
| **Có `CELL_VALUE`?** | Tìm `const CELL_VALUE` → Master Page có format dữ liệu |
| **Có `CELL_CLASS`?** | Tìm `const CELL_CLASS` → Master Page có style dữ liệu |
| **Có `getCellClass`?** | Tìm `const getCellClass` → Trang có logic màu dòng (phiếu thu/chi) |
| **Có `<colgroup>`?** | Tìm `<colgroup>` — nếu là Master Page mà thiếu → 🔴 CRITICAL |
| **Có `useColumnResize`?** | Tìm `useColumnResize` — nếu thiếu → không resize được cột |
| **Có 3 tầng bảng?** | Đếm số `<DmTable` — nếu chỉ có 1 → header+body+footer chung 1 vùng scroll → 🔴 CRITICAL |
| **Có `headerScrollRef`?** | Tìm `headerScrollRef` — nếu thiếu → không đồng bộ scroll ngang |
| **Là tree table?** | Có `ChevronRight`/`ChevronDown` + `toggleExpand` + `depth` → vẫn phải tuân thủ 3-table + colgroup |

---

## B — Kiểm Tra CELL_VALUE (Format Dữ Liệu)

> **Nguồn:** `tao-ui-giao-dien-new` Section 12.3

### B.1 — Mỗi field key có mặt trong CELL_VALUE?

Đối chiếu `ALL_COLUMNS` vs `CELL_VALUE`:

- [ ] **Mọi cột trong `ALL_COLUMNS` đều có key trong `CELL_VALUE`** — trừ cột checkbox (không có `field`) và cột ghost
- [ ] Key viết đúng camelCase, khớp với `col.field`
- [ ] Không thừa key — mỗi key trong `CELL_VALUE` phải có cột tương ứng trong `ALL_COLUMNS`

### B.2 — Format function đúng loại dữ liệu?

> Đối chiếu bảng **Section 12.2** (20 loại dữ liệu). Với mỗi field trong `CELL_VALUE`:

| # | Field pattern | Format đúng | Example |
|---|--------------|-------------|---------|
| 1 | `totalAmount`, `debitAmount`, `creditAmount`, `amount`, `beginningBalance` | `formatNumber()` | `(i) => formatNumber(i.totalAmount)` |
| 2 | `quantity`, `qty` | `formatNumber()` | `(i) => formatNumber(i.quantity)` |
| 3 | `unitPrice`, `unitCost` | `formatNumber()` | `(i) => formatNumber(i.unitPrice)` |
| 4 | `exchangeRate`, `coefficient` | `formatNumber()` | `(i) => formatNumber(i.exchangeRate)` |
| 5 | `percent`, `discountRate` | `formatPercent(n, 2)` | `(i) => formatPercent(i.percent, 2)` |
| 6 | `vatRate` | `formatVatRate()` | `(i) => formatVatRate(i.vatRate)` |
| 7 | `refDate`, `postedDate`, `voucherDate`, `*Date` | `formatDate()` | `(i) => formatDate(i.refDate)` |
| 8 | `refNo`, `code`, `*No`, `*Code` | Raw `\|\| ''` | `(i) => i.refNo \|\| ''` |
| 9 | `name`, `*Name` | Raw `\|\| ''` | `(i) => i.name \|\| ''` |
| 10 | `description`, `reason`, `address` | Raw `\|\| ''` | `(i) => i.description \|\| ''` |
| 11 | `phone`, `phoneNumber` | `formatPhoneNumber()` | `(i) => formatPhoneNumber(i.phone)` |
| 12 | `taxCode` | `formatTaxCode()` | `(i) => formatTaxCode(i.taxCode)` |
| 13 | `email` | Raw `\|\| ''` | `(i) => i.email \|\| ''` |
| 14 | `isPosted`, `isActive`, `isLocked` | Label text (cho Badge) | `(i) => i.isPosted ? 'Đã ghi sổ' : 'Chưa ghi sổ'` |

- [ ] **LỖI:** `formatCurrency()` thay vì `formatNumber()` trong table list (Section 12.2 row 1)
- [ ] **LỖI:** `formatDate()` dùng sai (nhập vào `Date` object thay vì `string`)
- [ ] **LỖI:** Date field dùng `|| ''` mà không wrap `formatDate()`
- [ ] **LỖI:** Số tiền không wrap `formatNumber()` → hiển thị raw `1234567` thay vì `1.234.567`

### B.3 — Giá trị rỗng: CẤM dùng `'-'`

> **Nguồn:** `tao-ui-giao-dien-new` Section 12.5 + `tao-phieu-thu` Nguyên tắc số 0.

- [ ] **TUYỆT ĐỐI KHÔNG có `|| '-'`** hoặc `? x : '-'` trong CELL_VALUE
- [ ] Mọi fallback dùng `|| ''` hoặc `? formatXxx(x) : ''`
- [ ] Fallback render function: `?? (() => '')` — KHÔNG `?? (() => '-')`
- [ ] Trường hợp ngoại lệ: header/footer dialog total dùng `formatCurrency(total)` luôn hiển thị

---

## C — Kiểm Tra CELL_CLASS (Style Dữ Liệu)

> **Nguồn:** `tao-ui-giao-dien-new` Section 12.3

### C.1 — Mỗi field trong CELL_VALUE có class tương ứng?

- [ ] **Số tiền:** `font-medium` (ít nhất)
- [ ] **Mã code:** `font-medium text-blue-700`
- [ ] **Tên:** `font-medium text-black truncate`
- [ ] **Text dài (desc, address):** `text-black truncate`
- [ ] **Email, phone, taxCode:** Không cần class đặc biệt (đã format bởi hàm riêng)
- [ ] Các field khác: tối thiểu `text-black`

### C.2 — Không thừa class?

- [ ] Không có class mâu thuẫn (vd: vừa `text-black` vừa `text-blue-700`)
- [ ] Không có class không dùng đến trong bất kỳ cột nào

---

## D — Kiểm Tra Alignment (Căn Lề)

> **Nguồn:** `tao-ui-giao-dien-new` Section 12.2 + 12.4

### D.1 — DmTableHead alignment

- [ ] Cột số tiền (`totalAmount`, `debitAmount`, `creditAmount`, `amount`, `*Amount`, `*Balance`): `text-right`
- [ ] Cột số lượng (`quantity`, `qty`): `text-right`
- [ ] Cột đơn giá (`unitPrice`, `unitCost`): `text-right`
- [ ] Cột boolean/badge (`isPosted`, `isActive`, `isLocked`): `text-center`
- [ ] Các cột còn lại: mặc định (left) — không cần thêm class

### D.2 — DmTableCell alignment

- [ ] **Đồng bộ với header:** `text-right` ở DmTableCell khớp với `text-right` ở DmTableHead
- [ ] **Đồng bộ với header:** `text-center` ở DmTableCell khớp với `text-center` ở DmTableHead
- [ ] Pattern dùng `cn(getCellClass(col.field, item), ...)` — không bỏ `getCellClass`

### D.3 — Pattern cn() chuẩn?

```tsx
// ✅ Đúng:
className={cn(
  getCellClass(col.field, item),
  col.field === 'totalAmount' && 'text-right',
  col.field === 'isPosted' && 'text-center',
)}

// ❌ Sai:
className={cn(
  col.field === 'totalAmount' && 'text-right',
  // thiếu getCellClass
)}
```

- [ ] Mọi DmTableCell có gọi `getCellClass(col.field, item)` nếu file có `getCellClass`
- [ ] Mọi DmTableCell có tham chiếu `CELL_CLASS[col.field]` nếu file không có `getCellClass`

---

## E — Kiểm Tra `getCellClass` (Nếu Là Trang Phiếu Thu/Chi)

> **Nguồn:** `tao-phieu-thu` Section 1.3

**Chỉ kiểm tra nếu file có `getCellClass`.**

### E.1 — Cấu trúc hàm

- [ ] `refNo` luôn return `'font-medium text-blue-700'` (không phụ thuộc `isPosted`)
- [ ] `!item.isPosted` → return `'text-amber-600 font-medium'`
- [ ] `isPosted: true` → return `CELL_CLASS[field]` hoặc fallback `'text-black font-medium'`

### E.2 — Màu sắc đúng

- [ ] Chưa ghi sổ: `text-amber-600` (KHÔNG phải `text-amber-500` hay `text-amber-700`)
- [ ] Đã ghi sổ: `text-black`
- [ ] `refNo` luôn `text-blue-700` (KHÔNG phải `text-blue-600` hay `text-primary`)

### E.3 — CELL_CLASS fallback

- [ ] Khi `isPosted: true`: dùng `CELL_CLASS[field]` nếu có, fallback `'text-black font-medium'`
- [ ] Không dùng `||` sai: `CELL_CLASS[field] || '...'` → nếu CELL_CLASS[field] = `''` sẽ bị coi là falsy

---

## F — Kiểm Tra Badge (isPosted / isActive)

> **Nguồn:** `tao-phieu-thu` Section 1.4

### F.1 — Cột trạng thái render bằng badge

- [ ] Không render text thuần: ❌ `<span>{CELL_VALUE[col.field](item)}</span>`
- [ ] Render badge pill với `inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium`

### F.2 — Màu badge đúng

| Trạng thái | Background | Text | Border |
|-----------|-----------|------|--------|
| `isPosted: true` | `bg-green-50` | `text-green-700` | `border-green-200` |
| `isPosted: false` | `bg-amber-50` | `text-amber-700` | `border-amber-200` |
| `isActive: true` | `bg-green-50` | `text-green-700` | `border-green-200` |
| `isActive: false` | `bg-red-50` | `text-red-700` | `border-red-200` |

- [ ] Màu đúng state → KHÔNG đảo ngược (xanh cho true, amber/đỏ cho false)

---

## G — Kiểm Tra `truncate` & Tooltip

> **Nguồn:** `tao-ui-giao-dien-new` Section 12.6

### G.1 — Cột cần truncate + tooltip

- [ ] `name`, `*Name`: cần `title={item.name}` hoặc `title={fullText}`
- [ ] `description`, `reason`: cần `title={item.description}`
- [ ] `address`, `*Address`: cần `title={item.address}`

### G.2 — Cột KHÔNG cần truncate

- [ ] `refNo`, `code`: không cần `title` (mã ngắn)
- [ ] `totalAmount`, `quantity`: không cần `title` (số ngắn)
- [ ] `isPosted`, `isActive`: không cần `title` (badge cố định)
- [ ] `refDate`, `postedDate`: không cần `title` (ngày cố định)

> **Ghi chú:** `DmTableCell` đã mặc định `truncate` trong CSS — không cần thêm class `truncate`. Chỉ cần thêm `title={...}` cho tooltip.

---

## H — Kiểm Tra Độ Rộng Cột

> **Nguồn:** `tao-ui-giao-dien-new` Section 12.7

- [ ] Checkbox: `width: 40` hoặc `width: 40px`
- [ ] STT: `~60px`
- [ ] Code/refNo: `120-160px`
- [ ] Ngày: `~110px`
- [ ] Số tiền: `130-150px`
- [ ] Badge/trạng thái: `~120px`
- [ ] Tên: `180-250px`
- [ ] Diễn giải/địa chỉ: `200-300px`
- [ ] Ghost action: `width: 0`

### H.1 — Cảnh báo

- [ ] Cột tên < 150px → quá hẹp, đề xuất tăng
- [ ] Cột code > 200px → quá rộng cho mã ngắn
- [ ] Cột số tiền < 100px → có thể bị cắt số

---

## I — Kiểm Tra Hàng Tổng Cộng (Nếu Là Trang Phiếu Thu/Chi)

> **Nguồn:** `tao-phieu-thu` Section 2

**Chỉ kiểm tra nếu file có bảng dữ liệu phiếu thu/chi.**

- [ ] Có hàng tổng cộng cuối bảng: `<DmTableRow>` với `bg-[#ECEDEF] border-t-2 border-[#ced1d6] font-semibold`
- [ ] Cột đầu tiên (`idx === 0`): chữ "Tổng cộng"
- [ ] Cột `totalAmount`: `formatNumber(totalSum)`
- [ ] Các cột số khác (nếu có): tính tổng tương ứng
- [ ] Chỉ hiển thị khi `list.items.length > 0`
- [ ] Sticky columns trong hàng tổng cộng khớp với data rows

---

## J — Kiểm Tra Button & Icon

> **Nguồn:** `tao-ui-giao-dien-new` Section 2

### J.1 — Button CSS class

- [ ] **KHÔNG** dùng `bg-*` trực tiếp trên Button — dùng `btn-primary`, `btn-secondary`, `btn-danger`
- [ ] Nút Lưu / Thêm mới / Ghi sổ: `btn-primary`
- [ ] Nút Hủy / Đóng / Làm mới: `btn-secondary`
- [ ] Nút Xóa (phải kèm `ConfirmDialog`): `btn-danger`

### J.2 — Icon class trong cột thao tác

- [ ] Xem: `Eye` — không cần class đặc biệt (mặc định)
- [ ] Sửa: `Pencil` — `icon-warning`
- [ ] Nhân bản: `Copy` — `icon-success`
- [ ] Xóa: `Trash2` — `icon-danger`

### J.3 — Kích thước button

- [ ] Dialog header/footer: `h-8 text-[13px] rounded-lg`
- [ ] Icon nhỏ (X, Trash2): `h-7 w-7 p-0` hoặc `h-6 w-6 p-0`
- [ ] Nút Làm mới: `h-8 w-8 p-0` với `RefreshCw` + `animate-spin` khi loading

---

## K — Kiểm Tra Data QA

> **Nguồn:** `tao-ui-giao-dien-new` + `tao-phieu-thu`

### K.1 — Master Page data-qa

- [ ] `btn_lam_moi` — nút Làm mới
- [ ] `btn_them_moi` — nút Thêm mới
- [ ] `btn_xem_{id}` — nút Xem trên mỗi dòng
- [ ] `btn_sua_{id}` — nút Sửa (nếu có)
- [ ] `btn_xoa_{id}` — nút Xóa (nếu có)
- [ ] `btn_khac_{id}` — nút Chức năng khác (DropdownMenu)

### K.2 — Dialog data-qa

- [ ] `btn_dong_dialog` — nút X đóng dialog
- [ ] `btn_huy` — nút Hủy
- [ ] `btn_luu` — nút Lưu

### K.3 — Phiếu thu/chi data-qa bổ sung

- [ ] `btn_ghi_so_{id}` — nút Ghi sổ (trong dropdown)
- [ ] `btn_nhan_ban_{id}` — nút Nhân bản
- [ ] `btn_bo_ghi_va_sua_{id}` — nút Bỏ ghi và sửa

### K.4 — Input data-qa

- [ ] Mỗi `Input` có data-qa: `input_{fieldName}`
- [ ] Mỗi `SearchCombobox` có data-qa: `cb_{fieldName}`
- [ ] Mỗi `DatePicker` có data-qa: `dt_{fieldName}`

---

## L — Kiểm Tra Dialog (Nếu File Là Dialog)

> **Nguồn:** `tao-ui-dialog` + `tao-dialog-new`

- [ ] `DialogContent` có `maxWidth` (600/800/920px)
- [ ] Có nút X custom (không dùng mặc định của Radix)
- [ ] 3 mode: View → "Xem...", Edit → "Chỉnh sửa...", Create → "Thêm mới..."
- [ ] Input số: `type='text' inputMode='numeric'`
- [ ] View mode: hiển thị `div` / `DmFieldValue` (không input disabled)
- [ ] FK field: dùng `SearchCombobox` hoặc `TableSearchCombobox` (không input text)
- [ ] Có `ValidationErrorDialog` ở cuối dialog

### L.2 — DmValidatedInput cho Email / Phone / Website

> **Nguồn:** `tao-ui-giao-dien-new` Section 3.1.1

- [ ] Field `email`/`invoiceEmail`: dùng `<DmValidatedInput inputType='email'>` thay vì `<DmFormInput>`
- [ ] Field `phone`/`mobile`/`invoiceRecipientPhone`: dùng `<DmValidatedInput inputType='phone'>` thay vì `<DmFormInput>`
- [ ] Field `website`: dùng `<DmValidatedInput inputType='website'>` thay vì `<DmFormInput>`
- [ ] **KHÔNG** tự viết logic `touched` + border đổi màu thủ công cho email/phone/website — `DmValidatedInput` tự xử lý
- [ ] **KHÔNG** render `<p>` rỗng khi message `''` — `DmValidatedInput` đã kiểm tra `&& progress.message`
- [ ] Hook `handleBlur` vẫn validate `phone`/`mobile`/`website` để `validateAll` hoạt động đúng

---

## M — Kiểm Tra Master Page (Nếu File Là Page)

> **Nguồn:** `tao-master-page` + `tao-phieu-thu`
> **⚠️ QUAN TRỌNG:** Đây là phần dễ bị sai nhất. Lỗi phổ biến: footer nằm trong vùng scroll, thiếu `<colgroup>`, thiếu `getColumnWidth`, thiếu `min-h-0`.

### M.0 — Cấu Trúc Container Ngoài (Flex Column)

Toàn bộ vùng bảng phải nằm trong container flex column để 3 tầng phân bố đúng:

```tsx
{/* ✅ ĐÚNG — container flex column bao bọc 3 tầng */}
<div className='flex flex-col flex-1 min-h-0'>
  {/* Tầng 1: Header (M.1) */}
  <div className='shrink-0 overflow-hidden' ref={headerScrollRef}>
    <DmTable ...>...</DmTable>
  </div>
  {/* Tầng 2: Body (M.2) */}
  <div className='flex-1 min-h-0 overflow-auto scrollbar-hidden'
       ref={tableRef} onScroll={handleTableScroll}>
    <DmTable ...>...</DmTable>
  </div>
  {/* Tầng 3: Footer (M.3) */}
  <div className='shrink-0'>
    <DmTablePagination ... />
  </div>
</div>

{/* ❌ SAI — chỉ có 1 table, header + body + footer cùng nằm trong 1 vùng scroll */}
<div className='overflow-auto'>
  <DmTable> {/* header + body + footer đều scroll theo */}
    ...
    <DmTablePagination /> {/* footer bị scroll! */}
  </DmTable>
</div>
```

- [ ] **M.0.1** — Có container ngoài `flex flex-col flex-1 min-h-0` bao bọc 3 tầng
- [ ] **M.0.2** — KHÔNG dùng 1 `DmTable` duy nhất chứa cả header + body + footer
- [ ] **M.0.3** — `DmTablePagination` / Footer nằm NGOÀI vùng scroll (trong `shrink-0` riêng)

### M.1 — Tầng 1: Header Table (Cố Định, Không Scroll Dọc)

- [ ] **M.1.1** — Container: `<div className='shrink-0 overflow-hidden' ref={headerScrollRef}>`
- [ ] **M.1.2** — `shrink-0`: KHÔNG bị co lại khi body cần không gian
- [ ] **M.1.3** — `overflow-hidden`: Ẩn scrollbar dọc, chỉ scroll ngang đồng bộ với body
- [ ] **M.1.4** — Có `ref={headerScrollRef}` để `handleTableScroll` điều khiển
- [ ] **M.1.5** — `DmTable` có `width={minTableWidth}` và `tableLayout='fixed'`
- [ ] **M.1.6** — Chỉ chứa `<DmTableHeaderGroup>` + `<DmTableHeaderRow>` + `<DmTableHead>` (không có body rows)
- [ ] **M.1.7** — Mỗi `<DmTableHead>` có `onResizeMouseDown={(e) => handleResizeStart(col.id, e)}`

### M.2 — Tầng 2: Body Table (Scroll Dọc + Ngang)

- [ ] **M.2.1** — Container: `<div className='flex-1 min-h-0 overflow-auto scrollbar-hidden' ref={tableRef} onScroll={handleTableScroll}>`
- [ ] **M.2.2** — `flex-1`: Chiếm hết không gian còn lại
- [ ] **M.2.3** — `min-h-0`: **BẮT BUỘC** — nếu thiếu, flex child sẽ không thu nhỏ được và tràn ra ngoài
- [ ] **M.2.4** — `overflow-auto`: Scroll dọc khi dữ liệu nhiều
- [ ] **M.2.5** — `scrollbar-hidden`: Ẩn scrollbar để giao diện sạch (dùng CSS utility của dự án)
- [ ] **M.2.6** — Có `ref={tableRef}` và `onScroll={handleTableScroll}` để đồng bộ scroll ngang với header
- [ ] **M.2.7** — `DmTable` có `width={minTableWidth}` và `tableLayout='fixed'`
- [ ] **M.2.8** — Chỉ chứa `<DmTableBody>` + `<DmTableRow>` (không có header rows)
- [ ] **M.2.9** — Mỗi `<DmTableCell>` dùng `getColumnWidth(col.id, col.width)` — KHÔNG dùng `col.width` trực tiếp

### M.3 — Tầng 3: Footer (Cố Định Ở Đáy)

- [ ] **M.3.1** — Container: `<div className='shrink-0'>`
- [ ] **M.3.2** — Nằm NGOÀI vùng scroll của body (cùng cấp với header/body, không phải con của body)
- [ ] **M.3.3** — Chứa `<DmTablePagination>` hoặc hàng tổng cộng (nếu có)
- [ ] **M.3.4** — `DmTablePagination` dùng `PagingUtils` component (không tự viết pagination)

### M.4 — `<colgroup>` Đồng Bộ Header-Body (🔴 CRITICAL)

> **Đây là lỗi phổ biến #1:** Thiếu `<colgroup>` hoặc width trong `<colgroup>` không khớp giữa header và body → cột bị lệch.

- [ ] **M.4.1** — **CẢ HAI** bảng (header & body) đều có `<colgroup>`
- [ ] **M.4.2** — Width trong `<colgroup>` của header và body **PHẢI GIỐNG HỆT NHAU**
- [ ] **M.4.3** — Mỗi `<col>` dùng `getColumnWidth(col.id, col.width)` — KHÔNG dùng `col.width` thô
- [ ] **M.4.4** — `<colgroup>` được đặt ngay sau `<DmTable>` mở, trước `<DmTableHeaderGroup>` / `<DmTableBody>`

```tsx
// ✅ ĐÚNG — colgroup trong cả header và body, width khớp nhau
// === HEADER TABLE ===
<DmTable width={minTableWidth} tableLayout='fixed'>
  <colgroup>
    {colsForRender.map((col) => (
      <col key={col.id} style={{ width: getColumnWidth(col.id, col.width) }} />
    ))}
  </colgroup>
  <DmTableHeaderGroup>...</DmTableHeaderGroup>
</DmTable>

// === BODY TABLE ===
<DmTable width={minTableWidth} tableLayout='fixed'>
  <colgroup>
    {colsForRender.map((col) => (
      <col key={col.id} style={{ width: getColumnWidth(col.id, col.width) }} />
    ))}
  </colgroup>
  <DmTableBody>...</DmTableBody>
</DmTable>

// ❌ SAI — thiếu colgroup hoặc dùng col.width thô
<DmTable width={minTableWidth} tableLayout='fixed'>
  {/* thiếu <colgroup> — cột sẽ bị lệch giữa header và body */}
  <DmTableHeaderGroup>...</DmTableHeaderGroup>
</DmTable>
```

### M.5 — Resize Cột (Kéo Thả Thay Đổi Độ Rộng)

- [ ] **M.5.1** — Có import và dùng `useColumnResize(FIXED_COLUMNS, saveCallback)`
- [ ] **M.5.2** — `saveCallback` lưu width vào localStorage (qua `saveSettings` hoặc `saveWidths`)
- [ ] **M.5.3** — Mỗi `<DmTableHead>` trong header table có `onResizeMouseDown={(e) => handleResizeStart(col.id, e)}`
- [ ] **M.5.4** — Mỗi `<DmTableHead>` có `className='relative'` để resize handle hiển thị đúng
- [ ] **M.5.5** — **TẤT CẢ** vị trí dùng width cột đều qua `getColumnWidth(col.id, col.width)`:
  - Trong `<colgroup>` của header table
  - Trong `<colgroup>` của body table
  - Trong style của `<DmTableHead>` (nếu có `style` riêng)
  - Trong style của `<DmTableCell>` (nếu có `style` riêng)
- [ ] **M.5.6** — **TUYỆT ĐỐI KHÔNG** dùng `col.width` thô — resize sẽ không hoạt động

### M.6 — Scroll Đồng Bộ Ngang

- [ ] **M.6.1** — Có `const headerScrollRef = useRef<HTMLDivElement>(null)`
- [ ] **M.6.2** — Có hàm `handleTableScroll`:
  ```tsx
  const handleTableScroll = useCallback(() => {
    if (headerScrollRef.current && tableRef.current) {
      headerScrollRef.current.scrollLeft = tableRef.current.scrollLeft;
    }
  }, []);
  ```
- [ ] **M.6.3** — `tableRef` từ `useTableLayout` gắn vào body container
- [ ] **M.6.4** — `headerScrollRef` gắn vào header container

### M.7 — Các Yếu Tố Khác Của Master Page

- [ ] **M.7.1** — `PAGE_ID` + `PAGE_FEATURES` ở đầu file
- [ ] **M.7.2** — `DmTable` có `tableLayout='fixed'` (cả header và body)
- [ ] **M.7.3** — `DmTableHeaderRow` dùng cho header rows (bg `#f0f2f6`)
- [ ] **M.7.4** — `DmTableRow` dùng cho body rows (hover `bg-gray-100/30`)
- [ ] **M.7.5** — Ghost column sticky right: `width: 0, overflow: visible` (cả header và body)
- [ ] **M.7.6** — `DmTableRow` có class `group` để hover hiện action buttons
- [ ] **M.7.7** — `onDoubleClick` mở Edit dialog
- [ ] **M.7.8** — Nút Làm mới có `disabled={refreshing}` + icon `animate-spin` khi loading
- [ ] **M.7.9** — Dùng `PagingUtils` component cho phân trang
- [ ] **M.7.10** — Debounce search 800ms
- [ ] **M.7.11** — Reset page=1 khi filter đổi
- [ ] **M.7.12** — Default `itemsPerPage = 50` qua `getPageSizeFromStorage(50)`
- [ ] **M.7.13** — **Giá trị rỗng:** Dùng `''` (chuỗi rỗng), KHÔNG dùng `'-'` trong `CELL_VALUE`

### M.8 — Tree Table (Nếu Là Bảng Dạng Cây)

> **Áp dụng TẤT CẢ các quy tắc M.0-M.7 ở trên.** Tree table không phải là ngoại lệ.

- [ ] **M.8.1** — Vẫn phải có 3 tầng: Header (`shrink-0`) + Body (`flex-1 min-h-0 overflow-auto scrollbar-hidden`) + Footer (`shrink-0`)
- [ ] **M.8.2** — Vẫn phải có `<colgroup>` trong cả header và body table
- [ ] **M.8.3** — Vẫn phải có `useColumnResize` + `getColumnWidth` + `onResizeMouseDown`
- [ ] **M.8.4** — Nút expand/collapse (ChevronRight/ChevronDown) nằm trong cột `code` hoặc cột đầu tiên
- [ ] **M.8.5** — Indent dùng `paddingLeft: row.depth * 20` cho cột đầu tiên
- [ ] **M.8.6** — Row có `depth >= 2` được indent, `depth === 1` in đậm (`font-semibold`)

---

## N — Tổng Hợp & Báo Cáo

Sau khi kiểm tra tất cả các mục trên, tổng hợp kết quả:

### Báo cáo gồm:

```
## Kết Quả Review UI Convention: {đường dẫn file}

### Tổng quan
- Loại file: Master Page / Dialog / Sub Page
- Có isPosted: Yes / No
- Số cột: {n}
- Số CELL_VALUE: {n} / Số ALL_COLUMNS: {n}

### ✅ Pass ({count})
- ...

### ❌ Vi Phạm ({count})

| # | Dòng | Mục | Mô tả lỗi | Đề xuất sửa |
|---|------|-----|----------|------------|
| 1 | {line} | {section} | {mô tả} | {fix} |

### ⚠️ Cảnh báo ({count})
| # | Dòng | Mục | Mô tả |
|---|------|-----|-------|
| 1 | {line} | {section} | {mô tả} |

### Điểm tuân thủ: {X}/{Y} = {Z}%
```

### Phân loại mức độ:

| Mức | Tiêu chí |
|-----|---------|
| 🔴 **Critical** | Thiếu `CELL_VALUE` cho cột số tiền, dùng `formatCurrency` thay `formatNumber` trong table, sai màu `isPosted`, dùng `'-'` cho empty |
| 🔴 **Critical** | Thiếu `<colgroup>` trong header hoặc body table, width `<col>` không khớp giữa 2 bảng |
| 🔴 **Critical** | Thiếu 3 tầng bảng: header và body chung 1 `DmTable` trong 1 vùng scroll |
| 🔴 **Critical** | Thiếu `min-h-0` trên body container — flex child tràn ra ngoài |
| 🔴 **Critical** | Footer/Pagination nằm trong vùng scroll thay vì `shrink-0` bên ngoài |
| 🔴 **Critical** | Thiếu `getColumnWidth()` — dùng `col.width` thô → resize không hoạt động |
| 🔴 **Critical** | Thiếu `useColumnResize` → không kéo resize được cột |
| 🟡 **Warning** | Thiếu data-qa, thiếu `title` cho cột cần tooltip, độ rộng cột không tối ưu |
| 🟡 **Warning** | Thiếu `headerScrollRef` + `handleTableScroll` → không đồng bộ scroll ngang |
| 🟡 **Warning** | Thiếu `tableLayout='fixed'` trên `DmTable` |
| 🟡 **Warning** | Thiếu `group` class trên `DmTableRow` |
| 🔵 **Info** | Có thể cải thiện: thêm `font-medium` cho số tiền, đồng bộ class giữa các cột |

> **Quy tắc:** ≥1 Critical → **FAIL**. 0 Critical, ≥3 Warning → **WARN**. Còn lại → **PASS**.
