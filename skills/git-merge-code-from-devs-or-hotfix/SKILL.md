---
name: git-merge-code-from-devs-or-hotfix
description: "Quy trình nhặt (cherry-pick) code từ nhánh developer (development-*) hoặc nhánh hotfix (hotfix/*) vào nhánh development. Bao gồm: validate tên nhánh (2 pattern), kiểm tra tính năng mới, review tuân thủ skill BE, cherry-pick từng commit, xử lý conflict. BẮT BUỘC review trước khi cherry-pick — không tự nhặt code nếu chưa review xong."
---

# Nhặt Code Từ Developer/Hotfix → Development (Cherry-Pick An Toàn)

> ⚠️ **TUYỆT ĐỐI KHÔNG tác động vào nhánh `main`** trong toàn bộ quy trình này.  
> Chỉ làm việc với: `development` (nhánh nhận) và nhánh nguồn (`development-*` hoặc `hotfix/*`).

> **QUY ƯỚC ĐẶT TÊN:** Skill hỗ trợ **2 loại nhánh nguồn**:
> - **Developer branch:** BẮT BUỘC pattern `development-<tên>` (ví dụ: `development-havn`, `development-hoang`)
> - **Hotfix branch:** BẮT BUỘC pattern `hotfix/*` (ví dụ: `hotfix/invoice-v1.5.7.4-fix-reenqueue-casec`)
>
> Nhánh có thể **chỉ tồn tại trên remote** (chưa checkout về local) — hoàn toàn hợp lệ, skill dùng `origin/` toàn bộ.

> **NGUYÊN TẮC:** Validate tên (2 pattern) → Review trước → Xác nhận → Cherry-pick từng commit (không merge) → Xử lý conflict → Build check → Push

---

## Hai Trường Hợp Sử Dụng

| Trường hợp | Nhánh nguồn | Khi nào dùng |
|------------|-------------|--------------|
| **Developer** | `development-<tên>` | Lập trình viên hoàn thành tính năng, cần đưa code vào development |
| **Hotfix** | `hotfix/*` | Hotfix đã deploy production (merge vào main), cần đồng bộ ngược fix về development |

> **Lưu ý với hotfix:** Skill này chỉ cherry-pick code từ hotfix → development. Việc merge hotfix → main được xử lý riêng bởi script `git-release.ps1` khi build Docker. Xem [git-tao-hotfix](../git-tao-hotfix/SKILL.md) và [build-docker](../build-docker/SKILL.md).

---

## Tại sao Cherry-pick thay vì Merge?

| Cơ chế | Merge (`git merge`) | Cherry-pick (`git cherry-pick`) |
|--------|---------------------|--------------------------------|
| Cách hoạt động | Gộp toàn bộ lịch sử nhánh nguồn vào development | Nhặt từng commit riêng lẻ đưa vào development |
| Rủi ro mất code | ⚠️ Cao — merge commit có thể đè code development nếu conflict xử lý sai | ✅ Thấp — từng commit được xử lý độc lập, dừng ngay nếu có conflict |
| Commit history | Tạo merge commit, khó revert từng tính năng | Giữ từng commit riêng, dễ revert nếu cần |
| Kiểm soát | Lấy tất cả hoặc không gì cả | Chọn lọc commit cần lấy, bỏ qua commit không mong muốn |
| Xử lý conflict | 1 lần duy nhất — dễ bỏ sót | Từng commit một — phát hiện chính xác commit gây conflict |

> **Kết luận:** Cherry-pick an toàn hơn merge vì kiểm soát được từng thay đổi, phát hiện conflict chính xác theo từng commit, và dễ dàng bỏ qua commit không liên quan.

---

## Quy Trình Tổng Quan

```
B0: Validate + working tree → B1: Phân tích commit cần nhặt → B2: Review skill → B3: Cherry-pick từng commit → B4: Conflict? → B5: Build check → B6: Push
```

---

## B0 — Validate Tên Nhánh + Kiểm Tra Working Tree (BẮT BUỘC)

### Bước 0a — Validate tên nhánh

Nhánh nguồn phải khớp **1 trong 2 pattern**:

| Pattern | Ví dụ |
|---------|-------|
| `development-<tên>` | `development-havn`, `development-hoang` |
| `hotfix/*` | `hotfix/invoice-v1.5.7.4-fix-reenqueue-casec` |

```bash
# Kiểm tra nhánh có tồn tại trên remote không
git fetch origin

# Kiểm tra cả 2 loại nhánh
git branch -r | grep "origin/development-"
git branch -r | grep "origin/hotfix/"
```

| Trường hợp | Hành động |
|-----------|----------|
| Tên nhánh khớp `development-<tên>` hoặc `hotfix/*` và tồn tại trên `origin` | ✅ Tiếp tục B0b |
| Tên nhánh KHÔNG khớp cả 2 pattern | 🚫 **DỪNG NGAY** — báo lỗi bên dưới |
| Nhánh không tồn tại trên remote | 🚫 **DỪNG NGAY** — báo lỗi bên dưới |

