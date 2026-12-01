# Rule 02 - Tách rules/ con theo bước/phase

## Nguyên tắc tách

- **Tách theo đơn vị công việc** (1 bước pipeline, 1 phase, 1 nhóm chức năng liên quan) — KHÔNG tách theo số dòng tùy ý. Mỗi file rule phải tự đứng vững (đọc 1 mình vẫn hiểu được, không phải chắp ghép nửa câu từ file khác).
- **Nhóm các bước hay dùng cùng lúc vào 1 file** — VD `verify-import-data` nhóm Bước 1-3 (chuẩn bị) vào 1 file, Bước 4-6 (create+compare) vào 1 file khác, vì trong thực tế agent luôn làm hết nhóm rồi mới dừng chờ user.
- **Tài liệu tra cứu dài (mapping field, danh sách enum, bảng lookup...) tách riêng 1 file**, chỉ nạp khi thực sự cần field cụ thể — không nạp kèm cùng nguyên tắc/pipeline tổng quát (VD `verify-posting-data/rules/02-mapping-field-6-so.rule.md` ~290 dòng tách riêng khỏi pipeline).

## Khi nào tách nhiều file, khi nào để 1 file

| Tình huống | Số file rule |
|---|---|
| Skill có 1 pipeline tuyến tính ≤ 3 bước, không có bảng tra cứu dài | 1 file rule duy nhất (hoặc không cần `rules/`, để hết trong `SKILL.md` nếu tổng < 80 dòng) |
| Skill có pipeline > 3 bước, hoặc có GATE giữa các bước | Tách theo nhóm bước giữa các GATE (mỗi GATE là 1 ranh giới file) |
| Skill có bảng mapping/tra cứu > 50 dòng | Tách riêng file tra cứu, KHÔNG gộp vào file nguyên tắc/pipeline |
| Skill có bug pattern / troubleshooting riêng (tích lũy theo thời gian) | Tách riêng file `NN-troubleshooting.rule.md` — dễ append thêm case mới sau này mà không đụng file pipeline |

## Format 1 file rule con

```markdown
# Rule NN - {Tên nhóm bước}

## {Bước A}
{nội dung, code mẫu, bảng...}

## {Bước B}
{nội dung...}

> {Nếu có điểm cắt ngữ cảnh ở cuối nhóm bước này} ⚠️ **Điểm cắt ngữ cảnh**: {lý do} → gợi ý `/compact` trước khi nạp `NN+1-....rule.md`.
```

## Liên kết ngược về SKILL.md

Mỗi file rule con **không lặp lại** bảng điều hướng tổng — chỉ trỏ về file kế tiếp cần nạp bằng 1 dòng ghi chú ở cuối file (như ví dụ trên). Bảng điều hướng đầy đủ chỉ nằm ở `SKILL.md`.
