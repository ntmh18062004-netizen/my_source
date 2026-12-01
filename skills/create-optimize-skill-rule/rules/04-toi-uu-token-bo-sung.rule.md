# Rule 04 - Các tối ưu token bổ sung (kinh nghiệm hệ thống)

> Áp dụng thêm ngoài cấu trúc `rules/` + `scripts/` — rút ra từ việc tối ưu thực tế các skill lớn trong platform (`ppt-nc-toan-trinh`, `verify-import-data`, `verify-posting-data`, `validate-posting`, `orchestrate-agents`).

## 1. Điểm cắt ngữ cảnh `/compact` cho skill nhiều bước/GATE

Nếu skill có pipeline ≥ 4 bước hoặc ≥ 2 GATE (điểm dừng chờ user xác nhận): mỗi khi 1 đơn vị công việc hoàn chỉnh chốt xong (VD: 1 batch import xong, 1 voucher khớp 100%, user duyệt xong 1 giải pháp trước khi implement) → thêm 1 dòng trong file rule tương ứng:

```markdown
> ⚠️ **Điểm cắt ngữ cảnh**: {lý do vì sao an toàn — thường vì kết quả đã chốt vào file/DB/session bên ngoài context}. Gợi ý user `/compact` trước khi {bước tiếp theo}.
```

Agent chỉ **gợi ý**, không tự chạy `/compact` thay user (đây là lệnh cấp phiên do user chủ động gõ).

## 2. Nguyên tắc "1 agent/phiên" cho skill quy trình dài

Skill xử lý tuần tự nhiều bước (review, so sánh, phân tích) **không gọi Agent tool/subagent riêng** để làm 1 phần việc — lý do: mỗi subagent là 1 request tách biệt, vỡ prefix cache của phiên chính (~16%) và subagent không có đủ ngữ cảnh đã tích lũy (tài liệu, kết quả bước trước). Khai báo rõ trong `SKILL.md` bằng đúng câu mẫu ở khung `SKILL.md` chuẩn (`01-skill-md-toi-gian.rule.md`).

Ngoại lệ: chỉ dùng Agent tool khi user **yêu cầu rõ ràng** dùng nhiều agent/điều phối (xem skill `orchestrate-agents` — đã giới hạn tối đa 1 agent con tại 1 thời điểm, không song song).

## 3. Tránh trùng lặp nội dung giữa skill mới và skill/quy tắc có sẵn

Trước khi viết `rules/*.rule.md`, kiểm tra `.claude/skills/README.md` xem quy tắc đã có ở skill khác chưa (VD quy tắc response/validation chung đã có ở `create-backend-api/rules/03-response-format-cho-fe.rule.md`, quy tắc error code đã có ở `error-code-management`, giới hạn MCP tool call đã có ở `xac-dinh-codebase`). Nếu có → **trỏ liên kết**, không copy nội dung — tránh 2 nơi có thể lệch nhau theo thời gian (1 nơi update, nơi kia quên).

## 4. `scripts/README.md` — mục lục ngắn, không phải tài liệu dài

`scripts/README.md` chỉ cần: mục đích mỗi script (1 dòng), cú pháp gọi, 1 ví dụ output mẫu (không quá 10 dòng), bảng `RULE_CODE` ↔ mô tả (1 dòng/rule). Không lặp lại toàn bộ logic đã có trong `rules/*.rule.md`.

## 5. Kiểm soát output khi script chạy trên toàn bộ project lớn

Nếu `--all --dir <root>` có thể quét hàng trăm file: thêm cờ `--summary-only` (tùy chọn) chỉ in bảng tổng kết + top N rule vi phạm nhiều nhất, không in từng dòng — dùng khi agent chỉ cần biết "còn nhiều lỗi không, tập trung sửa nhóm nào trước" mà chưa cần sửa ngay.

> Quy tắc "khi nào không cần tạo `scripts/`" đã nằm ở `00-cau-truc-chuan.rule.md` (bảng + nguyên tắc quyết định) — không lặp lại ở đây.
