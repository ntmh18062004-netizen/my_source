---
name: clone-ui-flow-b1
description: 'Giai đoạn B1 — Thu thập thông tin & soạn tài liệu giải pháp cho SỬA DIALOG HIỆN CÓ (thêm field, sửa validate, đổi layout, thêm tab, sửa bảng hạch toán...). Đầu vào: mô tả thay đổi, endpoint mới, bug report, hoặc inbox task. KHÔNG tạo dialog mới — chỉ sửa dialog đã tồn tại. Kết thúc: tài liệu giải pháp đã review + approve.'
argument-hint: 'Mô tả thay đổi trên dialog hiện có. VD: thêm field "kèm theo" vào dialog Phiếu thu, đổi validate email...'
---

# Giai Đoạn B1 — Sửa Dialog Hiện Có

> **Chỉ áp dụng cho SỬA DIALOG ĐÃ TỒN TẠI.** Không tạo dialog mới.
> **Tham chiếu component:** `b0/SKILL.md` — Component Catalog (PTDialog + KHFormDialog).
> Kết thúc: **1 file tài liệu đã review**, đầu vào cho code.

---

## B1 — Thu Thập Thông Tin

### Luồng A — Từ mô tả / yêu cầu

1. User mô tả thay đổi: thêm field, sửa field, đổi layout, thêm tab...
2. Nếu có endpoint thay đổi → load `doc-check` → tra cứu DTO mới
3. Nếu chỉ thay đổi UI → xác định file dialog + file types hiện tại

### Luồng B — Từ Inbox Task

1. Load `inbox-check` → `mcp_hub-mcp_inbox-check` → `mcp_hub-mcp_inbox-detail`
2. Từ task → xác định dialog cần sửa + file cần đụng

### Luồng C — Từ Clone UI (b0)

1. So sánh `dialog-snapshot.json` (clone từ MISA) với dialog SASUCO hiện tại
2. Liệt kê khác biệt: field thiếu/thừa, button khác, layout khác
3. Đối chiếu với Component Catalog `b0/SKILL.md` để chọn đúng component

### Luồng D — Từ Bug Report

1. Load `bug-check` → `mcp_hub-mcp_bug-detail`
2. Phân tích lỗi (field thiếu, validate sai, submit lỗi, layout vỡ...)
3. Xác định file dialog + vị trí lỗi

**Kết quả B1:** Dialog file hiện tại + danh sách thay đổi cụ thể + endpoint (nếu có).

---

## B2 — Đọc File Hiện Tại (BẮT BUỘC)

### B2.1 Tìm dialog hiện có

```bash
file_search "**/features/**/dialogs/*Dialog.tsx"
```

### B2.2 Đọc các file liên quan

| File | Mục đích |
|------|---------|
| `dialogs/{Name}Dialog.tsx` | Hiểu cấu trúc UI hiện tại |
| `types/{SN}.types.api.ts` | Biết DTO hiện tại, field nào đã có |
| `types/{SN}.types.ui.ts` | Biết FormState, line state hiện tại |
| `hooks/use{SN}.dlg.form.ts` | Biết logic submit, field mapping hiện tại |
| `services/{SN}ApiService.ts` | Biết API method hiện tại (nếu BE thay đổi) |

### B2.3 Ghi nhận hiện trạng

```
Dialog: {path}
Pattern: Full-Screen Nghiệp Vụ / Dialog Danh Mục CRUD
Fields hiện tại: [liệt kê]
Tabs hiện tại: [liệt kê]
Buttons hiện tại: [liệt kê]
```

---

## B3 — Xác Định Phạm Vi Thay Đổi

