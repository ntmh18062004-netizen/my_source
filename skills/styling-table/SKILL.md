---
name: styling-table
description: Chuẩn bảng (table) bên trong dialog của TaiSanApp — 3 mẫu bắt buộc, dùng chung một trật tự "bảng → pagination → thanh cuộn ngang". Dùng khi: tạo/sửa dialog full-screen có bảng, modal nhỏ có bảng (picker, danh sách, lịch sử), bảng nhập liệu trong form dài nhiều section; sửa lỗi pagination/thanh cuộn không sát chân footer; thêm phân trang client cho bảng trong dialog.
---

# styling-table — Chuẩn bảng trong dialog TaiSanApp

> Mục tiêu: mọi bảng trong dialog có **cùng một trật tự dọc** và cùng kiểu dáng, để dialog làm sau này không lệch dialog làm trước.
> Nguồn gốc kiểu dáng: bảng "Hàng tiền" của `KetoanApp/.../mua-hang/mua-hang/dialogs/CTMHDialog.tsx` (`columnBorders`, `table-fixed text-body`, header `bg-muted`, hàng tổng `bg-muted border-t-2`).
> Tài liệu quyết định: `src/modules/TaiSanApp/docs/Nang-cap/nc-form-table-dialog-pin-footer-2026-09-30.md`.

## 1. Luật bất biến (áp dụng cho MỌI bảng trong dialog)

1. **Trật tự dọc cố định, từ trên xuống:**
   `bảng (cuộn dọc)` → `thanh thao tác (Thêm dòng / Xóa hết / extraActions) nếu có` → `Pagination` → `thanh cuộn ngang` → `footer dialog`.
   Thanh cuộn ngang **luôn nằm sau pagination**, không bao giờ nằm giữa bảng và pagination.
2. **Pagination luôn hiện** khi bảng có dữ liệu (kể cả ít dòng): dùng `TsTablePagination`, có `unitLabel` (`'tài sản'`, `'dòng'`, `'bản ghi'`…).
3. **Không tự dựng lại** thanh cuộn/pagination. Dùng đúng 2 khối dựng sẵn ở mục 2. Cấm `overflow-x-auto` bọc bảng rồi để `TsTablePagination` rời bên ngoài.
4. Bảng danh sách tĩnh dùng `TsTable*`; bảng nhập liệu (thêm/xóa/sửa ô) dùng `TsEditableDataTable`.
5. Có combobox trong ô → **bắt buộc `portal`** (`TableSearchCombobox … portal`), khung bảng **không** `overflow-hidden` ở cấp trên body cuộn (xem skill `fix-dropdown-bi-clip`).
6. Phân trang client → dùng hook `useClientTablePagination` (`@/modules/TaiSanApp/shared/hooks/useClientTablePagination`), không tự viết lại `page/pageSize/slice`. Có BE phân trang thật → gọi lại API (server-side), không dùng hook.
7. Mọi nút/ô nhập có `data-qa`. Comments tiếng Việt. Không `any`. Logic ở hook, `.tsx` chỉ JSX (skill `quy-tac-code`).
8. Chỉ import từ `@/modules/TaiSanApp/...` (skill nội bộ `CLAUDE.md` của TaiSanApp): cấm import chéo `KetoanApp`.
9. **Mọi cột (trừ cột checkbox/thao tác cố định) đều kéo được để đổi độ rộng** — dùng hook `useColumnResize` + handle của `TsTableHead`/`EditableColumnDef` (chi tiết mục 5.1). Cấm tự viết lại logic mousemove/mouseup.

## 2. Hai khối dựng sẵn — không tự chế

| Khối | File | Việc |
|---|---|---|
| `TsTableScrollArea` | `components/TsTableScrollArea.tsx` | Body `flex-1 min-h-0 overflow-auto scrollbar-hidden` + `pagination` + thanh cuộn ngang "ghost" **dưới** pagination (đồng bộ scroll, chỉ hiện khi bảng rộng hơn khung). Truyền pagination qua prop `pagination`. |
| `TsEditableDataTable` | `components/TsEditableDataTable.tsx` | Bảng nhập liệu. Hai prop điều khiển trật tự: `fillHeight` và `pinScrollBottom` (mục 3.1, 3.3). |

`TsTablePagination`: `total`, `page`, `limit`, `onPageChange`, `onLimitChange`, `unitLabel`, `pageSizeOptions?`, `hasNext?/hasPrev?` (server-side).

