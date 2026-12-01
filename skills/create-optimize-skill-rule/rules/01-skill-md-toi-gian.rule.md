# Rule 01 - Viết SKILL.md tối giản (progressive disclosure)

## Nguyên tắc

`SKILL.md` **KHÔNG chứa nội dung chi tiết nghiệp vụ** — nó chỉ là bảng điều hướng. Lý do: `SKILL.md` bị nạp trọn vào context ngay khi skill được trigger (dù chỉ cần 1 phần nhỏ), trong khi `rules/*.rule.md` chỉ nạp khi thực sự cần đến bước đó. Skill không tách (VD `verify-import-data` cũ 675 dòng) tốn token nạp lại mỗi lần dùng dù chỉ cần 1 bước.

## Khung SKILL.md chuẩn (≤ 70-80 dòng)

```markdown
---
name: {ten-skill}
description: "{Mô tả 1-2 câu: làm gì}. Dùng khi: {trigger keyword 1}, {trigger keyword 2}, ..."
---

# {Tiêu đề}

> {1-2 câu tóm tắt mục đích}
> **Bản rút gọn tham chiếu** — chi tiết nằm trong `.claude/skills/{ten-skill}/rules/*.rule.md`, chỉ nạp file đúng bước đang cần.
> {Nếu skill có nhiều bước/phase dài} Toàn skill chạy **1 agent duy nhất trong phiên chính** — không gọi subagent riêng cho review/kiểm tra (giữ prefix cache, giữ ngữ cảnh liền mạch).

## 📂 Nạp file rule theo nhu cầu

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| `rules/00-....rule.md` | ... | Luôn — đầu phiên |
| `rules/01-....rule.md` | ... | Khi bắt đầu bước X |
| ... | ... | ... |

## ✅ Bước đầu tiên khi nhận lệnh

1. Nạp file rule luôn cần.
2. {Các bước điều hướng, kèm điểm GATE/điểm cắt `/compact` nếu skill có nhiều bước dài — xem lưu ý bên dưới}

## Công cụ / Script liên quan (nếu có `scripts/`)

| Khi cần | Dùng |
|---------|------|
| Kiểm tra tuân thủ code | `node .claude/skills/{ten-skill}/scripts/check-skill-{ten-skill}.mjs --dir <path>` |
```

## Lưu ý riêng khi điền khung (không lặp lại checklist tổng)

Checklist đầy đủ trước khi coi skill hoàn thành nằm ở `05-checklist-hoan-thanh.rule.md` — áp dụng checklist đó, không có checklist riêng ở đây. 1 nuance cần nhớ khi điền khung: nếu skill có `scripts/check-skill-*.mjs`, mục "Công cụ / Script liên quan" trong `SKILL.md` phải nêu rõ **lệnh gọi cụ thể + khi nào bắt buộc chạy** (VD: trước khi báo cáo hoàn thành, trước commit) — không chỉ nêu tên script.
