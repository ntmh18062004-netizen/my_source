---
name: create-optimize-skill-rule
description: "Chuẩn bắt buộc khi tạo mới hoặc sửa (edit) 1 skill trong .claude/skills/: cấu trúc SKILL.md tối giản + rules/ tách theo bước + scripts/ kiểm tra tuân thủ code (output tối giản, không đọc lại code). Dùng khi: tạo skill mới, viết skill, sửa skill, tối ưu skill, viết SKILL.md, thêm rule cho skill, viết script kiểm tra tuân thủ, refactor skill quá dài."
---

# Chuẩn tạo/tối ưu skill (SKILL.md + rules/ + scripts/)

> Nạp skill này TRƯỚC khi tạo mới hoặc sửa cấu trúc 1 skill bất kỳ trong `.claude/skills/`.
> Mục tiêu: mọi skill tối ưu token nạp (progressive disclosure qua `rules/`) VÀ không bắt agent tự đọc lại code hàng loạt để soát tuân thủ — dùng `scripts/check-skill-*.mjs` làm detector, agent chỉ đọc output ngắn.
> Toàn skill chạy **1 agent duy nhất trong phiên chính** — không gọi subagent riêng.

---

## 📂 Nạp file rule theo nhu cầu

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [`rules/00-cau-truc-chuan.rule.md`](rules/00-cau-truc-chuan.rule.md) | Cấu trúc thư mục bắt buộc, quy tắc đặt tên, khi nào cần `scripts/` | Luôn — đầu phiên |
| [`rules/01-skill-md-toi-gian.rule.md`](rules/01-skill-md-toi-gian.rule.md) | Khung `SKILL.md` chuẩn (≤ 80 dòng) + checklist | Khi viết/sửa `SKILL.md` |
| [`rules/02-tach-rules-con.rule.md`](rules/02-tach-rules-con.rule.md) | Nguyên tắc tách `rules/*.rule.md` theo bước/phase | Khi tách hoặc thêm file rule con |
| [`rules/03-viet-check-script.rule.md`](rules/03-viet-check-script.rule.md) | Chuẩn viết `scripts/check-skill-*.mjs`: CLI args, output format, exit code, khung mẫu | Khi viết script kiểm tra tuân thủ |
| [`rules/04-toi-uu-token-bo-sung.rule.md`](rules/04-toi-uu-token-bo-sung.rule.md) | `/compact`, nguyên tắc 1-agent/phiên, tránh trùng lặp nội dung, giới hạn output | Khi skill mới có nhiều bước/GATE |
| [`rules/05-checklist-hoan-thanh.rule.md`](rules/05-checklist-hoan-thanh.rule.md) | Checklist tự đánh giá trước khi báo hoàn thành | Cuối phiên, trước khi báo cáo xong |

## ✅ Bước đầu tiên khi nhận lệnh

1. Nạp `00-cau-truc-chuan.rule.md` (luôn cần).
2. **Tạo skill mới** → chạy `node .claude/skills/create-optimize-skill-rule/scripts/scaffold-skill.mjs --name <ten-skill> --with-scripts` để sinh khung, sau đó nạp `01` + `02` (+ `03` nếu có `scripts/`) để điền nội dung TODO.
3. **Sửa skill có sẵn** → nạp đúng file rule tương ứng phần đang sửa (`01` nếu sửa `SKILL.md`, `02` nếu thêm/tách rule con, `03` nếu thêm/sửa script kiểm tra).
4. Trước khi báo cáo hoàn thành → nạp `05-checklist-hoan-thanh.rule.md`, tự rà soát; chạy `node .claude/skills/create-optimize-skill-rule/scripts/check-skill-structure.mjs --skill <ten-skill>` để xác nhận không còn `ERROR`.
5. Skill dài ≥ 4 bước/2 GATE → áp dụng `04` (điểm cắt `/compact`, nguyên tắc 1-agent).

## Công cụ / Script liên quan

| Khi cần | Dùng |
|---------|------|
| Sinh khung skill mới đúng chuẩn | `node .claude/skills/create-optimize-skill-rule/scripts/scaffold-skill.mjs --name <ten-skill> --with-scripts` |
| Tự kiểm tra 1 skill vừa tạo/sửa có đúng cấu trúc chuẩn không | `node .claude/skills/create-optimize-skill-rule/scripts/check-skill-structure.mjs --skill <ten-skill>` |
| Quét toàn bộ skill hiện có (audit định kỳ) | `node .claude/skills/create-optimize-skill-rule/scripts/check-skill-structure.mjs --all` |
| Mẫu viết `check-skill-*.mjs` cho skill nghiệp vụ khác | Xem `rules/03-viet-check-script.rule.md` + tham khảo `create-backend-api/scripts/check-skill-create-backend-api.mjs` (script chính) và `create-backend-api/scripts/libs/` (mẫu tách lib) |