## 3. Ba mẫu — chọn đúng mẫu theo loại dialog

### 3.1 Mẫu A — Dialog FULL-SCREEN có bảng chính (bảng kéo giãn hết chiều cao)

Dùng cho: dialog `TsFullScreenDialog` (Cấp phát/Thu hồi hàng loạt, Sửa chữa/Hủy/Đề nghị thanh lý hàng loạt, Hoàn thành/Ghi nhận bảo dưỡng…).

Quy tắc:
- Body dialog: `flex-1 min-h-0 overflow-y-auto flex flex-col gap-6 px-6 pt-5 pb-0` (**`pb-0`** — không chừa khoảng trống dưới bảng, để pagination + cuộn ngang sát chân footer).
- Các section phía trên bảng: `shrink-0`.
- Section chứa bảng: `flex flex-col flex-1 min-h-[420px]` (`min-h` để màn hình thấp thì body cuộn, không bóp bảng về 0).
- Tiêu đề khu bảng + nút phụ (Tìm kiếm, "Chọn nhanh"): hàng `shrink-0` **phía trên** khung bảng — không đặt nút dưới bảng (sẽ chèn giữa cuộn ngang và footer).
- Khung bảng: `flex flex-col flex-1 min-h-0 border border-b-0 border-border rounded-t-lg` (+ `overflow-hidden` **chỉ khi ô không có combobox**; có combobox thì bỏ và dùng `portal`). Đáy khung chạm footer nên `border-b-0` + `rounded-t-lg`.

```tsx
<div className='flex-1 min-h-0 overflow-y-auto flex flex-col gap-6 px-6 pt-5 pb-0'>
  <InfoSection />                                  {/* shrink-0 */}
  <section className='flex flex-col flex-1 min-h-[420px]'>
    <div className='flex items-center justify-between mb-2 shrink-0'>…tiêu đề, tìm kiếm, "Chọn nhanh"…</div>
    <div className='flex flex-col flex-1 min-h-0 border border-b-0 border-border rounded-t-lg overflow-hidden'>
      <TsTableScrollArea pagination={rows.length > 0 && <TsTablePagination … unitLabel='tài sản' />}>
        <TsTable>…header <TsTableHeaderRow className='sticky top-0 z-10'>…</TsTable>
      </TsTableScrollArea>
    </div>
  </section>
</div>
<TsFullScreenDialogFooter>…</TsFullScreenDialogFooter>
```

Bảng nhập liệu dùng `TsEditableDataTable`: thay `TsTableScrollArea` bằng `fillHeight` (component tự dựng đúng trật tự, header dính trên, pagination luôn hiện):

```tsx
<div className='flex flex-col flex-1 min-h-0 bg-card rounded-t-xl border border-b-0 border-border'>
  <TsEditableDataTable<TableRow> columns={…} rows={…} onChange={…} createEmptyRow={…}
    fillHeight columnBorders tableClassName='w-full table-fixed text-body' data-qa='tbl_…' />
</div>
```

### 3.2 Mẫu B — MODAL NHỎ có bảng (picker / danh sách / lịch sử)

Dùng cho: `DialogContent maxWidth='…'` rộng ~600–980px, có `max-h-[90vh]` (`TsRecordPickerDialog`, `TsMultiRecordPickerDialog`, `QuanLyTaiSanPickerDialog`, `Thiết lập/Quy định …ListDialog`, `LichSuCongSuatDialog`, `BaoTriDueSoonDialog`, `ChoMuonDialog`, `DieuChuyenDialog`, `TaiSanBulkAddDialog`, `ViecCanLamDialog`).

Quy tắc:
- Bảng giãn **trong** chiều cao tối đa của modal (`flex flex-col` + `min-h-0` xuyên từ `DialogContent` xuống bảng) khi modal chỉ chứa bảng (picker/list); khi modal còn form phía trên (ChoMuon, DieuChuyen, ViecCanLam, BulkAdd) thì bảng có chiều cao tự nhiên nhưng **vẫn** đúng trật tự bảng → pagination → cuộn ngang.
- Bọc bảng bằng `TsTableScrollArea`, **không** `overflow-x-auto` + `TsTablePagination` rời.
- Khung bảng: `rounded-lg border border-border overflow-hidden` (modal còn footer riêng, nên khung có viền đủ 4 cạnh). Lề trái/phải picker (`px-5`) đặt ở `div` **bọc bảng bên trong** `TsTableScrollArea`, không đặt ở body cuộn.
- Bảng chưa có phân trang → thêm `useClientTablePagination(items)` rồi render `paging.pagedItems`; STT phải liên tục qua các trang: `(paging.page - 1) * paging.pageSize + idx + 1`.