| Loại thay đổi | Files bị ảnh hưởng | Ví dụ |
|--------------|-------------------|-------|
| **Thêm field mới** | types.api.ts → types.ui.ts → dialog.tsx (có thể cả hook) | Thêm "kèm theo" vào PTDialog |
| **Sửa field** | types.ui.ts → dialog.tsx | Đổi label, placeholder, required |
| **Thêm cột bảng hạch toán** | types.api.ts (DTO line) → types.ui.ts (line state) → dialog.tsx (thêm `<th>` + `<td>`) | Thêm cột "Kèm theo" vào bảng hạch toán |
| **Thêm tab** | dialog.tsx | Thêm tab "Ngân hàng" |
| **Sửa validate** | hooks/use{SN}.dlg.form.ts | Thêm validate email format |
| **Đổi component field** | dialog.tsx | Input → SearchCombobox |
| **Thêm nút** | dialog.tsx | Thêm nút "Ghi sổ" |
| **API thay đổi** | services → types.api.ts → types.ui.ts → hook → dialog.tsx | BE thêm field mới vào response |
| **Form có Tổ chức/Cá nhân** | dialog.tsx (cả 2 layout) + types.ui.ts (có thể thêm field cá nhân) | Thêm field Ngày sinh, Giới tính cho chế độ Cá nhân |

> **Quy tắc:** BE thêm field → sửa cả 5 tầng. Chỉ UI → chỉ sửa dialog + types.ui.

### Quy tắc đặc biệt cho form Tổ chức/Cá nhân

> ⚠️ Khi sửa dialog có radio "Tổ chức / Cá nhân", phải kiểm tra & cập nhật **CẢ 2 chế độ**:
> - Mỗi thay đổi field phải kiểm tra xem field đó thuộc chế độ nào (Tổ chức, Cá nhân, hay cả 2)
> - Nếu thêm field cho Cá nhân → phải thêm vào grid `orgType === 1`
> - Nếu thêm field cho Tổ chức → phải thêm vào grid `orgType === 0`
> - **Không tự ý thêm field của chế độ này vào chế độ kia**

### Quy tắc field thiếu — Cấm tự thêm vào type

> ⚠️ **TUYỆT ĐỐI CẤM** tự thêm field vào `types.api.ts` (DTO). Nếu UI cần field mà BE DTO chưa có → **tạo inbox/yêu cầu BE bổ sung**, không tự map.

---

## B4 — Đối Chiếu Với Component Catalog (`b0/SKILL.md`)

| Loại field | Component |
|-----------|----------|
| Text ngắn (code, name) | `DmFormInput` / `Input` |
| Text dài (address, description) | `DmFormTextarea` / `Input` |
| FK đơn (chọn 1 giá trị) | `SearchCombobox` |
| FK nhiều cột (chọn kèm hiển thị) | `TableSearchCombobox` + column definitions |
| FK có thêm nhanh | `DmGroupInput withChevron` |
| Enum cố định | `Select` + `SelectItem` |
| Ngày tháng | `DatePicker` |
| Số tiền | `Input type='text' inputMode='numeric' text-right` |
| Checkbox | `<input type='checkbox'>` |
| Mã số thuế (tra cứu) | `DmTaxCodeInput` |

---

## B5 — Soạn Tài Liệu Sửa Dialog

