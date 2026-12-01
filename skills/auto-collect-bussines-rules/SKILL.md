---
name: auto-collect-bussines-rules
description: "Tự động rà soát và ghi nhận nghiệp vụ mới/thay đổi phát sinh trong lúc làm việc (đặc biệt sau khi user trả lời 1 câu hỏi làm rõ hướng làm), tạo file nháp chờ duyệt trong business-rules/.NeedApproval/ để agent làm việc về sau không phải phán đoán lại. Dùng khi: user vừa trả lời 1 câu hỏi làm rõ nghiệp vụ, phát hiện nghiệp vụ mới, phát hiện nghiệp vụ thay đổi so với tài liệu, ghi nhận nghiệp vụ, cập nhật business rule, bổ sung tài liệu nghiệp vụ, rà soát nghiệp vụ thay đổi."
---

# Auto Collect Business Rules

> Sau mỗi lượt hỏi-đáp làm rõ hướng làm nghiệp vụ với user, đánh giá đây là nghiệp vụ MỚI hay THAY ĐỔI, rồi ghi lại thành tài liệu nháp chờ duyệt — tránh agent tương lai phải hỏi lại/phán đoán cùng 1 nghiệp vụ.
> **Bản rút gọn tham chiếu** — chi tiết nằm trong `.claude/skills/auto-collect-bussines-rules/rules/*.rule.md`, chỉ nạp file đúng bước đang cần.
> Chạy **1 agent duy nhất trong phiên chính** — đây là hành động phụ trợ chen giữa task chính, không tách subagent riêng.

## 📂 Nạp file rule theo nhu cầu

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [`rules/00-nguyen-tac.rule.md`](rules/00-nguyen-tac.rule.md) | Trigger, xác định project, xác định thư mục tài liệu, đọc README/changelog, đặt tên luồng, tạo file vào `.NeedApproval/` | Luôn — ngay khi phát hiện trigger |
| [`rules/01-cau-truc-file-nghiep-vu.rule.md`](rules/01-cau-truc-file-nghiep-vu.rule.md) | Khung chuẩn 5 mục của file `.new.md`/`.modified.md`, quy tắc viết mục "Mô tả từng bước" (không code mẫu), quy ước đặt tên | Khi bắt đầu viết nội dung file |
| [`rules/02-duyet-va-gop-vao-tai-lieu-chinh-thuc.rule.md`](rules/02-duyet-va-gop-vao-tai-lieu-chinh-thuc.rule.md) | User duyệt tường minh 1 file nháp → cách tạo file/thư mục chính thức (nghiệp vụ mới) hoặc ghi đè đúng chuẩn (nghiệp vụ thay đổi), cập nhật `README.md`/`changelog.md`, dọn file nháp | Khi user duyệt 1 file trong `.NeedApproval/` |

## ✅ Bước đầu tiên khi nhận lệnh

1. Nạp `00-nguyen-tac.rule.md`, xác định đây có phải trigger hợp lệ không (nghiệp vụ mới/thay đổi, không phải chi tiết kỹ thuật vụn vặt).
2. Xác định `sasuco-{project}` và `<business-rules-dir>` tương ứng (`.{project}-codebase/business-rules/` hoặc `.github/business-rules/`).
3. Đọc `README.md` + `changelog.md` trong `<business-rules-dir>` trước khi viết bất kỳ nội dung nào.
4. Nạp `01-cau-truc-file-nghiep-vu.rule.md`, tạo file `<ten-luong>.new.md` hoặc `.modified.md` trong `<business-rules-dir>/.NeedApproval/`.
5. Chạy script kiểm tra bên dưới, sửa hết `ERROR`, rồi báo ngắn gọn cho user (file đang **chờ duyệt**, không tự gộp vào tài liệu chính thức).
6. **Khi user quay lại duyệt tường minh 1 file** (không phải cùng lúc với bước 5) → nạp `02-duyet-va-gop-vao-tai-lieu-chinh-thuc.rule.md` để gộp đúng chuẩn vào tài liệu chính thức.

## Công cụ / Script liên quan

| Khi cần | Dùng |
|---------|------|
| Kiểm tra 1 file vừa tạo đủ 5 mục bắt buộc + không nhúng code mẫu, đúng tên file — **bắt buộc chạy trước khi báo cáo hoàn thành mỗi file** | `node .claude/skills/auto-collect-bussines-rules/scripts/check-skill-auto-collect-bussines-rules.mjs --file <path/tới/file.new.md>` |
| Quét toàn bộ `.NeedApproval/` của 1 project (VD trước khi user duyệt hàng loạt) | `node .claude/skills/auto-collect-bussines-rules/scripts/check-skill-auto-collect-bussines-rules.mjs --dir <sasuco-{project}/.../business-rules/.NeedApproval>` |