```tsx
const paging = useClientTablePagination(items)         // đặt trước mọi early return
…
<div className='rounded-lg border border-border overflow-hidden'>
  <TsTableScrollArea
    pagination={items.length > 0 && (
      <TsTablePagination total={paging.total} page={paging.page} limit={paging.pageSize}
        onPageChange={paging.setPage} onLimitChange={paging.setPageSize} unitLabel='bản ghi' />
    )}
  >
    <TsTable>…{paging.pagedItems.map(…)}</TsTable>
  </TsTableScrollArea>
</div>
```

### 3.3 Mẫu C — FORM DÀI NHIỀU SECTION (cả form cuộn chung)

Dùng cho: bảng nhập liệu nằm giữa nhiều section (form Thêm/Sửa tài sản: Danh sách tài sản, Linh kiện, NCC bổ sung; Thông tin định mức…).

Quy tắc:
- **KHÔNG kéo giãn** (không `fillHeight`, không `flex-1`) — mỗi bảng giữ chiều cao tự nhiên; pagination và thanh cuộn ngang **dính sát bảng**.
- Dùng `TsEditableDataTable` với `pinScrollBottom` + `alwaysShowPagination`. Giữ `pageSize` hiện có (vd `1000`) nếu form không muốn tự chia trang; pagination vẫn hiện tổng số dòng.

```tsx
<TsEditableDataTable<TableRow> … pinScrollBottom alwaysShowPagination columnBorders
  tableClassName='w-full table-fixed text-body' data-qa='tbl_…' />
```

## 4. Bảng chọn mẫu nhanh

| Tình huống | Mẫu | Công cụ |
|---|---|---|
| Dialog phủ toàn màn hình, bảng là nội dung chính | A | `TsTableScrollArea` hoặc `TsEditableDataTable fillHeight` |
| Modal nhỏ/vừa, bảng chọn/xem/lịch sử | B | `TsTableScrollArea` (+ `useClientTablePagination`) |
| Bảng nhập liệu giữa nhiều section của form | C | `TsEditableDataTable pinScrollBottom alwaysShowPagination` |
| Dialog không có bảng (xác nhận, lý do, CRUD danh mục đơn) | — | Không áp dụng skill này |

## 5. Kiểu dáng bảng (giống CTMH)

- Bảng nhập liệu: `columnBorders`, `tableClassName='w-full table-fixed text-body'`, có `colgroup` nếu cần độ rộng cột cố định.
- Header: `bg-muted`, `text-heading font-semibold`, dính trên (`sticky top-0`) khi có cuộn dọc.
- Hàng: `bg-card border-b border-border hover:bg-accent`; hàng tổng: `bg-muted border-t-2 border-border font-semibold` (dùng `sumRow` + `sumRowOutside` khi cần ghim đáy).
- Ô số căn phải (`headerClassName='text-right'` + `bodyAlignWithHeader`). Không đổi màu/nhãn tiếng Việt sẵn có.

### 5.1 Resize cột (kéo thay đổi độ rộng) — BẮT BUỘC cho mọi bảng trong dialog

Hook dùng chung: `useColumnResize` (`@/modules/TaiSanApp/hooks/useColumnResize`, port từ KetoanApp). Kiểu cột: `ColumnSetting` (`@/modules/TaiSanApp/shared/hooks/useTableSettings`, `width: number` px).

| Thành phần | Vai trò |
|---|---|
| State `cols: ColumnSetting[]` | Nguồn độ rộng cột. Dialog: `useState(<HẰNG_SỐ_CỘT>)` (không lưu localStorage). Trang danh sách: `useTableSettings` (lưu localStorage) |
| `useColumnResize(cols, setCols)` | Trả `handleResizeStart(colId, e, displayWidth?)` và `getColumnWidth(colId, defaultWidth)` |
| Handle kéo | Bảng `TsTable*`: prop `onResizeMouseDown` của `TsTableHead` (đã vẽ handle `w-1.5 cursor-col-resize`). Bảng `TsEditableDataTable`: field `onResizeMouseDown` trong `EditableColumnDef` |
| Độ rộng min | `MIN_COL_WIDTH = 50px` (đã có trong hook — không tự đặt thấp hơn) |

