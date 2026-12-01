# BƯỚC 3 — THỰC THI (chỉ sau khi người dùng xác nhận ở Bước 2)
> Quy ước chung + ràng buộc: xem `SKILL.md`. Nền tảng 4 tầng để đối chiếu: xem `buoc-1-phan-tich.md`.

QUY TRÌNH ÁP DỤNG ĐỒNG NHẤT (lần lượt từng bước, xong bước nào báo bước đó, không gộp):
 (a) Tầng 1: quét TaiSanApp tìm `text-[Npx]`, `text-xs|sm|base|lg|xl`, `font-size` inline → lập bảng
     ánh xạ sang token `text-*`; chỉ đổi trường hợp giá trị tương đương, còn lại đưa vào danh sách chờ.
 (b) Tầng 2: quét hex/`rgb()` cứng, `bg-white|gray-*|blue-*|red-*` → thay bằng token màu ngữ nghĩa;
     pill/badge tự viết → `.badge-*`; nút tự viết → `.btn-*`/`Ts*`.
 (c) Tầng 3: so `TaiSanApp/shared/components/ui/*` với bản KetoanApp cùng tên (theo từng file), sửa
     phía TaiSanApp cho khớp KetoanApp (kể cả cỡ chữ/chiều cao/bo góc); hook/util lệch hành vi → báo.
 (d) Tầng 4: rà `TaiSanApp/components/Ts*` ↔ `KetoanApp/components/Dm*` (đã mô tả ở trên); phát hiện
     import `@/components/*` hoặc `@/shared/*` của cha → sửa về bản trong module.
 Sau mỗi bước: `npm run lint`, `npm run check:taisan`, `npx tsc --noEmit -p tsconfig.app.json`.
 Mỗi bước vẫn tuân thủ BƯỚC 2: liệt kê thay đổi dự kiến và CHỜ xác nhận trước khi sửa hàng loạt.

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

