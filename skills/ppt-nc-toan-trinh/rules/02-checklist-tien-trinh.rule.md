# Rule 02 - Checklist tiến trình toàn cục (1->21) & Đồng bộ Todo List

## Checklist tiến trình

| # | Phase | Bước | Trạng thái |
|---|-------|------|------------|
| 1 | P1 | Pre-flight: kiểm tra 3 yếu tố đầu vào | ⬜ |
| 2 | P1 | Xác định project & đọc governance (chỉ phần chưa auto-load) | ⬜ |
| 3 | P1 | Khảo sát codebase thực tế | ⬜ |
| 4 | P1 | Tạo tài liệu nc_ (đúng cấu trúc + encoding) | ⬜ |
| 5 | P1 | Review tài liệu bằng 5 checklist | ⬜ |
| 6 | P1 | Rà soát tác động ADR & Business Rules | ⬜ |
| 7 | P1 | Báo cáo Phase 1 -> 🔴 GATE 1 | ⬜ |
| 8 | P2 | Code từng bước theo Section 4 (đúng skill) | ⬜ |
| 9 | P2 | Kiểm tra file đủ theo Section 4 | ⬜ |
| 10 | P2 | Xác minh vi phạm script (Bước 2.0) | ⬜ |
| 11 | P2 | Kiểm tra hiệu năng + DI (Bước 2.5) | ⬜ |
| 12 | P2 | Build project - không compile error | ⬜ |
| 13 | P2 | Báo cáo Phase 2 -> 🔴 GATE 2 | ⬜ |
| 14 | P3 | Kiểm tra checklist Section 5 (nhóm Code & Build) | ⬜ |
| 15 | P3 | Submit API doc (nếu có endpoint thay đổi) | ⬜ |
| 16 | P3 | Inbox FE (bắt buộc nếu response schema thay đổi - đã xác minh code) | ⬜ |
| 17 | P3 | Commit & push | ⬜ |
| 18 | P3 | Ghi lịch sử nâng cấp (MCP tool `upgrade-history-save`) | ⬜ |
| 19 | P3 | Bug (nếu phát sinh từ Bug) | ⬜ |
| 20 | P3 | Inbox Task (nếu phát sinh từ Inbox) | ⬜ |
| 21 | P3 | GATE cuối: tự audit checklist #1->#21 | ⬜ |

> **🚨 KẾT THÚC PHIÊN:** Nếu còn ⬜ -> phiên **CHƯA HOÀN THÀNH**. Agent phải tiếp tục hoặc giải thích lý do.
> Bước không áp dụng -> ghi `[x] N/A` kèm lý do ngắn gọn.

## Đồng bộ Todo List (chống quên khi compact)

> **Bắt buộc:** Đầu mỗi phase, đồng bộ checklist tiến trình ở trên vào tool `TodoWrite` (tool todo của Claude Code -- bản gốc Copilot dùng `manage_todo_list`).
> Todo list tồn tại xuyên turn và hiển thị trên UI. Nếu context bị compact/truncate giữa phiên, todo vẫn còn -> agent **KHÔNG được quên việc**.
> Quy tắc: 1 mục checklist = 1 todo. Hoàn thành mục nào -> đánh dấu `[x]` cả checklist lẫn todo.
