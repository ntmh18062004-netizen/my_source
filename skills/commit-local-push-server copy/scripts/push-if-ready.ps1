# push-if-ready.ps1 — Push tat ca repos co commit chua day, neu tong >= 3 (hoac -Force)
# Usage: .\push-if-ready.ps1 [-Scope all|sasuco-invoice|...|InvoicePortal|jpay-portal|PartnerPortal|KiemThuPortal|AdminPortal] [-Force]
param(
    [string]$Scope = "all",
    [switch]$Force
)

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

Write-Host "`n=== Push Check (scope: $Scope) ===" -ForegroundColor Cyan

$reposToPush = @()
$total       = 0

foreach ($r in $targets) {
    $branch   = git -C $r.FullName branch --show-current 2>$null
    if ($branch -ne "development") {
        Write-Host "[!!] $($r.Name): not on development ($branch) — skip" -ForegroundColor Yellow
        continue
    }
    $count = (git -C $r.FullName log origin/development..HEAD --oneline 2>$null | Measure-Object -Line).Lines
    if ($count -gt 0) {
        Write-Host "  $($r.Name.PadRight(24)) $count commits unpushed" -ForegroundColor White
        $reposToPush += [PSCustomObject]@{ Repo = $r; Count = $count }
        $total += $count
    }
}

Write-Host ("-" * 40)
Write-Host "  Total unpushed: $total" -ForegroundColor Cyan

if ($reposToPush.Count -eq 0) {
    Write-Host "`nNothing to push." -ForegroundColor DarkGray
    exit 0
}

if (-not $Force -and $total -lt 3) {
    Write-Host "`nTotal < 3 — not pushing. Use -Force to push anyway." -ForegroundColor Yellow
    exit 0
}

Write-Host "`nPushing $($reposToPush.Count) repos..." -ForegroundColor Cyan

$pushed = 0
$errored = 0

foreach ($item in $reposToPush) {
    $result = git -C $item.Repo.FullName push origin development 2>&1
    $lastLine = $result | Select-Object -Last 1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[OK] $($item.Repo.Name) ($($item.Count) commits) — $lastLine" -ForegroundColor Green
        $pushed++
    } else {
        Write-Host "[!!] $($item.Repo.Name) FAILED: $lastLine" -ForegroundColor Red
        $errored++
    }
}

Write-Host ""
Write-Host "Done: $pushed pushed, $errored failed (total $total commits)" -ForegroundColor Cyan
