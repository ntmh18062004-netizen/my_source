---
name: git-tao-hotfix
description: "Tạo nhánh hotfix chuẩn từ main — đặt tên đúng quy ước, tách nhánh từ bản phát hành gần nhất. Dùng khi: tạo hotfix, sửa lỗi khẩn cấp trên production, tạo nhánh vá lỗi, tạo branch hotfix mới."
---

# Tạo Hotfix — Quy Trình Chuẩn

> **Mục tiêu:** Tạo nhánh hotfix từ `main` (bản phát hành gần nhất), đặt tên đúng quy ước, merge về `main` khi hoàn thành.
> **Nguyên tắc cốt lõi:** Hotfix LUÔN tách từ `main` — không từ `development` — để code chuẩn nhất so với bản production hiện tại.

---

## Khi nào dùng skill này?

| Tình huống | Dùng |
|------------|------|
| Cần sửa lỗi khẩn cấp trên production | ✅ **Skill này** |
| Phát triển tính năng mới | ❌ Tạo nhánh `feature/*` từ `development` |
| Sửa lỗi thông thường trong sprint | ❌ Sửa trực tiếp trên `development` |
| Đã có hotfix, muốn đưa code về development | ❌ Dùng `pick-features-from-hotfix` |

---

## Quy ước đặt tên nhánh

```
hotfix/<yyyyMMdd>-<ten-tinh-nang-can-fix>
```

| Thành phần | Quy tắc | Ví dụ |
|------------|---------|-------|
| **Prefix** | `hotfix/` (bắt buộc — để script auto-detect) | `hotfix/` |
| **Thời gian** | `yyyyMMdd` — ngày tạo hotfix | `270727` |
| **Tính năng** | Tên ngắn gọn, phân cách bằng dấu gạch ngang `-` | `fix-login-timeout` |

### Ví dụ tên nhánh hợp lệ

```
✅ hotfix/270727-fix-reenqueue-false-positive
✅ hotfix/270726-fix-login-token-expired
✅ hotfix/270725-fix-invoice-duplicate-number

❌ fix-bug                  ← Thiếu prefix hotfix/
❌ hotfix/fix-login         ← Thiếu ngày tháng
❌ hotfix-branch-270727     ← Sai prefix (phải là hotfix/)
❌ feature/hotfix-login     ← Sai prefix
```

> **Tại sao dùng `hotfix/` thay vì `hotfix-`?** Script `git-release.ps1` và các tool CI/CD tự động phát hiện nhánh hotfix qua pattern `^hotfix/`. Dùng `/` đảm bảo tương thích toàn hệ thống.

---

## Quy Trình Tạo Hotfix

```
B1: Checkout main + pull latest → B2: Tạo nhánh hotfix → B3: Code → B4: Build Docker → B5: Merge về main
```

### B1 — Đồng bộ main mới nhất

```bash
# Luôn bắt đầu từ bản production hiện tại
git checkout main
git pull origin main

# Xác nhận tag mới nhất (làm cơ sở đặt tên)
git describe --tags --abbrev=0
```

### B2 — Tạo nhánh hotfix từ main

```bash
# Tạo nhánh với tên đúng quy ước: hotfix/<yyyyMMdd>-<ten-tinh-nang>
git checkout -b hotfix/$(date +%y%m%d)-<ten-tinh-nang-can-fix>
```

> **⚠️ BẮT BUỘC:** Phải tạo từ `main`, không được tạo từ `development`.
>
> **Lý do:** `development` có thể chứa code tính năng mới chưa sẵn sàng production. Hotfix tách từ `main` đảm bảo chỉ có code đã phát hành + code vá lỗi.

### B3 — Code & Commit

```bash
# Code sửa lỗi...
git add .
git commit -m "hotfix: <mô tả ngắn gọn lỗi được sửa>"
```

### B4 — Build Docker (Production, fix)

```bash
# Build từ nhánh hotfix hiện tại
.\.github\skills\build-docker\scripts\build-one.ps1 -Project <alias> -Env Production -ReleaseType fix
```

> Script `git-release.ps1` **tự động phát hiện** nhánh hotfix và merge thẳng vào `main` (bỏ qua `development`). Sau đó tự động đồng bộ ngược fix lên `development`.
>
> Xem chi tiết: [build-docker/SKILL.md](../build-docker/SKILL.md#quy-trình--build-từ-nhánh-hotfix-production)

### B5 — Kết quả sau build

Sau khi build thành công:
- ✅ `main` đã có code fix + tag mới (vd: `invoice-v1.5.7.8`)
- ✅ `development` đã được đồng bộ fix từ hotfix
- ✅ Image Docker đã push lên Docker Hub
- ✅ Bạn đang ở lại nhánh hotfix ban đầu

---

## Quy tắc bắt buộc

| # | Quy tắc | Giải thích |
|---|---------|------------|
| 1 | **Tạo từ main** | Không tạo từ development — tránh kéo code chưa ổn định |
| 2 | **Đúng format tên** | `hotfix/<yyyyMMdd>-<ten-tinh-nang>` — để script auto-detect |
| 3 | **1 hotfix = 1 vấn đề** | Không gộp nhiều bug vào 1 hotfix |
| 4 | **Build ngay trên hotfix** | Không checkout sang nhánh khác khi build |
| 5 | **Merge về cả 2 nhánh** | `hotfix → main` (deploy) + `hotfix → development` (đồng bộ) |

---

## So sánh: Hotfix vs Feature Branch

| Tiêu chí | Hotfix | Feature |
|----------|--------|---------|
| Tách từ | `main` | `development` |
| Đích merge chính | `main` (production) | `development` |
| Đồng bộ ngược | `hotfix → development` | Không cần |
| Mục đích | Sửa lỗi khẩn cấp | Phát triển tính năng mới |
| Prefix | `hotfix/<date>-` | `feature/` hoặc `development-` |
