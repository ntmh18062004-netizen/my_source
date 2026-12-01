# Rule 06 - Tham chiếu Skills / Scripts / Quy tắc

> Chỉ nạp khi cần tra cứu (danh sách này không cần đọc thường xuyên).

## Skills index

- **Skills index:** [`.claude/skills/README.md`](../../skills/README.md) - index 25 skills với trigger keywords

## Script kiểm tra tuân thủ (dùng ở Phase 2 - mục 2.3 / Phase 3 - mục 3.1)

| Script | Cách chạy |
|--------|-----------|
| `check-skill-create-backend-api.mjs` | `node .claude/skills/create-backend-api/scripts/check-skill-create-backend-api.mjs --controller <path> \| --service <path> \| --dto <path> \| --validator <path> \| --dir <dir>` (đã gộp quy tắc response cho FE) |
| `check-skill-mongodb.mjs` | `node .claude/skills/mongodb/scripts/check-skill-mongodb.mjs --document <path> \| --repository <path> \| --collection-names <path> \| --index-init <path> \| --seeder <path> \| --dir <dir>` |
| `validate-kafka-implementation.mjs` | `node .claude/skills/quy-chuan-dong-bo-kafka/scripts/validate-kafka-implementation.mjs --servicePath <path> --serviceName <name>` (chỉ nếu liên quan Kafka/đồng bộ) |
| `check-kiem-soat-http-request-log.mjs` | `node .claude/skills/skill-kiem-soat-http-request-log/scripts/check-kiem-soat-http-request-log.mjs --servicePath <path> --serviceType admin\|domain` |

## Quy tắc tham chiếu

- **Quy tắc vàng sử dụng prompt:** [`.claude/quy-tac-vang-su-dung-prompt.md`](../../quy-tac-vang-su-dung-prompt.md) - gắn 1 lần, giữ cache, tách lượt theo hướng
- **Kiến trúc nền tảng:** [`.claude/instructions/architecture.instructions.md`](../../instructions/architecture.instructions.md) (đã auto-load trong system prompt)

## Prompt cũ (giữ làm tài liệu tham chiếu từng phase)

- `prompt-tao-tai-lieu-review-nc-code.prompt.md` - tài liệu + review checklist (Phase 1)
- `prompt-review-sau-code.prompt.md` - review sau code (Phase 3)

> ⚠️ Hai prompt cũ đã được gộp vào bộ rule toàn trình này - chỉ đọc khi cần chi tiết lịch sử.
