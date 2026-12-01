---
name: clone-ui-flow-b2
description: 'Giai đoạn B2 — Từ mô tả người dùng (prompt) → tạo tài liệu giải pháp UI hoàn chỉnh, sử dụng UI pattern mới (tao-dialog-new + tao-ui-giao-dien-new). Đầu vào: mô tả tự nhiên về dialog/master page cần tạo. Kết thúc: tài liệu giải pháp đã review + approve, sẵn sàng code.'
argument-hint: 'Mô tả UI cần tạo. VD: Tạo dialog loại công trình với fields code, name, description, isActive'
---

# Giai Đoạn B2 — Từ Prompt → Tài Liệu Giải Pháp UI (Pattern Mới)

> **Mục tiêu:** Từ mô tả người dùng → xác định loại UI → chọn pattern → soạn tài liệu giải pháp với đúng component từ code thực tế.
> **UI Skills:** `tao-dialog-new/SKILL.md` + `tao-ui-giao-dien-new/SKILL.md`.
> Kết thúc: **1 file tài liệu đã review**, sẵn sàng code.

---

## Quy Trình

```
[B2.1] Phân tích prompt → xác định loại UI + pattern
[B2.2] Load skills UI + Component Catalog
[B2.3] Thu thập thông tin (API endpoint nếu có)
[B2.4] Soạn tài liệu giải pháp
[B2.5] Review (tối đa 3 lần)
```

---

## B2.1 — Phân Tích Prompt → Xác Định Loại UI

### Bước 1: Đọc prompt, xác định loại UI

| Từ khóa trong prompt | Loại UI | Pattern |
|---------------------|---------|---------|
| "dialog", "form", "tạo mới", "chỉnh sửa", "nhập", "thêm field", "danh mục" | **Dialog** | Chọn 1 trong 2 pattern dialog |
| "danh sách", "bảng", "table", "trang", "page", "quản lý" | **Master Page** | DmTable pattern |
| "sửa", "thêm field", "đổi", "update dialog" | **Sửa Dialog** | `b1/SKILL.md` |
| "sub page", "trang chi tiết", "breadcrumb", "nhiều section" | **Sub Page** | `tao-ui-sub-page` |

### Bước 2: Nếu là Dialog → chọn pattern

```
Hỏi: Form này có bảng hạch toán không? (VD: dòng Nợ/Có, số tiền, diễn giải...)
  → CÓ  → Full-Screen Nghiệp Vụ (PTDialog.tsx)
  → KHÔNG → Dialog Danh Mục CRUD (KHFormDialog.tsx)

Hỏi: Form này có chọn "Tổ chức / Cá nhân" không?
  → CÓ  → Cần phân tích & thiết kế CẢ 2 chế độ riêng biệt (grid khác nhau, fields khác nhau)
  → KHÔNG → Thiết kế 1 layout duy nhất
```

> ⚠️ **Form Tổ chức/Cá nhân:** Mỗi chế độ có thể hiển thị fields & layout KHÁC NHAU. Phải mô tả đầy đủ cả 2 trong tài liệu giải pháp.

### Bước 3: Nếu là Master Page → chọn pattern

```
Hỏi: Đây là danh mục CRUD hay trang nghiệp vụ phức tạp?
  → Danh mục CRUD đơn giản → tao-ui-master-page/SKILL.md (DmTable)
  → Nghiệp vụ có filter phức tạp → tùy chỉnh
```

---

## B2.2 — Load Skills UI (BẮT BUỘC)

| Loại UI | Skills cần load |
|---------|----------------|
| **Dialog mới** | `tao-ui-giao-dien-new/SKILL.md` + `tao-dialog-new/SKILL.md` + `b0/SKILL.md` |
| **Sửa dialog** | `b1/SKILL.md` + `tao-ui-giao-dien-new/SKILL.md` |
| **Master Page mới** | `tao-ui-giao-dien-new/SKILL.md` + `tao-ui-master-page/SKILL.md` |
| **Sub Page** | `tao-ui-giao-dien-new/SKILL.md` + `tao-ui-sub-page/SKILL.md` |

