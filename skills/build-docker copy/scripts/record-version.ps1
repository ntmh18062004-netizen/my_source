# ============================================
# record-version.ps1 — Ghi nhận version vào KiemThuApi sau build docker
#
# Tự động:
#   1. Thu thập git log (title/content/changes/filesChanged) từ BaseCommit → HEAD
#   2. Gọi MCP tool "release-version-create" của KiemThuApi (JSON-RPC 2.0)
#   3. In kết quả (releaseId, versionTag)
#
# Cách dùng:
#   # Development (tự chuẩn hóa lastversion, không hỏi user)
#   .\.github\skills\build-docker\scripts\record-version.ps1 -Project kiemthu -Env Development
#
#   # Production — versionTag do USER QUYẾT ĐỊNH qua Luồng B (agent hỏi trước khi chạy)
#   .\.github\skills\build-docker\scripts\record-version.ps1 -Project invoice -Env Production -ReleaseType new -VersionTag 1.6.2
#   .\.github\skills\build-docker\scripts\record-version.ps1 -Project invoice -Env Production -ReleaseType fix -VersionTag 1.6.1.1
#
#   # Gắn kèm tài liệu nâng cấp nc_* (0..n file)
#   ... -DocFile "sasuco-kiemthu\Docs\Nâng-cấp\20260806-nc_quan-ly-version-release.md"
#
# Tham số MCP (mặc định đọc từ .vscode/mcp.json của workspace):
#   -McpUrl "https://kiemthu.vtax.id.vn/mcp"  -McpKey "<X-Mcp-Api-Key>"
# ============================================

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("sso","admin","kiemthu","accounting","baseindex","partner","invoice","gate","taisan","crm","syncmongoch")]
    [string]$Project,

    [ValidateSet("Development","Production")]
    [string]$Env = "Development",

    [ValidateSet("new","fix")]
    [string]$ReleaseType = "new",

    [string]$VersionTag = "",        # Production bắt buộc; Development bỏ trống → lastversion
    [ValidateSet("Backend","Web","MobileApp")]
    [string]$Platform = "Backend",
    [string]$ProjectCode = "",       # Override projectCode (mặc định map từ alias)
    [string]$BaseCommit = "",        # Git commit/tag gốc so sánh (mặc định HEAD~1 hoặc tag trước)
    [string]$Title = "",             # Override title (mặc định tự tổng hợp)
    [string[]]$DocFile = @(),        # File nc_*.md gắn kèm (docType=Upgrade)
    [string]$McpUrl = "",            # Mặc định đọc từ .vscode/mcp.json
    [string]$McpKey = ""             # Mặc định đọc từ .vscode/mcp.json
)

$ErrorActionPreference = "Stop"

# ────────────────────────────────────────────
# 1. Map alias → projectCode (theo bảng skill)
# ────────────────────────────────────────────
$aliasMap = @{
    "sso" = "SSO"; "admin" = "ADMIN"; "kiemthu" = "KIEMTHU_API";
    "accounting" = "KETOAN"; "partner" = "PARTNER"; "invoice" = "INVOICE";
    "gate" = "INVOICE"; "taisan" = "TAI_SAN"; "crm" = "CRM";
    "baseindex" = "BASE_INDEX"; "syncmongoch" = "SYNC_MONGO_CH"
}
if ([string]::IsNullOrWhiteSpace($ProjectCode)) {
    $ProjectCode = $aliasMap[$Project]
}

# ────────────────────────────────────────────
# 2. Xác định repo + BaseCommit
# ────────────────────────────────────────────
$repoMap = @{
    "sso" = "sasuco-sso"; "admin" = "sasuco-admin"; "kiemthu" = "sasuco-kiemthu";
    "accounting" = "sasuco-accounting"; "partner" = "sasuco-partner"; "invoice" = "sasuco-invoice";
    "gate" = "sasuco-invoice"; "taisan" = "sasuco-taisan"; "crm" = "sasuco-crm";
    "baseindex" = "sasuco-baseindex"; "syncmongoch" = "sasuco-syncMongo2Clickhouse"
}
$skillDir      = Split-Path -Parent $PSScriptRoot
$workspaceRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $skillDir))
$repoPath = Join-Path $workspaceRoot $repoMap[$Project]
if (!(Test-Path (Join-Path $repoPath ".git"))) {
    Write-Error "Không tìm thấy git repo tại $repoPath"
    exit 1
}

