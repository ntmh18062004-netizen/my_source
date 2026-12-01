# ============================================
# build-one.ps1 — Build mot project cu the
# Wrapper delegate sang build-all.ps1
#
# Usage:
#   .\.github\skills\build-docker\scripts\build-one.ps1 -Project sso
#   .\.github\skills\build-docker\scripts\build-one.ps1 -Project admin -Env Development
#   .\.github\skills\build-docker\scripts\build-one.ps1 -Project kiemthu -Env Production -ReleaseType fix
# ============================================

param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("sso","admin","kiemthu","accounting","baseindex","partner","invoice","gate","taisan","crm","syncmongoch")]
    [string]$Project,

    [string]$Env         = "",
    [string]$ReleaseType = ""
)

$buildAllScript = Join-Path $PSScriptRoot "build-all.ps1"
$params = @{ Projects = $Project }
if (![string]::IsNullOrWhiteSpace($Env))         { $params.Env         = $Env }
if (![string]::IsNullOrWhiteSpace($ReleaseType)) { $params.ReleaseType = $ReleaseType }

& $buildAllScript @params
