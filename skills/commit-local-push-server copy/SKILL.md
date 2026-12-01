---
name: commit-local-push-server
description: "Commit local & push server. Dùng khi: hoàn thành tính năng, sửa bug, refactor, cập nhật governance. Push khi đủ 3 commit hoặc yêu cầu push ngay."
---

# Commit & Push — Sasuco

> Commit ngay sau khi hoàn thành. Push khi tổng ≥3 commit chưa lên server. Luôn làm trên nhánh `development` (không `main`).
> Scripts tại: `.claude/skills/commit-local-push-server/scripts/`

---

## Scripts

| Script | Chức năng |
|--------|----------|
| `switch-to-development.ps1 -Scope <all\|repo1,repo2>` | Switch tất cả repos về `development` |
| `status-all.ps1 -Scope <all\|repo1,repo2>` | Xem branch + changes + unpushed |
| `push-if-ready.ps1 -Scope <all\|repo1,repo2> [-Force]` | Push (cần ≥3 commit hoặc `-Force`) |
| `clean-memory-for-vscode.mjs` | Dọn zombie powershell.exe + WebView2 thừa trước commit (giải phóng RAM) |

Đường dẫn gốc: `$scripts = "$root\.claude\skills\commit-local-push-server\scripts"`

---

## B0 — Scope & Switch Nhánh

| Argument | Repos |
|----------|-------|
| `all` | Tất cả `sasuco-*` (trừ `sasuco-core` — nhánh `main`, không commit hàng ngày) **+ 5 portal repo** bên dưới |
| `sasuco-invoice` | 1 repo |
| `sasuco-invoice,sasuco-sso` | Nhiều repo (phẩy) |
| `InvoicePortal` | Repo FE độc lập `jdx-portal-invoice`, junction tại `sasuco-invoice\InvoicePortal` |
| `jpay-portal` | Repo FE độc lập `jdx-portal-jpay`, junction tại `sasuco-jpay\jpay-portal` |
| `PartnerPortal` | Repo FE độc lập `jdx-portal-partner`, junction tại `sasuco-partner\PartnerPortal` |
| `KiemThuPortal` | Repo FE độc lập `jdx-portal-kiemthu`, junction tại `sasuco-kiemthu\KiemThuPortal` |
| `AdminPortal` | Repo FE độc lập `jdx-portal-admin`, junction tại `sasuco-admin\AdminPortal` |

### ⚠️ Portal repos (Junction) — thư mục ảo trỏ vào repo Git độc lập

`InvoicePortal` (`sasuco-invoice\InvoicePortal`), `jpay-portal` (`sasuco-jpay\jpay-portal`), `PartnerPortal` (`sasuco-partner\PartnerPortal`), `KiemThuPortal` (`sasuco-kiemthu\KiemThuPortal`) và `AdminPortal` (`sasuco-admin\AdminPortal`) là **Junction** trỏ vào module FE tương ứng tại `K:\Jdx-Portal\src\modules\{Name}App` — mỗi module đó **là 1 repo Git độc lập** (`jdx-portal-invoice`, `jdx-portal-jpay`, `jdx-portal-partner`, `jdx-portal-kiemthu`, `jdx-portal-admin`), khác hẳn repo `sasuco-{project}` chứa nó.

- 3 script (`switch-to-development.ps1`, `status-all.ps1`, `push-if-ready.ps1`) đã tự động thêm 5 portal repo này vào danh sách xử lý (qua `.git` resolve xuyên junction) — coi như 1 repo ngang hàng với các `sasuco-*`, **KHÔNG lồng vào scope của repo cha**.
- **Bắt buộc**: repo cha (`sasuco-invoice`, `sasuco-jpay`, `sasuco-partner`, `sasuco-kiemthu`, `sasuco-admin`) phải có dòng ignore junction này trong `.gitignore` (đã cấu hình sẵn: `InvoicePortal` / `jpay-portal/` / `PartnerPortal/` / `KiemThuPortal` / `AdminPortal/`) — tránh git repo cha quét/track trùng lặp dữ liệu của repo con qua junction. Thêm portal mới cho project khác → **bắt buộc** thêm dòng ignore tương ứng vào `.gitignore` của repo cha đó trước khi commit.
- Commit nội dung sửa trong `{Name}Portal` → luôn commit vào repo Git của chính nó (`jdx-portal-{project}`), KHÔNG commit vào repo `sasuco-{project}`.

