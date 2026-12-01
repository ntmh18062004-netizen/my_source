# Rule 05 - Checklist tự đánh giá trước khi kết thúc tạo/sửa skill

Trước khi báo cáo hoàn thành việc tạo mới hoặc sửa 1 skill, tự kiểm tra đủ các mục sau (đánh dấu `[x]` hoặc `[x] N/A` kèm lý do):

| # | Mục kiểm tra |
|---|-------------|
| 1 | `name` trong frontmatter khớp chính xác tên thư mục |
| 2 | `description` có cụm `Dùng khi: ...` với trigger keyword cụ thể, không trùng lấn skill khác đã tra ở `.claude/skills/README.md` |
| 3 | `SKILL.md` ≤ ~80 dòng, không chứa nội dung chi tiết nghiệp vụ (đã chuyển vào `rules/`) |
| 4 | Nếu có `rules/`: mỗi file đặt tên `NN-slug.rule.md`, có bảng điều hướng đầy đủ trong `SKILL.md` ghi rõ "Nạp khi" |
| 5 | Nếu skill quy định quy tắc trên code: có `scripts/check-skill-{ten-skill}.mjs` theo đúng format output ở `03-viet-check-script.rule.md`, đã test cả 2 trường hợp (có lỗi / không lỗi); `SKILL.md` đã nêu rõ lệnh gọi + khi nào bắt buộc chạy |
| 5b | Nếu có ≥ 2 vấn đề/nhóm kiểm tra khác nhau: logic đã tách vào `scripts/libs/NNN-{ten-van-de}.mjs` (mỗi file 1 hàm `check(filePath, code)`), script chính chỉ orchestrate — không dồn hết logic vào 1 file `check-skill-*.mjs` |
| 6 | Nếu không có `scripts/`: đã ghi rõ lý do trong `SKILL.md` (thuộc loại quy trình vận hành, hoặc quy tắc không thể check bằng pattern) |
| 7 | Nếu skill có ≥ 4 bước hoặc ≥ 2 GATE: đã gắn gợi ý `/compact` tại các điểm cắt hợp lý |
| 8 | Nếu skill xử lý tuần tự nhiều bước: đã khai báo rõ "1 agent duy nhất trong phiên chính, không gọi subagent" (trừ khi bản chất skill là điều phối đa agent do user yêu cầu rõ) |
| 9 | Không copy nội dung đã có ở skill khác — chỉ trỏ liên kết |
| 10 | Đã chạy thử `node .claude/skills/{ten-skill}/scripts/check-skill-{ten-skill}.mjs --help` (nếu có) để xác nhận không lỗi cú pháp |
| 11 | (Nếu sửa skill có sẵn) Đã kiểm tra `.claude/skills/README.md` có cần cập nhật mô tả/trigger cho skill này không |

> Bước không áp dụng → ghi `[x] N/A` kèm lý do ngắn gọn, không bỏ qua im lặng.
