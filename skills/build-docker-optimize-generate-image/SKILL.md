---
name: build-docker-optimize-generate-image
description: "Sinh và tối ưu hóa cấu trúc Docker cho project Sasuco. Dùng khi: thêm project mới vào Docker pipeline, sinh Dockerfile chuẩn multi-stage, tạo Dockerfile.dockerignore, tối ưu build chậm (cache NuGet, layer cache), diagnose lỗi Docker build context. KHÔNG dùng để chạy build — dùng skill build-docker để thực thi."
---

# Build Docker Optimize & Generate Image — Sasuco

## Khi nào dùng skill này

> **Skill này dành cho việc SINH và TỐI ƯU cấu trúc Docker — không phải chạy build.**  
> Để thực thi build image, dùng skill **`build-docker`**.

| Tình huống | Hành động |
|------------|----------|
| Thêm project mới vào Docker pipeline | Sinh `Dockerfile`, `Dockerfile.dockerignore` theo template chuẩn |
| Build hiện tại chậm (restore lại NuGet mỗi lần) | Kiểm tra & tối ưu layer cache trong `Dockerfile` |
| Lỗi `obj/` Windows lọt vào container | Thêm / cập nhật `Dockerfile.dockerignore` |
| Lỗi DevExpress path không tìm thấy trong container | Diagnose build context, kiểm tra `.dockerignore` |
| Cần template `build-save.ps1` per-project | Sinh script theo pattern chuẩn |

---

## Cấu trúc thư mục chuẩn

```
{ProjectName}/
└── Docker/
    ├── Dockerfile                  ← Multi-stage build optimized
    ├── Dockerfile.dockerignore     ← ignore riêng per-project (BuildKit)
    └── build-save.ps1              ← Script build + push Docker Hub
```

> `build-save.ps1` luôn chạy từ **solution root** của project (`C:\Users\DevBackend\Source\Sasuco\sasuco-{project}`).

---

## Dockerfile — Pattern chuẩn

```dockerfile
# ============================================
# Multi-stage Dockerfile for {ProjectName}
# .NET 8.0 ASP.NET Core Web API
# Optimized: layer cache + BuildKit cache mount
# ============================================

# syntax=docker/dockerfile:1

# ============================================
# Stage 1: Restore (cached by .csproj files)
# ============================================
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS restore
WORKDIR /src

COPY NuGet.config .

COPY Share/Share.csproj Share/
COPY Infrastructure/Infrastructure.csproj Infrastructure/
COPY {ProjectName}/{ProjectName}.csproj {ProjectName}/

RUN --mount=type=cache,id=nuget-{cache-id},target=/root/.nuget/packages \
    dotnet restore "{ProjectName}/{ProjectName}.csproj" \
    --configfile NuGet.config

# ============================================
# Stage 2: Build & Publish
# ============================================
FROM restore AS publish
WORKDIR /src

COPY Share/ Share/
COPY Infrastructure/ Infrastructure/
COPY {ProjectName}/ {ProjectName}/

RUN --mount=type=cache,id=nuget-{cache-id},target=/root/.nuget/packages \
    dotnet publish "{ProjectName}/{ProjectName}.csproj" \
    -c Release \
    -o /app/publish \
    --configfile NuGet.config \
    /p:UseAppHost=false

# ============================================
# Stage 3: Runtime
# ============================================
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        curl \
        ca-certificates \
        tzdata && \
    rm -rf /var/lib/apt/lists/*

# Set timezone
ENV TZ=Asia/Ho_Chi_Minh
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

WORKDIR /app
COPY --from=publish /app/publish .

EXPOSE {PORT}
ENTRYPOINT ["dotnet", "{ProjectName}.dll"]
```

### Quy tắc quan trọng trong Dockerfile

| Nguyên tắc | Lý do |
|-----------|-------|
| Copy `.csproj` TRƯỚC, restore, rồi mới COPY source | Layer cache cho restore — chỉ invalidate khi `.csproj` thay đổi |
| `--mount=type=cache,id=nuget-{project},...` | BuildKit cache NuGet packages trên máy build — tăng tốc đáng kể |
| **KHÔNG** dùng `dotnet nuget locals all --clear` | Xóa cache làm chậm build |
| **KHÔNG** dùng `--no-cache`, `--disable-parallel` trong restore | Các flag này vô hiệu hóa optimization |
| **KHÔNG** dùng `COPY . .` ở đầu | Làm mất layer cache khi bất kỳ file nào thay đổi |
| **KHÔNG** dùng `find . -name "obj" -exec rm -rf` | Đúng cách là dùng `.dockerignore` để loại từ đầu |
| Không cần `dotnet build` riêng | `dotnet publish` đã bao gồm build |

### Cache ID naming convention

| Project | Cache ID |
|---------|---------|
| InvoiceApi | `nuget-invoice-api` |
| AdminApi | `nuget-admin-api` |
| ~~BaseIndexApi~~ | `nuget-baseindex-api` | ⛔ DEPRECATED |
| SsoApi | `nuget-sso-api` |
| KiemThuApi | `nuget-kiemthu-api` |
| PartnerApi | `nuget-partner-api` |
| KetoanHKDApi | `nuget-ketoan-hkd` |

