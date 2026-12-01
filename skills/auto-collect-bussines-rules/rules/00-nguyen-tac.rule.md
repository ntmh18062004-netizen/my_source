# Rule 00 - Nguyên tắc & quy trình phát hiện nghiệp vụ cần ghi nhận

## Khi nào kích hoạt (trigger)

Trong lúc đang xử lý 1 task bất kỳ (không riêng skill này), agent **không rõ hướng làm** một luồng nghiệp vụ (thiếu quy tắc đã ghi nhận, hoặc quy tắc có sẵn có vẻ không còn đúng thực tế) → phải hỏi user (đúng nguyên tắc `CLAUDE.md` gốc). **Ngay sau khi user trả lời**, agent áp dụng skill này để đánh giá:

- Câu trả lời có mô tả 1 luồng nghiệp vụ **hoàn toàn mới** (chưa có trong tài liệu đã duyệt) → nghiệp vụ **MỚI**.
- Câu trả lời **đính chính/thay đổi** một luồng đã ghi nhận trước đó (khác hành vi, khác điều kiện, khác bảng/field so với tài liệu hiện có) → nghiệp vụ **THAY ĐỔI**.
- Câu trả lời chỉ làm rõ chi tiết kỹ thuật không ảnh hưởng hành vi nghiệp vụ (VD: tên biến, format log) → **không áp dụng** skill này, tiếp tục task bình thường.

> Cũng áp dụng khi user chủ động yêu cầu rõ ràng: "ghi nhận nghiệp vụ này", "cập nhật business rule", "bổ sung tài liệu nghiệp vụ", "rà soát nghiệp vụ thay đổi".

## Bước 1 — Xác định project bị tác động

Xác định `sasuco-{project}` đang làm việc (theo đường dẫn file/service đang sửa, hoặc theo câu hỏi vừa trao đổi thuộc service nào). 1 workspace có thể chứa nhiều BE project con (VD `sasuco-jpay` có `JpayApi`/`JpayGate`/`JpayBg`) — vẫn tính chung là 1 "project" ở cấp `sasuco-{project}/` vì dùng chung 1 thư mục tài liệu nghiệp vụ.

## Bước 2 — Xác định thư mục tài liệu nghiệp vụ của project

Ưu tiên theo thứ tự:

1. `sasuco-{project}/.{project}-codebase/business-rules/` (VD `sasuco-jpay/.jpay-codebase/business-rules/`) — dùng nếu thư mục `.{project}-codebase/` tồn tại.
2. Nếu không có `.{project}-codebase/` → dùng `sasuco-{project}/.github/business-rules/` (chuẩn chung ở `CLAUDE.md` gốc).
3. Không tồn tại cả 2 → **dừng, dùng cụm từ "XIN XÁC NHẬN GIẢI PHÁP"** (không tự tạo cấu trúc thư mục tài liệu mới).

Gọi thư mục xác định được ở bước này là `<business-rules-dir>` cho các bước sau.

## Bước 3 — Đọc tài liệu đã có trước khi viết gì mới

1. Đọc `<business-rules-dir>/README.md` — danh sách rule/luồng nghiệp vụ **đã được duyệt chính thức**, tránh ghi trùng nội dung đã có.
2. Đọc `<business-rules-dir>/changelog.md` — các thay đổi đã ghi nhận trước đó, giúp hiểu bối cảnh (VD luồng đã đổi bao nhiêu lần, lý do đổi trước đó).
3. Nếu luồng đang xét đã có file `<ten-luong>.rule.md` (hoặc tương đương) trong `<business-rules-dir>/` → đối chiếu nội dung câu trả lời của user với file đó để xác định chính xác đây là **THAY ĐỔI** (khác 1 phần) hay đã trùng khớp hoàn toàn (không cần tạo file mới).

> Không dùng MCP `codebase-memory-mcp` cho bước đọc tài liệu Markdown này — đây là đọc file cấu hình/tài liệu, dùng `read_file` trực tiếp theo đúng ngoại lệ ở bảng MCP trong `CLAUDE.md` gốc.

## Bước 4 — Đặt tên luồng nghiệp vụ

Đặt tên file dạng kebab-case tiếng Việt không dấu, mô tả ngắn gọn hành động nghiệp vụ (nhất quán với tên thư mục luồng đã có trong `<business-rules-dir>/`, VD `tao-don-qr-mb`, `hoan-tien-giao-dich`). Nếu luồng đã có tên chính thức (đã có thư mục/file cùng tên) → dùng lại đúng tên đó cho trường hợp THAY ĐỔI.

## Bước 5 — Tạo file vào `.NeedApproval/`

Tạo file tại `<business-rules-dir>/.NeedApproval/<ten-luong-nghiep-vu>.new.md` (nghiệp vụ mới) hoặc `.modified.md` (nghiệp vụ thay đổi) — đúng cấu trúc 5 mục bắt buộc ở `01-cau-truc-file-nghiep-vu.rule.md`.

- **Không** tự ghi đè/sửa file `.rule.md` chính thức đang có trong `<business-rules-dir>/`, không tự sửa `README.md`/`changelog.md` — các file này chỉ được cập nhật sau khi **user duyệt thủ công** nội dung trong `.NeedApproval/` (đúng nguyên tắc "không xóa/sửa code hoặc tài liệu đang chạy khi chưa được xác nhận" ở `CLAUDE.md` gốc).
- Nếu đã tồn tại sẵn 1 file cùng tên trong `.NeedApproval/` (từ 1 lượt hỏi-đáp trước, chưa được duyệt) → đọc file cũ trước, **bổ sung/cập nhật** thay vì tạo file trùng lặp gây khó duyệt.

## Bước 6 — Kiểm tra & báo cáo

1. Chạy `node .claude/skills/auto-collect-bussines-rules/scripts/check-skill-auto-collect-bussines-rules.mjs --file <path/tới/file-vừa-tạo>` — sửa hết `ERROR` trước khi báo cáo.
2. Báo ngắn gọn cho user: đã tạo file nào, thuộc luồng MỚI hay THAY ĐỔI, và rằng file đang **chờ duyệt** tại `.NeedApproval/` — không tự coi là hoàn tất tài liệu hóa chính thức.

> Việc gộp file đã duyệt trong `.NeedApproval/` vào tài liệu chính thức (`README.md`, `changelog.md`, file `.rule.md`) là thao tác riêng do user quyết định — khi user duyệt tường minh, xem tiếp `02-duyet-va-gop-vao-tai-lieu-chinh-thuc.rule.md` để làm đúng chuẩn.
