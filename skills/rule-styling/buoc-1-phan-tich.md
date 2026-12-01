# BƯỚC 1 — PHÂN TÍCH (không sửa code, chỉ báo cáo)
> Quy ước chung + ràng buộc: xem `SKILL.md`. Bước kế tiếp: `buoc-2-xac-nhan.md`.

NỀN TẢNG STYLING DÙNG CHUNG — 4 TẦNG, ĐỐI CHIẾU THEO THỨ TỰ 1 → 4 (đối chiếu thật trên đĩa)
Đây là tầng CẤP REPO CHA: TaiSanApp KHÔNG được import, KHÔNG được sửa (chỉ đọc để lấy token/quy ước).
Riêng CSS toàn cục ở tầng 1-2 được áp dụng tự động cho mọi module qua `main`/`index.css` — TaiSanApp
chỉ cần DÙNG ĐÚNG class/token, không tự khai báo lại.

TẦNG 1 — `src/index.css` (cỡ chữ + font, nguồn sự thật duy nhất về typography)
- Font: `--font-sans` = Inter → InterVariable → noto_sans → Open Sans.
- Token cỡ chữ trong `@theme` → dùng class semantic, KHÔNG viết `text-[Npx]` rải rác:
  `text-title` 20px · `text-section` 16px · `text-heading`/`text-body`/`text-label`/`text-control`/
  `text-caption`/`text-badge`/`text-group-label`/`text-cell` = 13px.
- Cách chọn (theo thực tế KetoanApp): nội dung/chữ thường → `text-body`; nhãn field → `text-label`;
  ô nhập/control → `text-control`; ghi chú phụ → `text-caption`; tiêu đề khối/cột → `text-heading`;
  tiêu đề trang/dialog → `text-title`; cell bảng + item menu/sidebar → `text-cell`; nhãn nhóm
  sidebar → `text-group-label`; badge → `text-badge`.
- ⚠️ KHÔNG dùng tên `text-input` (trùng `--color-input` → Tailwind sinh `color` thay vì `font-size`).
- `@source "./**/*.{ts,tsx,js,jsx}"` đã quét toàn `src` — không cần khai báo thêm đường dẫn module.
- Khi gặp `text-[13px]` → đổi `text-body`/`text-control`/… đúng ngữ cảnh (giá trị không đổi). Gặp
  `text-[14px]`/`[15px]`/`[18px]`/`[10px]`… → KHÔNG tự đổi (làm lệch kích thước), đối chiếu chỗ tương
  ứng trong KetoanApp/`phieu-thu` rồi mới quyết.

TẦNG 2 — `src/styles/` (`globals.css`, `badges.css`)
- Màu LUÔN đi qua biến ngữ nghĩa (`bg-primary`, `text-muted-foreground`, `border-border`,
  `bg-table-header`, `border-table-border`, `text-success`, `bg-warning-tint`, `bg-primary-tint`…),
  KHÔNG hardcode hex (`#1565c0`, `#f44336`…) — token tự đổi theo light/`.dark`. Bảng màu `.dark`
  đã có sẵn cho `--background/--card/--primary/--border/--table-*/--status-*`; dùng `dark:` chỉ khi
  token chưa bao phủ.
- Trạng thái chứng từ dùng token `--status-approved|pending|rejected|draft`; badge dùng class
  `.badge-*` (`badges.css` + `globals.css`, đã có `padding .25rem .5rem`, `12px`, bo tròn) — không
  tự viết lại pill/badge bằng màu cứng.
- Class tiện ích có sẵn — ưu tiên tái sử dụng: `.btn-primary`/`.btn-primary-lg`/`.btn-secondary`/
  `.btn-danger`, `.card-standard`, `.table-header`, `.table-standard`, `.tab-nav-bar`/`.tab-nav-item`/
  `.tab-nav-item-active`, `.icon-primary|success|warning|danger|muted`, `.required::after`,
  `.scrollbar-hidden`, `.focus-primary`, `.invoice-input`/`.invoice-textarea`/`.invoice-select`.