# BaseCommit mặc định: commit cha của HEAD (bản build trước) — có thể override bằng -BaseCommit
if ([string]::IsNullOrWhiteSpace($BaseCommit)) {
    $BaseCommit = "HEAD~1"
}
Write-Host "`n[1/4] Thu thập git log  $repoPath  ($BaseCommit..HEAD)" -ForegroundColor Cyan

$gitBranch = git -C $repoPath branch --show-current
$gitHead   = git -C $repoPath rev-parse --short HEAD
Write-Host "  Branch: $gitBranch | HEAD: $gitHead"

# Danh sách commit (oneline)
$logLines = @()
try {
    $logLines = @(git -C $repoPath log --oneline "$BaseCommit..HEAD" 2>$null)
} catch { $logLines = @() }
if ($logLines.Count -eq 0) {
    Write-Warning "Không có commit mới trong khoảng $BaseCommit..HEAD — dùng HEAD~5 làm fallback"
    try { $logLines = @(git -C $repoPath log --oneline -5 HEAD 2>$null) } catch { $logLines = @() }
}

# Danh sách file thay đổi (diff --stat gọn)
$filesChanged = @()
try {
    $statLines = @(git -C $repoPath diff --name-only "$BaseCommit..HEAD" 2>$null)
    $filesChanged = @($statLines | Select-Object -First 30)
} catch { $filesChanged = @() }

if ($logLines.Count -eq 0) {
    Write-Error "Không thu thập được git log. Truyền -BaseCommit để chỉ rõ phạm vi."
    exit 1
}

# ────────────────────────────────────────────
# 3. Tổng hợp title/content/changes
# ────────────────────────────────────────────
$changesList = @($logLines | ForEach-Object { $_.Trim() })

if ([string]::IsNullOrWhiteSpace($Title)) {
    $dateStr = Get-Date -Format "dd/MM/yyyy HH:mm"
    $Title = "[$Project] Build $Env ${VersionTag} - $dateStr"
}

$contentLines = @()
$contentLines += "## Thay doi"
$contentLines += $changesList
if ($filesChanged.Count -gt 0) {
    $contentLines += ""
    $contentLines += "## Files thay doi"
    $contentLines += $filesChanged
    if ($statLines.Count -gt 30) {
        $extraFiles = $statLines.Count - 30
        $contentLines += "  ... (+$extraFiles files)"
    }
}
$content = ($contentLines -join "`n")

Write-Host "`n[2/4] Tổng hợp nội dung ghi nhận:" -ForegroundColor Cyan
Write-Host "  ProjectCode: $ProjectCode | Env: $Env | Platform: $Platform"
Write-Host "  Title: $Title"
Write-Host "  Commits: $($changesList.Count) | Files: $($filesChanged.Count)"
$changesList | ForEach-Object { Write-Host "    $_" -ForegroundColor DarkGray }

# ────────────────────────────────────────────
# 4. Gọi MCP release-version-create
# ────────────────────────────────────────────
if ([string]::IsNullOrWhiteSpace($McpUrl) -or [string]::IsNullOrWhiteSpace($McpKey)) {
    # Đọc từ .vscode/mcp.json (server "hub-mcp") — dùng regex vì file chứa comment // (PS 5.1 ConvertFrom-Json không hỗ trợ comment)
    $mcpJson = Join-Path $workspaceRoot ".vscode\mcp.json"
    if (Test-Path $mcpJson) {
        $raw = [System.IO.File]::ReadAllText($mcpJson, [System.Text.Encoding]::UTF8)
        if ([string]::IsNullOrWhiteSpace($McpUrl)) {
            if ($raw -match '"url"\s*:\s*"([^"]+)"') { $McpUrl = $Matches[1] }
        }
        if ([string]::IsNullOrWhiteSpace($McpKey)) {
            if ($raw -match '"X-Mcp-Api-Key"\s*:\s*"([^"]+)"') { $McpKey = $Matches[1] }
        }
    }
}
if ([string]::IsNullOrWhiteSpace($McpUrl) -or [string]::IsNullOrWhiteSpace($McpKey)) {
    Write-Error "Thiếu McpUrl/McpKey. Truyền -McpUrl -McpKey hoặc cập nhật .vscode/mcp.json (server hub-mcp)."
    exit 1
}

