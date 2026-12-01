# Scripts — skill create-optimize-skill-rule

| Script | Mục đích | Cách dùng |
|--------|---------|-----------|
| `scaffold-skill.mjs` | Sinh khung thư mục skill mới (`SKILL.md` + `rules/00-nguyen-tac.rule.md` + tùy chọn `scripts/`) đúng chuẩn | `node scaffold-skill.mjs --name <ten-skill> [--with-scripts] [--force]` |
| `check-skill-structure.mjs` | Kiểm tra 1 hoặc nhiều skill có tuân thủ cấu trúc chuẩn (frontmatter, tên file rule, format script) hay không | `node check-skill-structure.mjs --skill <ten-skill>` \| `--dir <path>` \| `--all` |

## Ví dụ output `check-skill-structure.mjs`

```
[ERROR] my-skill — STRUCT-02: frontmatter name="my_skill" không khớp tên thư mục "my-skill"
[WARN] my-skill — STRUCT-03: description thiếu cụm "Dùng khi: ..." liệt kê trigger keyword
[WARN] my-skill — STRUCT-06: scripts/ thiếu README.md mô tả cách dùng các script

──────────────────────────────────────────
📊 Tổng kết: 1 skill đã kiểm tra
   ❌ ERROR: 1  |  ⚠️ WARN: 2  |  Quy tắc vi phạm: 3
──────────────────────────────────────────
```

## Bảng mã quy tắc (RULE_CODE)

| Mã | Mô tả ngắn | Chi tiết |
|----|-----------|----------|
| `STRUCT-00` | Thiếu `SKILL.md` / không tìm thấy thư mục skill | `rules/00-cau-truc-chuan.rule.md` |
| `STRUCT-01` | `SKILL.md` thiếu frontmatter `--- name/description ---` | `rules/00-cau-truc-chuan.rule.md` |
| `STRUCT-02` | `name` không khớp tên thư mục | `rules/00-cau-truc-chuan.rule.md` #1 |
| `STRUCT-03` | `description` thiếu `Dùng khi: ...` | `rules/00-cau-truc-chuan.rule.md` #5 |
| `STRUCT-04` | `SKILL.md` > 90 dòng nhưng chưa có `rules/` | `rules/01-skill-md-toi-gian.rule.md` |
| `STRUCT-05` | Tên file trong `rules/` không đúng pattern `NN-slug.rule.md` | `rules/00-cau-truc-chuan.rule.md` #3 |
| `STRUCT-06` | `scripts/` thiếu `README.md` | `rules/04-toi-uu-token-bo-sung.rule.md` #4 |
| `STRUCT-07` | Script thiếu shebang `#!/usr/bin/env node` | `rules/03-viet-check-script.rule.md` |
| `STRUCT-08` | Script không xử lý `--help` | `rules/03-viet-check-script.rule.md` |
| `STRUCT-09` | Script có vẻ không set exit code khác 0 khi lỗi (cảnh báo, có thể false positive — kiểm tra lại thủ công) | `rules/03-viet-check-script.rule.md` |
| `STRUCT-10` | Script `check-*` không đặt tên theo mẫu `check-skill-{ten-skill}.mjs` | `rules/00-cau-truc-chuan.rule.md` #4 |