Quy tắc:
- Mỗi cột khai báo trong hằng số `*_COLUMNS: ColumnSetting[]` (đặt ở `constants/`), có `id`, `field`, `title`, `width` mặc định. **Không** hardcode `style={{ width: 120 }}` rải trong JSX.
- Khi đang kéo phải dùng `getColumnWidth(c.id, c.width)` để cột đổi width theo thời gian thực.
- Bảng phải có `table-layout: fixed` (mặc định của `TsTable`; với `TsEditableDataTable` dùng `tableClassName='table-fixed text-body'`) và tổng chiều rộng = tổng width các cột (`tableStyle={{ width: tổng }}`) để kéo rộng ra thì hiện thanh cuộn ngang ghost chứ không bóp cột khác.
- Không gắn resize cho cột checkbox chọn dòng và cột nút xóa/thao tác (giữ rộng cố định).
- Resize không được làm mất trạng thái sticky header, cột ghim, hay thứ tự "bảng → pagination → thanh cuộn ngang".

Mẫu bảng `TsTable*` (tham chiếu chạy thật: `features/van-hanh/sua-chua/dialogs/DeNghiThanhLyHangLoatDialog.tsx`):

```tsx
const [cols, setCols] = useState<ColumnSetting[]>(XXX_COLUMNS)
const { handleResizeStart, getColumnWidth } = useColumnResize(cols, setCols)
const visibleCols = cols.filter(c => c.visible)

<TsTable style={{ width: visibleCols.reduce((s, c) => s + getColumnWidth(c.id, c.width), 0) }}>
  <TsTableHeader>
    <TsTableHeaderRow className='sticky top-0 z-10'>
      {visibleCols.map(c => (
        <TsTableHead
          key={c.id}
          data-qa={`th_${c.id}`}
          style={{ width: getColumnWidth(c.id, c.width) }}
          onResizeMouseDown={e => handleResizeStart(c.id, e, c.width)}
        >
          {c.title}
        </TsTableHead>
      ))}
    </TsTableHeaderRow>
  </TsTableHeader>
  …
</TsTable>
```

Mẫu bảng `TsEditableDataTable` (kiểu CTMH — `colgroup` + `tableStyle`):

```tsx
const [cols, setCols] = useState<ColumnSetting[]>(XXX_COLUMNS)
const { handleResizeStart, getColumnWidth } = useColumnResize(cols, setCols)

const columns: EditableColumnDef<TableRow>[] = cols.filter(c => c.visible).map(c => ({
  key: c.field,
  label: c.title,
  width: `${getColumnWidth(c.id, c.width)}px`,
  onResizeMouseDown: (e: React.MouseEvent) => handleResizeStart(c.id, e, c.width),
  // …render/type riêng của từng cột
}))
const tableWidth = columns.reduce((s, c) => s + parseInt(c.width ?? '0', 10), 0)

<TsEditableDataTable<TableRow> columns={columns} …
  columnBorders
  tableClassName='table-fixed text-body'
  tableStyle={{ width: tableWidth }}
  colgroup={<colgroup>{columns.map(c => <col key={c.key} style={{ width: c.width }} />)}</colgroup>}
/>
```

**Cách gọn cho `TsEditableDataTable` (ưu tiên dùng):** hook `useEditableColumnResize` (`@/modules/TaiSanApp/hooks/useEditableColumnResize`) bọc sẵn `useColumnResize`. Khai báo bản đồ độ rộng mặc định theo `key` cột, rồi spread `sizing(key)` vào từng cột — không cần tự dựng `ColumnSetting[]`:

```tsx
const XXX_COLUMN_WIDTHS: Record<string, number> = { assetCode: 150, assetName: 180 }
const { sizing } = useEditableColumnResize(XXX_COLUMN_WIDTHS)
const columns: EditableColumnDef<TableRow>[] = [
  { key: 'assetCode', label: 'Mã tài sản', ...sizing('assetCode'), type: 'display' },
  …
]
<TsEditableDataTable columns={columns} columnBorders
  tableClassName='table-fixed text-body' tableStyle={{ width: sumColumnWidth(columns) }} … />
```

Với bảng `TsTable*` có nhiều layout (mỗi layout một bộ cột), đặt id có tiền tố layout (`al_`, `dp_`…), tạo `head(key)` trả `{ style: { width }, onResizeMouseDown }` từ `sizing(key)` rồi spread vào `TsTableHead`; `tableWidth` = tổng cột resize được + cột cố định (checkbox 40px, xóa 48px). Tham chiếu: `comCapPhatThuHoi.dlg.AssetTable.tsx`.

