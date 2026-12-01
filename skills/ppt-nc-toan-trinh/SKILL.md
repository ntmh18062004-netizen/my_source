---
name: ppt-nc-toan-trinh
description: "Toàn trình nâng cấp nc_ (JdiTaxSolution): Tạo tài liệu -> Code -> Review sau code, đi qua state machine 3 phase với GATE giữa mỗi phase. Dùng khi: thực hiện trọn vòng đời một tính năng nâng cấp (nc_*.md), user yêu cầu 'thực hiện code theo nc_', 'toàn trình nâng cấp', 'từ tài liệu đến code đến review'."
---

# Toàn trình nâng cấp nc_ - Tạo tài liệu -> Code -> Review sau code (JdiTaxSolution)

> Dùng khi cần thực hiện **trọn vòng đời** một tính năng nâng cấp (`nc_*.md`): lập tài liệu kế hoạch, code theo tài liệu, review & hoàn thiện sau code.
> Đây là **bản rút gọn tham chiếu** — chi tiết nằm trong bộ rule: `.claude/skills/ppt-nc-toan-trinh/rules/*.rule.md`.
> **Nạp mỗi file rule chỉ 1 lần duy nhất trong phiên** — nạp xong gọi lại bằng tên, không đọc lại (xem [`quy-tac-vang-su-dung-prompt.md`](../../quy-tac-vang-su-dung-prompt.md) để hiểu vì sao — giữ prefix cache ổn định, tránh phình ngữ cảnh).

---

## 🧭 State machine (tóm tắt)

| Phase | Nội dung | GATE ra |
|-------|----------|---------|
| **Phase 1** | Tạo tài liệu nc_ + review bằng checklist | 🔴 **GATE 1** - báo cáo, chờ "OK" |
| **Phase 2** | Code theo tài liệu + build | 🔴 **GATE 2** - báo cáo, chờ "OK" |
| **Phase 3** | Review sau code + hoàn thiện (submit doc, inbox FE, commit, ghi lịch sử nâng cấp) | 🔴 **GATE cuối** - tự audit |

> **LUẬT BẤT BIẾN:** Chỉ thực thi **1 phase tại 1 thời điểm**. Hết 1 gate -> **báo cáo kết quả, DỪNG, chờ user gõ "OK"** rồi mới sang gate tiếp. Khi báo cáo phải **viết rõ gate tiếp theo là gì** (vd: "Gate tiếp theo: Phase 2 - Code theo tài liệu") và **gợi ý `/compact`** trước khi sang phase kế (xem "Điểm cắt ngữ cảnh" trong `01-state-machine.rule.md`). KHÔNG tự ý sang phase kế tiếp khi chưa có "OK".
>
> **LUẬT 1 AGENT/PHIÊN:** Toàn bộ skill chạy trong **1 agent duy nhất của phiên chính** — không triệu gọi subagent/Agent tool để chạy song song bất kỳ bước nào (kể cả review Phase 1 hay các nhóm kiểm tra Phase 2/3). Lý do: mỗi subagent là 1 request token riêng, vỡ prefix cache của phiên chính (~16%) và không có đủ ngữ cảnh tài liệu/diff đã tích lũy. Nếu 1 việc trong quy trình có vẻ tách được thành nhiều luồng song song, vẫn làm **tuần tự trong phiên chính**, không dùng `orchestrate-agents` hay Agent tool cho skill này.

---

## 📂 Nạp file rule (mỗi file chỉ nạp 1 lần duy nhất/phiên)

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [`rules/00-tong-quan.rule.md`](rules/00-tong-quan.rule.md) | Tổng quan + cách nạp | Luôn - đầu phiên |
| [`rules/01-state-machine.rule.md`](rules/01-state-machine.rule.md) | State machine 3 phase + luật GATE | Luôn - đầu phiên |
| [`rules/02-checklist-tien-trinh.rule.md`](rules/02-checklist-tien-trinh.rule.md) | Checklist 1->21 + đồng bộ todo list | Luôn - đầu phiên |
| [`rules/03-phase1-tao-tai-lieu.rule.md`](rules/03-phase1-tao-tai-lieu.rule.md) | Toàn bộ Phase 1 -> GATE 1 | Khi bắt đầu Phase 1 |
| [`rules/04-phase2-code.rule.md`](rules/04-phase2-code.rule.md) | Toàn bộ Phase 2 -> GATE 2 | Khi bắt đầu Phase 2 |
| [`rules/05-phase3-review-hoan-thien.rule.md`](rules/05-phase3-review-hoan-thien.rule.md) | Toàn bộ Phase 3 -> GATE cuối | Khi bắt đầu Phase 3 |
| [`rules/06-tham-chieu.rule.md`](rules/06-tham-chieu.rule.md) | Skills/scripts tham chiếu | Khi cần tra cứu |

---

## Input

- Mô tả yêu cầu nâng cấp (ngắn gọn nội dung nâng cấp)
- (Tùy chọn) Đường dẫn tài liệu nc_ đã có (ví dụ: `sasuco-invoice/Docs/Nâng-cấp/nc_fix-abc_02072026.md`). Bỏ trống để tạo mới.

> **Không cần nhập thêm** - tự xác định project, tự đặt slug file và thư mục lưu.

---

## ✅ Bước đầu tiên khi nhận lệnh

1. Nạp `00` + `01` + `02` (luôn cần, 1 lần duy nhất).
2. Nếu tạo tài liệu mới -> nạp `03` (Phase 1). Nếu user đã có nc_ và yêu cầu code/review -> nạp `04`/`05` tương ứng.
3. Thực thi theo state machine: mỗi gate xong -> **báo cáo + DỪNG + chờ "OK" + ghi rõ gate tiếp theo**.
4. Đầu mỗi phase: đồng bộ checklist tiến trình vào todo list (xem `rules/02-checklist-tien-trinh.rule.md`).
