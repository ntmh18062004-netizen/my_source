---
description: Tạo Master Page (trang danh sách) — filter, table, phân trang, CRUD. Đọc trước tao-ui-master-page + tao-ui-giao-dien + filter-phan-trang.
---

# Tạo Master Page — [Tên tính năng]

| Thuộc tính | Giá trị |
|------------|--------|
| Page file | `{Name}Page.tsx` |
| shortName | [VD: Contract] |
| Portal | [Business/Admin/...] |
| API list | `GET /api/{endpoint}` (params: keyword, page, pageSize, ...) |
| Cột | [tên cột + kiểu dữ liệu] |
| Thao tác | [View/Edit/Delete/Clone] |

## Quy Tắc Bắt Buộc

1. Hook chứa toàn bộ logic — page chỉ render
2. Nút **Làm mới** với `animate-spin`, phân trang `PagingUtils` server-side
3. Cột số `text-right`, tiền `formatCurrency()`, ngày `formatDate()`
4. `data-qa` cho mọi input filter, button thêm mới, row action
5. Debounce 800ms, reset page khi filter đổi, pageSize localStorage
6. **Giá trị rỗng để trống** — KHÔNG hiển thị `'-'` khi field `null`/`undefined`/`''`, trả về `''`
7. **Text dài cắt gọn** — nếu text vượt quá độ rộng cột thì hiển thị `'....'` (ellipsis), dùng CSS `truncate` + `title={fullText}` để tooltip hiện đầy đủ

## Cấu Trúc File
```
pages/{Name}Page.tsx              ← layout + gọi hook
hooks/use{SN}.page.main.ts        ← filter, data, pagination, dialogs
components/com{SN}.page.Header.tsx  ← title + nút Thêm mới
components/com{SN}.page.Filters.tsx ← ô filter
components/com{SN}.page.Table.tsx   ← bảng + cột Thao tác
```

## Checklist
- [ ] Debounce 800ms, reset page khi filter đổi, pageSize localStorage
- [ ] Empty state + Loading state, data-qa đầy đủ
- [ ] Compile không lỗi