```markdown
# Tài Liệu Giải Pháp: Sửa Dialog {Tên}

**Ngày:** {yyyy-mm-dd}
**Dialog:** {đường dẫn file}
**Pattern:** {Full-Screen / Danh Mục CRUD}
**Mức độ:** {sửa nhẹ <20 dòng / sửa vừa / sửa lớn}

## 0. Prompt gốc
[Dán nguyên văn yêu cầu]

## 1. Hiện Trạng

| File | Mô tả |
|------|-------|
| `dialogs/{Name}Dialog.tsx` | [mô tả ngắn] |
| `types/{SN}.types.api.ts` | DTO hiện tại: [liệt kê fields] |
| `types/{SN}.types.ui.ts` | FormState hiện tại: [liệt kê fields] |
| `hooks/use{SN}.dlg.form.ts` | [mô tả hook] |

## 2. Thay Đổi Cụ Thể

### 2.1 Types (API)
- `{SN}.types.api.ts`:
  - **THÊM** field `kemTheo: string | null` vào `ReceiptAccountingDetailDto`
  - **GIỮ NGUYÊN** các field khác

### 2.2 Types (UI)
- `{SN}.types.ui.ts`:
  - **THÊM** `kemTheo: string` vào `PTAccountingLineFormState`
  - **THÊM** `kemTheo: ''` vào `PT_INITIAL_LINE`

### 2.3 Dialog
- `{SN}Dialog.tsx`:
  - **THÊM** cột "Kèm theo" vào `<thead>` (sau cột Diễn giải)
  - **THÊM** `<td>` render trong body (Input hoặc span view mode)
  - **data-qa:** `i_line_kem_theo_{index}`

### 2.4 Hook (nếu cần)
- `use{SN}.dlg.form.ts`:
  - **KHÔNG ĐỤNG** nếu chỉ thêm field UI thuần
  - **SỬA** nếu field mới cần mapping API

## 3. Vị Trí Chèn Code (Line Reference)

| File | Vị trí | Hành động |
|------|--------|-----------|
| `PT.types.api.ts` ~L70 | Sau `amountOC` | THÊM `kemTheo: string \| null` |
| `PT.types.ui.ts` ~L15 | Sau `amount` | THÊM `kemTheo: string` |
| `PTDialog.tsx` ~L565 | Sau `<th>Diễn giải</th>` | THÊM `<th>Kèm theo</th>` |
| `PTDialog.tsx` ~L585 | Sau `<td>Diễn giải</td>` | THÊM `<td>Kèm theo</td>` |

## 4. Checklist Trước Code
- [ ] Đã đọc hiện trạng (5 file liên quan)
- [ ] Types.api.ts map khớp DTO BE (nếu BE thay đổi)
- [ ] Types.ui.ts có đủ field mới
- [ ] Dialog.tsx: view mode + edit mode đều render đúng
- [ ] data-qa đầy đủ cho field mới
- [ ] Validate onBlur (nếu field required)
- [ ] Không phá vỡ mode View/Create/Edit hiện tại
- [ ] Không đụng file không liên quan
- [ ] ⚠️ **Reset state:** `useEffect` reset form về `initialData` mới khi dialog mở lại với record khác — không giữ giá trị cũ
```

---

## ⚡ FAST PATH (Mặc Định Cho Sửa Dialog)

> **Hầu hết sửa dialog đều là FAST PATH** vì chỉ edit file hiện có.

Nếu **(1) chỉ sửa file dialog** + **(2) <30 dòng** + **(3) không đổi hook/service** → hỏi user:

```
⚡ FAST PATH — Sửa Dialog Đơn Giản
File: {path} | Thay đổi: ~X dòng | Không đụng hook/service
→ "ok" để code ngay / "tài liệu trước" để soạn B5
```

---

## B6 — Review Tài Liệu (Nếu Cần)

```bash
runSubagent("review-tai-lieu-giai-phap", "[đường dẫn file]")
```

- Còn critical → sửa → review lại (max 3 lần)
- Không còn critical → PASS

---

## Tổng Kết

```
✅ Nguồn: [A/B/C/D] | Dialog: {path}
Thay đổi: types (X fields) + dialog (Y dòng) + hook (Z dòng) [nếu có]
Files sửa: {N} | Files tạo mới: 0
```

---

## Ví Dụ Thực Tế

### Ví dụ 1: Thêm field "kèm theo" vào bảng hạch toán PTDialog

```
✅ Nguồn: A (yêu cầu) | Dialog: dialogs/PTDialog.tsx
Thay đổi: types (2 files +1 field) + dialog (~15 dòng: thêm cột table)
Files sửa: 3 (PT.types.api.ts, PT.types.ui.ts, PTDialog.tsx)
```

### Ví dụ 2: Sửa validate email trong KHFormDialog

```
✅ Nguồn: D (bug) | Dialog: dialogs/KHFormDialog.tsx
Thay đổi: hook (~5 dòng: thêm regex email)
Files sửa: 1 (useKHDialogForm.ts)
```

### Ví dụ 3: Clone MISA → đồng bộ field thiếu

```
✅ Nguồn: C (clone UI) | Dialog: dialogs/KHFormDialog.tsx
Thay đổi: types (1 field) + dialog (~8 dòng: thêm DmFormField)
Files sửa: 3
```
