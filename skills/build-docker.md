---
name: build-docker
description: |
  Build Docker images cho các microservice Sasuco. Dùng khi: build docker, build image, build ssoapi, build all docker, build production image, docker build tất cả project, build và push image lên Docker Hub, build một project cụ thể. Hỗ trợ build 1 project hoặc tất cả cùng lúc.

  Cách gọi:
    build docker <alias>                (vd: build docker sso, build docker admin)
    build all docker                    (build tất cả project)
    build docker <alias> production     (build production — mặc định Development)

  Args:
    <alias>    : sso | admin | kiemthu | accounting | partner | invoice | gate | taisan | crm | syncmongoch | quytrinh | muahang | kho | all
                 (baseindex đã DEPRECATED)
    môi trường : Development (mặc định) | Production — nói "production" để build production

  Nguồn: đồng bộ thủ công từ .github/skills/build-docker/SKILL.md (bản gốc dùng chung với GitHub Copilot).
  Scripts và dữ liệu version KHÔNG copy — vẫn nằm tại .github/skills/build-docker/scripts/ và .github/skills/build-docker/versions/, được gọi bằng đường dẫn tuyệt đối từ workspace root.
---

# Build Docker — Sasuco Microservices

## Danh sách project

| Alias      | Repo folder         | ImageName         | Dockerfile path                   |
|------------|---------------------|-------------------|-----------------------------------|
| `sso`      | `sasuco-sso`        | `ssoapi`          | `SsoApi\Docker\Dockerfile`        |
| `admin`     | `sasuco-admin`      | `admin-api`        | `AdminApi\Docker\Dockerfile`      |
| `kiemthu`  | `sasuco-kiemthu`    | `kiemthuapi`      | `KiemThuApi\Docker\Dockerfile`    |
| `accounting` | `sasuco-accounting` | `ketoan-api`      | `KetoanApi\Docker\Dockerfile`     |
| ~~`baseindex`~~ | `sasuco-baseindex`  | `baseindexapi`    | `BaseIndexApi\Docker\Dockerfile`  | ⛔ DEPRECATED |
| `partner`  | `sasuco-partner`    | `partner-api`     | `PartnerApi\Docker\Dockerfile`    |
| `invoice`  | `sasuco-invoice`    | `invoiceapi`      | `InvoiceApi\Docker\Dockerfile`    |
| `gate`     | `sasuco-invoice`    | `invoicegate`     | `InvoiceGate\Docker\Dockerfile`   |
| `taisan`   | `sasuco-taisan`     | `taisanapi`       | `TaiSanApi\Docker\Dockerfile`     |
| `crm`      | `sasuco-crm`        | `crmapi`          | `CrmApi\Docker\Dockerfile`        |
| `syncmongoch` | `sasuco-syncMongo2Clickhouse` | `sync-mongo-ch-api` | `SyncMongoCHApi\Docker\Dockerfile` |
| `quytrinh` | `sasuco-quytrinh\quytrinh-backend` | `quytrinhapi` | `QuyTrinhApi\Docker\Dockerfile` |
| `muahang`  | `sasuco-muahang\muahang-backend`  | `muahangapi`  | `MuaHangApi\Docker\Dockerfile`  |
| `kho`      | `sasuco-kho\kho-backend`          | `khoapi`      | `KhoApi\Docker\Dockerfile`      |
| `quytrinhportal` | `sasuco-quytrinh\quytrinh-portal` | `quytrinh-portal` | (BuildDocker `projects\quytrinhportal\Dockerfile`, basePath `/quytrinh/`) |
| `muahangportal`  | `sasuco-muahang\muahang-portal`   | `muahang-portal`  | (BuildDocker `projects\muahangportal\Dockerfile`, basePath `/muahang/`) |
| `khoportal`      | `sasuco-kho\kho-portal`           | `kho-portal`      | (BuildDocker `projects\khoportal\Dockerfile`, basePath `/kho/`) |