---

## Dockerfile.dockerignore — Per-project (BuildKit)

**Cơ chế:** Khi dùng BuildKit với `-f "{ProjectName}/Docker/Dockerfile"`, Docker **tự động** tìm file `{ProjectName}/Docker/Dockerfile.dockerignore` — file này có độ ưu tiên cao hơn root `.dockerignore`.

### Template chuẩn

```dockerignore
# === Universal: Build output ===
**/bin/
**/obj/
**/out/
**/publish/

# === Universal: IDE & editor ===
**/.vs/
**/.vscode/
**/.idea/
**/.editorconfig
**/*.user
**/*.suo
**/*.pdb

# === Universal: OS / Git ===
**/.DS_Store
**/Thumbs.db
.git/
.gitignore
.gitattributes

# === Universal: Docs & scripts ===
**/*.md
**/*.ps1
**/*.http
Docs/
Scripts/
.github/

# === Universal: Test & temp ===
**/TestResults/
**/node_modules/
**/.nuget/
**/packages/
**/nuget-packages/
**/*.zip
**/*.tar
**/*.tar.gz
**/*.rar

# === Exclude other API projects (chỉ giữ {ProjectName}/, Share/, Infrastructure/) ===
AdminApi/
~~BaseIndexApi/~~
# ... (liệt kê tất cả project NGOẠI TRỪ project đang build, Share, Infrastructure)
```

> **KHÔNG đặt `.dockerignore` trong thư mục con** (`ProjectName/Docker/.dockerignore`) — Docker không đọc file này.  
> Phải dùng `Dockerfile.dockerignore` (tên cố định, cùng thư mục với Dockerfile).

---

## build-save.ps1 — Template chuẩn

```powershell
# ============================================
# Build script for {ProjectName} Docker image
# ============================================

# Encoding fix — bắt buộc để tiếng Việt hiển thị đúng trong terminal
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

# Helper function: print elapsed time
function Write-StepTime($label, $sw) {
    $elapsed = $sw.Elapsed
    $display = if ($elapsed.TotalMinutes -ge 1) {
        "{0}m {1}s" -f [int]$elapsed.TotalMinutes, $elapsed.Seconds
    } else { "{0}s" -f [math]::Round($elapsed.TotalSeconds, 1) }
    Write-Host "$label [$display]" -ForegroundColor Green
}

# --- Cấu hình ---
$ProjectName  = "{ProjectName}"
$ImageName    = "{dockerhub-user}/{imagename}"
$ActiveTag    = "dev"    # hoặc lấy từ input
$DockerHubActiveTag = "${ImageName}:${ActiveTag}"
$DockerfilePath = "{ProjectName}\Docker\Dockerfile"
$BuildContext   = "."    # luôn là solution root

# --- Tổng thời gian ---
$totalSw = [System.Diagnostics.Stopwatch]::StartNew()

# Enable BuildKit
$env:DOCKER_BUILDKIT = "1"

# --- Bước 0: Ensure base images cached locally ---
# Kiểm tra xem SDK/runtime images đã có trong local cache chưa.
# Nếu chưa có → pull một lần. Nếu đã có → bỏ qua, tránh re-download.
# Giảm thời gian build đáng kể trên máy mới hoặc sau khi docker prune.
Write-Host "[Buoc 0] Kiem tra base images..." -ForegroundColor Yellow
$BaseImages = @(
    "mcr.microsoft.com/dotnet/sdk:8.0",
    "mcr.microsoft.com/dotnet/aspnet:8.0"
)
foreach ($img in $BaseImages) {
    $exists = docker image inspect $img 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  Chua co '$img', dang tai..." -ForegroundColor DarkYellow
        $stepSw0 = [System.Diagnostics.Stopwatch]::StartNew()
        docker pull $img
        $stepSw0.Stop(); Write-StepTime "Tai xong." $stepSw0
    } else {
        Write-Host "  Da co '$img' trong local cache." -ForegroundColor DarkGray
    }
}
Write-Host ""

# --- Bước 1: Pull cache ---
Write-Host "[Bước 1] Pulling previous image for cache..." -ForegroundColor Yellow
$stepSw = [System.Diagnostics.Stopwatch]::StartNew()
docker pull $DockerHubActiveTag 2>$null
$stepSw.Stop(); Write-StepTime "Pull cache xong." $stepSw

# --- Bước 2: Docker build ---
Write-Host "[Bước 2] Building image..." -ForegroundColor Yellow
$stepSw = [System.Diagnostics.Stopwatch]::StartNew()
docker build `
    --cache-from "${DockerHubActiveTag}" `
    -t "${ImageName}:${ActiveTag}" `
    -t "${DockerHubActiveTag}" `
    -f "$DockerfilePath" `
    "$BuildContext"
