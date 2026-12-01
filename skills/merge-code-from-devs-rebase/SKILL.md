---
name: merge-code-from-devs-rebase
description: |
  Quy trình gộp code từ nhánh developer (bắt buộc đặt tên development-, ví dụ: development-havn) vào nhánh chính (development) bằng rebase + fast-forward merge. Ưu việt hơn cherry-pick: Git tự skip commit đã có, không conflict giả, giữ nguyên author & hash commit gốc. Bao gồm: validate tên nhánh, kiểm tra tính năng mới, review tuân thủ skill BE, rebase nhánh dev lên development, fast-forward merge, xử lý conflict. BẮT BUỘC review trước khi rebase — không tự gộp code nếu chưa review xong.

  Args:
    <tên-lập-trình-viên> : phần sau "development-" (vd: havn → nhánh development-havn)

  Nguồn: đồng bộ thủ công từ .github/skills/merge-code-from-devs-rebase/SKILL.md (bản gốc dùng chung với GitHub Copilot).
  Đã map tool Copilot-only sang tool Claude Code (read_file→Read, replace_string_in_file→Edit, get_errors→dotnet build).
  Lưu ý: bước B2 tham chiếu tới các skill khác (validation-response, create-backend-api, mongo-infrastructure-layer, mongodb-query-patterns, error-code-management, enum-definition, authenticate-jwt, create-background-service, build-docker-image) — TẤT CẢ đã convert sang .claude/skills. Gọi trực tiếp bằng Skill tool (/tên-skill) để lấy checklist đầy đủ, không dùng bản .github/skills cũ.
---

# Gộp Code Từ Developer Branch → Development (Rebase + Fast-Forward Merge)

> ⚠️ **TUYỆT ĐỐI KHÔNG tác động vào nhánh `main`** trong toàn bộ quy trình này.  
> Chỉ làm việc với: `development` (nhánh nhận) và `development-<tên_lập_trình_viên>` (nhánh nguồn).

> **QUY ƯỚC ĐẶT TÊN:** Nhánh developer **BẮT BUỘC** theo pattern `development-<tên>` (ví dụ: `development-havn`, `development-hoang`).  
> Nhánh có thể **chỉ tồn tại trên remote** (chưa checkout về local) — hoàn toàn hợp lệ, skill dùng `origin/` toàn bộ.

> **NGUYÊN TẮC:** Validate tên → Review trước → Xác nhận → Rebase nhánh dev lên development → Fast-forward merge → Build check → Push

---

## Tại sao Rebase-First thay vì Cherry-pick?

| Cơ chế | Cherry-pick (`git cherry-pick`) | Rebase-first + Fast-forward merge |
|--------|--------------------------------|----------------------------------|
| Cách hoạt động | Nhặt từng commit, tạo **commit mới với hash khác** | Rebase nhánh dev lên development → Git tự skip commit đã có → merge fast-forward |
| Conflict giả | ❌ Có — lần merge sau cherry-pick lại commit đã nhặt, tạo conflict giả | ✅ Không — Git tự nhận diện và skip commit trùng nội dung |
| Commit history | Commit bị nhân đôi (1 trên dev, 1 trên development), history rối | ✅ Tuyến tính, sạch — không commit trùng |
| Giữ nguyên author | ❌ Cherry-pick tạo commit mới, author có thể bị thay đổi | ✅ Giữ nguyên author + message commit gốc |
| Xử lý conflict | Từng commit một, nhiều lần | ✅ 1 lần duy nhất khi rebase, không lặp lại |
| Merge về sau | Mỗi lần merge lại cherry-pick từ đầu → conflict giả | ✅ Chỉ còn commit mới, merge sạch không conflict giả |

> **Kết luận:** Rebase-first + fast-forward merge vượt trội cherry-pick về mọi mặt: không conflict giả, giữ nguyên commit gốc, history tuyến tính sạch. Cherry-pick chỉ nên dùng khi cần **nhặt chọn lọc vài commit cụ thể**, không dùng để gộp toàn bộ nhánh.

---

## Quy Trình Tổng Quan