> 3 module mới (quytrinh/muahang/kho): backend có Dockerfile trong thư mục con `<x>-backend`, build context = `<x>-backend` (chứa `nuget.config`, `local-packages/`), tức dạng `UseRepoContext`. Alias portal chỉ là quy ước tên — `BuildDocker` (ngoài workspace, rule 03 skill `cach-tach-module-portal`) chưa có dự án portal, và bảng trong `scripts/build-all.ps1`/`build-one.ps1`/`portainer-update.ps1` (cả `.claude` lẫn `.github`) chưa được thêm alias mới → chưa build được bằng script cho đến khi đồng bộ.

- Docker Hub username: `havn1184`
- Export dir Development: `D:\Docker\Images\InvoiceSystem\Development`
- Export dir Production: `D:\Docker\Images\InvoiceSystem\Production`
- Build context: workspace root (tất cả project trừ admin); admin dùng repo root `sasuco-admin/` (đã tách khỏi sasuco-core)

### Tên thường gọi → Alias

Khi user nói "invoiceapi", "ssoapi", "partnerapi" — agent phải map về alias đúng:

| Tên thường gọi | Alias |
|-----------------|-------|
| `invoiceapi` | `invoice` |
| `ssoapi` | `sso` |
| `partnerapi` | `partner` |
| `adminapi` / `admin-api` | `admin` |
| `crmapi` | `crm` |
| `taisanapi` | `taisan` |
| `ketoanapi` / `ketoan-hkd-api` | `accounting` |
| ~~`baseindexapi`~~ | `baseindex` | ⛔ DEPRECATED |
| `kiemthuapi` | `kiemthu` |
| `invoicegate` | `gate` |
| `syncmongochapi` | `syncmongoch` |
| `quytrinhapi` / `quytrinh-api` | `quytrinh` |
| `muahangapi` / `muahang-api` | `muahang` |
| `khoapi` / `kho-api` | `kho` |
| `quytrinh-portal` / `quytrinhportal` | `quytrinhportal` |
| `muahang-portal` / `muahangportal` | `muahangportal` |
| `kho-portal` / `khoportal` | `khoportal` |

---

## Quản lý phiên bản (Production)

Version files lưu tại `.github/skills/build-docker/versions/` — mỗi project 1 file:

```
versions/
  sso.txt          ← LAST_MAIN=1.0.5 / LAST_FULL=1.0.5.2
  admin.txt
  kiemthu.txt
  accounting.txt
  ~~baseindex.txt~~
  partner.txt
  invoice.txt
  gate.txt
```

**Format version:**
| Loại | Format | Ví dụ |
|------|--------|-------|
| Phát hành mới | `x.x.x` | `1.0.6`, `1.1.0` |
| Fix bug | `x.x.x.z` (z = 1–9) | `1.0.5.1`, `1.0.5.2` |

**Logic tự động gợi ý:**
- Phát hành mới: `LAST_MAIN` tăng patch → `1.0.5` → gợi ý `1.0.6`
- Fix bug: nếu `LAST_FULL` là `x.x.x` → gợi ý `x.x.x.1`; nếu là `x.x.x.z` → gợi ý `x.x.x.(z+1)`

Lịch sử build tự động được append vào `versions/<alias>.log`.

---

## Ghi nhận version vào KiemThuApi (sau mỗi build)

> KiemThuApi là nơi lưu trữ + quản lý + tra cứu version code tập trung (collection `kiemthu_release_versions` + `kiemthu_release_documents`). Sau mỗi build thành công, agent **BẮT BUỘC** ghi nhận qua MCP tool `release-version-create` (nhóm tool `release-version-*` của KiemThuApi).

### ⚡ Dùng script tự động `record-version.ps1` (khuyến nghị — tiết kiệm token)

Script `.github\skills\build-docker\scripts\record-version.ps1` tự động: thu thập git log (title/content/changes/filesChanged) → gọi MCP `release-version-create` → gắn tài liệu nc_* → in kết quả.

