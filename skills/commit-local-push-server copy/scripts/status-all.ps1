# status-all.ps1 — Hien thi trang thai branch + changes + unpushed cua tat ca repos
# Usage: .\status-all.ps1 [-Scope all|sasuco-invoice|sasuco-invoice,sasuco-sso|InvoicePortal|jpay-portal|PartnerPortal|KiemThuPortal|AdminPortal]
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

Write-Host "`n=== Sasuco Repos Status (scope: $Scope) ===" -ForegroundColor Cyan
Write-Host ("{0,-25} {1,-14} {2,-10} {3}" -f "Repo", "Branch", "Changed", "Unpushed")
Write-Host ("-" * 65)

$totalChanged  = 0
$totalUnpushed = 0

foreach ($r in $targets) {
    $branch    = git -C $r.FullName branch --show-current 2>$null
    $changed   = (git -C $r.FullName status --short 2>$null | Measure-Object -Line).Lines
    $unpushed  = (git -C $r.FullName log origin/development..HEAD --oneline 2>$null | Measure-Object -Line).Lines

    $branchOk  = $branch -eq "development"
    $icon      = if ($branchOk) { "[OK]" } else { "[!!]" }
    $color     = if ($branchOk) { "Green" } else { "Yellow" }

    Write-Host ("{0} {1,-24} {2,-14} {3,-10} {4}" -f $icon, $r.Name, $branch, $changed, $unpushed) -ForegroundColor $color
    $totalChanged  += $changed
    $totalUnpushed += $unpushed
}

Write-Host ("-" * 65)
Write-Host ("    {0,-24} {1,-14} {2,-10} {3}" -f "TOTAL", "", $totalChanged, $totalUnpushed) -ForegroundColor Cyan
Write-Host ""