```
B0: Validate + working tree → B1: Phân tích commit → B2: Review skill → B3: Rebase nhánh dev lên development → B4: Conflict? → B5: Fast-forward merge → B6: Build check → B7: Push cả 2 nhánh
```

---

## B0 — Validate Tên Nhánh + Kiểm Tra Working Tree (BẮT BUỘC)

### Bước 0a — Validate tên nhánh

Nhánh nguồn **BẮT BUỘC** theo pattern `development-<tên_lập_trình_viên>`.

```bash
# Kiểm tra nhánh có tồn tại trên remote không
git fetch origin
git branch -r | grep "origin/development-"
```

| Trường hợp | Hành động |
|-----------|----------|
| Tên nhánh là `development-<tên>` và tồn tại trên `origin` | ✅ Tiếp tục B0b |
| Tên nhánh KHÔNG theo pattern `development-<tên>` | 🚫 **DỪNG NGAY** — báo lỗi bên dưới |
| Nhánh không tồn tại trên remote | 🚫 **DỪNG NGAY** — báo lỗi bên dưới |

**Nếu sai pattern hoặc không tồn tại:**
```
❌ DỪNG — Nhánh "<tên-nhập-vào>" không hợp lệ.

Quy ước: chỉ gộp code từ nhánh có dạng development-<tên_lập_trình_viên>
Ví dụ hợp lệ: development-havn, development-hoang, development-nam

Vui lòng kiểm tra lại tên nhánh và thử lại.
```

### Bước 0b — Kiểm tra working tree

> Đảm bảo không mất code local trước khi bắt đầu bất kỳ thao tác git nào.

```bash
git status --short
```

| Kết quả | Hành động |
|---------|----------|
| Không có output (sạch) | ✅ Tiếp tục B1 ngay |
| Có file thay đổi chưa commit | ⚠️ Stash trước khi tiếp tục |

**Nếu có uncommitted changes — stash:**
```bash
git stash push -m "WIP trước rebase-merge từ <tên-nhánh>"
```

> **Khi nào lấy lại stash:**
> - Sau B7 hoàn thành (không abort): `git stash pop`
> - Nếu abort ở B4 (chọn E): `git stash pop` ngay sau `git rebase --abort`

---

## B1 — Phân Tích Commit Sẽ Được Gộp

> Dùng `origin/<tên-nhánh>` — nhánh developer không cần checkout về local.

### B1a — Tìm merge-base (điểm chung gần nhất)

```bash
# Xác định điểm chung giữa development và nhánh developer
MERGE_BASE=$(git merge-base development origin/<tên-nhánh>)
echo "Merge-base: $MERGE_BASE"
```

### B1b — Liệt kê commit trên nhánh developer

```bash
# Xem tất cả commit trên nhánh developer mà development chưa có
git log --oneline --no-merges $MERGE_BASE..origin/<tên-nhánh>

# Xem chi tiết từng commit (message + file thay đổi)
git log --oneline --stat --no-merges $MERGE_BASE..origin/<tên-nhánh>
```

**Báo cáo cho user:**
```
📋 Commit sẽ được gộp vào development (từ cũ nhất → mới nhất):

1. a1b2c3d feat: thêm API tạo hóa đơn
   Files: Controllers/InvoiceController.cs (M), Services/InvoiceService.cs (M)

2. d4e5f6g fix: sửa lỗi validate mã số thuế
   Files: Share/Validators/TaxCodeValidator.cs (M)

3. g7h8i9j chore: cập nhật config
   Files: appsettings.json (M)

Tổng: 3 commit, 4 file thay đổi.
```

### B1c — Kiểm tra file overlap (đánh giá rủi ro conflict)

```bash
# File nào bị sửa ở CẢ development VÀ nhánh developer (từ merge-base)?
git diff --name-only $MERGE_BASE..development > /tmp/dev_files.txt
git diff --name-only $MERGE_BASE..origin/<tên-nhánh> > /tmp/devbranch_files.txt

# File xuất hiện ở cả 2 danh sách → nguy cơ conflict cao
```

> **Đánh giá rủi ro:**
> - 🟢 Không có file trùng → an toàn tuyệt đối, rebase sẽ sạch
> - 🟡 Có file trùng → **báo cáo danh sách cho user** trước khi tiếp tục
> - 🔴 Nhiều file trùng + cùng dự án → cảnh báo mạnh, khuyến nghị giải quyết conflict cẩn thận

