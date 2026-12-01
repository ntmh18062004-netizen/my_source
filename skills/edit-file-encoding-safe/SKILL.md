---
name: edit-file-encoding-safe
description: "Quy tắc sửa file code C# có sẵn (đặc biệt file có tiếng Việt) mà không gây lỗi font/encoding. Dùng khi: sửa file .cs có comment tiếng Việt, cắt bớt nội dung file, thay thế đoạn code trong file UTF-8, PowerShell Set-Content gây ký tự lạ, fix lỗi font, mã hóa sai."
---

# Edit File Encoding Safe — Sasuco

## Vấn đề cốt lõi

> **PowerShell 5.1 + `Set-Content` + UTF-8 file có tiếng Việt = NGUY HIỂM**

### Nguyên nhân lỗi

1. `Get-Content $path` (không có `-Encoding UTF8`) đọc file UTF-8 bằng encoding mặc định của Windows (CP1252)
2. Bytes UTF-8 của tiếng Việt bị giải mã sai → chuỗi garbled (VD: "Một" → "Má»™t")
3. Sau đó `Set-Content -Encoding UTF8` ghi lại → file bị **double-encoded UTF-8**

**Ví dụ chuỗi bị corrupt:**
```
"Một hóa đơn"  →  "Má»™t hÃ³a Ä'Æ¡n"   (sau lần 1 ghi sai)
"Một hóa đơn"  →  "M?t h?a ?on"        (sau lần 2 ghi trên file đã corrupt)
```

---

## Quy tắc bắt buộc

### ✅ ĐÚNG — Dùng tool Claude Code (ưu tiên)

Tool `Edit` (và `Edit` với `replace_all: true` khi cần thay nhiều chỗ) xử lý UTF-8 chính xác:

```
// Luôn ưu tiên dùng tool Edit thay vì PowerShell Set-Content
Edit(file_path, old_string, new_string)
```

**Không bao giờ** dùng PowerShell để sửa file `.cs` có tiếng Việt.

---

### ✅ ĐÚNG — PowerShell an toàn khi BẮT BUỘC dùng PowerShell

**Chỉ dùng `[System.IO.File]` methods, KHÔNG dùng `Get-Content`/`Set-Content`:**

```powershell
# ✅ Đọc UTF-8 an toàn
$content = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
$lines   = [System.IO.File]::ReadAllLines($path, [System.Text.Encoding]::UTF8)

# ✅ Ghi UTF-8 không BOM (tiêu chuẩn project này)
[System.IO.File]::WriteAllText($path, $content, (New-Object System.Text.UTF8Encoding $false))
[System.IO.File]::WriteAllLines($path, $lines, (New-Object System.Text.UTF8Encoding $false))

# ✅ Cắt bớt file (truncate) an toàn
$lines = [System.IO.File]::ReadAllLines($path, [System.Text.Encoding]::UTF8)
$truncated = $lines[0..($n-1)]
[System.IO.File]::WriteAllLines($path, $truncated, (New-Object System.Text.UTF8Encoding $false))
```

---

### ❌ SAI — Các pattern gây corrupt

```powershell
# ❌ SAI: Get-Content không có -Encoding UTF8
$content = Get-Content $path
Set-Content $path -Value $content -Encoding UTF8

# ❌ SAI: Set-Content không có -Encoding
Set-Content $path -Value $content

# ❌ SAI: Out-File mặc định (dùng encoding hệ thống)
$content | Out-File $path

# ❌ SAI dùng -Encoding UTF8 với Get-Content thông thường trên PS 5.1
# (PS 5.1 -Encoding UTF8 vẫn ghi BOM, có thể gây vấn đề parse)
```

---

## Cách fix file đã bị corrupt

### Trường hợp 1: File bị garbled lần 1 (dạng "Má»™t")

Bytes UTF-8 của ký tự garbled → re-encode qua CP1252 → đọc lại UTF-8:

```powershell
$p = "path\to\file.cs"
$bytes = [System.Text.Encoding]::GetEncoding(1252).GetBytes(
    [System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8)
)
$fixed = [System.Text.Encoding]::UTF8.GetString($bytes)
[System.IO.File]::WriteAllText($p, $fixed, (New-Object System.Text.UTF8Encoding $false))
```

⚠️ **Chỉ chạy 1 lần** — nếu chạy lần 2 trên file đã đúng sẽ gây corrupt tiếp.

### Trường hợp 2: File bị garbled lần 2 (dạng "M?t")

Script trên không phục hồi được. Phải rewrite thủ công từ nội dung đúng.
Dùng tool `Edit` để thay từng đoạn comment bị lỗi.

---

## Quy trình sửa file có sẵn (chuẩn)

| Thao tác | Công cụ nên dùng |
|----------|-----------------|
| Thay đoạn code cụ thể | `Edit` (thêm `replace_all: true` nếu nhiều chỗ giống nhau) |
| Xem nội dung trước khi sửa | `Read` |
| Tạo file mới (không có sẵn) | `Write` |
| Cắt bớt file (remove trailing code) | PowerShell `[System.IO.File]::ReadAllLines` + `WriteAllLines` |
| Tìm vị trí cần sửa | `Grep` |

---

## Checklist trước khi dùng PowerShell với file có tiếng Việt

- [ ] Dùng `[System.IO.File]::ReadAllLines($path, [Text.Encoding]::UTF8)` — không `Get-Content`
- [ ] Dùng `[System.IO.File]::WriteAllText/WriteAllLines($path, ..., UTF8NoBOM)` — không `Set-Content`
- [ ] Script chỉ chạy **1 lần** trên file — không re-run trên file đã đúng
- [ ] Sau khi chạy, dùng `Read` kiểm tra kết quả ngay

---

## Ví dụ thực tế: Cắt bớt code thừa ở cuối file

```powershell
# Cắt file CqtAccountService.cs về 424 dòng (bỏ code v1 bị append sau)
$path = "k:\Github Source\Sasuco\InvoiceApi\Services\Cqt\CqtAccountService.cs"
$lines = [System.IO.File]::ReadAllLines($path, [System.Text.Encoding]::UTF8)
$truncated = $lines[0..423]  # index 0-based, nên 423 = dòng 424
[System.IO.File]::WriteAllLines($path, $truncated, (New-Object System.Text.UTF8Encoding $false))
```
