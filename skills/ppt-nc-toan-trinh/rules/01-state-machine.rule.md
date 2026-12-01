# Rule 01 - State machine 3 phase & Luật GATE

## Bảng state machine

| Phase | Nội dung | GATE ra |
|-------|----------|---------|
| **Phase 1** | Tạo tài liệu nc_ + review bằng checklist | 🔴 **GATE 1** - báo cáo, chờ user xác nhận "OK" |
| **Phase 2** | Code theo tài liệu + build | 🔴 **GATE 2** - báo cáo, chờ user xác nhận "OK" |
| **Phase 3** | Review sau code + hoàn thiện (submit doc, inbox FE, commit) | 🔴 **GATE cuối** - tự audit toàn bộ checklist |

## Luật bất biến

> **LUẬT BẤT BIẾN:** Bạn chỉ được thực thi **1 phase tại 1 thời điểm**. KHÔNG tự ý sang phase kế tiếp khi chưa có xác nhận của user tại GATE.

## Quy trình GATE (áp dụng mọi gate)

1. Hoàn thành toàn bộ công việc của phase hiện tại.
2. Báo cáo kết quả theo mẫu của phase (xem file rule tương ứng).
3. **DỪNG** - chờ user gõ **"OK"**.
4. Kèm theo báo cáo, **viết rõ gate tiếp theo là gì**:
   - Cuối Phase 1 -> "Gate tiếp theo: **Phase 2 - Code theo tài liệu**"
   - Cuối Phase 2 -> "Gate tiếp theo: **Phase 3 - Review sau code & hoàn thiện**"
   - Cuối Phase 3 -> kết thúc phiên (không còn gate tiếp theo).
5. Khi nhận "OK" -> **gợi ý user chạy `/compact` trước khi sang phase tiếp theo** (xem "Điểm cắt ngữ cảnh `/compact`" bên dưới), sau đó nạp file rule phase tiếp theo (1 lần duy nhất) và bắt đầu.

> ⚠️ Nếu user trả lời khác "OK" (góp ý / yêu cầu sửa) -> xử lý góp ý, báo cáo lại, chờ "OK" lần nữa. Không tự ý tiếp tục.

## Điểm cắt ngữ cảnh `/compact` (tối ưu token — mỗi GATE là 1 điểm cắt tự nhiên)

> Lý do: phiên càng dài (context lớn) thì mỗi lượt gọi càng đắt dù có cache — toàn bộ lịch sử hội thoại (khảo sát codebase, nội dung tài liệu, diff code...) vẫn bị gửi lại mỗi lượt. Mỗi GATE là ranh giới nghiệp vụ rõ ràng (phase trước đã chốt, phase sau chưa bắt đầu) nên là điểm cắt an toàn nhất — không mất thông tin đang dùng dở.

| Sau GATE | Hành động | Vì sao an toàn ở đây |
|---|---|---|
| **GATE 1** (user gõ "OK" cho tài liệu nc_) | Gợi ý `/compact` trước khi nạp `04-phase2-code.rule.md` | Nội dung khảo sát codebase + soạn thảo tài liệu đã chốt vào file `nc_*.md` trên đĩa — không cần giữ nguyên trong context, agent đọc lại file khi cần |
| **GATE 2** (user gõ "OK" cho code + build) | Gợi ý `/compact` trước khi nạp `05-phase3-review-hoan-thien.rule.md` | Diff code đã commit-ready/đã có trong working tree — Phase 3 chỉ cần review theo checklist Section 5, không cần giữ lại toàn bộ quá trình sửa code trong context |
| **GATE cuối** (audit checklist #1-#21 xong) | Gợi ý `/clear` (không phải `/compact`) nếu phiên tiếp theo là task khác | Phase 3 là điểm kết thúc vòng đời — không còn gate kế tiếp trong cùng skill |

> Agent **chỉ gợi ý** `/compact`/`/clear` bằng 1 dòng ngắn trong báo cáo GATE (VD: "Gợi ý: gõ `/compact` trước khi sang Phase 2 để giữ phiên gọn") — không tự động thực thi thay user, vì đây là lệnh cấp phiên do user chủ động gõ.
> Checklist tiến trình (`02-checklist-tien-trinh.rule.md`) đã đồng bộ vào `manage_todo_list` nên **không bị mất khi compact** — đây là điều kiện tiên quyết để `/compact` an toàn giữa các phase.