### 5.2 Kéo dãn bảng cho hết khung — BẮT BUỘC

Khi tổng độ rộng các cột **nhỏ hơn** khung chứa (dialog rộng, màn hình lớn) thì bảng phải **giãn đầy khung ngang**, không để khoảng trắng bên phải.

- Bảng luôn có `minWidth: '100%'` cùng với `width = tổng cột`: `style={{ width: tổng, minWidth: '100%' }}` (`TsTable`) hoặc `tableStyle={{ width: tổng, minWidth: '100%' }}` (`TsEditableDataTable`). Với `table-fixed`, phần dư được chia đều theo tỉ lệ cho các cột → bảng đầy khung; tổng cột > khung thì vẫn cuộn ngang bình thường.
- **Cấm** dùng `width` cố định mà thiếu `minWidth: '100%'`; cấm `w-fit` / `w-auto` / `inline-table` cho bảng trong dialog.
- Chiều dọc: Mẫu A giãn hết chiều cao khung (`flex-1 min-h-0`, mục 3.1); Mẫu B/C giữ chiều cao tự nhiên nhưng vẫn giãn hết **chiều ngang**.
- Khung bọc bảng (`TsTableScrollArea`, khung viền) phải là `w-full` / `flex-1`, không bị co theo nội dung.
- Không gắn thêm cột "đệm" rỗng để lấp chỗ trống; dùng `minWidth: '100%'` là đủ.

```tsx
<TsTable style={{ width: tableWidth, minWidth: '100%' }}>…</TsTable>
<TsEditableDataTable … tableClassName='table-fixed text-body' tableStyle={{ width: tableWidth, minWidth: '100%' }} />
```

Lưu ý: cột `display`/`render` cũng resize được. Nếu form cho phép ẩn/hiện cột thì dùng thêm `FormTableSettingsPanel` + `useFormTableSettingsPanel` (`shared/components/table-settings`) thay cho `useState` thuần — khi đó độ rộng được lưu theo `tableId`.

## 6. Lỗi thường gặp — không lặp lại

| Lỗi | Nguyên nhân | Cách đúng |
|---|---|---|
| Thanh cuộn ngang nằm **trên** pagination | Bọc `overflow-x-auto` rồi để pagination rời | Dùng `TsTableScrollArea` / `pinScrollBottom` |
| Có khoảng trống giữa pagination và footer | Body dialog còn `py-5`/`space-y` dưới | `pb-0` + khung bảng `border-b-0 rounded-t-*` |
| Nút "Thêm/Chọn nhanh" nằm giữa cuộn ngang và footer | Đặt dưới bảng | Đặt ở hàng tiêu đề phía trên bảng (Mẫu A/B) hoặc trong thanh thao tác của `TsEditableDataTable` |
| Dropdown combobox bị cắt trong ô bảng | Thiếu `portal` / `overflow-hidden` quanh bảng | `portal` + bỏ `overflow-hidden` |
| Bảng "đứng" giữa dialog, chừa trống dưới | Chưa `flex-1 min-h-0` xuyên chuỗi cha | Kiểm chuỗi `flex flex-col` + `min-h-0` từ body dialog → section → khung bảng |
| STT nhảy lại 1 khi sang trang 2 | Dùng `idx` của trang | Cộng offset `(page-1)*pageSize` |
| Form dài bị mỗi bảng chiếm cả màn hình | Dùng `fillHeight` trong form nhiều section | Dùng Mẫu C (`pinScrollBottom`) |
| Kéo cột không thấy đổi rộng | Quên `getColumnWidth` ở `style.width`/`colgroup`, hoặc bảng `w-full` không có `table-fixed` | Đọc độ rộng qua `getColumnWidth`; bảng `table-fixed` + `tableStyle.width` = tổng cột |
| Kéo rộng cột làm các cột khác co lại | Không set tổng `width` của bảng | `tableStyle={{ width: tổng }}` để thanh cuộn ngang ghost xuất hiện |
| Bảng hẹp hơn khung, thừa khoảng trắng bên phải | `width = tổng cột` mà thiếu `minWidth: '100%'` | Thêm `minWidth: '100%'` (mục 5.2) |
| Cột bị kéo nhỏ hơn chữ | Đặt min thấp hơn hook | Giữ `MIN_COL_WIDTH = 50` của `useColumnResize`; ô dài dùng `truncate` + `title` |