# Môi trường Development: versionTag = lastversion, releaseType = Release (BE tự chuẩn hóa)
if ($Env -eq "Development") {
    $VersionTag = "lastversion"
    $releaseTypeParam = "Release"
} else {
    if ([string]::IsNullOrWhiteSpace($VersionTag)) {
        Write-Error "Production bắt buộc -VersionTag (do user quyết định qua Luồng B)."
        exit 1
    }
    $releaseTypeParam = if ($ReleaseType -eq "fix") { "Hotfix" } else { "Release" }
}

# Documents gắn kèm (nc_*)
$documents = @()
foreach ($doc in $DocFile) {
    $fullDoc = Join-Path $workspaceRoot $doc
    if (Test-Path $fullDoc) {
        $docContent = [System.IO.File]::ReadAllText($fullDoc, [System.Text.Encoding]::UTF8)
        $documents += [ordered]@{
            docType  = "Upgrade"
            fileName = [System.IO.Path]::GetFileName($doc)
            title    = [System.IO.Path]::GetFileNameWithoutExtension($doc)
            content  = $docContent
        }
        Write-Host "  + Gắn tài liệu: $([System.IO.Path]::GetFileName($doc)) ($($docContent.Length) chars)"
    } else {
        Write-Warning "Không tìm thấy DocFile: $fullDoc"
    }
}

# Build payload JSON-RPC 2.0
$arguments = [ordered]@{
    projectCode      = $ProjectCode
    platform         = $Platform
    environment      = $Env
    versionTag       = $VersionTag
    releaseType      = $releaseTypeParam
    title            = $Title
    content          = $content
    changes          = $changesList
    filesChanged     = $filesChanged
    gitBranch        = $gitBranch
    gitCommitHash    = $gitHead
    dockerImage      = "havn1184/$($Project)api"
    sourceRef        = "build-docker"
}
if ($documents.Count -gt 0) { $arguments["documents"] = $documents }

$payload = @{
    jsonrpc = "2.0"
    id      = 1
    method  = "tools/call"
    params  = @{
        name      = "release-version-create"
        arguments = $arguments
    }
} | ConvertTo-Json -Depth 6

Write-Host "`n[3/4] Gọi MCP release-version-create → $McpUrl" -ForegroundColor Cyan
Write-Host "  versionTag=$VersionTag | releaseType=$releaseTypeParam"

$headers = @{
    "X-Mcp-Api-Key" = $McpKey
    "Content-Type"  = "application/json"
}

try {
    # Quan trọng: PS 5.1 Invoke-RestMethod -Body <string> gửi theo ANSI → server đọc sai UTF-8 (DecoderFallbackException).
    # Phải chuyển payload sang UTF-8 bytes trước khi gửi.
    $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
    $resp = Invoke-RestMethod -Uri $McpUrl -Method Post -Headers $headers -Body $bodyBytes -TimeoutSec 30
    $text = $resp.result.content[0].text
    $parsed = $text | ConvertFrom-Json

    if ($parsed.success) {
        Write-Host "`n[4/4] ✅ Ghi nhận thành công!" -ForegroundColor Green
        Write-Host "  ReleaseId : $($parsed.version.Id)"
        Write-Host "  Project   : $($parsed.version.ProjectCode)"
        Write-Host "  Version   : $($parsed.version.VersionTag) ($($parsed.version.Environment))"
        Write-Host "  Documents : $($parsed.version.Documents.Count)"
        Write-Host "  CreatedBy : $($parsed.version.CreatedBy)"
        exit 0
    } else {
        Write-Host "`n[4/4] ❌ Ghi nhận thất bại: $($parsed.message)" -ForegroundColor Red
        Write-Host ($parsed | ConvertTo-Json -Depth 5)
        exit 1
    }
}
catch {
    Write-Host "`n[4/4] ❌ Lỗi gọi MCP: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.Exception.Response) {
        try {
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            Write-Host $reader.ReadToEnd() -ForegroundColor Red
        } catch { }
    }
    exit 1
}