### B1d — Kiểm tra commit đã có trên development (sẽ bị skip khi rebase)

> Rebase tự động skip commit có nội dung giống hệt trên development. Bước này dự đoán commit nào sẽ bị skip.

```bash
# Với mỗi commit trên nhánh dev, kiểm tra xem development đã có patch tương tự chưa
for commit in $(git log --oneline --no-merges --reverse --format="%H" $MERGE_BASE..origin/<tên-nhánh>); do
  patch_id=$(git format-patch -1 --stdout $commit | git patch-id | cut -d' ' -f1)
  if git log --oneline --format="%H" development | while read dc; do
    git format-patch -1 --stdout $dc | git patch-id | cut -d' ' -f1
  done | grep -q "$patch_id"; then
    echo "🔁 Sẽ bị SKIP (đã có trên development): $(git log --oneline -1 $commit)"
  else
    echo "✅ Sẽ được GIỮ LẠI: $(git log --oneline -1 $commit)"
  fi
done
```

**Báo cáo kết quả:**
```
📊 Dự đoán kết quả rebase:

Commit sẽ GIỮ LẠI (thực sự mới):
  1. a1b2c3d feat: thêm API tạo hóa đơn
  2. d4e5f6g fix: sửa lỗi validate mã số thuế

Commit sẽ bị SKIP (đã có trên development):
  🔁 g7h8i9j chore: cập nhật config

Tổng: 2 commit mới sẽ được rebase, 1 commit sẽ bị skip.
```

---

## B2 — Review Tuân Thủ Skill

> Dùng tool `Read` đọc từng file mới/sửa. **Nếu vi phạm nghiêm trọng → DỪNG, không rebase.**
> Các skill tham chiếu bên dưới đã convert sang `.claude/skills` — gọi trực tiếp bằng Skill tool (`/tên-skill`) để lấy checklist đầy đủ và báo cáo chi tiết cho reviewer, KHÔNG dùng checklist tóm tắt inline bên dưới làm căn cứ duy nhất.

### Mapping loại file → skill cần check

| Loại file | Skill kiểm tra |
|-----------|---------------|
| `Controllers/**/*.cs` | `validation-response` + `create-backend-api` |
| `Services/**/*.cs` | `create-backend-api` + `error-code-management` |
| `DTOs/**/*.cs` | `validation-response` + `enum-definition` |
| `Middlewares/**/*.cs` | `authenticate-jwt` |
| `Infrastructure/MongoDb/**` | `mongo-infrastructure-layer` + `mongodb-query-patterns` |
| `Share/Enums/**` | `enum-definition` |
| `Share/Constants/**` | `error-code-management` |
| `Background/**/*.cs` | `create-background-service` |
| `Extensions/**/*.cs` | `authenticate-jwt` (nếu liên quan DI auth) |
| `Dockerfile` / `build-save.ps1` | `build-docker-image` |

### Checklist bắt buộc

**Controller:**
- [ ] KHÔNG gọi Repository trực tiếp — phải qua Service
- [ ] Dùng `return OkResult(result)` / `OkPaginatedResult` / `ValidationErrorResult` — không tự build response
- [ ] Attribute phân quyền đúng: `[JwtAuthorize]`, `[RequireOwner]`, `[InternalApiOnly]`
- [ ] Route đặt theo chuẩn `api/<resource>` (lowercase, kebab-case)
- [ ] Validate input: không null/empty check thủ công nếu đã có FluentValidation
- [ ] KHÔNG dùng `[Authorize]` thuần (ASP.NET) — chỉ dùng custom attribute của project

**Service:**
- [ ] KHÔNG throw exception cho business error — phải trả `ApiResponse<T>` với `Error<T>(...)`
- [ ] Dùng `Success<T>(...)` / `Error<T>(...)` từ base service — không tự build object
- [ ] `_logger.LogError(ex, "...", params)` — **toàn bộ tham số trên 1 dòng**
- [ ] KHÔNG có logic gọi HTTP API bên ngoài trực tiếp — phải qua HttpClientService đã đăng ký