```powershell
# Development (tự chuẩn hóa lastversion, không hỏi user):
.\.github\skills\build-docker\scripts\record-version.ps1 -Project kiemthu -Env Development

# Development + gắn kèm tài liệu nâng cấp nc_* (0..n file):
.\.github\skills\build-docker\scripts\record-version.ps1 -Project kiemthu -Env Development -DocFile "sasuco-kiemthu\Docs\Nâng-cấp\20260806-nc_quan-ly-version-release.md"

# Production — versionTag do USER QUYẾT ĐỊNH qua Luồng B (agent hỏi trước khi chạy):
.\.github\skills\build-docker\scripts\record-version.ps1 -Project invoice -Env Production -ReleaseType new -VersionTag 1.6.2
.\.github\skills\build-docker\scripts\record-version.ps1 -Project invoice -Env Production -ReleaseType fix -VersionTag 1.6.1.1 -DocFile "sasuco-invoice\Docs\Nâng-cấp\nc_xxx.md"

# Ghi đè MCP endpoint/key (mặc định đọc từ .vscode/mcp.json):
.\.github\skills\build-docker\scripts\record-version.ps1 -Project kiemthu -Env Development -McpUrl "http://localhost:5200/mcp" -McpKey "<key>"
```

**Tham số chính:**
| Tham số | Mô tả |
|---------|-------|
| `-Project` | Alias dự án (sso, admin, kiemthu, accounting, partner, invoice, gate, taisan, crm, syncmongoch) |
| `-Env` | `Development` (mặc định) / `Production` |
| `-ReleaseType` | `new` (release) / `fix` (hotfix) — chỉ Production |
| `-VersionTag` | Production BẮT BUỘC (do user quyết định); Development bỏ trống → `lastversion` |
| `-DocFile` | File nc_*.md gắn kèm (0..n lần) — docType=Upgrade |
| `-McpUrl` / `-McpKey` | Ghi đè (mặc định đọc `.vscode/mcp.json` server `hub-mcp`) |

> **Lưu ý kỹ thuật script:** file script phải lưu **UTF-8 BOM** (PS 5.1 đọc sai không-BOM); gọi MCP phải gửi body **UTF-8 bytes** (không dùng `-Body <string>` vì PS 5.1 encode ANSI → server 500 `DecoderFallbackException`); `mcp.json` có comment `//` nên script parse bằng regex thay vì `ConvertFrom-Json`.

### Thủ công qua MCP (fallback khi script lỗi)

#### Production (đánh số version)

