# ============================================
# build-all.ps1 -- Sasuco Docker Build
# Chạy từ workspace root: c:\Users\DevBackend\Source\Sasuco
# Usage:
#   .\  .github\skills\build-docker\scripts\build-all.ps1
#   .\  .github\skills\build-docker\scripts\build-all.ps1 -Env Development
#   .\  .github\skills\build-docker\scripts\build-all.ps1 -Env Production -ReleaseType new
#   .\  .github\skills\build-docker\scripts\build-all.ps1 -Env Production -ReleaseType fix
#   .\  .github\skills\build-docker\scripts\build-all.ps1 -Projects sso,admin,kiemthu
# ============================================

param(
    [string]$Env         = "",   # "Development" | "Production" | "" (hoi interactively)
    [string]$ReleaseType = "",   # "new" | "fix"  | "" (hoi neu Production)
    [string]$Projects    = "all"
)

# Nếu -Env được truyền rõ ràng → tự động xác nhận, không hỏi lại
$AutoConfirm = (-not [string]::IsNullOrWhiteSpace($Env))

chcp 65001 | Out-Null
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

# ============================================
# Paths
# ============================================
$SkillDir      = Split-Path -Parent $PSScriptRoot
$VersionsDir   = Join-Path $SkillDir "versions"
# Từ build-docker/ → skills/ → .github/ → workspace root (3 cấp)
$WorkspaceRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $SkillDir))

. (Join-Path $PSScriptRoot "version-helper.ps1")

# ============================================
# Project table
# ============================================
$AllProjects = @(
    @{ Alias = "sso";        RepoFolder = "sasuco-sso";        ImageName = "ssoapi";           DockerfilePath = "SsoApi\Docker\Dockerfile"        },
    @{ Alias = "admin";      RepoFolder = "sasuco-admin";      ImageName = "admin-api";        DockerfilePath = "AdminApi\Docker\Dockerfile";      UseRepoContext = $true },
    @{ Alias = "kiemthu";    RepoFolder = "sasuco-kiemthu";    ImageName = "kiemthuapi";       DockerfilePath = "KiemThuApi\Docker\Dockerfile"    },
    @{ Alias = "accounting"; RepoFolder = "sasuco-accounting"; ImageName = "ketoan-api";      DockerfilePath = "KetoanApi\Docker\Dockerfile"     },
    @{ Alias = "baseindex";  RepoFolder = "sasuco-baseindex";  ImageName = "baseindexapi";     DockerfilePath = "BaseIndexApi\Docker\Dockerfile"  },
    @{ Alias = "partner";    RepoFolder = "sasuco-partner";    ImageName = "partner-api";      DockerfilePath = "PartnerApi\Docker\Dockerfile"    },
    @{ Alias = "invoice";    RepoFolder = "sasuco-invoice";    ImageName = "invoiceapi";       DockerfilePath = "InvoiceApi\Docker\Dockerfile"    },
    @{ Alias = "gate";       RepoFolder = "sasuco-invoice";    ImageName = "invoicegate";      DockerfilePath = "InvoiceGate\Docker\Dockerfile"   },
    @{ Alias = "taisan";     RepoFolder = "sasuco-taisan";    ImageName = "taisanapi";        DockerfilePath = "TaiSanApi\Docker\Dockerfile"     },
    @{ Alias = "crm";        RepoFolder = "sasuco-crm";       ImageName = "crmapi";           DockerfilePath = "CrmApi\Docker\Dockerfile"        },
    @{ Alias = "syncmongoch"; RepoFolder = "sasuco-syncMongo2Clickhouse"; ImageName = "sync-mongo-ch-api"; DockerfilePath = "SyncMongoCHApi\Docker\Dockerfile"; UseRepoContext = $true }
)

# ============================================
# Lọc project cần build
# ============================================
if ($Projects -eq "all") {
    $TargetProjects = $AllProjects
} else {
    $RequestedAliases = $Projects -split "," | ForEach-Object { $_.Trim().ToLower() }
    $TargetProjects = $AllProjects | Where-Object { $RequestedAliases -contains $_.Alias }
    $AllAliases = $AllProjects | ForEach-Object { $_.Alias }
    $Invalid    = $RequestedAliases | Where-Object { $AllAliases -notcontains $_ }
    if ($Invalid) {
        Write-Host "[ERROR] Alias khong hop le: $($Invalid -join ', ')" -ForegroundColor Red
        Write-Host "Valid: $($AllAliases -join ', ')" -ForegroundColor Yellow
        exit 1
    }
}

