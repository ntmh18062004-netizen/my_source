# switch-to-development.ps1 — Chuyen tat ca repos sang nhanh development
# Usage: .\switch-to-development.ps1 [-Scope all|sasuco-invoice|sasuco-invoice,sasuco-sso|InvoicePortal|jpay-portal|PartnerPortal|KiemThuPortal|AdminPortal]
param([string]$Scope = "all")

# Root = 4 cap tren scripts\ (scripts -> commit-local-push-server -> skills -> .claude -> root workspace)
$root = Resolve-Path "$PSScriptRoot\..\..\..\.." | Select-Object -ExpandProperty Path
$all  = Get-ChildItem $root -Directory |
        Where-Object { (Test-Path "$($_.FullName)\.git") -and $_.Name -ne "sasuco-core" } |
        Sort-Object Name

# ===== Portal repos (Junction) — repo Git doc lap nam long trong sasuco-{project}\{Name}Portal =====
# Junction chi la lien ket ao toi K:\Jdx-Portal\src\modules\{Name}App — .git van resolve dung qua junction.
# Repo cha (sasuco-invoice/sasuco-jpay/sasuco-partner/sasuco-kiemthu/sasuco-admin) da .gitignore thu muc nay, khong bi trung/lap du lieu.
$portalRepos = @(
    @{ Name = "InvoicePortal"; Path = "sasuco-invoice\InvoicePortal" },
    @{ Name = "jpay-portal";   Path = "sasuco-jpay\jpay-portal" },
    @{ Name = "PartnerPortal"; Path = "sasuco-partner\PartnerPortal" },
    @{ Name = "KiemThuPortal"; Path = "sasuco-kiemthu\KiemThuPortal" },
    @{ Name = "AdminPortal";   Path = "sasuco-admin\AdminPortal" }
) | ForEach-Object {
    $full = Join-Path $root $_.Path
    if (Test-Path "$full\.git") {
        [PSCustomObject]@{ Name = $_.Name; FullName = $full }
    }
}
$all = @($all) + @($portalRepos) | Sort-Object Name

$targets = if ($Scope -eq "all") {
    $all
} else {
    $names = $Scope -split ","
    $all | Where-Object { $_.Name -in $names }
}

Write-Host "`n=== Switch to development (scope: $Scope) ===" -ForegroundColor Cyan

$ok      = 0
$skipped = 0
$failed  = 0

foreach ($r in $targets) {
    $branch = git -C $r.FullName branch --show-current 2>$null

    if ($branch -eq "development") {
        Write-Host "[--] $($r.Name): already on development" -ForegroundColor DarkGray
        $skipped++
        continue
    }

    # Kiem tra nhanh development co ton tai khong
    $hasDev = git -C $r.FullName branch -a 2>$null | Select-String "development"
    if (-not $hasDev) {
        Write-Host "[!!] $($r.Name): branch development not found - skip" -ForegroundColor Red
        $failed++
        continue
    }

    $result    = git -C $r.FullName checkout development 2>&1
    $newBranch = git -C $r.FullName branch --show-current 2>$null

    if ($newBranch -eq "development") {
        Write-Host "[OK] $($r.Name): $branch -> development" -ForegroundColor Green
        $ok++
    } else {
        $errMsg = ($result | Select-String "error" | Select-Object -First 1)
        Write-Host "[!!] $($r.Name): FAILED ($errMsg)" -ForegroundColor Red
        $failed++
    }
}

Write-Host ""
Write-Host "Done: $ok switched, $skipped skipped, $failed failed" -ForegroundColor Cyan