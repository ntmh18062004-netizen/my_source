Tôi có 2 module trong cùng dự án Frontend (React + TypeScript + Tailwind + shadcn/ui + Radix UI):

- Module KetoanApp (đường dẫn: src/modules/KetoanApp) → đây là module CHUẨN, đã hoàn thiện UI, dùng làm baseline.
- Module TaiSanApp (đường dẫn: src/modules/TaiSanApp) → module đang phát triển, cần đồng bộ giao diện theo KetoanApp.

LƯU Ý KIẾN TRÚC (đối chiếu thật trên đĩa, không phải 1 thư mục `components/ui/` dùng chung duy
nhất cho cả repo):
- Mỗi module có bản sao RIÊNG của bộ shadcn primitives tại
  `src/modules/{KetoanApp|TaiSanApp}/shared/components/ui/*.tsx` — 2 bản này có thể LỆCH nhau
  (đã xác nhận: `button.tsx` của KetoanApp có thêm class `cursor-pointer` mà bản TaiSanApp/bản
  gốc `src/shared/components/ui` không có). Ngoài ra còn có `src/shared/components/ui/` và
  `src/components/ui/` ở CẤP REPO CHA — TaiSanApp **cấm tuyệt đối** import 2 thư mục cấp cha này
  (đúng luật `CLAUDE.md`/skill `wf-code-context` mục 2 rule 6: cấm `@/shared/*`, `@/components/*`
  của repo cha, cấm import chéo module `KetoanApp`).
- Vì vậy "components/ui/ dùng chung" trong yêu cầu này = primitives bên TRONG
  `TaiSanApp/shared/components/ui/` — thư mục này ĐƯỢC PHÉP sửa (thuộc phạm vi TaiSanApp), nhưng
  phải sửa cẩn trọng vì ảnh hưởng toàn bộ module: trước khi sửa 1 file ở đây để fix hiện tượng lạ
  (CSS/behavior), bắt buộc đối chiếu file cùng tên bên KetoanApp xem hiện tượng có xảy ra ở bản
  gốc không (nếu bản gốc chạy đúng thì nguyên nhân nằm ở chỗ khác, không tự sửa theo giả thuyết
  chưa kiểm chứng). File trong `KetoanApp/` (mọi thư mục con) thì TUYỆT ĐỐI KHÔNG được sửa/xóa/
  thêm — chỉ đọc để làm mẫu.
- Ngoài `shared/components/ui/`, module còn có tầng `components/` cấp module cho các block dùng
  chung riêng của module (bảng, header, toolbar, phân trang, row actions...): bên KetoanApp đặt
  tên prefix `Dm*` (`DmTable`, `DmPageHeader`, `DmSearchToolbar`, `DmTablePagination`,
  `DmRowActions`, `DmFormField`...), bên TaiSanApp là bản port đổi prefix thành `Ts*`
  (`TsTable`, `TsPageHeader`, `TsSearchToolbar`, `TsTablePagination`, `TsRowActions`,
  `TsFormField`...). Khi so sánh style/class Tailwind, đối chiếu đúng theo cặp tên
  `Dm{X}` ↔ `Ts{X}` (không so `Dm{X}` với 1 file tên khác). Nếu 1 file `Ts{X}.tsx` vẫn còn export
  sót tên `Dm{X}` (quên đổi khi port) → liệt kê là lỗi cần sửa ngay, không đợi xác nhận riêng.
- Khi không chắc chuẩn font-size/font-weight/màu sắc là gì, đối chiếu trang
  `KetoanApp/features/nghiep-vu/tien-mat/phieu-thu` (`PhieuThuPage.tsx`/`PTFormBody.tsx`,
  route `/ketoan/tien-mat/phieu-thu`) — đây là màn hình chuẩn UI convention đã hoàn thiện.

YÊU CẦU: Chỉ được chỉnh sửa file trong TaiSanApp (bao gồm cả `TaiSanApp/shared/components/ui/`
theo đúng điều kiện ở trên). TUYỆT ĐỐI KHÔNG sửa/xóa/thêm bất kỳ file nào trong KetoanApp hoặc
trong `src/shared/components/ui/` / `src/components/ui/` cấp repo cha (nếu cần đổi 1 primitive
dùng chung ở cấp repo cha, hoặc cần tạo pattern hoàn toàn mới không có bên KetoanApp, hãy dừng
lại và hỏi tôi trước — đúng luật "không tự sáng tạo pattern mới").

Hãy thực hiện theo quy trình sau:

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

BƯỚC 2 - CHỜ TÔI XÁC NHẬN danh sách ở Bước 1 trước khi sửa.

BƯỚC 3 - THỰC THI (sau khi tôi xác nhận):
1. Sửa từng file trong TaiSanApp để khớp với style/convention của KetoanApp, ưu tiên:
   - Thay class Tailwind hardcode bằng đúng token màu/spacing đang dùng ở KetoanApp
   - Thay component tự viết bằng component tái sử dụng từ `Ts*`/`shared/components/ui/` (đúng
     như cách KetoanApp gọi `Dm*`/`shared/components/ui/` tương ứng) — nếu thiếu bản `Ts*` tương
     ứng thì port từ `Dm*` theo đúng quy tắc đổi tên (cả tên file lẫn tên export), không viết mới
   - Áp dụng đúng cn(), cva() nếu đang thiếu
   - Đồng bộ layout, khoảng cách, kích thước font/heading
   - Đồng bộ dark mode, animation, icon
2. KHÔNG thay đổi logic nghiệp vụ, state, API call, props data - chỉ sửa phần UI/style/markup.
3. Sau mỗi file sửa, ghi chú ngắn gọn: đã đổi gì, lý do.
4. Sau khi sửa xong toàn bộ, chạy `npx tsc --noEmit -p tsconfig.app.json` — sửa mọi lỗi type mới
   phát sinh do đổi tên/đổi import trước khi báo cáo hoàn tất.


Bắt đầu từ Bước 1.