$DockerHubUsername = "havn1184"
$ProjCount         = @($TargetProjects).Count
$HeaderTitle       = if ($ProjCount -eq 1) { "Docker Build -- $($TargetProjects[0].Alias)" } else { "Docker Build -- $ProjCount projects" }

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  $HeaderTitle" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

# ============================================
# PHASE 1: Thu thap cau hinh
# ============================================

# 1a. Chon Environment
if ([string]::IsNullOrWhiteSpace($Env)) {
    Write-Host "Chon moi truong:" -ForegroundColor Yellow
    Write-Host "  1. Development (default)" -ForegroundColor Cyan
    Write-Host "  2. Production" -ForegroundColor Cyan
    Write-Host ""
    $envChoice = Read-Host "Chon [1/2]"
    $Env = if ($envChoice -eq "2") { "Production" } else { "Development" }
}

$IsProd    = ($Env -eq "Production")
$ExportDir = if ($IsProd) { "D:\Docker\Images\InvoiceSystem\Production" } else { "D:\Docker\Images\InvoiceSystem\Development" }

# 1b. Neu Production: chon loai phat hanh + xac nhan version tung project
$IsBugfix          = $false
$ConfirmedVersions = @{}

if ($IsProd) {
    Write-Host ""
    if ([string]::IsNullOrWhiteSpace($ReleaseType)) {
        Write-Host "Loai phat hanh:" -ForegroundColor Yellow
        Write-Host "  1. Phat hanh moi (x.x.x)   default" -ForegroundColor Cyan
        Write-Host "  2. Fix bug       (x.x.x.z)" -ForegroundColor Cyan
        Write-Host ""
        $rtChoice    = Read-Host "Chon [1/2]"
        $ReleaseType = if ($rtChoice -eq "2") { "fix" } else { "new" }
    }
    $IsBugfix   = ($ReleaseType -eq "fix")
    $VersionFmt = if ($IsBugfix) { "x.x.x.z" } else { "x.x.x" }

    Write-Host ""
    Write-Host "--- Xac nhan phien ban $VersionFmt cho tung project ---" -ForegroundColor Yellow
    Write-Host ""

    foreach ($proj in $TargetProjects) {
        $ver       = Get-ProjectVersion $VersionsDir $proj.Alias
        $suggested = if ($IsBugfix) {
            Get-NextBugfixSuggestion $ver.LastMain $ver.LastFull
        } else {
            Get-NextMainSuggestion $ver.LastMain
        }

        Write-Host "  [$($proj.Alias)]  phien ban cuoi: $($ver.LastFull)" -ForegroundColor DarkGray
        if ($AutoConfirm) {
            # Tự động chấp nhận version gợi ý khi chạy tự động (có -Env)
            $inp = $suggested
        } else {
            $inp = Read-Host "    -> Version [$VersionFmt] (Enter = $suggested)"
            if ([string]::IsNullOrWhiteSpace($inp)) { $inp = $suggested }
        }

        while (!(Test-VersionFormat $inp $IsBugfix)) {
            Write-Host "    [ERROR] Format sai. Can: $VersionFmt" -ForegroundColor Red
            $inp = Read-Host "    -> Nhap lai (Enter = $suggested)"
            if ([string]::IsNullOrWhiteSpace($inp)) { $inp = $suggested }
        }
        $ConfirmedVersions[$proj.Alias] = $inp
        Write-Host "    OK $($proj.Alias) -> $inp" -ForegroundColor Green
        Write-Host ""
    }
}

# 1c. Tong ket cau hinh + xac nhan
Write-Host "========================================" -ForegroundColor Green
Write-Host "  Xac nhan build" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host "Environment : $Env" -ForegroundColor Cyan
if ($IsProd) {
    Write-Host "Loai build  : $(if ($IsBugfix) { 'Fix bug (x.x.x.z)' } else { 'Phat hanh moi (x.x.x)' })" -ForegroundColor Cyan
    Write-Host "Phien ban:" -ForegroundColor Cyan
    foreach ($proj in $TargetProjects) {
        Write-Host "  $($proj.Alias.PadRight(12)) -> havn1184/$($proj.ImageName):$($ConfirmedVersions[$proj.Alias])" -ForegroundColor White
    }
} else {
    Write-Host "Tag         : latest-dev" -ForegroundColor Cyan
    Write-Host "Export      : Bo qua (Development)" -ForegroundColor DarkGray
}
Write-Host ""
if (-not $AutoConfirm) {
    $Confirm = Read-Host "Tiep tuc build? [Y/n]"
    if ($Confirm -eq "n" -or $Confirm -eq "N") {
        Write-Host "Huy." -ForegroundColor Yellow
        exit 0
    }
}

