# Scripts — skill auto-collect-bussines-rules

| Script | Mục đích | Cách dùng |
|--------|---------|-----------|
| `check-skill-auto-collect-bussines-rules.mjs` | Kiểm tra 1 hoặc nhiều file `*.new.md`/`*.modified.md` trong `business-rules/.NeedApproval/` đủ 5 mục bắt buộc, không nhúng code mẫu (trừ mermaid), đúng tên/vị trí file | `node check-skill-auto-collect-bussines-rules.mjs --file <path>` hoặc `--dir <business-rules/.NeedApproval>` |

## Ví dụ output

```
[ERROR] sasuco-jpay/.jpay-codebase/business-rules/.NeedApproval/doi-tra-hoa-don.new.md — BR-03: Thiếu mục bắt buộc "Sơ đồ sequence" — bổ sung heading tương ứng.
[WARN] sasuco-jpay/.jpay-codebase/business-rules/.NeedApproval/doi-tra-hoa-don.new.md:18 — BR-06: Phát hiện code block "csharp" — chỉ mô tả bằng ngôn ngữ tự nhiên, không nhúng mẫu code (trừ sơ đồ mermaid).

──────────────────────────────────────────
📊 Tổng kết: 1 file đã kiểm tra
   ❌ ERROR: 1  |  ⚠️ WARN: 1  |  Quy tắc vi phạm: 2
──────────────────────────────────────────
```

## Bảng mã quy tắc (RULE_CODE)

| Mã | Mô tả ngắn | Chi tiết |
|----|-----------|----------|
| `BR-00` | Tên file không kết thúc bằng `.new.md`/`.modified.md` | `rules/01-cau-truc-file-nghiep-vu.rule.md` mục "Đặt tên file & vị trí" |
| `BR-01` | Thiếu mục "Phạm vi" | `rules/01-cau-truc-file-nghiep-vu.rule.md` |
| `BR-02` | Thiếu mục "Mô tả tóm tắt nghiệp vụ" | `rules/01-cau-truc-file-nghiep-vu.rule.md` |
| `BR-03` | Thiếu mục "Sơ đồ sequence" | `rules/01-cau-truc-file-nghiep-vu.rule.md` |
| `BR-04` | Thiếu mục "Mô tả từng bước" | `rules/01-cau-truc-file-nghiep-vu.rule.md` |
| `BR-05` | Thiếu mục "Luồng nghiệp vụ liên quan" | `rules/01-cau-truc-file-nghiep-vu.rule.md` |
| `BR-06` (WARN) | Nhúng code mẫu ngoài mermaid trong mô tả bước | `rules/01-cau-truc-file-nghiep-vu.rule.md` mục "Nguyên tắc viết mục Mô tả từng bước" |
| `BR-07` (WARN) | File không nằm trong `business-rules/.NeedApproval/` | `rules/00-nguyen-tac.rule.md` Bước 5 |
