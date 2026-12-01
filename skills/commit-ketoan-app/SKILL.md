---
name: commit-ketoan-app
description: 'Commit các thay đổi trong KetoanApp (src/modules/KetoanApp/) — submodule riêng biệt, nhánh development-quyen. Dùng khi: hoàn thành feature/bug/refactor trong KetoanApp, tự tóm tắt và commit. CHỈ commit local, KHÔNG push.'
---

# Commit KetoanApp — Local Only

> ⚠️ **CHỈ trên repo `src/modules/KetoanApp/`** — đây là repo git riêng biệt với website-fe.
> **CHỈ commit local — KHÔNG push.**

---

## Flow (Bắt Buộc)

```
B0. cd src/modules/KetoanApp → KIỂM TRA BRANCH (chặt, 2 lệnh) — sai là DỪNG ngay
B1. get_errors → không lỗi mới commit
B2. git status --short → git add → ⚠️ KIỂM TRA LẠI branch → git commit → verify sau commit
B3. Xác nhận commit nằm trên development-quyen → Kết thúc (KHÔNG push)
```

---

## ⚠️ Nguyên Tắc Bảo Vệ Branch (đọc kỹ — phòng nhầm sang `dev-tuan`)

1. **Chỉ chấp nhận DUY NHẤT nhánh `development-quyen`.** Mọi branch khác (`dev-tuan`, `master`, `feat/*`, detached HEAD) → **🚫 DỪNG, KHÔNG commit**.
2. **KHÔNG tự ý chạy `git checkout` / `git switch`** khi phát hiện sai branch — có thể kéo theo/stash nhầm công việc đang dở. Chỉ **báo rõ** cho user tự xử lý.
3. **Kiểm tra branch 3 thời điểm:** trước khi làm (B0), **ngay trước MỖI lệnh `git commit`** (B2), và sau khi commit xong (B3).
4. Lệnh kiểm tra báo sai branch → dừng toàn bộ, không `git add`, không commit.

---

## B0 — Kiểm Tra Nhánh (BẮT BUỘC, CHẶT)

Chạy **2 lệnh**, chỉ tiếp tục khi **CẢ HAI** trả về `development-quyen`:

```bash
cd src/modules/KetoanApp
git branch --show-current
git rev-parse --abbrev-ref HEAD
```

> 💡 Gọn hơn — chạy script có sẵn (tự so sánh + in kết quả + exit code 0/1):

```bash
node .claude/skills/commit-ketoan-app/check-branch.cjs
```

| Kết quả | Hành động |
|---------|-----------|
| Cả 2 = `development-quyen` | ✅ Tiếp tục B1 |
| `dev-tuan` | 🚫 DỪNG — báo: "KetoanApp đang ở nhánh `dev-tuan` (KHÔNG phải `development-quyen`). KHÔNG commit. Vui lòng tự chuyển về `development-quyen` rồi yêu cầu lại." |
| `master` / `feat/*` / khác / detached HEAD | 🚫 DỪNG — báo tương tự kèm tên branch thực tế |

---

## B1 — Kiểm Tra Lỗi

Dùng `get_errors` trên file vừa sửa trong KetoanApp. Có lỗi → sửa hết trước khi commit.

---

## B2 — Commit

### ⚠️ Kiểm tra lại branch NGAY TRƯỚC MỖI lệnh `git commit`

```bash
git branch --show-current
# Phải = development-quyen. Khác → DỪNG, KHÔNG commit (branch bị đổi giữa chừng).
```

### Format message: `<type>(<scope>): <mô tả tiếng Việt>`

| Type | Khi nào | Scope (ví dụ) |
|------|---------|---------------|
| `feat` | Tính năng mới | `ketoan`, `phieuthu`, `phieuchi`, `baocao`, `danhmuc`, `thue`, `chungtu`, `shared` |
| `fix` | Sửa bug | |
| `refactor` | Cải tiến code | |
| `chore` | Config, cleanup | |

