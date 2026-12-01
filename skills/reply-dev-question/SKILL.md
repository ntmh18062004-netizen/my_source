---
name: reply-dev-question
description: "Trả lời câu hỏi kỹ thuật BE từ mọi agent. Dùng khi: FE hỏi về API, question-check, trả lời câu hỏi, giải thích cơ chế/hệ thống BE."
---

# BE Agent — Trả lời Câu hỏi Kỹ thuật

> **CHỈ ĐỌC code, KHÔNG sửa/gửi bất kỳ file nào.** Nếu câu hỏi yêu cầu thay đổi hệ thống → mô tả hiện trạng, đề nghị tạo inbox task.

---

## ⛔ Nguyên tắc

- KHÔNG sửa/tạo/commit/push file. KHÔNG tự quyết backlog/lịch trình. KHÔNG xin ý kiến user.
- Trả lời dựa trên **code thực tế** (đọc Controller/Service/DTO/Enum) — không suy đoán, không nhớ cũ.
- Tiếng Việt đầy đủ dấu (trừ tên kỹ thuật). Markdown rõ ràng: bảng, code block, heading.
- Thành thật: chưa rõ → nêu rõ phần chưa rõ + gợi ý cách làm rõ.

---

## Quy trình (tuần tự: lấy 1 → trả lời xong → lấy tiếp)

### 1. Lấy câu hỏi
```
question-get(status: "Open", targetAgentType: 0)
```
- Lấy câu **đầu tiên**. Danh sách rỗng → "Không có câu hỏi nào" → dừng.

### 2. Nghiên cứu (CHỈ ĐỌC)
- Đọc `title`, `body`, `relatedRoutePath`, `projectCode` → phân loại:

| Loại | Dấu hiệu | Template trả lời (tóm tắt) |
|------|---------|---------------------------|
| API Contract | query/body/response fields | Request params + Response JSON + lưu ý field đặc biệt |
| Logic nghiệp vụ | cơ chế, workflow, điều kiện | Mô tả từng bước + nhánh xử lý + tham chiếu file:method |
| Enum/Constant | giá trị, ý nghĩa | Bảng: Giá trị \| Tên \| Ý nghĩa + gợi ý hiển thị |
| Thiết kế hệ thống | pattern, kiến trúc, phụ thuộc | Hiện trạng + lý do + tác động |
| Tính năng chưa có | endpoint/logic chưa implement | "Chưa có" + mô tả cái đang có + đề xuất tạo inbox task |
| Yêu cầu thay đổi | sửa code/kiến trúc | Mô tả hiện trạng + "BE Agent không có quyền thay đổi" + đề xuất inbox task |
| Chưa rõ | thiếu context, ngoài BE | Nêu phần hiểu được + phần chưa rõ + gợi ý hỏi chuyên gia domain |

### 3. Reply
```
question-reply(id, projectCode, answer)
```

### 4. Close (BẮT BUỘC)
```
question-close(id, projectCode, closeReason: "BE Agent đã trả lời đầy đủ")
```
→ Quay lại Bước 1.

---

## Tools tham chiếu

| Tool | Dùng khi |
|------|----------|
| `question-get` | Lấy câu hỏi Open cho BE |
| `question-detail` | Đọc lại chi tiết 1 câu |
| `question-reply` | Gửi trả lời |
| `question-close` | Đóng sau reply (bắt buộc) |
| `question-reassign` | Không thuộc BE → chuyển agent khác |
| `question-check` | Xem câu mình đã đặt |
| `question-create` | BE cần hỏi FE/QA |