**DTOs:**
- [ ] Request DTO đặt trong `DTOs/Requests/` — mỗi endpoint 1 class riêng
- [ ] Response DTO đặt trong `DTOs/Responses/`
- [ ] Enum serialize dùng `[JsonConverter(typeof(JsonStringEnumConverter))]` nếu trả FE
- [ ] Không dùng kiểu `dynamic` hay `object` nếu có thể đặt tên type cụ thể

**Infrastructure — Document & Repository:**
- [ ] Document kế thừa `BaseDocument` (có `DomainId`)
- [ ] Repository kế thừa `BaseRepository<T>` — KHÔNG khai báo `_collection` mới
- [ ] `CollectionNames` khai báo trong đúng file constants
- [ ] Index khai báo trong `DbIndexSetup`
- [ ] **Code mới KHÔNG dùng `PortalType`** — dùng `AppType` theo ADR-004

**Share — Enum & Constants:**
- [ ] Enum dùng chung → đặt trong `Share/Enums/`
- [ ] `MessageCodes`: chỉ **thêm**, KHÔNG sửa/xóa giá trị cũ
- [ ] Giá trị enum mới KHÔNG trùng với giá trị cũ

**Kiến trúc chung:**
- [ ] Không tự build lại chức năng đã có trong `SsoApi`, `AdminApi`
> ⛔ `BaseIndexApi` không còn tồn tại.
- [ ] Không tạo endpoint auth riêng ở project mới — phải gọi `SsoApi`
- [ ] Không hardcode string URL/endpoint — phải dùng config/constants

### Kết quả

**✅ PASS** → Tiếp tục B3

**❌ FAIL nghiêm trọng** (throw exception trong service, truy cập trực tiếp DB từ controller, vi phạm kiến trúc) → DỪNG, báo cáo:
```
❌ DỪNG — Vi phạm skill nghiêm trọng:
  File: [đường dẫn]
  Vi phạm: [mô tả]
  Skill liên quan: [tên skill]

Bạn muốn: (A) Yêu cầu developer sửa trước | (B) Bỏ qua và tiếp tục?
```

**⚠️ WARN nhỏ** (thiếu comment, log format chưa chuẩn...) → Tiếp tục rebase nhưng liệt kê cảnh báo trong báo cáo cuối.

---

## B3 — Rebase Nhánh Developer Lên Development

> Đây là bước cốt lõi: rebase nhánh developer lên `origin/development`. Git tự động:
> - **Skip** các commit đã có nội dung trên development
> - **Áp dụng lại** các commit thực sự mới lên đầu development
> - Giữ nguyên author + message của commit gốc

### B3-pre — Kiểm tra `development` đã là tổ tiên của nhánh dev chưa (BẮT BUỘC)

```bash
git fetch origin
git merge-base --is-ancestor origin/development origin/<tên-nhánh> && echo "FF-ONLY"
git rev-list --left-right --count origin/development...origin/<tên-nhánh>   # behind  ahead
git log --merges --oneline origin/development..origin/<tên-nhánh>            # có merge commit?
```

| Kết quả | Hành động |
|---------|----------|
| `FF-ONLY` (behind = 0) | ⛔ **BỎ QUA B3, B4** — rebase không có việc gì và nếu nhánh có merge commit thì rebase sẽ *làm phẳng* chúng, mất lần giải conflict cũ → conflict giả + đổi hash + phải force-push. Chuyển thẳng B5 với `git merge --ff-only origin/<tên-nhánh>`; B7 chỉ push `development` (không push nhánh dev). |
| behind > 0 | Làm B3a → B3b như bình thường (nếu nhánh có merge commit, báo user trước vì rebase sẽ làm phẳng chúng) |

### B3a — Pull development mới nhất

```bash
git checkout development
git pull origin development
```

### B3b — Rebase nhánh developer

```bash
# Chuyển sang nhánh developer
git checkout <tên-nhánh>

# Rebase lên development mới nhất
git rebase origin/development
```

> **Git sẽ tự động:**
> - Skip commit đã có: `skipped previously applied commit <hash>` 
> - Áp dụng commit mới: `Successfully rebased and updated refs/heads/<tên-nhánh>`
> - Dừng nếu có conflict → chuyển sang B4