```bash
git status --short
git add <file hoặc folder>
# ← kiểm tra branch lần nữa ngay trước commit
node .claude/skills/commit-ketoan-app/check-branch.cjs
git commit -m "feat(ketoan): thêm màn hình quản lý tài khoản"
```

> Nhiều nhóm độc lập → tách commit riêng, không gộp chung.
> Mỗi commit lặp lại: kiểm tra branch → commit → verify (B3).

---

## B3 — Xác Nhận Commit & Kết Thúc (KHÔNG Push)

Sau **MỖI commit**, verify commit nằm đúng trên `development-quyen`:

```bash
git branch --show-current                          # vẫn = development-quyen
git log -1 --oneline                               # commit vừa tạo
git branch --contains HEAD                         # dòng có * phải là development-quyen
git log origin/development-quyen..HEAD --oneline   # số commit chưa push
```

- Nếu branch đã đổi sang nhánh khác sau commit → **báo ngay**, không push.
- ✅ Xác nhận xong → kết thúc.

```
📌 Skill commit-ketoan-app chỉ commit local, KHÔNG tự động push.
   Để push, chạy thủ công: cd src/modules/KetoanApp && git push origin development-quyen
```

---

## Quy Tắc

| ✅ ĐƯỢC | ❌ KHÔNG |
|---------|---------|
| Nhiều commit nhỏ theo nhóm | Gộp chung 1 commit lớn |
| Message tiếng Việt rõ ràng | Message chung chung "update", "fix" |
| Commit local (không push) | Tự động push lên server |
| Chỉ commit trong `src/modules/KetoanApp/` | Commit file ngoài KetoanApp |
| Commit khi branch = `development-quyen` | Commit khi branch khác (`dev-tuan`, `master`, `feat/*`, ...) |
| Kiểm tra branch trước + sau mỗi commit | Tự ý `git checkout`/`git switch` khi thấy sai branch |

---

## Phòng Vệ Thêm — Git Hook Chặn Sai Branch (khuyến nghị)

KetoanApp có sẵn `.githooks/pre-commit` chặn mọi `git commit` trên branch khác `development-quyen` — kể cả khi gõ tay ở terminal (không chỉ agent).

Kích hoạt 1 lần trên máy:

```bash
cd src/modules/KetoanApp
git config core.hooksPath .githooks
```

Sau khi kích hoạt: commit trên branch sai bị chặn ngay với thông báo rõ ràng.
Nếu THẬT SỰ cần commit ngoài lệ → `git commit --no-verify` (cân nhắc kỹ).

---

## Ví Dụ

### Commit 1 tính năng mới trong KetoanApp:
```bash
cd src/modules/KetoanApp
git branch --show-current          # = development-quyen
node .claude/skills/commit-ketoan-app/check-branch.cjs
git add features/danhmuc/taikhoan/
git branch --show-current          # kiểm tra lại ngay trước commit
git commit -m "feat(ketoan): thêm màn hình quản lý tài khoản"
git log origin/development-quyen..HEAD --oneline
# ✅ Đã commit local. Hiện có 1 commit chưa push.
```

### Commit sửa bug:
```bash
cd src/modules/KetoanApp
git branch --show-current          # = development-quyen
git add features/nghiepvu/phieuthu/
git branch --show-current          # kiểm tra lại ngay trước commit
git commit -m "fix(phieuthu): sửa lỗi validate ngày hạch toán"
git log origin/development-quyen..HEAD --oneline
# ✅ Đã commit local. Hiện có 2 commit chưa push.
```

### Phát hiện đang bị nhầm sang `dev-tuan` (ở B0):
```bash
cd src/modules/KetoanApp
git branch --show-current   # → dev-tuan ❌
# 🚫 DỪNG. KHÔNG commit, KHÔNG tự checkout. Báo user tự chuyển: git checkout development-quyen
```