**Nếu sai pattern hoặc không tồn tại:**
```
❌ DỪNG — Nhánh "<tên-nhập-vào>" không hợp lệ.

Quy ước: chỉ nhặt code từ 2 loại nhánh:
  1. development-<tên_lập_trình_viên>  (ví dụ: development-havn, development-hoang)
  2. hotfix/*                          (ví dụ: hotfix/invoice-v1.5.7.4-fix-casec)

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
git stash push -m "WIP trước cherry-pick từ <tên-nhánh>"
```

> **Khi nào lấy lại stash:**
> - Sau B5 hoàn thành (không abort): `git stash pop`
> - Nếu abort ở B4 (chọn E): `git stash pop` ngay sau `git cherry-pick --abort`

---

## B1 — Phân Tích Commit Cần Nhặt

> Dùng `origin/<tên-nhánh>` — nhánh nguồn không cần checkout về local.

### B1a — Tìm merge-base (điểm chung gần nhất)

```bash
# Xác định điểm chung giữa development và nhánh nguồn
MERGE_BASE=$(git merge-base development origin/<tên-nhánh>)
echo "Merge-base: $MERGE_BASE"
```

### B1b — Liệt kê commit cần cherry-pick

```bash
# Xem tất cả commit trên nhánh nguồn mà development chưa có
git log --oneline --no-merges $MERGE_BASE..origin/<tên-nhánh>

# Xem chi tiết từng commit (message + file thay đổi)
git log --oneline --stat --no-merges $MERGE_BASE..origin/<tên-nhánh>
```

**Báo cáo cho user:**
```
📋 Commit sẽ được nhặt về development (từ cũ nhất → mới nhất):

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
# File nào bị sửa ở CẢ development VÀ nhánh nguồn (từ merge-base)?
git diff --name-only $MERGE_BASE..development > /tmp/dev_files.txt
git diff --name-only $MERGE_BASE..origin/<tên-nhánh> > /tmp/devbranch_files.txt

# File xuất hiện ở cả 2 danh sách → nguy cơ conflict cao
```

> **Đánh giá rủi ro:**
> - 🟢 Không có file trùng → an toàn tuyệt đối, cherry-pick sẽ sạch
> - 🟡 Có file trùng → **báo cáo danh sách cho user** trước khi tiếp tục
> - 🔴 Nhiều file trùng + cùng dự án → cảnh báo mạnh, khuyến nghị rebase trước

---

## B2 — Review Tuân Thủ Skill

> Dùng tool `Read` đọc từng file mới/sửa. **Nếu vi phạm nghiêm trọng → DỪNG, không cherry-pick.**

### Mapping loại file → skill cần check

| Loại file | Skill kiểm tra |
|-----------|---------------|
| `Controllers/**/*.cs` | `create-backend-api` |
| `Services/**/*.cs` | `create-backend-api` + `error-code-management` |
| `DTOs/**/*.cs` | `create-backend-api` + `enum-definition` |
| `Middlewares/**/*.cs` | `authenticate-jwt` |
| `Infrastructure/MongoDb/**` | `mongodb` |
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

**⚠️ WARN nhỏ** (thiếu comment, log format chưa chuẩn...) → Tiếp tục cherry-pick nhưng liệt kê cảnh báo trong báo cáo cuối.

---

## B3 — Cherry-pick Từng Commit Vào Development

### B3a — Chuẩn bị development

```bash
# Chuyển về development, pull mới nhất
git checkout development
git pull origin development
```

### B3b — Cherry-pick toàn bộ commit (từ cũ → mới)

```bash
# Cherry-pick TẤT CẢ commit từ merge-base đến tip của nhánh nguồn
# (git tự sắp xếp theo thứ tự thời gian: cũ nhất → mới nhất)
git cherry-pick $MERGE_BASE..origin/<tên-nhánh>
```

> Cú pháp `$MERGE_BASE..origin/<tên-nhánh>` tự động cherry-pick toàn bộ commit trong khoảng đó, theo đúng thứ tự thời gian. Commit merge sẽ tự động bị bỏ qua.

**Hoặc cherry-pick từng commit thủ công (nếu cần bỏ qua commit không mong muốn):**

```bash
# Cherry-pick theo thứ tự từ cũ → mới
git cherry-pick a1b2c3d  # Commit 1
git cherry-pick d4e5f6g  # Commit 2
# Bỏ qua g7h8i9j (chore không cần thiết)
git cherry-pick j9k0l1m  # Commit 4
```

### B3c — Bỏ qua commit không mong muốn

