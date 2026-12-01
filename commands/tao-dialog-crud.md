---
description: Tạo dialog CRUD (Create/Edit/View) 3 mode, validate onBlur, footer chuẩn. Đọc trước tao-ui-dialog + tao-ui-giao-dien + validate-input.
---

# Tạo Dialog — [Tên entity]

| Thuộc tính | Giá trị |
|------------|--------|
| File dialog | `{SN}Dialog.tsx` |
| shortName | [VD: Contract] |
| maxWidth | `400px`/`480px`/`600px`/`800px`/`920px` |
| Fields | [liệt kê: tên, kiểu, required?] |
| FK dropdowns | [field nào cần SearchCombobox] |
| API create | `POST /api/{endpoint}` |
| API update | `PUT /api/{endpoint}/{id}` |
| API detail | `GET /api/{endpoint}/{id}` |

## Quy Tắc Bắt Buộc

1. `maxWidth` prop bắt buộc, đồng bộ với `w-[Xpx]`
2. Nút X: `data-qa='btn_dong_dialog'` góc trên phải
3. 3 mode: view (div), create/edit (input)
4. Validate `onBlur`, `disabled={saving}` cho Submit + Hủy
5. Input số: `type='text' inputMode='numeric'`, FK: `SearchCombobox`
6. Date: `DatePicker` (xem `date-input`), tiền: `formatNumber()` hiển thị

## Cấu Trúc File
```
dialogs/{SN}Dialog.tsx     ← layout + mode logic
hooks/use{SN}.dlg.form.ts  ← form state, validation, submit
```

## Checklist
- [ ] `maxWidth` + `w-[Xpx]` đồng bộ, nút X `data-qa='btn_dong_dialog'`
- [ ] View mode `<div>`, error `border-destructive` + `AlertCircle`
- [ ] FK: `SearchCombobox`, Date: `DatePicker`, số: `formatNumber()`
- [ ] Compile không lỗi
