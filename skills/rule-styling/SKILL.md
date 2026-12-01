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

QUY TRÌNH 3 BƯỚC — MỖI BƯỚC 1 FILE RIÊNG. Chỉ đọc file của bước đang làm, KHÔNG nạp cả 3 cùng lúc:
1. `buoc-1-phan-tich.md` — nền tảng styling 4 tầng + phân tích, chỉ báo cáo (không sửa code).
2. `buoc-2-xac-nhan.md` — trình báo cáo, CHỜ người dùng xác nhận danh sách sửa.
3. `buoc-3-thuc-thi.md` — sửa theo danh sách đã xác nhận, lần lượt từng tầng (a)→(d), kiểm tra.

Bắt đầu từ Bước 1. Xong bước nào dừng ở bước đó, báo kết quả, rồi mới sang bước kế tiếp.
