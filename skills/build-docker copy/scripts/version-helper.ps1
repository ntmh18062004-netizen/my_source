# ============================================
# version-helper.ps1
# Dot-source vào build scripts:
#   . (Join-Path $PSScriptRoot "version-helper.ps1")
#
# File format — versions/<alias>.txt:
#   LAST_MAIN=1.0.5        ← phiên bản gốc x.x.x (không có z)
#   LAST_FULL=1.0.5.2      ← phiên bản đầy đủ lần build cuối
#
# File log  — versions/<alias>.log:
#   2026-05-23 Production fix 1.0.5.2
#   (append-only, newest at bottom)
# ============================================

function Get-ProjectVersion {
    param([string]$VersionsDir, [string]$Alias)

    $file   = Join-Path $VersionsDir "$Alias.txt"
    $result = @{ LastMain = "1.0.0"; LastFull = "1.0.0" }

    if (Test-Path $file) {
        Get-Content $file | ForEach-Object {
            if ($_ -match "^LAST_MAIN=(.+)$") { $result.LastMain = $Matches[1].Trim() }
            if ($_ -match "^LAST_FULL=(.+)$") { $result.LastFull = $Matches[1].Trim() }
        }
    }
    return $result
}

function Set-ProjectVersion {
    param([string]$VersionsDir, [string]$Alias, [string]$Main, [string]$Full, [string]$Env, [string]$ReleaseType)

    if (!(Test-Path $VersionsDir)) { New-Item -ItemType Directory -Path $VersionsDir -Force | Out-Null }

    # Ghi file state (machine-readable)
    $file = Join-Path $VersionsDir "$Alias.txt"
    @("LAST_MAIN=$Main", "LAST_FULL=$Full") | Out-File $file -Encoding utf8 -Force

    # Append vào history log (human-readable)
    $logFile  = Join-Path $VersionsDir "$Alias.log"
    $logEntry = "$(Get-Date -Format 'yyyy-MM-dd HH:mm') | $Env | $ReleaseType | $Full"
    Add-Content -Path $logFile -Value $logEntry -Encoding utf8
}

# Gợi ý version tiếp theo cho phát hành mới (x.x.x → x.x.(z+1))
function Get-NextMainSuggestion {
    param([string]$LastMain)
    $parts = $LastMain -split "\."
    if ($parts.Count -ge 3) {
        return "$($parts[0]).$($parts[1]).$([int]$parts[2] + 1)"
    }
    return $LastMain
}

# Gợi ý version tiếp theo cho fix bug (x.x.x → x.x.x.1 | x.x.x.z → x.x.x.(z+1))
function Get-NextBugfixSuggestion {
    param([string]$LastMain, [string]$LastFull)
    $parts = $LastFull -split "\."
    if ($parts.Count -eq 4) {
        $newZ = [int]$parts[3] + 1
        if ($newZ -gt 9) {
            Write-Host "    [WARN] Fix bug đã đến z=9. Nên tạo phát hành mới thay vì tiếp tục fix." -ForegroundColor Yellow
        }
        return "$($parts[0]).$($parts[1]).$($parts[2]).$newZ"
    }
    return "$LastMain.1"
}

# Validate format version
function Test-VersionFormat {
    param([string]$Version, [bool]$IsBugfix)
    if ($IsBugfix) {
        return $Version -match "^\d+\.\d+\.\d+\.[1-9]$"
    }
    return $Version -match "^\d+\.\d+\.\d+$"
}

# Tách main (x.x.x) từ full version (x.x.x hay x.x.x.z)
function Get-MainPart {
    param([string]$Version)
    return ($Version -split "\.")[0..2] -join "."
}