| Commit type | Có nên cherry-pick? |
|-------------|---------------------|
| `feat:`, `fix:`, `refactor:` | ✅ Luôn nhặt |
| `chore:`, `style:`, `docs:` | ⚠️ Hỏi user — thường bỏ qua |
| `WIP:`, `tmp:`, `test: debug` | ❌ Bỏ qua |

> **Quy tắc:** Nếu nghi ngờ 1 commit có cần thiết không → **hỏi user trước khi bỏ qua**.

---

## B4 — Xử Lý Conflict Cherry-pick (nếu có)

> Cherry-pick dừng ở commit đầu tiên gây conflict — các commit sau chưa được áp dụng.

### B4a — Phát hiện conflict

```bash
# Xem trạng thái cherry-pick hiện tại
git status

# Xem file đang conflict
git diff --name-only --diff-filter=U
```

### B4b — Báo cáo cho user

```
⚠️ CONFLICT — Cherry-pick dừng tại commit:
  <commit-hash> <commit-message>

File conflict:
  [đường dẫn file 1]
  [đường dẫn file 2]

Các commit còn lại CHƯA được áp dụng:
  <commit-hash> <commit-message>
  ...

Bạn muốn xử lý thế nào?
  [A] Giữ code development (bỏ thay đổi của commit này) → git checkout --ours + continue
  [B] Dùng code nhánh nguồn (ghi đè development) → git checkout --theirs + continue
  [C] Merge thủ công — agent đọc cả 2 bên và đề xuất
  [D] Bỏ qua commit này — git cherry-pick --skip
  [E] Abort toàn bộ cherry-pick — git cherry-pick --abort (quay lại trạng thái trước B3)
```

### B4c — Thực thi lựa chọn

```bash
# A — Giữ development
git checkout --ours <file>
git add <file>
git cherry-pick --continue

# B — Dùng nhánh nguồn
git checkout --theirs <file>
git add <file>
git cherry-pick --continue

# C — Merge thủ công
# Dùng tool Read → tool Edit xóa conflict markers → git add <file>
# ⚠️ Với file .cs: KHÔNG tự quyết định logic nghiệp vụ — phải hỏi user nếu không rõ
git cherry-pick --continue

# D — Bỏ qua commit này (không áp dụng, tiếp tục commit tiếp theo)
git cherry-pick --skip

# E — Abort toàn bộ
git cherry-pick --abort
# Nếu đã stash ở B0 → lấy lại code:
git stash pop
```

> **Lưu ý file đặc biệt khi conflict:**
> - `*.csproj`: Chọn A hoặc B — không merge thủ công (dễ gây lỗi PackageReference)
> - `appsettings.*.json`: Hỏi user — có thể chứa config môi trường khác nhau
> - `Program.cs`: Merge thủ công cẩn thận — thứ tự DI registration quan trọng

### B4d — Tiếp tục sau khi resolve

Sau mỗi `git cherry-pick --continue`, cherry-pick tự động chuyển sang commit tiếp theo. Nếu commit tiếp theo cũng conflict → lặp lại B4b.

---

## B5 — Kiểm Tra Build Sau Cherry-pick

Chạy build cho **từng project có file thay đổi**:

```powershell
# Ví dụ nếu có file thay đổi ở SsoApi và Infrastructure
dotnet build SsoApi/SsoApi.csproj /property:GenerateFullPaths=true /consoleloggerparameters:NoSummary 2>&1 | Where-Object { $_ -match "error CS" }

dotnet build Infrastructure/Infrastructure.csproj /property:GenerateFullPaths=true /consoleloggerparameters:NoSummary 2>&1 | Where-Object { $_ -match "error CS" }
```

Hoặc chạy `dotnet build` trên project chứa các file .cs vừa cherry-pick.

| Kết quả | Hành động |
|---------|----------|
| ✅ 0 lỗi | Tiếp tục B6 |
| ❌ Có lỗi CS | Sửa ngay — commit bổ sung `fix: sửa lỗi build sau cherry-pick từ <tên-nhánh>` |

> **Nếu sửa Infrastructure**: Cần rebuild tất cả project phụ thuộc (SsoApi, InvoiceApi, AdminApi...) vì chúng reference Infrastructure.

---

## B6 — Push Development

```bash
# Push development lên remote
git push origin development

# Đồng bộ ngược lại nhánh nguồn để họ có code mới nhất
git push origin development:<tên-nhánh>
```

> Bước push về nhánh nguồn giúp đồng bộ, tránh conflict lần sau.

---

## Tóm Tắt Lệnh

### Trường hợp 1: Nhánh Developer (`development-<tên>`)

