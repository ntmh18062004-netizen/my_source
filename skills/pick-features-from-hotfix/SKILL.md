---
name: pick-features-from-hotfix
description: "Nhặt an toàn các commit mới từ nhánh hotfix vào development — chỉ lấy commit chưa có, bỏ qua commit không liên quan. Dùng khi: vá fix từ hotfix lên development, cherry-pick hotfix, đưa bugfix lên nhánh chính, hotfix đã deploy production cần sync lại dev."
---

# Pick Features Từ Hotfix → Development (An Toàn)

> **Mục tiêu:** Chỉ lấy đúng commit fix từ hotfix vào development, không kéo commit không mong muốn.
> **Nguyên tắc:** Cherry-pick từng commit — không merge. Build verify trước push.

---

## Khi nào dùng skill này?

| Tình huống | Dùng |
|------------|------|
| Hotfix đã deploy production, cần đưa fix về development | ✅ **Skill này** |
| Nhánh feature hoàn chỉnh, muốn gộp toàn bộ | ❌ Dùng `git-merge-code-from-devs-or-hotfix` |
| Chỉ cần 1-2 commit trong chuỗi dài của hotfix | ✅ **Skill này** |
| Development có code mới không liên quan đến file hotfix sửa | ✅ **Skill này** |

---

## Quy Trình

```
B0: Xác định nhánh + commit cần pick → B1: Cherry-pick từng commit → B2: Build verify → B3: Push development
```

---

## B0 — Xác Định Commit Cần Pick

### B0a — Tìm nhánh hotfix

```bash
# Tự động tìm nhánh hotfix đang tồn tại
git fetch origin
git branch -r | grep "origin/hotfix/"
```

### B0b — Liệt kê commit trên hotfix mà development chưa có

```bash
# Xem commit trên hotfix chưa có trên development
git log --oneline origin/development..origin/hotfix/<tên-nhánh>

# Kiểm tra nội dung từng commit
git log --oneline --stat origin/development..origin/hotfix/<tên-nhánh>
```

### B0c — Kiểm tra file overlap (đánh giá rủi ro conflict)

```bash
# Xem danh sách file thay đổi trên development so với điểm gốc của hotfix
MERGE_BASE=$(git merge-base origin/hotfix/<tên-nhánh> origin/development)
git diff --name-only $MERGE_BASE..origin/development

# Kiểm tra file nào bị sửa ở cả 2 nhánh
git diff --name-only $MERGE_BASE..origin/development | xargs -I{} sh -c 'git log --oneline origin/hotfix/<tên-nhánh> -- {} | head -1 && echo "  -> {}"'
```

> **Quy tắc:** Nếu file hotfix sửa **không có trong danh sách** file development sửa → 🟢 an toàn tuyệt đối.

---

## B1 — Cherry-pick Từng Commit

```bash
# Chuyển về development
git checkout development
git pull origin development

# Cherry-pick từng commit (theo thứ tự thời gian)
git cherry-pick <commit-hash-1>
git cherry-pick <commit-hash-2>
```

### Xử lý conflict

Nếu cherry-pick báo conflict (hiếm):

| Cách | Lệnh |
|------|------|
| Xem file conflict | `git status` |
| Hủy cherry-pick hiện tại | `git cherry-pick --abort` |
| Sau khi resolve xong | `git add .` → `git cherry-pick --continue` |

> ⚠️ Nếu conflict phức tạp → **DỪNG, báo user.** Không tự resolve logic nghiệp vụ.

### Bỏ qua commit không cần thiết

Nếu hotfix có commit kiểu `chore: pending changes` không cần đưa lên dev → bỏ qua:

```bash
# Chỉ cherry-pick commit cần, bỏ qua commit không liên quan
git cherry-pick 8e1cce6  # CASE C fix
# Bỏ qua cfe42c5 (pending changes)
git cherry-pick dc23f7d  # GUARD#5 fix
```

---

## B2 — Build Verify

```bash
dotnet build <Project>.csproj 2>&1 | grep "error CS"
```

- ✅ 0 lỗi → tiếp tục
- ❌ Có lỗi → sửa trước khi push

---

## B3 — Push Development

```bash
git push origin development
```

---

## Cherry-pick vs Merge — Bảng So Sánh

| Tiêu chí | Cherry-pick | Merge |
|----------|-------------|-------|
| Lấy commit chọn lọc | ✅ | ❌ (lấy tất) |
| Giữ nguyên hash commit | ❌ (tạo hash mới) | ✅ |
| Git ghi nhận quan hệ merge | ❌ | ✅ |
| An toàn khi 2 nhánh có code khác biệt lớn | ✅ | ❌ (dễ conflict diện rộng) |
| Phù hợp hotfix → dev | ✅ | ⚠️ (kéo cả commit không muốn) |

---

## Ví dụ Cụ Thể

```
Hotfix:  9991c53(tag v1.5.7.4) → 8e1cce6(CASE C) → cfe42c5(chore) → dc23f7d(GUARD#5)
Dev:     155a409 → 3597a48(ClickHouse) → f51761b(ClickHouse) → ...
```

```bash
# B0: Xác định commit cần pick
git log --oneline origin/development..origin/hotfix/invoice-v1.5.7.4-fix-reenqueue-casec
# Kết quả: 8e1cce6, cfe42c5, dc23f7d

# B0c: Kiểm tra file overlap
MERGE_BASE=$(git merge-base origin/hotfix/invoice-v1.5.7.4-fix-reenqueue-casec origin/development)
git diff --name-only $MERGE_BASE..origin/development | grep "TctQueueHistoryService"
# → Không có → an toàn

# B1: Cherry-pick (bỏ qua cfe42c5)
git checkout development
git cherry-pick 8e1cce6   # CASE C fix
git cherry-pick dc23f7d   # GUARD#5 fix

# B2: Build
dotnet build InvoiceApi/InvoiceApi.csproj

# B3: Push
git push origin development
```
