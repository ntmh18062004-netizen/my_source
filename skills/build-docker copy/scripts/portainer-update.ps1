# portainer-update.ps1 -- Cap nhat stack tren Portainer sau khi build Development image
# Usage: portainer-update.ps1 -Alias sso
param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("sso","admin","kiemthu","accounting","baseindex","partner","invoice","gate","taisan","crm","syncmongoch")]
    [string]$Alias
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# Map alias -> ten prefix trong account file (.csproj)
$aliasToProj = @{
    "sso"        = "SSOApi"
    "admin"      = "AdminApi"
    "kiemthu"    = "KiemthuApi"
    "accounting" = "ketoan-api"
    "baseindex"  = "BaseIndexApi"
    "partner"    = "PartnerApi"
    "invoice"    = "InvoiceApi"
    "gate"       = "InvoiceGate"
    "taisan"     = "TaiSanApi"
    "crm"        = "CrmApi"
    "syncmongoch" = "SyncMongoCHApi"
}

$projKey = $aliasToProj[$Alias]
if ([string]::IsNullOrEmpty($projKey)) {
    Write-Host "  [portainer] SKIP $Alias -- khong co stack Portainer cho alias nay." -ForegroundColor DarkGray
    exit 0
}

$scriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$configFile = Join-Path $scriptDir "account-portainer-development.txt"

if (-not (Test-Path $configFile)) {
    Write-Host "  [portainer] ERROR: Khong tim thay $configFile" -ForegroundColor Red
    exit 1
}

# Parse credentials
$lines    = Get-Content $configFile -Encoding UTF8
$username = ($lines | Where-Object { $_ -match "^username:\s*(.+)" } | Select-Object -First 1) -replace "^username:\s*", ""
$password = ($lines | Where-Object { $_ -match "^password:\s*(.+)" } | Select-Object -First 1) -replace "^password:\s*", ""

# Parse stack links -- format: "- SSOApi.csproj: https://host/#!/{endpointId}/docker/stacks/name?id={stackId}&..."
$stackId    = 0
$endpointId = 0
$baseUrl    = ""
foreach ($line in $lines) {
    if ($line -match "^-\s*${projKey}\.csproj:\s*(https?://[^/]+)/#!/(\d+)/docker/stacks/[^?]+\?id=(\d+)") {
        $baseUrl    = $matches[1]
        $endpointId = [int]$matches[2]
        $stackId    = [int]$matches[3]
        break
    }
}

if ($stackId -eq 0) {
    Write-Host "  [portainer] ERROR: Khong tim thay stack cho '$projKey' trong $configFile" -ForegroundColor Red
    exit 1
}

Write-Host "  [portainer] $projKey -- stack id=$stackId, endpoint=$endpointId" -ForegroundColor Cyan

# 1. Auth -- lay JWT
try {
    $authBody = @{ username = $username; password = $password } | ConvertTo-Json
    $authResp = Invoke-RestMethod -Uri "$baseUrl/api/auth" -Method POST -Body $authBody -ContentType "application/json" -TimeoutSec 30
    $jwt      = $authResp.jwt
} catch {
    Write-Host "  [portainer] ERROR login: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

$headers = @{ Authorization = "Bearer $jwt" }

# 2. Lay noi dung compose file hien tai
try {
    $fileResp        = Invoke-RestMethod -Uri "$baseUrl/api/stacks/$stackId/file" -Headers $headers -TimeoutSec 30
    $stackFileContent = $fileResp.StackFileContent
} catch {
    Write-Host "  [portainer] ERROR lay stack file: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# 3. PUT update stack -- pullImage=true de pull image moi nhat
try {
    $putBody = @{
        id               = $stackId
        StackFileContent = $stackFileContent
        Prune            = $false
        pullImage        = $true
    } | ConvertTo-Json -Depth 5

    $result = Invoke-RestMethod `
        -Uri "$baseUrl/api/stacks/$stackId`?endpointId=$endpointId" `
        -Method PUT `
        -Headers $headers `
        -Body $putBody `
        -ContentType "application/json" `
        -TimeoutSec 300   # PUT pullImage=true la dong bo -- gioi han 5 phut, tranh treo vo han

    Write-Host "  [portainer] OK $projKey -- cap nhat thanh cong (Status=$($result.Status))" -ForegroundColor Green
    exit 0
} catch {
    Write-Host "  [portainer] ERROR cap nhat stack: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
