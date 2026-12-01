---
name: create-backend-api
description: "Tạo Controller/Service/DTOs/Validator/Repository/Document/Enum theo chuẩn Sasuco, gồm cả chuẩn hóa response trả về FE. Dùng khi: tạo controller, thêm endpoint, tạo service, viết backend api, kiểm tra validation, chuẩn hóa response, review code controller, sửa lỗi HTTP status code sai, kiểm tra BadRequest, OkResult, ErrorCode."
---

# Tạo Controller / Service / DTOs / Validator / Repository / Document / Enum

> Bản rút gọn tham chiếu — chi tiết nằm trong `.claude/skills/create-backend-api/rules/*.rule.md`, chỉ nạp file đúng lớp đang cần khai báo.

## 📂 Nạp file rule theo nhu cầu

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [`rules/00-controller.rule.md`](rules/00-controller.rule.md) | Khai báo Controller: kế thừa, attribute, DI, return type, độ dài method | Tạo/sửa Controller |
| [`rules/01-service.rule.md`](rules/01-service.rule.md) | Khai báo Service: kế thừa, naming, try-catch, data access 2 đường dẫn, DI | Tạo/sửa Service |
| [`rules/02-dtos-validator.rule.md`](rules/02-dtos-validator.rule.md) | Khai báo DTOs (Request/Query/Response) + Validator (FluentValidation) | Tạo/sửa DTO/Validator |
| [`rules/03-response-format-cho-fe.rule.md`](rules/03-response-format-cho-fe.rule.md) | Chuẩn hóa response trả về FE: validation error, business error, ErrorCode→HTTP status, anti-patterns (gộp từ skill `validation-response` cũ) | Quyết định Controller/Service trả gì cho FE |
| [`rules/04-repository.rule.md`](rules/04-repository.rule.md) | Khai báo Repository trong bối cảnh API (chi tiết đầy đủ ở skill `mongodb`) | Service cần Repository mới |
| [`rules/05-document.rule.md`](rules/05-document.rule.md) | Khai báo Document trong bối cảnh API (chi tiết đầy đủ ở skill `mongodb`) | Cần Document mới hoặc dùng Document làm Response |
| [`rules/06-enum.rule.md`](rules/06-enum.rule.md) | Khai báo Enum trong bối cảnh API (chi tiết đầy đủ ở skill `enum-definition`) | DTO/Document cần Enum |
| [`rules/07-cross-service-integration.rule.md`](rules/07-cross-service-integration.rule.md) | IntegrationService (gọi đi) / InternalService+InternalController (phục vụ) / quy tắc gọi chéo | Service cần dữ liệu từ project khác |

## ✅ Bước đầu tiên khi nhận lệnh

1. Xác định project + zone (`invoice/v1`, `admin/v1`, `ketoan/v1`...)
2. Kiểm tra `Share` có sẵn Constants/Helpers/DTOs chưa → tái sử dụng
3. **Hỏi xác nhận** trước khi tạo file mới
4. Xác định nguồn dữ liệu endpoint cần: local (Document/Repository, rule 04/05) hay cross-service (IntegrationService, rule 07)
5. Endpoint có file đính kèm → đọc [`cdn-file-upload`](../cdn-file-upload/SKILL.md), thêm `AttachmentFileIds` vào DTO
6. Tạo/sửa từng lớp theo đúng rule tương ứng ở bảng trên; response trả về FE luôn theo rule 03

## Công cụ / Script liên quan

| Khi cần | Dùng |
|---------|------|
| Kiểm tra tuân thủ Controller/Service/DTO/Validator | `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --dir <path>` (bắt buộc chạy, 0 ERROR trước khi báo hoàn thành) |
| Kiểm tra tuân thủ Repository/Document | `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --dir <path>` (thuộc skill `mongodb`) |