> **BẮT BUỘC:** Dùng `read_file` đọc skill tương ứng TRƯỚC KHI soạn tài liệu.

---

## B2.3 — Thu Thập Thông Tin

### Luồng A — Từ mô tả người dùng (không có API)

1. User mô tả: "Tạo dialog loại công trình với fields: code, name, description, isActive"
2. Không có endpoint → xác định fields từ mô tả
3. Nếu cần tự sinh code → dùng `autoFillCode()` pattern

### Luồng B — Từ Inbox Task

1. Load `inbox-check` → `mcp_hub-mcp_inbox-check` → `mcp_hub-mcp_inbox-detail`
2. Từ task → endpoint → `doc-check` → DTO

### Luồng C — Từ Clone UI (b0)

1. Đọc `raw/dialog-snapshot.json` từ kết quả clone
2. Đối chiếu fields/buttons/tabs với Component Catalog `b0/SKILL.md`

### Luồng D — Từ Bug / Yêu cầu sửa

1. Đọc file dialog hiện tại
2. Ghi nhận hiện trạng → so sánh với yêu cầu

---

## B2.4 — Soạn Tài Liệu Giải Pháp

### Template cho DIALOG MỚI

```markdown
# Tài Liệu Giải Pháp: Dialog {Tên}

**Ngày:** {yyyy-mm-dd}
**Loại UI:** Dialog {Danh Mục CRUD / Full-Screen Nghiệp Vụ}
**Pattern file:** {KHFormDialog.tsx / PTDialog.tsx}
**Portal:** KetoanApp

## 0. Prompt gốc
[Dán nguyên văn yêu cầu]

## 1. Tổng quan
- Mục tiêu: tạo dialog mới | shortName: {SN}
- Thư mục: `src/modules/KetoanApp/features/{nhom}/{ten-feature}/`
- Pattern: {A: Danh Mục CRUD / B: Full-Screen Nghiệp Vụ}

## 2. API Endpoints (nếu có)

| Method | URL | Mục đích | DTO |
|--------|-----|----------|-----|
| GET | /api/.../{id} | Chi tiết | DetailDto |
| POST | /api/... | Tạo mới | CreateDto |
| PUT | /api/.../{id} | Cập nhật | UpdateDto |

## 3. Fields Dialog

| # | Label | Field DTO | Component | Required | ReadOnly | Pattern |
|---|-------|-----------|-----------|----------|----------|---------|
| 1 | Mã | code | DmFormInput / Input | ✅ | ❌ | autoFillCode |
| 2 | Tên | name | DmFormInput / Input | ✅ | ❌ | |
| 3 | Địa chỉ | address | DmFormTextarea / Input | ❌ | ❌ | |
| 4 | Trạng thái | isActive | Select | ❌ | ❌ | Đang dùng/Ngừng dùng |

### 3.1 Nếu có Tổ chức / Cá nhân — Phân tách fields theo chế độ

> ⚠️ **BẮT BUỘC:** Nếu form có radio Tổ chức/Cá nhân, phải liệt kê fields riêng cho TỪNG chế độ.

**Chế độ Tổ chức (orgType = 0):**
| # | Label | Field DTO | Component | Ghi chú |
|---|-------|-----------|-----------|---------|
| 1 | Mã tổ chức | code | DmFormInput | |
| 2 | Tên tổ chức | name | DmFormInput | col-span-3 |
| 3 | MST | taxCode | DmTaxCodeInput | |
| ... | ... | ... | ... | |

**Chế độ Cá nhân (orgType = 1):**
| # | Label | Field DTO | Component | Ghi chú |
|---|-------|-----------|-----------|---------|
| 1 | Mã cá nhân | code | DmFormInput | |
| 2 | Tên cá nhân | name | DmFormInput | col-span-2 |
| 3 | Ngày sinh | dob | DatePicker | Chỉ có ở Cá nhân |
| 4 | Giới tính | gender | Select | Chỉ có ở Cá nhân |
| ... | ... | ... | ... | |

**Layout riêng từng chế độ:**
```tsx
{orgType === 0 ? (
  <div className='grid grid-cols-5 gap-x-3 gap-y-3'>
    {/* Fields Tổ chức */}
  </div>
) : (
  <div className='grid grid-cols-3 gap-x-3 gap-y-3'>
    {/* Fields Cá nhân */}
  </div>
)}
```

### Component mapping (từ tao-ui-giao-dien-new Section 3)

| Field loại | Pattern A (Danh Mục) | Pattern B (Nghiệp Vụ) |
|-----------|---------------------|----------------------|
| Text ngắn | `DmFormInput` | `Input` + `Label` |
| Text dài | `DmFormTextarea rows={2}` | `Input` full-width |
| FK đơn | `DmGroupInput withChevron` (tạm) / **`TableSearchCombobox` + ApiService** (có API) | `SearchCombobox` |
| FK nhiều cột | — | `TableSearchCombobox` |
| Enum | `Select` | `Select` |
| Ngày | `DmFormInput type='date'` | `DatePicker` |
| Số tiền | `DmFormInput type='number'` | `Input type='text' inputMode='numeric'` |
| MST | `DmTaxCodeInput` | — |

## 4. Tabs (nếu có)

| Tab | Fields | Pattern |
|-----|--------|---------|
| Liên hệ | email, phone, mobile | DmTabFieldValue / DmFormInput |

## 5. Buttons

| Nút | Vị trí | class | data-qa |
|-----|--------|-------|---------|
| Hủy | Footer | btn-secondary | btn_huy |
| Lưu | Footer | btn-primary | btn_luu |
| Lưu & Thêm mới | Footer | btn-primary | btn_luu_va_them_moi |

## 6. 3 Mode

| Mode | Trigger | Behavior |
|------|---------|----------|
| View | viewOnly=true | DmFieldValue / `<div>` |
| Create | !initialData | Input trống, autoFillCode() |
| Edit | !!initialData && !viewOnly | Input có giá trị, submit PUT |

## 7. Layout

### Pattern A (Danh Mục)
- Dialog: `maxWidth='920px' max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden`
- Form grid: `grid grid-cols-5 gap-x-3 gap-y-3`
- Tabs: `mt-4 border border-[#B7BCC3] rounded-[8px] overflow-hidden`
- Footer: `DmDialogFooter`

### Pattern B (Nghiệp Vụ)
- Dialog: `maxWidth='none' w-[100vw] h-[100vh]`
- Body: `flex gap-6` (2 cột: flex-1 + w-[250px])
- Header: `flex items-center justify-between border-b border-[#B7BCC3]`
- Footer: custom `border-t border-[#B7BCC3]`

## 8. Validate
- [ ] onBlur từng field + inline error
- [ ] Server: ValidationErrorDialog
- [ ] Required: code, name

## 9. Files Cần Tạo

### Pattern A (Danh Mục)
- `types/{SN}.types.api.ts` — Enums + DTO
- `types/{SN}.types.ui.ts` — FormState + initial values
- `services/{SN}ApiService.ts` — CRUD methods
- `hooks/use{SN}.dlg.form.ts` — Hook form (submit, delete, init)
- `dialogs/{SN}Dialog.tsx` — Dialog component

### Pattern B (Nghiệp Vụ) — thêm
- `types/{SN}.types.ui.ts` — Thêm AccountingLineFormState
- `hooks/use{SN}.dlg.form.ts` — Thêm addLine, updateLine, removeLine

## 10. Quy Ước UI (từ tao-ui-giao-dien-new)

| Quy ước | Pattern A (Danh Mục) | Pattern B (Nghiệp Vụ) |
|---------|---------------------|----------------------|
| Input height | `h-8` (mặc định) | `h-[30px]` |
| Input border | mặc định | `border-[#B7BCC3]` |
| Input error | `error={errors.x}` | `border-destructive` |
| Input rounding | `rounded-[8px]` | `rounded-lg` |
| Body font | `text-[13px]` | `text-[13px]` |
| Body bg | white | `bg-[#f4f5f7]` |
| Header border | `border-b border-[#B7BCC3]` | `border-b border-[#B7BCC3]` |
| Close button | `h-7 w-7 text-gray-400 rounded-[8px]` | `h-7 w-7 text-black` |
| Label | DmFormField auto | `font-semibold text-black` |
| Required | `required` prop | `<span className='text-red-500'>*</span>` |
| View mode | DmFieldValue / DmTabFieldValue | `<div className='text-[13px] text-black'>` |
| Tabs container | `rounded-[8px] overflow-hidden` | tab button trong section |
| Tabs | `className='gap-0'` | — |
| TabsList | `bg-transparent border-b border-[#B7BCC3] p-0 gap-1 rounded-none` | — |
| TabsContent | `border border-[#B7BCC3] h-[280px] overflow-y-auto` | — |

## 11. data-qa

| Phần tử | Prefix | Ví dụ |
|--------|--------|-------|
| Button | btn_ | btn_luu, btn_huy, btn_them_moi |
| Input | i_ | i_code, i_name |
| Select | sel_ | sel_gender, sel_ref_type |
| DatePicker | dt_ | dt_ref_date |
| Checkbox | chk_ | chk_nha_cung_cap |
| Radio | r_ | r_to_chuc |

## 12. Checklist Trước Code
- [ ] Chọn đúng pattern (A/B) dựa trên có bảng hạch toán?
- [ ] **Nếu form có Tổ chức/Cá nhân → đã phân tích CẢ 2 chế độ?**
- [ ] Fields map đúng component (DmFormInput vs Input+Label)
- [ ] 3 mode View/Create/Edit với isReadonly flag
- [ ] Validate onBlur + ValidationErrorDialog
- [ ] data-qa đầy đủ
- [ ] `cn()` import đúng: `@/shared/components/ui/utils`
- [ ] Footer đúng pattern (DmDialogFooter hoặc custom)
- [ ] Nút X custom (ẩn Radix mặc định: `[&>button:first-child]:hidden`)
- [ ] View mode: DmFieldValue / `<div>` (không input disabled)
- [ ] Input số: `type='text' inputMode='numeric'` (Pattern B)
- [ ] Barrel index.ts export
- [ ] **KHÔNG tự thêm field vào types.api.ts — field UI có mà BE chưa có → tạo inbox BE**
- [ ] ⚠️ **Reset state:** `useEffect` theo `[open, initialData?.id]` — form phải theo giá trị mới khi đóng/mở lại dialog
```

---

### Template cho SỬA DIALOG

```markdown
# Tài Liệu Giải Pháp: Sửa Dialog {Tên}

**Ngày:** {yyyy-mm-dd}
**Dialog hiện tại:** {đường dẫn}
**Pattern:** {A/B}
**Mức độ:** sửa nhẹ / sửa vừa

## 0. Prompt gốc
[Dán nguyên văn]

## 1. Hiện Trạng
| File | Nội dung |
|------|---------|
| `dialogs/{Name}Dialog.tsx` | [mô tả] |
| `types/{SN}.types.api.ts` | [liệt kê fields hiện tại] |
| `types/{SN}.types.ui.ts` | [liệt kê FormState hiện tại] |
| `hooks/use{SN}.dlg.form.ts` | [mô tả] |

## 2. Thay Đổi

### Types
- **THÊM** field `newField: string` vào `XxxDto`
- **GIỮ NGUYÊN** các field khác

### Types UI
- **THÊM** `newField: string` vào `FormState`
- **THÊM** `newField: ''` vào `INITIAL_FORM`

### Dialog
- **THÊM** `DmFormField` / `Label+Input` cho field mới
- **data-qa:** `i_new_field`

## 3. Vị Trí Chèn Code
| File | Dòng | Hành động |
|------|------|-----------|
| `types.api.ts` ~L20 | Sau field X | THÊM `newField` |
| `types.ui.ts` ~L15 | Trong FormState | THÊM `newField` |
| `Dialog.tsx` ~L130 | Sau field Y | THÊM DmFormField/Input |

## 4. Checklist
- [ ] Types.api.ts khớp DTO
- [ ] Types.ui.ts có field mới
- [ ] View mode + Edit mode đều render đúng
- [ ] data-qa đầy đủ
- [ ] Không phá vỡ mode hiện tại
```

---

### Template cho MASTER PAGE MỚI

```markdown
# Tài Liệu Giải Pháp: Master Page {Tên}

**Ngày:** {yyyy-mm-dd}
**Pattern:** DmTable (tao-ui-master-page)
**Portal:** KetoanApp

## 0. Prompt gốc
[Dán nguyên văn]

## 1. Tổng quan
- Mục tiêu: tạo master page | shortName: {SN}
- Thư mục: `src/modules/KetoanApp/features/{nhom}/{ten-feature}/`
- Columns: {N} cột

## 2. API

| Method | URL | Mục đích |
|--------|-----|----------|
| GET | /api/... | Danh sách (có phân trang) |
| DELETE | /api/.../{id} | Xóa |

## 3. Columns

| # | Field | Title | Width | Pinned |
|---|-------|-------|-------|--------|
| 1 | code | Mã | 180 | left |
| 2 | name | Tên | 360 | null |
| 3 | description | Diễn giải | 300 | null |
| 4 | isActive | Trạng thái | 120 | null |

## 4. ALL_COLUMNS
[Khai báo ColumnSetting[]]

## 5. CELL_VALUE + CELL_CLASS
[Map cell render]

## 6. PAGE_ID + PAGE_FEATURES
[Export metadata]

## 7. Files
- `pages/{SN}Page.tsx`
- `shared/constants/table-settings.const.ts` (thêm ALL_COLUMNS)
```

---

## B2.5 — Review Tài Liệu

```bash
runSubagent("review-tai-lieu-giai-phap", "[đường dẫn file]")
```

- Còn critical → sửa → review lại (max 3 lần)
- Không còn critical → PASS
- Sau 3 lần vẫn critical → báo user

---

## ⚡ FAST PATH

Nếu **(1) dialog đơn giản ≤5 fields** + **(2) pattern rõ ràng** + **(3) không cần API mới**:

```
⚡ FAST PATH — Dialog Đơn Giản
Pattern: {A/B} | Fields: {N} | Files: {X} tạo mới
→ "ok" để tạo tài liệu ngay / "thêm thông tin" để bổ sung
```

---

## Tổng Kết

```
✅ Loại UI: {Dialog / Master Page / Sửa Dialog}
✅ Pattern: {Danh Mục CRUD (A) / Nghiệp Vụ (B) / DmTable}
✅ Tài liệu: {đường dẫn}
✅ Files: {X} tạo mới + {Y} sửa
✅ Review: {PASS / cần sửa}
✅ → Sẵn sàng code!
```

---

## Ví Dụ Thực Tế

### Ví dụ 1: "Tạo dialog loại công trình với fields code, name, description, isActive"

```
✅ Loại UI: Dialog
✅ Prompt: "loại công trình", "danh mục" → Pattern A (Danh Mục CRUD)
✅ Pattern file: KHFormDialog.tsx
✅ Fields: 4 (code, name, description, isActive)
✅ Component mapping:
   - code → DmFormInput (required, autoFillCode)
   - name → DmFormInput (required)
   - description → DmFormTextarea rows={2}
   - isActive → Select (Đang dùng / Ngừng dùng)
✅ Tabs: không có
✅ Files: 5 tạo mới (types.api, types.ui, service, hook, dialog)
```

### Ví dụ 2: "Tạo dialog phiếu chi giống phiếu thu"

```
✅ Loại UI: Dialog
✅ Prompt: "phiếu chi", "giống phiếu thu", "hạch toán" → Pattern B (Full-Screen)
✅ Pattern file: PTDialog.tsx
✅ Fields: Đối tượng, Ngày hạch toán, Ngày CT, Số CT, Lý do chi
✅ Bảng hạch toán: CÓ (giống phiếu thu)
✅ Tabs: Hạch toán
✅ Files: 5 tạo mới (clone từ phiếu thu)
```

### Ví dụ 3: "Thêm field email vào dialog khách hàng"

```
✅ Loại UI: Sửa Dialog
✅ Pattern: b1/SKILL.md
✅ Hiện trạng: KHFormDialog.tsx (tab Liên hệ đã có email trong tab)
✅ Thay đổi: thêm email vào form chính (ngoài tab)
✅ Files sửa: 3 (types.ui + types.api + dialog)
```