- Bo góc theo `--radius` (0.375rem) → `rounded-sm|md|lg|xl` (đã là `calc(var(--radius)±…)`).
- Scrollbar toàn cục đã chỉnh (8px, thumb mờ) — không tự override cục bộ.
- Lưu ý typography nền: `h1..h4, p, label, button, input, textarea` chỉ nhận cỡ mặc định khi tổ tiên
  KHÔNG có class `text-*` → luôn đặt class `text-*` tường minh cho chữ quan trọng.

TẦNG 3 — `src/shared/` (logic dùng chung — chỉ để đối chiếu, TaiSanApp dùng bản trong `TaiSanApp/shared/`)
- `shared/components/ui/*` (shadcn primitives cấp cha) — chuẩn tham chiếu thấp nhất; KetoanApp có
  bản riêng đã LỆCH (button, input, label, select, table, dialog, dropdown-menu, sheet, tabs,
  textarea, tooltip, checkbox, popover…). Khi 2 bản khác nhau → THEO BẢN KetoanApp, không theo bản cha.
  Ví dụ lệch đã thấy: `select.tsx` cha đã dùng cỡ `text-[13px]`, cao `h-[30px]`, bo `rounded-[8px]`;
  còn `button.tsx`/`table.tsx`/`label.tsx`/`dialog.tsx` cha vẫn dùng `text-sm`/`text-lg`, `h-9`.
  → Ở TaiSanApp: primitives phải dùng token `text-control|label|body` và chiều cao form `h-[30px]`
  theo KetoanApp, không kế thừa `text-sm`/`h-9` của bản cha.
- `shared/hooks/*` (`useTableSettings`, `useResizableColumns`, `useBulkSelection`, `useExcelExport`,
  `useDebounce`, `useTableLayout`…), `shared/utils/*` (`FormatUtils`, `PagingUtils`, `treeUtils`…),
  `shared/constants/*` — chỉ tham khảo hành vi; TaiSanApp phải có/dùng bản trong `TaiSanApp/shared/`
  (cấm `@/shared/*`). Style-liên-quan nằm ở `FormatUtils` (định dạng số/ngày hiển thị) — thống nhất
  với KetoanApp, không tự format thủ công.

TẦNG 4 — `src/components/` (`ui/` cấp cha + `figma/ImageWithFallback.tsx`)
- Bản `components/ui/*` là bộ shadcn gốc (Figma export) — LỖI THỜI nhất, không dùng làm chuẩn.
  Không import từ TaiSanApp. Chuẩn UI thật = `KetoanApp/components/Dm*` ↔ `TaiSanApp/components/Ts*`.


BƯỚC 1 - PHÂN TÍCH (không sửa code, chỉ báo cáo):
1. Đọc toàn bộ cấu trúc thư mục, component, class Tailwind, biến CSS đang dùng trong KetoanApp
   (`layout/`, `components/Dm*`, `shared/components/ui/`, các feature mẫu liên quan).
2. Đọc toàn bộ cấu trúc thư mục, component, class Tailwind đang dùng trong TaiSanApp tương ứng
   (`layout/`, `components/Ts*`, `shared/components/ui/`).
3. Liệt kê chi tiết các điểm KHÁC BIỆT giữa 2 module về:
   - Cấu trúc thư mục / cách đặt tên file, component — đặc biệt việc port `Dm*` → `Ts*` có sót
     export tên cũ, thiếu file tương ứng, hay lệch nội dung so với bản gốc không
   - Class Tailwind dùng cho: màu sắc, spacing, border-radius, shadow, typography (font-size, font-weight)
   - Cách dùng component UI gốc (Button, Input, Table, Dialog, Card...) - có đang tự viết lại thay vì tái sử dụng từ `Ts*`/`shared/components/ui/` không
   - Cách dùng cn() và cva() (nếu có tự viết class ghép chuỗi thủ công thay vì cn())
   - Layout tổng thể: header, sidebar, spacing giữa các section, kích thước container
   - Dark mode: có áp dụng next-themes / class dark: đầy đủ như KetoanApp không
   - Animation: có dùng đúng data-[state=]/tailwindcss-animate như KetoanApp không
   - Icon: có dùng đúng lucide-react, đúng size/stroke-width như KetoanApp không
4. Xuất báo cáo dạng bảng: [Vị trí file] | [Hiện tại ở TaiSanApp] | [Chuẩn ở KetoanApp] | [Mức độ ưu tiên sửa]
