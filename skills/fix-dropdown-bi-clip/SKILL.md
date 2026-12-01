---
name: fix-dropdown-bi-clip
description: 'Chẩn đoán + sửa lỗi dropdown (combobox tìm kiếm dạng bảng) bị GIỚI HẠN/ĐÈ trong khung form/bảng thay vì tràn ra ngoài toàn dialog. Dùng khi: user báo "mở dropdown bị cắt", "dropdown không nổi lên trên", "chọn xong danh sách bị đè xuống dưới ô khác", "dropdown bị giam trong bảng" ở bất kỳ dialog nào của TaiSanApp/KetoanApp. Áp dụng cho combobox dùng `TableSearchCombobox`/`MultiSourceCombobox` (floating-ui, tự dựng) — KHÔNG áp dụng cho `Select`/`Popover` (Radix, đã tự portal, không bị lỗi này).'
---

# Lỗi dropdown bị clip trong dialog — chẩn đoán & cách sửa

## 1. Triệu chứng (để nhận diện đúng lỗi này, không nhầm bug khác)

- Click vào ô combobox trong 1 dialog full-screen (hoặc dialog có bảng cuộn) → dropdown kết quả
  chỉ mở ra được TRONG PHẠM VI khung bảng/section chứa nó, bị cắt cụt ở mép khung, hoặc bị các ô
  input/dòng bảng khác ĐÈ LÊN — thay vì nổi lên trên toàn bộ dialog như mong đợi.
- So sánh đối chứng ngay trong cùng dialog: nếu dialog đó có cả `Select` (dropdown chọn 1 trong
  vài giá trị cố định, VD "Địa điểm sửa chữa": Tại đơn vị / Nhà cung cấp) thì `Select` đó mở RA
  BÌNH THƯỜNG, không bị lỗi — chỉ riêng combobox tìm kiếm dạng bảng (có ô nhập từ khoá + bảng kết
  quả nhiều cột, nút "…" mở rộng) là bị.

## 2. Nguyên nhân gốc

Dự án có 2 nhóm "dropdown chọn giá trị" khác cơ chế định vị hoàn toàn:

| Component | Cơ chế | Có portal ra `document.body`? |
|---|---|---|
| `Select` (`shared/components/ui/select.tsx`, Radix) | Radix UI | **Có, mặc định** — luôn thoát khỏi mọi `overflow-hidden`/`overflow-auto` của cha |
| `SearchCombobox` (Command + Popover, Radix) | Radix UI | **Có, mặc định** — tương tự `Select` |
| `TableSearchCombobox` (bảng kết quả nhiều cột, có nút "…") | Tự dựng bằng `@floating-ui/react` | **Không, theo mặc định** (`strategy: 'absolute'`, không portal) |
| `MultiSourceCombobox` | Tự dựng bằng `@floating-ui/react` | Không (`strategy: 'fixed'` nhưng không portal — cũng có thể lệch toạ độ nếu dialog dùng CSS transform để canh giữa) |

`TableSearchCombobox` KHÔNG portal là **cố ý** (xem comment đầu file
`shared/components/common/TableSearchCombobox.tsx`): Dialog (`shared/components/ui/dialog.tsx`)
canh giữa bằng `fixed top-[50%] left-[50%] translate-x-[-50%] translate-y-[-50%]` — transform
trên ancestor biến nó thành containing block cho `position:fixed`, nên nếu portal dropdown ra
`document.body` mà vẫn dùng toạ độ tính theo `fixed` kiểu cũ thì bị lệch. Giải pháp gốc là dùng
`strategy: 'absolute'` không portal — nhưng hệ quả là dropdown bị **clippingAncestors** (bất kỳ
ancestor nào có `overflow` khác `visible`, VD khung bảng `overflow-hidden` + `overflow-auto` lồng
nhau trong dialog) giới hạn phạm vi hiển thị.

→ Bất kỳ chỗ nào gọi `TableSearchCombobox`/`MultiSourceCombobox` bên trong 1 khung có
`overflow-hidden`/`overflow-auto` (rất phổ biến: khung bảng sticky-header trong dialog) đều có
nguy cơ dính lỗi này — không phải bug riêng của 1 màn, mà là đặc điểm mặc định của 2 component
này.

## 3. Cách xác định đúng thủ phạm ở 1 màn cụ thể

1. Tìm ô combobox bị lỗi trong code — thường nằm trong `dialogs/*Dialog.tsx` hoặc
   `components/com*.RowCells.tsx`/`com*.RowFields.tsx`.
