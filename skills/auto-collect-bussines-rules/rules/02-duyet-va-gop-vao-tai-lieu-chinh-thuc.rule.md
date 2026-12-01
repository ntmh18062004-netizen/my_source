# Rule 02 - Khi user duyệt bản nháp: gộp vào tài liệu chính thức

## Trigger — phân biệt với bước tạo nháp

Chỉ áp dụng rule này khi user có **hành động duyệt tường minh, nhắm đúng 1 file** trong `.NeedApproval/` (VD: "duyệt file này", "đồng ý tạo mới luồng X", "ok, sửa vào rule cũ", "approve"). **Không** suy diễn từ câu trả lời làm rõ nghiệp vụ ở `00-nguyen-tac.rule.md` — đó chỉ mới đủ điều kiện để *tạo nháp*, chưa phải duyệt.

- User duyệt nhiều file cùng lúc → xử lý **tuần tự từng file**, báo cáo xong 1 file mới sang file kế (tránh gộp lỗi nhiều luồng vào 1 lần báo cáo).
- User yêu cầu sửa lại nháp trước khi duyệt → quay lại `01-cau-truc-file-nghiep-vu.rule.md`, sửa file trong `.NeedApproval/`, chưa merge.

## Trường hợp NGHIỆP VỤ MỚI — duyệt file `<ten-luong>.new.md`

1. Kiểm tra `<business-rules-dir>/<ten-luong>/` **chưa tồn tại** (double-check tránh trùng nếu đã có ai tạo song song từ trước).
2. Tạo thư mục `<business-rules-dir>/<ten-luong>/`, đặt nội dung đã duyệt thành file `<ten-luong>.rule.md` bên trong — giữ nguyên 5 mục và nội dung nghiệp vụ đã duyệt, chỉ chỉnh tiêu đề đầu file cho khớp văn phong các luồng đã có (VD `# Luồng: <Tên luồng>`).
   - **Ngoại lệ**: nếu nội dung mô tả 1 quy tắc invariant dùng chung nhiều luồng (không phải 1 luồng có sequence riêng) và `<business-rules-dir>/` gốc đang có kiểu file phẳng tương tự (VD `payment.md`, `fee-rule.md` ở `sasuco-jpay`) → **không tự quyết** dạng thư mục hay file phẳng, dùng "XIN XÁC NHẬN GIẢI PHÁP" hỏi user trước.
3. Thêm 1 dòng vào đúng bảng trong `<business-rules-dir>/README.md` (bảng liệt kê luồng dạng thư mục, hoặc bảng "Danh sách Business Rules" nếu dùng file phẳng) — trỏ link tới file/thư mục vừa tạo, tóm tắt 1 câu.
4. Append 1 dòng vào `<business-rules-dir>/changelog.md` theo đúng format đã khai báo ở đầu file đó (`YYYY-MM-DD - Mô tả thay đổi`), dùng ngày hiện tại + mô tả ngắn gọn nghiệp vụ mới.
5. Xóa file nháp `<business-rules-dir>/.NeedApproval/<ten-luong>.new.md` — đã hoàn tất, không để tồn đọng bản trùng chờ duyệt mãi.
6. Báo cáo cho user: đường dẫn file chính thức vừa tạo, đã cập nhật `README.md` + `changelog.md` dòng nào.

## Trường hợp NGHIỆP VỤ THAY ĐỔI — duyệt file `<ten-luong>.modified.md`

1. Xác định file chính thức tương ứng đang có (`<business-rules-dir>/<ten-luong>/<ten-luong>.rule.md`, hoặc file phẳng cùng tên nếu luồng đó dùng dạng file phẳng).
   - Không tìm thấy file gốc → thực chất đây là nghiệp vụ **MỚI** bị đặt nhầm hậu tố `.modified.md` — báo cho user, rồi xử lý theo nhánh "NGHIỆP VỤ MỚI" ở trên.
2. **Trước khi ghi đè**: tự tóm tắt phần khác biệt cụ thể giữa bản cũ và bản `.modified.md` (đoạn/field/bước nào đổi) — dùng cho changelog ở bước 4, vì sau khi ghi đè bản cũ không còn giữ lại trong file chính thức.
3. Ghi đè toàn bộ nội dung `<ten-luong>.rule.md` bằng nội dung đã duyệt trong `.modified.md` (thay thế trọn vẹn, không merge tay 2 bản).
   - ⚠️ Nếu thư mục luồng đang có cặp `<ten-luong>.rule.md` (mới) + `<ten-luong>.rule.old.md` theo đúng quy ước dual-run mô tả ở `business-rules/README.md` (riêng cho việc so sánh Jpay-Old vs Jpay mới) → **chỉ ghi đè `<ten-luong>.rule.md`**, tuyệt đối không đụng `.rule.old.md` — file đó là ảnh chụp hệ thống cũ, không phải bản lưu lịch sử thay đổi tài liệu.
   - **Không tự tạo `.rule.old.md` mới** cho các thay đổi nghiệp vụ thông thường (không phải chuyển đổi cũ→mới) — quy ước `.rule.old.md` chỉ dành riêng cho dual-run migration, không phải cơ chế versioning tài liệu chung. Lịch sử thay đổi nằm ở `changelog.md`, không nhân bản file gốc.
4. Append 1 dòng vào `changelog.md`: `YYYY-MM-DD - <ten-luong>: <tóm tắt khác biệt đã chuẩn bị ở bước 2>`.
5. Rà lại dòng mô tả luồng này trong `README.md` (cột tóm tắt/khác biệt) — cập nhật nếu nội dung mới làm sai lệch mô tả đang có.
6. Xóa file nháp `<business-rules-dir>/.NeedApproval/<ten-luong>.modified.md`.
7. Báo cáo cho user: đã ghi đè file nào, đã sửa gì ở `README.md`/`changelog.md`.

## Lưu ý chung cho cả 2 trường hợp

- **Không** chạy `check-skill-auto-collect-bussines-rules.mjs` lên file chính thức sau khi merge — script đó chỉ nhận diện tên `*.new.md`/`*.modified.md` (sẽ báo sai `BR-00` vì đã đổi tên thành `*.rule.md`, đây là báo sai do ngoài phạm vi script, không phải lỗi cần sửa). Script chỉ dùng cho bản nháp còn nằm trong `.NeedApproval/` (xem `01-cau-truc-file-nghiep-vu.rule.md`).
- Đây là hành động **ghi đè tài liệu đang là nguồn chân lý cho agent khác** — chỉ thực hiện sau khi có xác nhận duyệt tường minh (mục Trigger), không tự động hoá nối tiếp ngay sau bước tạo nháp dù cùng 1 phiên.
- Sau khi gộp xong, mọi `sasuco-{project}/` đều là git repo riêng → gợi ý user dùng skill `commit-local-push-server` hoặc hỏi có commit ngay không; **không** tự `git add`/`git commit` thay user trừ khi được yêu cầu rõ.
