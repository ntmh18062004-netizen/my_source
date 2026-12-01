# Rule 00 - Tổng quan Toàn trình nâng cấp nc_

> Bộ rule: `.claude/skills/ppt-nc-toan-trinh/rules/*.rule.md`
> File chính (bản rút gọn tham chiếu): `.claude/skills/ppt-nc-toan-trinh/SKILL.md`

## Mục đích

Thực hiện **trọn vòng đời** một tính năng nâng cấp (`nc_*.md`):

1. **Phase 1** - Lập tài liệu kế hoạch `nc_*.md` + review bằng checklist
2. **Phase 2** - Code theo tài liệu + build
3. **Phase 3** - Review sau code + hoàn thiện (submit doc, inbox FE, commit, ghi lịch sử nâng cấp)

## Cách nạp bộ rule (bắt buộc)

| File rule | Nội dung | Nạp khi nào |
|-----------|----------|-------------|
| `00-tong-quan.rule.md` | Tổng quan + cách nạp (file này) | Luôn - đầu phiên |
| `01-state-machine.rule.md` | State machine 3 phase + luật GATE | Luôn - đầu phiên |
| `02-checklist-tien-trinh.rule.md` | Checklist 1->21 + đồng bộ todo list | Luôn - đầu phiên |
| `03-phase1-tao-tai-lieu.rule.md` | Toàn bộ Phase 1 -> GATE 1 | Khi bắt đầu Phase 1 |
| `04-phase2-code.rule.md` | Toàn bộ Phase 2 -> GATE 2 | Khi bắt đầu Phase 2 |
| `05-phase3-review-hoan-thien.rule.md` | Toàn bộ Phase 3 -> GATE cuối | Khi bắt đầu Phase 3 |
| `06-tham-chieu.rule.md` | Skills / scripts / quy tắc tham chiếu | Khi cần tra cứu |

## Luật nạp (chống phình context)

> **QUY TẮC VÀNG:** Trong cùng 1 phiên, mỗi file rule / skill / prompt chỉ được nạp (đọc) **1 lần duy nhất**.
> Nạp xong -> gọi bằng tên, KHÔNG đọc lại (tuân thủ `.claude/quy-tac-vang-su-dung-prompt.md` - gắn 1 lần, giữ prefix cache ~100%).

- **Đầu phiên (lượt 1):** nạp `00` + `01` + `02` (luôn cần).
- **Mỗi gate:** nạp đúng 1 file phase tương ứng (`03` / `04` / `05`) - KHÔNG nạp trước phase chưa tới.
- **Tra cứu:** `06` chỉ nạp khi cần danh sách skill/script.

## Input người dùng

- Mô tả yêu cầu nâng cấp: do user cung cấp ở lượt đầu (file chính dùng placeholder `upgradeDescription`)
- (Tùy chọn) Tài liệu nc_ đã có: do user cung cấp (file chính dùng placeholder `ncDocPath`; bỏ trống = tạo mới)

> **Không cần nhập thêm** - agent tự xác định project, tự đặt slug file và thư mục lưu.

## Luật GATE (bắt buộc)

> Chi tiết: xem `01-state-machine.rule.md` (Quy trình GATE). Tóm tắt:

- Chỉ thực thi **1 phase tại 1 thời điểm**.
- Hết 1 gate -> **báo cáo kết quả, DỪNG, chờ user gõ "OK"**.
- Khi báo cáo phải **viết rõ gate tiếp theo là gì**.
- KHÔNG tự ý sang phase kế tiếp khi chưa có "OK" từ user.