## 7. Checklist trước khi báo xong

- [ ] Đã chọn đúng mẫu A / B / C (mục 4).
- [ ] Trật tự: bảng → thao tác → pagination → thanh cuộn ngang → footer (không lệch).
- [ ] Pagination hiện khi có dữ liệu; `unitLabel` đúng; STT liên tục qua trang.
- [ ] Combobox trong ô có `portal`; không `overflow-hidden` chặn dropdown.
- [ ] Mọi cột dữ liệu kéo resize được (`useColumnResize` + `onResizeMouseDown`); độ rộng lấy từ `*_COLUMNS` + `getColumnWidth`; bảng `table-fixed` với tổng width đúng; cột checkbox/thao tác không resize.
- [ ] Bảng giãn đầy khung ngang (`minWidth: '100%'`, mục 5.2) — dialog rộng không thừa khoảng trắng bên phải bảng.
- [ ] Mẫu A: body `pb-0`, section `min-h-[420px]`, khung `border-b-0 rounded-t-*`.
- [ ] `data-qa` giữ nguyên/đủ; không đổi field/API; không đổi shared ngoài phạm vi.
- [ ] `npx tsc --noEmit -p tsconfig.app.json` (lọc theo file đã sửa) không có lỗi mới; `npm run lint` không có lỗi mới ngoài định dạng CRLF cũ (script `check:taisan` hiện chưa có trong `package.json` — chạy nếu đã khôi phục). **Không** dùng `npm run type-check` (lệnh rỗng).
- [ ] Kiểm bằng mắt 3 trạng thái: **0 dòng / ít dòng / nhiều dòng (> pageSize)**, và bảng **rộng hơn khung** (thanh cuộn ngang ghost xuất hiện dưới pagination).

## 8. File tham chiếu (mở làm mẫu, đừng sao chép mù)

- Mẫu A (full-screen, `TsTableScrollArea`): `features/van-hanh/sua-chua/dialogs/DeNghiThanhLyHangLoatDialog.tsx`
- Mẫu A (full-screen, `TsEditableDataTable fillHeight`): `features/van-hanh/cap-phat-thu-hoi/components/comCapPhatHangLoat.dlg.AssetTable.tsx` + `dialogs/CapPhatHangLoatDialog.tsx`
- Mẫu A (bảng `TsTable` + combobox `portal` + phân trang client): `features/van-hanh/cap-phat-thu-hoi/components/comCapPhatThuHoi.dlg.AssetTable.tsx`
- Mẫu B (picker dùng chung): `components/TsRecordPickerDialog.tsx`, `components/TsMultiRecordPickerDialog.tsx`
- Mẫu B (modal có form + bảng): `features/tai-san/cho-muon/dialogs/ChoMuonDialog.tsx`, `features/tai-san/viec-can-lam/dialogs/ViecCanLamDialog.tsx`
- Mẫu B (phân trang client mới thêm): `features/van-hanh/bao-tri/dialogs/LichSuCongSuatDialog.tsx`, `BaoTriDueSoonDialog.tsx`
- Mẫu C (form dài): `features/tai-san/danh-sach/components/comTaiSan.form.SecLinhKien.tsx`
- Hook phân trang client: `shared/hooks/useClientTablePagination.ts`
- Hook resize cho `TsEditableDataTable`: `hooks/useEditableColumnResize.ts` (mẫu: `comThuHoiHangLoat.dlg.AssetTable.tsx`, `comCapPhatHangLoat.dlg.AssetTable.tsx`)
- Hook resize cột: `hooks/useColumnResize.ts`; kiểu cột + lưu độ rộng: `shared/hooks/useTableSettings.ts`; mẫu resize trên trang danh sách: `features/van-hanh/cap-phat-thu-hoi/components/comCapPhatThuHoi.page.Table.tsx`
- Nguồn kiểu dáng: `KetoanApp/features/nghiep-vu/mua-hang/mua-hang/components/CTMHDataTablesSection.tsx`

## 9. Skill liên quan (nạp kèm khi cần)

`quy-tac-code`, `tao-ui-dialog`, `tao-ui-giao-dien`, `filter-phan-trang`, `page-dialog-conventions`, `fix-dropdown-bi-clip`, `man-hinh-loai-tai-san` (nếu đụng màn Loại tài sản).