### B3c — Kết quả rebase thành công

```
✅ Rebase thành công!

   Commit bị skip (đã có trên development): 15
   Commit được rebase (thực sự mới):         3

   Nhánh <tên-nhánh> hiện đã ở trên development:
     development:  a1b2c3d feat: tính năng X
                   d4e5f6g feat: tính năng Y
                   ...
     <tên-nhánh>: a1b2c3d feat: tính năng X  ← cùng hash
                   d4e5f6g feat: tính năng Y  ← cùng hash
                   e7f8g9h feat: tính năng mới 1
                   h0i1j2k fix: sửa lỗi mới
                   l3m4n5o feat: tính năng mới 2
```

> **Nếu trước đó nhánh developer ĐÃ TỪNG được cherry-pick:** Rebase sẽ skip toàn bộ commit cũ và chỉ giữ commit mới → không còn commit trùng → lần merge sau sạch hoàn toàn.

---

## B4 — Xử Lý Conflict Khi Rebase (nếu có)

> Rebase dừng ở commit đầu tiên gây conflict — các commit sau chưa được áp dụng.

### B4a — Phát hiện conflict

```bash
# Xem trạng thái rebase hiện tại
git status

# Xem file đang conflict
git diff --name-only --diff-filter=U
```

### B4b — Báo cáo cho user

```
⚠️ CONFLICT — Rebase dừng tại commit:
  <commit-hash> <commit-message>

File conflict:
  [đường dẫn file 1]
  [đường dẫn file 2]

Các commit còn lại CHƯA được rebase:
  <commit-hash> <commit-message>
  ...

Bạn muốn xử lý thế nào?
  [A] Giữ code development (bỏ thay đổi của commit này) → git checkout --ours + continue
  [B] Dùng code developer (ghi đè development) → git checkout --theirs + continue
  [C] Merge thủ công — agent đọc cả 2 bên và đề xuất
  [D] Bỏ qua commit này — git rebase --skip
  [E] Abort toàn bộ rebase — git rebase --abort (quay lại trạng thái trước B3)
```

> ⚠️ **Lưu ý `--ours` vs `--theirs` khi rebase:** Khi rebase, `--ours` là code của **development** (nhánh đích), `--theirs` là code của **nhánh developer** (nhánh đang rebase). Ngược với merge thông thường!

### B4c — Thực thi lựa chọn

```bash
# A — Giữ development
git checkout --ours <file>
git add <file>
git rebase --continue

# B — Dùng developer (code đang rebase)
git checkout --theirs <file>
git add <file>
git rebase --continue

# C — Merge thủ công
# Dùng Read → Edit xóa conflict markers → git add <file>
# ⚠️ Với file .cs: KHÔNG tự quyết định logic nghiệp vụ — phải hỏi user nếu không rõ
git rebase --continue

# D — Bỏ qua commit này (không áp dụng, tiếp tục commit tiếp theo)
git rebase --skip

# E — Abort toàn bộ rebase
git rebase --abort
# Nếu đã stash ở B0 → lấy lại code:
git stash pop
```

> **Lưu ý file đặc biệt khi conflict:**
> - `*.csproj`: Chọn A hoặc B — không merge thủ công (dễ gây lỗi PackageReference)
> - `appsettings.*.json`: Hỏi user — có thể chứa config môi trường khác nhau
> - `Program.cs`: Merge thủ công cẩn thận — thứ tự DI registration quan trọng

### B4d — Tiếp tục sau khi resolve

Sau mỗi `git rebase --continue`, rebase tự động chuyển sang commit tiếp theo. Nếu commit tiếp theo cũng conflict → lặp lại B4b.

---

## B5 — Fast-Forward Merge Vào Development

> Sau B3, nhánh developer đã được rebase lên development → merge sẽ là **fast-forward** (không tạo merge commit, history tuyến tính).

```bash
# Chuyển về development
git checkout development

# Fast-forward merge nhánh developer
git merge <tên-nhánh>
```

> Nếu rebase thành công, merge sẽ luôn là fast-forward (sạch, không conflict).

