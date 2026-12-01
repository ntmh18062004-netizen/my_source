<#
.SYNOPSIS
    Build .NET project an toàn — tự động stop hot reload nếu đang chạy, build, chỉ hiển thị thông tin hữu ích.

.DESCRIPTION
    Tối ưu cho agent: output gọn, chỉ hiển thị lỗi / cảnh báo / kết quả.
    Tự động phát hiện process khóa file và stop nếu cần.

.PARAMETER CsprojPath
    Đường dẫn tương đối hoặc tuyệt đối tới file .csproj cần build.
    VD: "sasuco-sso/SsoApi/SsoApi.csproj"

.PARAMETER AutoStop
    Tự động stop process hot reload nếu phát hiện file bị khóa.
    Mặc định $true. Đặt $false để skip (dùng khi đã stop thủ công).

.PARAMETER Configuration
    Build configuration. Mặc định "Debug".

.PARAMETER ShowWarnings
    Hiển thị danh sách warnings. Mặc định $false (chỉ hiển thị count).

.PARAMETER RestartAfter
    Restart project sau khi build thành công.

.PARAMETER SolutionRoot
    Root workspace. Tự detect nếu không truyền.

.EXAMPLE
    .\build-dotnet-safe.ps1 -CsprojPath "sasuco-sso/SsoApi/SsoApi.csproj"
    .\build-dotnet-safe.ps1 -CsprojPath "sasuco-sso/SsoApi/SsoApi.csproj" -RestartAfter
    .\build-dotnet-safe.ps1 -CsprojPath "sasuco-invoice/InvoiceApi/InvoiceApi.csproj" -ShowWarnings
#>

param(
    [Parameter(Mandatory=$true)]
    [string]$CsprojPath,

    [switch]$AutoStop = $true,

    [string]$Configuration = "Debug",

    [switch]$ShowWarnings,

    [string]$SolutionRoot = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# ---- Resolve paths ----
if ([string]::IsNullOrWhiteSpace($SolutionRoot)) {
    $SolutionRoot = (Resolve-Path (Join-Path $scriptDir "..\..\..\..")).Path.TrimEnd('\')
}

$fullCsproj = if ([System.IO.Path]::IsPathRooted($CsprojPath)) {
    $CsprojPath
} else {
    Join-Path $SolutionRoot $CsprojPath
}

if (-not (Test-Path $fullCsproj)) {
    Write-Error "[BUILD] File not found: $fullCsproj"
    exit 1
}

$projectName = [System.IO.Path]::GetFileNameWithoutExtension($fullCsproj)
$projectDir  = Split-Path -Parent $fullCsproj
$binDir      = Join-Path $projectDir "bin\$Configuration\net8.0"

# ========== STEP 1: Stop nếu đang chạy ==========
if ($AutoStop) {
    $locked = $false
    if (Test-Path $binDir) {
        $lockedFiles = Get-ChildItem -Path $binDir -Recurse -File -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match '\.(dll|exe)$' } |
            Where-Object {
                try {
                    $fs = [System.IO.File]::Open($_.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
                    $fs.Close(); $fs.Dispose()
                    $false
                } catch { $true }
            } | Select-Object -First 1

        if ($lockedFiles) {
            $locked = $true
            Write-Host ("[BUILD] Detect file bi khoa: " + $lockedFiles.Name + " - stopping " + $projectName + "...") -ForegroundColor Yellow

            # Kill all dotnet processes referencing this project
            Get-CimInstance Win32_Process -Filter "Name='dotnet.exe'" |
                Where-Object { $_.CommandLine -like "*$projectName*" } |
                ForEach-Object { taskkill /T /F /PID $_.ProcessId 2>&1 | Out-Null }

            # Wait for unlock (max 10s)
            $deadline = [DateTime]::Now.AddSeconds(10)
            while ([DateTime]::Now -lt $deadline) {
                $stillLocked = Get-ChildItem -Path $binDir -Recurse -File -ErrorAction SilentlyContinue |
                    Where-Object { $_.Name -match '\.(dll|exe)$' } |
                    Where-Object {
                        try {
                            $fs = [System.IO.File]::Open($_.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
                            $fs.Close(); $fs.Dispose()
                            $false
                        } catch { $true }
                    } | Select-Object -First 1
                if (-not $stillLocked) { break }
                [System.Threading.Thread]::Sleep(500)
            }
            Write-Host "[BUILD] $projectName da stop." -ForegroundColor Green
        }
    }
}

# ========== STEP 2: Build ==========
Write-Host "[BUILD] Building $projectName ($Configuration)..." -ForegroundColor Cyan

$stopwatch = [System.Diagnostics.Stopwatch]::StartNew()
$buildOutput = & dotnet build $fullCsproj -c $Configuration --no-restore 2>&1
$stopwatch.Stop()

# ========== STEP 3: Parse output ==========
$errors   = $buildOutput | Where-Object { $_ -match '^\s*.*error CS\d+:' }
$msbErrors = $buildOutput | Where-Object { $_ -match '^\s*.*error MSB\d+:' }
$warnings = $buildOutput | Where-Object { $_ -match '^\s*.*warning CS\d+:' }
$allErrors = @($errors) + @($msbErrors)

$errorCount   = $allErrors.Count
$warningCount = $warnings.Count
$success      = ($buildOutput -match 'Build succeeded\.').Count -gt 0

# ========== STEP 4: Output summary ==========
Write-Host ""

if ($success) {
    $elapsed = $stopwatch.Elapsed.TotalSeconds.ToString('0.0')
    Write-Host ("[BUILD] PASS  " + $projectName + "  |  " + $elapsed + "s") -ForegroundColor Green
}
else {
    Write-Host ("[BUILD] FAIL  " + $projectName + "  |  " + $errorCount.ToString() + " error(s)") -ForegroundColor Red
}

if ($errorCount -gt 0) {
    Write-Host ("-" * 60)
    Write-Host "ERRORS ($errorCount):" -ForegroundColor Red
    foreach ($err in $allErrors) {
        # Trim to project-relative: bỏ SolutionRoot prefix để output ngắn gọn
        $short = $err -replace [regex]::Escape($SolutionRoot + '\'), ''
        Write-Host "  $short" -ForegroundColor Red
    }
}

if ($ShowWarnings -and $warningCount -gt 0) {
    Write-Host ("-" * 60)
    Write-Host "WARNINGS ($warningCount):" -ForegroundColor Yellow
    foreach ($w in $warnings) {
        $short = $w -replace [regex]::Escape($SolutionRoot + '\'), ''
        Write-Host "  $short" -ForegroundColor Yellow
    }
} elseif ($warningCount -gt 0) {
    Write-Host ("  (" + $warningCount.ToString() + " warning(s) - dung -ShowWarnings de xem chi tiet)") -ForegroundColor DarkGray
}

Write-Host ""

# Exit code: 0 = success, 1 = build errors
if (-not $success) { exit 1 }
exit 0