# ============================================
# Kiểm tra Docker
# ============================================
if (!(Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Docker không được cài đặt." -ForegroundColor Red
    exit 1
}

$dockerPing = docker info 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "[INFO] Pipe blocked, thử TCP localhost:2375..." -ForegroundColor Yellow
    $env:DOCKER_HOST = "tcp://localhost:2375"
    $dockerPing = docker info 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] Không kết nối được Docker daemon." -ForegroundColor Red
        exit 1
    }
    Write-Host "[OK] Connected via TCP" -ForegroundColor Green
} else {
    Write-Host "[OK] Docker connected" -ForegroundColor Green
}
Write-Host ""

# ============================================
# Base images cache
# ============================================
$BaseImages = @("mcr.microsoft.com/dotnet/sdk:8.0", "mcr.microsoft.com/dotnet/aspnet:8.0")
foreach ($img in $BaseImages) {
    $exists = docker image inspect $img 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  Pulling $img..." -ForegroundColor DarkYellow
        docker pull $img
    }
}

# ============================================
# Helper
# ============================================
function Write-StepTime($label, $sw) {
    $elapsed = $sw.Elapsed
    $formatted = "{0:mm\:ss\.f}" -f $elapsed
    Write-Host "  $label  [$formatted]" -ForegroundColor DarkGray
}

$env:DOCKER_BUILDKIT = "1"
$FailedProjects = @()
$TotalSw = [System.Diagnostics.Stopwatch]::StartNew()