```bash
# B0 — Validate
git fetch origin
git branch -r | grep "origin/development-"
git status --short
# Nếu dirty: git stash push -m "WIP trước cherry-pick"

# B1 — Phân tích
MERGE_BASE=$(git merge-base development origin/development-havn)
git log --oneline --no-merges $MERGE_BASE..origin/development-havn
git log --oneline --stat --no-merges $MERGE_BASE..origin/development-havn

# → review skill → PASS?

# B3 — Cherry-pick
git checkout development
git pull origin development
git cherry-pick $MERGE_BASE..origin/development-havn

# → nếu conflict: xử lý theo B4 → git cherry-pick --continue
# → nếu abort: git cherry-pick --abort ; git stash pop

# B5 — Build check
# → dotnet build

# B6 — Push
git push origin development
git push origin development:development-havn
git stash pop  # nếu đã stash
```

### Trường hợp 2: Nhánh Hotfix (`hotfix/*`)

```bash
# B0 — Validate
git fetch origin
git branch -r | grep "origin/hotfix/"
git status --short
# Nếu dirty: git stash push -m "WIP trước cherry-pick từ hotfix"

# B1 — Phân tích
MERGE_BASE=$(git merge-base development origin/hotfix/invoice-v1.5.7.4-fix-casec)
git log --oneline --no-merges $MERGE_BASE..origin/hotfix/invoice-v1.5.7.4-fix-casec
git log --oneline --stat --no-merges $MERGE_BASE..origin/hotfix/invoice-v1.5.7.4-fix-casec

# → review skill → PASS?

# B3 — Cherry-pick
git checkout development
git pull origin development
git cherry-pick $MERGE_BASE..origin/hotfix/invoice-v1.5.7.4-fix-casec

# → nếu conflict: xử lý theo B4 → git cherry-pick --continue
# → nếu abort: git cherry-pick --abort ; git stash pop

# B5 — Build check
# → dotnet build

# B6 — Push
git push origin development
git push origin development:hotfix/invoice-v1.5.7.4-fix-casec
git stash pop  # nếu đã stash
```

---

## Xử Lý Inbox Khi Nhận Lệnh Từ Task

> **BẮT BUỘC:** Nếu lệnh đến từ Inbox Task, phải phản hồi inbox trong **mọi trường hợp**.

### Trường hợp 1 — Từ chối (vi phạm skill nghiêm trọng)

```
mcp__hub-mcp__inbox-cancel
  taskId: <id>
  cancelReason: |
    Từ chối nhặt code từ nhánh <tên-nhánh> vì vi phạm skill:
    - File: [đường dẫn]
    - Vi phạm: [mô tả chi tiết]
    - Skill liên quan: [tên skill]
    Yêu cầu sửa lại trước khi gửi lại.
```

### Trường hợp 2 — Thành công

```
mcp__hub-mcp__inbox-completed
  taskId: <id>
  result: |
    Đã cherry-pick thành công từ nhánh <tên-nhánh> → development.

    Commit đã nhặt:
    - <hash> <message>
    - <hash> <message>

    Kết quả review: Đạt / Có cảnh báo nhỏ (user cho phép bỏ qua)
    Conflict: Không có / Đã xử lý ([mô tả cách xử lý])
    Build: 0 lỗi CS trên tất cả project liên quan
    Đã push: development ✅ | <tên-nhánh> ✅
```

### Trường hợp 3 — Abort (user chọn E)

```
mcp__hub-mcp__inbox-cancel
  taskId: <id>
  cancelReason: |
    Cherry-pick bị hủy theo yêu cầu. Lý do: [conflict không giải quyết được / user hủy].
    Trạng thái: git cherry-pick --abort đã thực hiện, nhánh development không thay đổi.
```

---

## Quy Tắc Vàng

| ✅ ĐƯỢC | ❌ KHÔNG ĐƯỢC |
|---------|--------------|
| Làm việc trên `development` | Tác động vào `main` |
| `git cherry-pick` từng commit | `git merge` nguyên nhánh |
| Dùng `$MERGE_BASE..origin/<nhánh>` | Cherry-pick không qua merge-base |
| Hỏi user khi conflict | Tự quyết định conflict có logic nghiệp vụ |
| Push về cả 2 nhánh sau cherry-pick | Chỉ push `development` mà quên nhánh nguồn |
| Đóng inbox trong mọi trường hợp | Để inbox treo khi đã xử lý xong |
| Build check sau cherry-pick | Cherry-pick xong không build kiểm tra |
| Bỏ qua vi phạm nhỏ nếu user cho phép | Bỏ qua vi phạm nghiêm trọng (throw exception trong service, gọi repo từ controller, vi phạm kiến trúc) |
| Nhặt code từng nhánh tuần tự | Cherry-pick nhiều nhánh cùng lúc |
| Dừng ngay commit đầu tiên có conflict | Tiếp tục cherry-pick khi chưa resolve xong |
| Với hotfix: dùng skill này để sync ngược về dev | Với hotfix: merge thẳng vào main (đã có `git-release.ps1` lo) |