1. **Chạy Luồng B — hỏi user quyết định version:** gọi `release-version-recent` (lấy 5 bản gần nhất) + `release-version-next` (build release) hoặc `release-version-next-hotfix` (build hotfix) → hiển thị cho user → **user quyết định versionTag**.
2. Gọi `release-version-create` với `versionTag` do user quyết định (format `x.x.x` release / `x.x.x.z` hotfix), `environment=Production`, kèm `title` + `content` tổng hợp từ `versions/<alias>-<version>.md` (## Thay doi + ## Ghi chu).
3. Gắn tài liệu nâng cấp (nc_*) qua `documents[]` hoặc API `POST /api/kiemthu/v1/release-versions/{id}/documents`. Nếu không có tài liệu → tạo 1 bản ghi `UserRequest` chứa nội dung yêu cầu nâng cấp.

#### Development (KHÔNG đánh số — dùng `lastversion`)

- Môi trường dev **không có version/hotfix** — chỉ dùng tag `lastversion` (tần suất build liên tục, thuận tiện vận hành).
- Gọi `release-version-create` TRỰC TIẾP (không hỏi user version) với `environment=Development`, `versionTag=lastversion`, `releaseType=Release`; `title`/`content` tự tổng hợp từ git log.
- Mỗi lần build dev là 1 bản ghi mới — nhiều bản `lastversion` hợp lệ, lấy bản mới nhất theo `CreatedDate`.

> Lưu ý: MCP key của agent build-docker phải được cấp 8 tool `release-version-*` (nếu key dùng per-key `AllowedTools`).

---

## Quy trình — Build 1 project

Khi user yêu cầu build 1 project cụ thể (vd: "build docker sso"):

```powershell
# Từ workspace root:
.\.github\skills\build-docker\scripts\build-one.ps1 -Project sso
# Hoặc chỉ định env luôn:
.\.github\skills\build-docker\scripts\build-one.ps1 -Project sso -Env Development
.\.github\skills\build-docker\scripts\build-one.ps1 -Project admin -Env Production -ReleaseType fix
```

Script sẽ hỏi interactively nếu thiếu thông tin.

---

### ⚠️ CÚ PHÁP BẮT BUỘC cho `-Projects`

Tham số `-Projects` là **`[string]`** (1 chuỗi duy nhất), KHÔNG phải array.
Script parse bằng `-split ","` bên trong.

| ✅ ĐÚNG | ❌ SAI (sẽ lỗi) |
|---------|-----------------|
| `-Projects "partner,sso,invoice"` | `-Projects "partner","sso","invoice"` |
| `-Projects "sso,admin,kiemthu"` | `-Projects sso,admin,kiemthu` (không quote) |
| `-Projects "invoice"` | `-Projects @("invoice","partner")` |

> **Nguyên tắc**: Luôn dùng **1 cặp dấu ngoặc kép duy nhất** bao toàn bộ chuỗi alias, phân cách bằng dấu phẩy, **không có khoảng trắng** sau dấu phẩy.

---

## Quy trình — Build tất cả project

Khi user yêu cầu build tất cả (vd: "build all docker", "build tất cả"):

```powershell
# Từ workspace root:
.\.github\skills\build-docker\scripts\build-all.ps1
# Hoặc với params:
.\.github\skills\build-docker\scripts\build-all.ps1 -Env Development
.\.github\skills\build-docker\scripts\build-all.ps1 -Env Production -ReleaseType new
.\.github\skills\build-docker\scripts\build-all.ps1 -Env Production -ReleaseType fix
# Build subset — LUÔN dùng 1 chuỗi duy nhất, KHÔNG dùng array:
.\.github\skills\build-docker\scripts\build-all.ps1 -Projects "sso,admin,kiemthu"
.\.github\skills\build-docker\scripts\build-all.ps1 -Projects "partner,sso,invoice" -Env Production -ReleaseType fix
```

**Flow tương tác:**
1. Hỏi môi trường nếu không truyền (`-Env`)
2. Nếu Production: hỏi loại phát hành (`-ReleaseType new|fix`)
3. Nếu Production: hiển thị version cuối của từng project → gợi ý → user confirm/nhập tay
4. Xác nhận tổng thể → build tuần tự từng project
5. Sau mỗi build thành công: tự động lưu version vào `versions/<alias>.txt` và append `versions/<alias>.log`

---

## Quy trình — Build từ nhánh Hotfix (Production)

Khi user yêu cầu build bản vá lỗi từ nhánh `hotfix/*`, script `git-release.ps1` **tự động phát hiện** và thay đổi flow:

```
Thông thường:       development → main → tag
Build từ hotfix:    hotfix → main → tag  (bỏ qua development)
                    sau đó: hotfix → development (đồng bộ ngược)
```

### Flow chi tiết khi build từ hotfix

```
B1: Phát hiện nhánh hiện tại là hotfix/*
B2: Pull hotfix mới nhất
B3: Checkout main, pull latest
B4: Merge hotfix → main (--no-ff)      ← code fix vào thẳng main
B5: Tạo tag + push main + push tag
B6: Merge hotfix → development          ← đồng bộ ngược fix lên dev
B7: Checkout về hotfix ban đầu
```

> **Lý do:** Khi build từ hotfix, code trên development có thể chứa tính năng mới chưa sẵn sàng production. Merge hotfix thẳng vào main đảm bảo chỉ code fix được đưa lên, không kéo theo code chưa ổn định.

### Ví dụ

```powershell
# Checkout hotfix truoc khi build
git checkout hotfix/invoice-v1.5.7.4-fix-reenqueue-casec

# Build Production tu hotfix — script tu dong merge hotfix → main
.\.github\skills\build-docker\scripts\build-one.ps1 -Project invoice -Env Production -ReleaseType fix
```

---

## Lưu ý

- Scripts phải chạy từ workspace root (`c:\Users\sasuco-tuan\Source\Sasuco`)
- Development: build + push, **không** export `.tar`
- Production: build + push + export `.tar` → `D:\Docker\Images\InvoiceSystem\Production\`
- Nếu 1 project fail → báo lỗi và tiếp tục project tiếp theo; kết thúc exit 1 nếu có bất kỳ failure