# ============================================
# Loop qua từng project
# ============================================
foreach ($proj in $TargetProjects) {
    $Alias         = $proj.Alias
    $RepoFolder    = $proj.RepoFolder
    $ImageName     = $proj.ImageName
    $DockerfilePath = $proj.DockerfilePath

    $RepoRoot           = Join-Path $WorkspaceRoot $RepoFolder
    $DockerfileFullPath = Join-Path $RepoRoot $DockerfilePath
    # Build context: admin dùng repo root (đã tách khỏi sasuco-core), các project khác dùng workspace root
    $BuildContextPath   = if ($proj.UseRepoContext) { $RepoRoot } else { $WorkspaceRoot }
    $ActiveTag          = if ($IsProd) { $ConfirmedVersions[$Alias] } else { "latest-dev" }
    $DockerHubActiveTag = "${DockerHubUsername}/${ImageName}:${ActiveTag}"
    $ExportPath         = Join-Path $ExportDir "${ImageName}-${ActiveTag}.tar"

    Write-Host ""
    Write-Host "========================================"  -ForegroundColor Magenta
    Write-Host "  [$Alias] ${ImageName}:${ActiveTag}"          -ForegroundColor Magenta
    Write-Host "========================================"  -ForegroundColor Magenta
    Write-Host ""

    if (!(Test-Path $DockerfileFullPath)) {
        Write-Host "[ERROR] Dockerfile không tồn tại: $DockerfileFullPath" -ForegroundColor Red
        $FailedProjects += $Alias
        continue
    }

    Push-Location $BuildContextPath

    # Pull cache
    Write-Host "[1] Pull cache: $DockerHubActiveTag" -ForegroundColor Yellow
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    docker pull $DockerHubActiveTag 2>$null
    $sw.Stop(); Write-StepTime "Pull cache." $sw

    # Build
    Write-Host ""
    Write-Host "[2] Building..." -ForegroundColor Yellow
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    docker build `
        --cache-from "$DockerHubActiveTag" `
        -t "${ImageName}:${ActiveTag}" `
        -t "$DockerHubActiveTag" `
        -f "$DockerfileFullPath" `
        "."
    $buildExit = $LASTEXITCODE
    $sw.Stop(); Write-StepTime "Build." $sw

    if ($buildExit -ne 0) {
        Write-Host "[ERROR] Build thất bại: $Alias" -ForegroundColor Red
        $FailedProjects += $Alias
        Pop-Location
        continue
    }

    # Export (Production only)
    if ($IsProd) {
        Write-Host ""
        Write-Host "[3] Export: $ExportPath" -ForegroundColor Yellow
        if (!(Test-Path $ExportDir)) { New-Item -ItemType Directory -Path $ExportDir -Force | Out-Null }
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        docker save -o "$ExportPath" "${ImageName}:${ActiveTag}"
        if ($LASTEXITCODE -eq 0) {
            $FileInfo = Get-Item $ExportPath
            $FileSizeMB = [math]::Round($FileInfo.Length / 1MB, 2)
            $Hash = Get-FileHash $ExportPath -Algorithm SHA256
            "$($Hash.Hash)  $(Split-Path $ExportPath -Leaf)" | Out-File "${ExportPath}.sha256" -Encoding ascii
            $sw.Stop(); Write-StepTime "Export ${FileSizeMB}MB." $sw
        } else {
            Write-Host "[WARN] Export thất bại (image vẫn có trong local)" -ForegroundColor Yellow
        }
    } else {
        Write-Host "[3] Export: bỏ qua (Development)" -ForegroundColor DarkGray
    }

    # Push
    Write-Host ""
    Write-Host "[4] Push: $DockerHubActiveTag" -ForegroundColor Yellow
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    docker push $DockerHubActiveTag
    $pushExit = $LASTEXITCODE
    if ($pushExit -ne 0) {
        Write-Host "[WARN] Push thất bại. Chạy 'docker login' trước." -ForegroundColor Yellow
    }
    $sw.Stop(); Write-StepTime "Push." $sw

    # Portainer update (Development only, sau push thanh cong)
    if (-not $IsProd -and $pushExit -eq 0) {
        $portainerScript = Join-Path $PSScriptRoot "portainer-update.ps1"
        if (Test-Path $portainerScript) {
            Write-Host ""
            Write-Host "[5] Portainer: cap nhat stack..." -ForegroundColor Yellow
            & $portainerScript -Alias $Alias
        }
    }

    # Luu version (Production only, sau build thanh cong)
    if ($IsProd) {
        $mainVer      = Get-MainPart $ActiveTag
        $releaseLabel = if ($IsBugfix) { "fix" } else { "new" }
        Set-ProjectVersion $VersionsDir $Alias $mainVer $ActiveTag $Env $releaseLabel
        Write-Host "  [version] Da luu: $Alias -> $ActiveTag" -ForegroundColor DarkGray

        # Git release: merge development -> main + tag + changelog
        $gitReleaseScript = Join-Path $PSScriptRoot "git-release.ps1"
        & $gitReleaseScript -RepoPath $RepoRoot -Alias $Alias -Version $ActiveTag -VersionsDir $VersionsDir
        if ($LASTEXITCODE -ne 0) {
            Write-Host "  [WARN] Git release that bai cho $Alias (Docker da push thanh cong)." -ForegroundColor Yellow
            Write-Host "         Chay thu cong: .\.github\skills\build-docker\scripts\git-release.ps1 -RepoPath '$RepoRoot' -Alias '$Alias' -Version '$ActiveTag' -VersionsDir '$VersionsDir'" -ForegroundColor DarkGray
        }
    }

    Pop-Location
}

# ============================================
# Tong ket
# ============================================
$TotalSw.Stop()
$TotalFormatted = "{0:mm\:ss}" -f $TotalSw.Elapsed

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  Tong ket" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host "Thoi gian tong : $TotalFormatted" -ForegroundColor Cyan
Write-Host "Environment    : $Env" -ForegroundColor Cyan
if ($IsProd) {
    Write-Host "Loai build     : $(if ($IsBugfix) { 'Fix bug' } else { 'Phat hanh moi' })" -ForegroundColor Cyan
}
Write-Host ""

$SuccessProjects = $TargetProjects | Where-Object { $FailedProjects -notcontains $_.Alias }
if ($SuccessProjects) {
    Write-Host "Thanh cong ($(@($SuccessProjects).Count)):" -ForegroundColor Green
    foreach ($p in $SuccessProjects) {
        $tag = if ($IsProd) { $ConfirmedVersions[$p.Alias] } else { "latest-dev" }
        Write-Host "  OK $($p.Alias.PadRight(12)) havn1184/$($p.ImageName):$tag" -ForegroundColor White
    }
}
if ($FailedProjects) {
    Write-Host ""
    Write-Host "That bai ($($FailedProjects.Count)):" -ForegroundColor Red
    foreach ($a in $FailedProjects) {
        Write-Host "  X $a" -ForegroundColor Red
    }
    exit 1
}

Write-Host ""