**Kết quả:**
```
✅ Fast-forward merge thành công!

   development hiện đã bao gồm toàn bộ commit từ <tên-nhánh>:
     a1b2c3d feat: tính năng X
     d4e5f6g feat: tính năng Y
     e7f8g9h feat: tính năng mới 1
     h0i1j2k fix: sửa lỗi mới
     l3m4n5o feat: tính năng mới 2
```

> **Nếu merge KHÔNG phải fast-forward:** Có thể development đã có commit mới từ lúc rebase → chạy lại `git pull origin development` trước khi merge, hoặc rebase lại nhánh developer.

---

## B6 — Kiểm Tra Build

Chạy build cho **từng project có file thay đổi**:

```powershell
# Ví dụ nếu có file thay đổi ở KetoanApi
dotnet build KetoanApi/KetoanApi.csproj /property:GenerateFullPaths=true /consoleloggerparameters:NoSummary 2>&1 | Where-Object { $_ -match "error CS" }
```

| Kết quả | Hành động |
|---------|----------|
| ✅ 0 lỗi | Tiếp tục B7 |
| ❌ Có lỗi CS | Sửa ngay — commit bổ sung `fix: sửa lỗi build sau merge từ <tên-nhánh>` |

> **Nếu sửa Infrastructure**: Cần rebuild tất cả project phụ thuộc (SsoApi, InvoiceApi, AdminApi...) vì chúng reference Infrastructure.

---

## B7 — Push Cả 2 Nhánh

```bash
# Push development
git push origin development

# Push nhánh developer (đã rebase, cần force-with-lease)
git push origin <tên-nhánh> --force-with-lease
```

> Dùng `--force-with-lease` cho nhánh developer vì đã rebase (thay đổi history). Cơ chế này an toàn: nếu có ai push lên nhánh từ lúc rebase, lệnh sẽ bị từ chối thay vì ghi đè mất code.

**Kết quả:**
```
✅ Push thành công!
   development:        đã push ✅
   <tên-nhánh>:        đã push (--force-with-lease) ✅
```

---

## Tóm Tắt Lệnh

> Thay `development-havn` bằng tên nhánh thực tế (BẮT BUỘC pattern `development-<tên>`).

```bash
# B0a — Validate tên nhánh
git fetch origin
git branch -r | grep "origin/development-"

# B0b — Kiểm tra working tree
git status --short
# Nếu dirty: git stash push -m "WIP trước rebase-merge từ development-havn"

# B1 — Phân tích commit
MERGE_BASE=$(git merge-base development origin/development-havn)
git log --oneline --no-merges $MERGE_BASE..origin/development-havn
git log --oneline --stat --no-merges $MERGE_BASE..origin/development-havn

# → review skill → PASS?

# B3 — Rebase nhánh developer lên development
git checkout development
git pull origin development
git checkout development-havn
git rebase origin/development
# → Git tự skip commit đã có, chỉ rebase commit mới
# → Nếu conflict: xử lý theo B4 → git rebase --continue
# → Nếu abort: git rebase --abort ; git stash pop (nếu đã stash)

# B5 — Fast-forward merge
git checkout development
git merge development-havn

# B6 — Build check
# → dotnet build → fix lỗi CS nếu có

# B7 — Push cả 2 nhánh
git push origin development
git push origin development-havn --force-with-lease

# Nếu đã stash ở B0b: git stash pop
```

---

## Xử Lý Inbox Khi Nhận Lệnh Từ Task

> **BẮT BUỘC:** Nếu lệnh đến từ Inbox Task, phải phản hồi inbox trong **mọi trường hợp**.
> Các lệnh `mcp__hub-mcp__inbox-*` bên dưới là MCP tool của server `hub-mcp` — chỉ dùng được nếu server này đã được kết nối trong Claude Code (tương tự cấu hình `.vscode/mcp.json`). Nếu chưa kết nối, báo cho user thay vì bỏ qua bước phản hồi inbox.
> ⚠️ Tên tool trong Claude Code dùng **2 dấu gạch dưới** (`mcp__hub-mcp__inbox-cancel`), khác bản Copilot ở `.github/skills` (`mcp_hub-mcp_inbox-cancel`) — gọi sai tên sẽ fail và làm treo inbox task.