2. Grep xem nó dùng component nào:
   ```powershell
   # Trong file/feature nghi ngờ
   Select-String -Path <file> -Pattern "TableSearchCombobox|MultiSourceCombobox|<Select|Popover"
   ```
   - Thấy `<Select` hoặc `Popover` → KHÔNG phải lỗi này, tìm nguyên nhân khác (VD z-index
     custom, `pointer-events`, dialog lồng dialog...).
   - Thấy `TableSearchCombobox` hoặc `MultiSourceCombobox` → đúng lỗi này, đi tiếp bước 4.
3. Xác nhận có ancestor `overflow-hidden`/`overflow-auto` bao quanh (thường là khung bảng
   sticky-header kiểu `<div className='... overflow-hidden'><div className='... overflow-auto'>`
   — pattern chuẩn của `TsFullScreenDialog`/`DmTable`).

## 4. Cách sửa — ĐÃ CÓ SẴN CƠ CHẾ, chỉ cần bật

`TableSearchCombobox` (từ 2026-09-23) đã có prop **`portal`** (opt-in, mặc định `false` để không
đổi hành vi ~44 chỗ đang dùng). Bật `FloatingPortal` (`@floating-ui/react`, portal ra
`document.body`) + `strategy: 'fixed'` — giống hệt cơ chế `Select` đang dùng.

```tsx
<TableSearchCombobox
  dataQa='cb_ly_do_thanh_ly'
  portal                    // ← thêm dòng này là đủ
  value={...}
  onChange={...}
  loadOptions={...}
  columns={...}
/>
```

Xem ví dụ thật đã áp dụng: `TaiSanApp/features/van-hanh/sua-chua/components/comDeNghiThanhLyHangLoat.RowCells.tsx`
(ô "Lý do thanh lý", dòng có `portal`).

**Vì sao lần thử portal TRƯỚC bị revert mà lần này không bị lại:** phiên bản trước dùng thêm
`useDismiss` (Radix `DismissableLayer`, dựa trên `pointerdown`) để tự đóng dropdown khi portal —
nó tranh chấp với `onMouseDown={e => e.preventDefault()}` trên dòng kết quả, khiến click chọn
dòng không ăn. Bản hiện tại **không dùng `useDismiss`** — vẫn giữ cơ chế đóng dropdown thủ công
bằng listener `mousedown` trên `document`, chỉ mở rộng điều kiện containment để check thêm
`refs.floating.current` (vì khi portal, dropdown không còn là con DOM của `containerRef` nữa).
Xem chi tiết comment trong `TableSearchCombobox.tsx` (đoạn "Prop `portal`" ở đầu file).

### `MultiSourceCombobox` — CHƯA có prop `portal`

Nếu lỗi xảy ra ở component này, chưa có sẵn cờ bật — phải tự thêm theo đúng pattern vừa làm ở
`TableSearchCombobox` (thêm prop `portal`, đổi `strategy: 'fixed'` có điều kiện, bọc dropdown
bằng `FloatingPortal`/`Fragment`, mở rộng click-outside check thêm `refs.floating.current`).
KHÔNG đổi mặc định của component (sẽ ảnh hưởng mọi chỗ đang dùng) — luôn làm opt-in.

## 5. Nguyên tắc khi báo lỗi này cho dev khác / khi tự sửa màn mới

- Không tự bịa cách sửa khác (đổi z-index, đổi overflow của dialog, portal thủ công bằng
  `createPortal` riêng...) — đã có pattern chuẩn (`portal` prop), dùng lại cho nhất quán, tránh
  trôi kiến trúc (xem `CLAUDE.md` mục 6).
- Không đổi mặc định `portal` của `TableSearchCombobox`/`MultiSourceCombobox` thành `true` toàn
  cục — component này dùng ở ~44+ chỗ, đổi mặc định có thể phá các chỗ khác (nâng cấp `shared/`
  phải kiểm tra không phá feature đang dùng — `CLAUDE.md` mục 6). Luôn bật `portal` CHỈ ở chỗ bị
  lỗi.
- Sau khi bật `portal`, **bắt buộc test lại việc click chọn 1 dòng trong dropdown** (đây chính là
  chỗ đã gãy ở lần thử trước) — không chỉ test dropdown có mở tràn ra ngoài hay không.
- Nếu 1 màn có nhiều ô `TableSearchCombobox` trong cùng 1 bảng và TẤT CẢ đều bị lỗi → bật `portal`
  cho từng ô bị ảnh hưởng, không cần bật cho ô đã đủ chỗ hiển thị (VD ô ở dòng cuối bảng, gần đáy
  dialog) để tránh thay đổi không cần thiết.