$buildExitCode = $LASTEXITCODE
$stepSw.Stop(); Write-StepTime "Build xong." $stepSw

if ($buildExitCode -ne 0) { Write-Host "Build failed!" -ForegroundColor Red; exit 1 }

# --- Bước 3: Save/Export image (bỏ qua trong Development mode) ---
# Không cần export .tar file khi build local/dev — tiết kiệm vài phút.
$FileSizeMB = 0
if ($EnvName -ne "Development") {
    Write-Host "[Bước 3] Saving image..." -ForegroundColor Yellow
    $stepSw = [System.Diagnostics.Stopwatch]::StartNew()
    $OutputPath = ".\bin\build-check\{imagename}-${ActiveTag}.tar"
    New-Item -ItemType Directory -Force -Path ".\bin\build-check" | Out-Null
    docker save -o $OutputPath "${ImageName}:${ActiveTag}"
    if ($LASTEXITCODE -eq 0) {
        $FileInfo = Get-Item $OutputPath
        $FileSizeMB = [math]::Round($FileInfo.Length / 1MB, 2)
    }
    $stepSw.Stop(); Write-StepTime "Save xong." $stepSw
} else {
    Write-Host "[Buoc 3] Export: bo qua (Development mode)" -ForegroundColor DarkGray
    Write-Host ""
}

# --- Bước 4: Push ---
Write-Host "[Bước 4] Pushing to Docker Hub..." -ForegroundColor Yellow
$stepSw = [System.Diagnostics.Stopwatch]::StartNew()
docker push $DockerHubActiveTag
$stepSw.Stop(); Write-StepTime "Push xong." $stepSw

$totalSw.Stop(); Write-StepTime "Tổng thời gian build." $totalSw
```

### Các điểm bắt buộc trong build-save.ps1

| Điểm | Lý do |
|------|-------|
| `[Console]::OutputEncoding = UTF8` ở đầu file | Hiển thị đúng tiếng Việt trong PowerShell terminal |
| **Bước 0**: kiểm tra base images trước build | Tránh re-download `sdk:8.0` (~900MB) mỗi lần build nếu đã có local — dùng `docker image inspect` để kiểm tra |
| Bước 0 dùng text ASCII-only (không dấu) | Tránh lỗi encoding trước khi `OutputEncoding` được đọc bởi terminal |
| `$env:DOCKER_BUILDKIT = "1"` đặt trước `docker build` | Bật BuildKit — bắt buộc để dùng `--mount=type=cache` và `Dockerfile.dockerignore` |
| `docker pull` trước build | Tải image cũ để dùng làm `--cache-from` |
| `--cache-from` trong `docker build` | Tái sử dụng layers từ lần build trước trên Docker Hub |
| `-f` trỏ đến path từ solution root | BuildKit tìm `Dockerfile.dockerignore` theo đường dẫn này |
| `$BuildContext = "."` (solution root) | Dockerfile cần COPY từ Share/ và Infrastructure/ |
| Bỏ qua Export (Bước 3) khi `Development` mode | Export .tar tốn 3-5 phút — không cần thiết khi build local/dev |
| `$FileSizeMB = 0` khai báo trước `if ($EnvName -ne "Development")` | Tránh lỗi biến undefined trong Summary section khi skip export |
| Stopwatch cho từng bước | Dễ theo dõi bottleneck |

---

## Root `.dockerignore`

File `.dockerignore` tại **solution root** của project (`C:\Users\DevBackend\Source\Sasuco\sasuco-{project}\.dockerignore`) chỉ chứa **universal excludes** — làm fallback khi không có `Dockerfile.dockerignore`.  
**Không đặt per-project excludes** ở đây — đã được xử lý bởi từng `Dockerfile.dockerignore`.

```dockerignore
**/bin/
**/obj/
**/out/
**/publish/
**/.vs/
**/.vscode/
# ... universal only
```

---

## Nguyên nhân build chậm — Checklist diagnostic

| Triệu chứng | Nguyên nhân | Fix |
|-------------|------------|-----|
| Mỗi lần build đều restore toàn bộ NuGet | `COPY . .` trước restore → layer cache bị invalidate | Copy `.csproj` trước, restore, rồi mới COPY source |
| "Unable to find fallback package folder C:\Program Files (x86)\DevExpress..." | `obj/` từ Windows host bị copy vào container (chứa `project.assets.json` với path Windows) | Thêm `**/obj/` vào `Dockerfile.dockerignore` |
| Restore mãi không thấy cache | `--no-cache`, `--disable-parallel` bị dùng | Xóa các flag này |
| Xóa NuGet cache mỗi lần | `dotnet nuget locals all --clear` | Xóa dòng này |
| BuildKit cache mount không hoạt động | Quên `# syntax=docker/dockerfile:1` ở đầu Dockerfile | Thêm dòng đó |
| `Dockerfile.dockerignore` bị bỏ qua | BuildKit chưa bật | Thêm `$env:DOCKER_BUILDKIT = "1"` trước `docker build` |