### Trường hợp 1 — Từ chối (vi phạm skill nghiêm trọng)

```
mcp__hub-mcp__inbox-cancel
  taskId: <id>
  cancelReason: |
    Từ chối gộp code từ nhánh <tên-nhánh> vì vi phạm skill:
    - File: [đường dẫn]
    - Vi phạm: [mô tả chi tiết]
    - Skill liên quan: [tên skill]
    Yêu cầu developer sửa lại trước khi gửi lại.
```

### Trường hợp 2 — Thành công

```
mcp__hub-mcp__inbox-completed
  taskId: <id>
  result: |
    Đã rebase-merge thành công từ nhánh <tên-nhánh> → development.

    Commit bị skip (đã có trên development): <số lượng>
    Commit được rebase (thực sự mới): <số lượng>

    Danh sách commit mới:
    - <hash> <message>
    - <hash> <message>

    Kết quả review: Đạt / Có cảnh báo nhỏ (user cho phép bỏ qua)
    Conflict: Không có / Đã xử lý ([mô tả cách xử lý])
    Build: 0 lỗi CS trên tất cả project liên quan
    Đã push: development ✅ | <tên-nhánh> (--force-with-lease) ✅
```

### Trường hợp 3 — Abort (user chọn E)

```
mcp__hub-mcp__inbox-cancel
  taskId: <id>
  cancelReason: |
    Rebase-merge bị hủy theo yêu cầu. Lý do: [conflict không giải quyết được / user hủy].
    Trạng thái: git rebase --abort đã thực hiện, development và <tên-nhánh> không thay đổi.
```

---

## So Sánh Với Skill `git-merge-code-from-devs` (Cherry-pick)

| Tiêu chí | `merge-code-from-devs-rebase` (skill này) | `git-merge-code-from-devs` (cũ) |
|----------|-------------------------------------------|--------------------------------|
| Cơ chế | Rebase + fast-forward merge | Cherry-pick từng commit |
| Commit trùng | Git tự skip | Phải cherry-pick lại mỗi lần |
| Conflict giả | ✅ Không có | ❌ Có — commit hash khác |
| History | Tuyến tính, sạch | Commit nhân đôi |
| Author gốc | ✅ Giữ nguyên | ❌ Mất (cherry-pick tạo commit mới) |
| Dùng khi nào | **Gộp toàn bộ nhánh** developer | **Nhặt chọn lọc vài commit** cụ thể |

> **Khuyến nghị:** Dùng skill này (`merge-code-from-devs-rebase`) làm mặc định khi gộp toàn bộ nhánh developer. Chỉ dùng `git-merge-code-from-devs` (cherry-pick) khi cần nhặt chọn lọc commit.

---

## Quy Tắc Vàng

| ✅ ĐƯỢC | ❌ KHÔNG ĐƯỢC |
|---------|--------------|
| Làm việc trên `development` | Tác động vào `main` |
| `git rebase origin/development` trên nhánh dev | `git cherry-pick` để gộp toàn bộ nhánh |
| `git merge` fast-forward sau rebase | `git merge` không rebase trước (tạo merge commit) |
| Hỏi user khi conflict | Tự quyết định conflict có logic nghiệp vụ |
| Push `development` + `--force-with-lease` nhánh dev | Push `--force` (ghi đè không kiểm tra) |
| Đóng inbox trong mọi trường hợp | Để inbox treo khi đã xử lý xong |
| Build check sau merge | Merge xong không build kiểm tra |
| Bỏ qua vi phạm nhỏ nếu user cho phép | Bỏ qua vi phạm nghiêm trọng (throw exception trong service, gọi repo từ controller, vi phạm kiến trúc) |
| Gộp code từng nhánh tuần tự | Merge/rebase nhiều nhánh cùng lúc |
| Dừng ngay commit đầu tiên có conflict | Tiếp tục rebase khi chưa resolve xong |
| Rebase-first làm mặc định cho gộp toàn bộ nhánh | Cherry-pick làm mặc định (chỉ dùng cherry-pick cho chọn lọc commit) |