```powershell
# Switch về development — tự động kiểm tra và báo lỗi nếu có local changes chưa commit
& "$scripts\switch-to-development.ps1" -Scope $scope
```

---

## B0.5 — Dọn Process Thừa (giải phóng RAM)

```powershell
node "$scripts\clean-memory-for-vscode.mjs"          # an toan: zombie ps + WebView2 thua
node "$scripts\clean-memory-for-vscode.mjs" --all    # them WebView2 VS Code (Copilot tu restart)
```

- **Phase 1**: Kill zombie powershell.exe (cha là Code.exe cũ, không phải cửa sổ hiện tại)
- **Phase 2**: Kill WebView2 thừa từ Windows Widgets / M365Copilot / SearchHost / Explorer
- **Phase 3** (`--all`): Kill msedge.exe của VS Code → Copilot tự restart sau vài giây
- Chạy trước commit để giảm tải RAM, tránh OOM khi build

---

## B1 — Kiểm Tra Trước Commit *(per-repo)*

**1a. Thời gian sửa file `.cs`** — nếu `LastWriteTime` khớp agent → tiếp tục; nếu bị nguồn khác sửa sau → ⚠️ dừng báo user.

**1b. Build** (chỉ khi có thay đổi `.cs`; bỏ qua nếu chỉ `.md`/`.json`/`.github/`):

```powershell
dotnet build <Project>.csproj /property:GenerateFullPaths=true /consoleloggerparameters:NoSummary 2>&1 |
    Where-Object { $_ -match "error CS" }
```

- ✅ Không lỗi → tiếp tục
- ❌ Có lỗi → sửa hết trước, không commit code lỗi

---

## B2 — Commit

```powershell
foreach ($r in $targetRepos) {
    $changes = git -C $r.FullName status --short
    if (-not $changes) { continue }  # bỏ qua repo sạch
    git -C $r.FullName status --short   # hiển thị changes
    git -C $r.FullName add <files>
    git -C $r.FullName commit -m "<type>(<scope>): <mô tả tiếng Việt>"
}
```

### Message format: `<type>(<scope>): <mô tả>`

| Type | Scope |
|------|-------|
| `feat` — tính năng mới | `invoice-api` / `sso-api` / `admin-api` / `base-index` / `ketoan-hkd` |
| `fix` — sửa bug | `kiemthu` / `taisan` / `partner-api` / `bhxh-api` / `crm-api` |
| `refactor` — cải tiến code | `infra` (Infrastructure) / `share` (Share) |
| `docs` — tài liệu, skill | `governance` (`.github/` — instructions, skills, ADR) |
| `chore` — config, csproj, NuGet | *(scope tương ứng với project)* |
| `fix`/`feat`/`docs` (portal FE, chuẩn React/TS riêng) | `invoice-portal` (`InvoicePortal`) / `jpay-portal` (`jpay-portal`) / `partner-portal` (`PartnerPortal`) / `kiemthu-portal` (`KiemThuPortal`) / `admin-portal` (`AdminPortal`) |

> Nhiều project độc lập → commit riêng từng repo, không gộp chung.

---

## B3 — Push

```powershell
& "$scripts\status-all.ps1" -Scope $scope    # xem tổng unpushed
```

- User nói `"push ngay"` / `"push luôn"` → `push-if-ready.ps1 -Force`
- Tổng **< 3** commit → dừng. Báo: "Tổng hiện có [n] commit chưa push."
- Tổng **≥ 3** commit → `push-if-ready.ps1 -Scope $scope`

---

## Quy Tắc

| ✅ | ❌ |
|----|----|
| Commit từng repo riêng | Gộp nhiều repo 1 commit |
| Push khi ≥3 commit hoặc yêu cầu rõ | Push từng commit nhỏ |
| Message tiếng Việt `type(scope): mô tả` | Message "update", "fix" chung chung |
| Build sạch rồi commit | Commit code lỗi `error CS` |
| Bỏ build khi chỉ `.md`/`.json` | Build cho file docs |
| `all` để xử lý toàn bộ | Bỏ sót repo có changes |
