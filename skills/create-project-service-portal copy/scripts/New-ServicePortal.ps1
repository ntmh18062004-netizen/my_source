<#
.SYNOPSIS
  Scaffold a new backend service (.NET 8 + MongoDB) and a new frontend portal module
  (React/Vite), cloned from HRMApi + HRMApp, wired into the Sasuco-web app shell.

.DESCRIPTION
  Standardizes the manual process used to create HRMApi/HRMApp (2026-09-19):
    - Backend: new top-level sibling repo `../Sasuco/sasuco-{domain-kebab}/{Domain}Api`
      (mirrors sasuco-accounting/KetoanApi — the repo is the top-level folder, the API
      project is a plain subfolder inside it, no nested .git).
    - Frontend: new module `Sasuco-web/src/modules/{Domain}App`, its own nested git repo
      (matches KetoanApp/TaisanApp/... convention).
    - Wires both into the app shell: App.tsx route, useSwitchApp.ts navigation, 3 .env
      files, public/config.js, .claude/settings.json additionalDirectories, and fixes this
      module's own AppSwitcher.tsx copy's route for AppType.{Domain}.
    - Generates {Domain}App/Docs/{DOMAIN}-ARCHITECTURE-GUIDE.md from a generic template.

  IMPORTANT PRECONDITION: -DomainName must already exist as a value in the shared AppType
  enum (SsoApp/shared/constants/app-type.constants.ts). This script does NOT add new AppType
  values — that enum must stay in sync with the backend/SSO team, which is out of scope for
  a local scaffold script. If the domain you want isn't in the enum yet, add it there first
  (coordinate with whoever owns that shared contract), then run this script.

  Entity rename (-EntityName) is OPTIONAL and best-effort: it renames identifiers only
  (Employee -> {EntityName} in C#, NhanVien/nhan-vien -> {EntityName} in TS/routes, "Nhân
  viên"/"nhân viên" -> -EntityLabelVi). The DTO/Document field list (code, fullName,
  department, position, email, phone, joinDate, isActive) is NOT redesigned — review and
  adjust it by hand afterward to fit the new entity's real fields.

.PARAMETER DomainName
  PascalCase domain name, must match an existing AppType enum member, e.g. "Payroll",
  "ProjectManagement", "TimeTracking", "InternalSocialNetwork".

.PARAMETER DomainLabelVi
  Vietnamese label used in generated comments/docs. Auto-read from APP_TYPE_NAMES_VI in
  app-type.constants.ts if omitted.

.PARAMETER Port
  Backend dev port. Auto-picked (first free port >= 5304, scanning existing
  launchSettings.json files under Sasuco/) if omitted.

.PARAMETER EntityName
  Optional PascalCase example entity name (English identifier, reused for both backend
  classes and frontend routes/identifiers) to replace the default Employee/Nhân viên
  example. Requires -EntityLabelVi.

.PARAMETER EntityLabelVi
  Vietnamese display label for the entity (e.g. "Phòng ban"). Required if -EntityName given.

.PARAMETER SkipBackend / -SkipFrontend
  Scaffold only one side.

.PARAMETER SkipGitInit
  Don't git init/commit the new repo(s).

.PARAMETER SkipBuild
  Don't run `dotnet build` after scaffolding the backend.

.PARAMETER SasucoRoot / -WebRoot
  Override auto-detected paths (default: derived from this script's location).

.EXAMPLE
  ./New-ServicePortal.ps1 -DomainName Payroll

.EXAMPLE
  ./New-ServicePortal.ps1 -DomainName ProjectManagement -EntityName Project -EntityLabelVi "Dự án" -Port 5305
#>

param(
  [Parameter(Mandatory = $true)][string]$DomainName,
  [string]$DomainLabelVi,
  [int]$Port,
  [string]$EntityName,
  [string]$EntityLabelVi,
  [switch]$SkipBackend,
  [switch]$SkipFrontend,
  [switch]$SkipGitInit,
  [switch]$SkipBuild,
  [string]$SasucoRoot,
  [string]$WebRoot
)

$ErrorActionPreference = 'Stop'

function Write-Step([string]$msg) { Write-Host "`n== $msg ==" -ForegroundColor Cyan }
function Write-Info([string]$msg) { Write-Host "   $msg" -ForegroundColor Gray }
function Write-Ok([string]$msg) { Write-Host "   OK: $msg" -ForegroundColor Green }
function Write-Warn2([string]$msg) { Write-Host "   CANH BAO: $msg" -ForegroundColor Yellow }

# ============================================================================
# 0. Resolve roots + validate inputs
# ============================================================================
if (-not $DomainName -or $DomainName -notmatch '^[A-Z][A-Za-z0-9]*$') {
  throw "DomainName phai la PascalCase (vi du: Payroll, ProjectManagement). Nhan duoc: '$DomainName'"
}
if ($EntityName -and -not $EntityLabelVi) {
  throw "-EntityLabelVi la bat buoc khi da truyen -EntityName."
}

if (-not $WebRoot) {
  # scripts/ -> create-project-service-portal/ -> skills/ -> .claude/ -> Sasuco-web/
  $WebRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..\..')).Path
}
if (-not $SasucoRoot) {
  $SasucoRoot = (Resolve-Path (Join-Path $WebRoot '..\Sasuco')).Path
}

$HrmApiSrc = Join-Path $SasucoRoot 'sasuco-hrm\HRMApi'
$HrmAppSrc = Join-Path $WebRoot 'src\modules\HRMApp'
$DirBuildPropsSrc = Join-Path $SasucoRoot 'sasuco-hrm\Directory.Build.props'
$AppTypeFile = Join-Path $WebRoot 'src\modules\SsoApp\shared\constants\app-type.constants.ts'
$TemplateDoc = Join-Path $PSScriptRoot '..\templates\ARCHITECTURE-GUIDE.template.md'

if (-not $SkipBackend -and -not (Test-Path $HrmApiSrc)) { throw "Khong tim thay template backend tai $HrmApiSrc" }
if (-not $SkipFrontend -and -not (Test-Path $HrmAppSrc)) { throw "Khong tim thay template frontend tai $HrmAppSrc" }
if (-not (Test-Path $AppTypeFile)) { throw "Khong tim thay $AppTypeFile" }

# ============================================================================
# 1. Derive tokens
# ============================================================================
function ConvertTo-KebabCase([string]$Pascal) {
  $s = [regex]::Replace($Pascal, '(?<=[a-z0-9])(?=[A-Z])', '-')
  $s = [regex]::Replace($s, '(?<=[A-Z])(?=[A-Z][a-z])', '-')
  return $s.ToLowerInvariant()
}
function ConvertTo-UpperSnake([string]$Pascal) {
  return (ConvertTo-KebabCase $Pascal).ToUpperInvariant().Replace('-', '_')
}
function ConvertTo-CamelCase([string]$Pascal) {
  if ($Pascal.Length -eq 0) { return $Pascal }
  return $Pascal.Substring(0, 1).ToLowerInvariant() + $Pascal.Substring(1)
}

$Domain = $DomainName
$domainKebab = ConvertTo-KebabCase $Domain
$domainCamel = ConvertTo-CamelCase $Domain
$DOMAIN_UPPER = ConvertTo-UpperSnake $Domain

Write-Step "Xac nhan AppType.$Domain da ton tai trong enum dung chung"
$appTypeContent = Get-Content $AppTypeFile -Raw -Encoding UTF8
if ($appTypeContent -notmatch "(?m)^\s*$Domain\s*=\s*\d+") {
  throw "AppType.$Domain KHONG ton tai trong $AppTypeFile. Script nay KHONG tu them gia tri enum moi (can dong bo voi backend/SSO truoc). Them AppType.$Domain vao enum do (va ban sao tuong ung trong cac module khac neu can) roi chay lai."
}
Write-Ok "AppType.$Domain co trong enum"

if (-not $DomainLabelVi) {
  # Lay label tieng Viet ngan gon tu chinh AppSwitcher.tsx cua HRMApp (nguon template), vd
  # 'Luong', 'Du an'... — KHONG lay tu APP_TYPE_LABELS trong app-type.constants.ts (do la
  # label tieng Anh ngan, vd 'Payroll', khong phai thu can cho comment/doc tieng Viet).
  $hrmAppSwitcherSrc = Get-Content (Join-Path $HrmAppSrc 'shared\components\common\AppSwitcher.tsx') -Raw -Encoding UTF8
  if ($hrmAppSwitcherSrc -match "\[AppType\.$Domain\]:\s*\{[^}]*?label:\s*'([^']+)'") { $DomainLabelVi = $Matches[1] }
  else { $DomainLabelVi = $Domain }
}
Write-Info "Domain=$Domain domain-kebab=$domainKebab DOMAIN_UPPER=$DOMAIN_UPPER Label='$DomainLabelVi'"

if ($EntityName) {
  $entityKebab = (ConvertTo-KebabCase $EntityName) + 's'
  Write-Info "Entity=$EntityName entity-route=$entityKebab Label='$EntityLabelVi'"
} else {
  $entityKebab = 'employees'
}

# ============================================================================
# 2. Port
# ============================================================================
if (-not $Port) {
  Write-Step "Chon port BE con trong"
  $usedPorts = @()
  Get-ChildItem -Path $SasucoRoot -Recurse -Filter 'launchSettings.json' -ErrorAction SilentlyContinue | ForEach-Object {
    try {
      $j = Get-Content $_.FullName -Raw | ConvertFrom-Json
      foreach ($p in $j.profiles.PSObject.Properties) {
        if ($p.Value.applicationUrl -match ':(\d+)$') { $usedPorts += [int]$Matches[1] }
      }
    } catch { }
  }
  $Port = 5304
  while ($usedPorts -contains $Port) { $Port++ }
  Write-Ok "Port $Port (da dung: $($usedPorts -join ', '))"
} else {
  Write-Info "Dung port duoc chi dinh: $Port"
}

# ============================================================================
# Helpers: copy (robocopy, exclude bin/obj/.git/node_modules), rename tree, replace in files
# ============================================================================
function Copy-Template([string]$Src, [string]$Dst) {
  New-Item -ItemType Directory -Force -Path $Dst | Out-Null
  $null = robocopy $Src $Dst /E /XD bin obj .git node_modules .vs /NFL /NDL /NJH /NJS
  if ($LASTEXITCODE -ge 8) { throw "robocopy that bai khi copy $Src -> $Dst (exit $LASTEXITCODE)" }
}

function Rename-Tree([string]$Root, [System.Collections.Specialized.OrderedDictionary]$Replacements) {
  # Doi ten file/folder chua token, tu sau ra truoc (deepest first) de path khong bi hong giua chung.
  $items = Get-ChildItem -Path $Root -Recurse | Sort-Object { $_.FullName.Length } -Descending
  foreach ($item in $items) {
    $newName = $item.Name
    foreach ($key in $Replacements.Keys) {
      $newName = $newName.Replace($key, $Replacements[$key])
    }
    if ($newName -ne $item.Name) {
      Rename-Item -Path $item.FullName -NewName $newName -Force
    }
  }
}

function Replace-InFiles([string]$Root, [string[]]$Extensions, [System.Collections.Specialized.OrderedDictionary]$Replacements, [string[]]$ExcludeFiles = @()) {
  $files = Get-ChildItem -Path $Root -Recurse -File | Where-Object {
    $ext = $_.Extension.TrimStart('.')
    ($Extensions -contains $ext) -and ($ExcludeFiles -notcontains $_.Name)
  }
  foreach ($f in $files) {
    $text = Get-Content $f.FullName -Raw -Encoding UTF8
    $orig = $text
    foreach ($key in $Replacements.Keys) {
      $text = $text.Replace($key, $Replacements[$key])
    }
    if ($text -ne $orig) {
      [System.IO.File]::WriteAllText($f.FullName, $text, (New-Object System.Text.UTF8Encoding($false)))
    }
  }
}

function New-TokenMap {
  # PowerShell hashtable/[ordered]@{} literals la KHONG phan biet hoa-thuong theo mac dinh
  # (vd 'HRM' va 'hrm' se dung 1 slot) - can OrderedDictionary voi Ordinal comparer rieng
  # de giu duoc ca 4 bien the case (HRM_/HRM/Hrm/hrm) nhu cac token rieng biet.
  return New-Object System.Collections.Specialized.OrderedDictionary([StringComparer]::Ordinal)
}

function Insert-AfterAnchor([string]$FilePath, [string]$AnchorRegex, [string]$NewBlock) {
  if (-not (Test-Path $FilePath)) { Write-Warn2 "Khong tim thay $FilePath - bo qua wiring"; return }
  $text = Get-Content $FilePath -Raw -Encoding UTF8
  if ($text -match [regex]::Escape($NewBlock.Trim())) {
    Write-Info "$FilePath da co block nay - bo qua (idempotent)"
    return
  }
  $m = [regex]::Match($text, $AnchorRegex)
  if (-not $m.Success) {
    Write-Warn2 "Khong tim thay anchor trong $FilePath - can them thu cong. Anchor: $AnchorRegex"
    return
  }
  $insertAt = $m.Index + $m.Length
  $newText = $text.Substring(0, $insertAt) + $NewBlock + $text.Substring($insertAt)
  [System.IO.File]::WriteAllText($FilePath, $newText, (New-Object System.Text.UTF8Encoding($false)))
  Write-Ok "Da them vao $FilePath"
}

# Bang the (ordered - HRM_ truoc HRM truoc Hrm truoc hrm de tranh de lai token con sot)
$domainReplacements = New-TokenMap
$domainReplacements.Add('HRM_', "${DOMAIN_UPPER}_")
$domainReplacements.Add('HRM', $Domain)
$domainReplacements.Add('Hrm', $Domain)
$domainReplacements.Add('hrm', $domainKebab)

# ============================================================================
# 3. Backend
# ============================================================================
if (-not $SkipBackend) {
  Write-Step "Scaffold backend: sasuco-$domainKebab/${Domain}Api"
  $beRepoRoot = Join-Path $SasucoRoot "sasuco-$domainKebab"
  $beProjectDst = Join-Path $beRepoRoot "${Domain}Api"

  if (Test-Path $beRepoRoot) { throw "$beRepoRoot da ton tai - chon DomainName khac hoac xoa thu cong truoc." }

  Copy-Template -Src $HrmApiSrc -Dst $beProjectDst
  Copy-Item -Path $DirBuildPropsSrc -Destination (Join-Path $beRepoRoot 'Directory.Build.props')
  Write-Ok "Da copy template + Directory.Build.props"

  $beReplacements = New-TokenMap
  foreach ($k in $domainReplacements.Keys) { $beReplacements.Add($k, $domainReplacements[$k]) }
  if ($EntityName) {
    $beReplacements['Employee'] = $EntityName
    $beReplacements['employees'] = $entityKebab
    $beReplacements['nhân viên'] = $EntityLabelVi.ToLowerInvariant()
    $beReplacements['Nhân viên'] = $EntityLabelVi
  }

  Rename-Tree -Root $beProjectDst -Replacements $beReplacements
  Replace-InFiles -Root $beProjectDst -Extensions @('cs', 'json', 'md') -Replacements $beReplacements
  Write-Ok "Da doi ten + thay the noi dung"

  $launchSettingsPath = Join-Path $beProjectDst 'Properties\launchSettings.json'
  $lsText = Get-Content $launchSettingsPath -Raw -Encoding UTF8
  $lsText = $lsText -replace ':\d+"', ":$Port`""
  [System.IO.File]::WriteAllText($launchSettingsPath, $lsText, (New-Object System.Text.UTF8Encoding($false)))
  Write-Ok "Port cap nhat: $Port"

  if (-not $SkipBuild) {
    Write-Step "dotnet build $Domain Api"
    Push-Location $beProjectDst
    try {
      dotnet build 2>&1 | Tee-Object -Variable buildOutput | Out-Null
      if ($LASTEXITCODE -ne 0) {
        Write-Host ($buildOutput -join "`n")
        throw "dotnet build that bai (xem output o tren)"
      }
      Write-Ok "dotnet build thanh cong"
    } finally { Pop-Location }
  }

  if (-not $SkipGitInit) {
    Push-Location $beRepoRoot
    try {
      git init -q
      git add -A
      git -c user.name="create-project-service-portal" -c user.email="noreply@local" commit -q -m "feat: scaffold ${Domain}Api service (cloned from HRMApi via create-project-service-portal)"
      Write-Ok "git init + commit dau tien tai $beRepoRoot"
    } finally { Pop-Location }
  }
}

# ============================================================================
# 4. Frontend
# ============================================================================
if (-not $SkipFrontend) {
  Write-Step "Scaffold frontend: src/modules/${Domain}App"
  $feDst = Join-Path $WebRoot "src\modules\${Domain}App"
  if (Test-Path $feDst) { throw "$feDst da ton tai - chon DomainName khac hoac xoa thu cong truoc." }

  Copy-Template -Src $HrmAppSrc -Dst $feDst

  # AppSwitcher.tsx va app-type.constants.ts la file "toan-app-type" (liet ke moi AppType,
  # khong rieng gi HRM) - KHONG duoc thay the noi dung chung, chi sua route cua entry Domain.
  $appSwitcherPath = Join-Path $feDst 'shared\components\common\AppSwitcher.tsx'
  $appTypeConstPath = Join-Path $feDst 'shared\constants\app-type.constants.ts'
  $appSwitcherBackup = Get-Content $appSwitcherPath -Raw -Encoding UTF8
  $appTypeConstBackup = Get-Content $appTypeConstPath -Raw -Encoding UTF8

  # Luu y thu tu: 'hrmRouteConfig' (camelCase identifier) PHAI duoc thay truoc quy tac chung
  # 'hrm' -> domainKebab, neu khong (khi domainKebab co dau '-') se ra ten bien co dau gach
  # ngang, khong hop le trong JS/TS.
  $feReplacements = New-TokenMap
  $feReplacements.Add('HRM_', $domainReplacements['HRM_'])
  $feReplacements.Add('HRM', $domainReplacements['HRM'])
  $feReplacements.Add('Hrm', $domainReplacements['Hrm'])
  $feReplacements.Add('hrmRouteConfig', "${domainCamel}RouteConfig")
  $feReplacements.Add('hrm', $domainReplacements['hrm'])
  if ($EntityName) {
    $feReplacements.Add('NhanVien', $EntityName)
    $feReplacements.Add('nhan-vien', (ConvertTo-KebabCase $EntityName))
    $feReplacements.Add('Nhân viên', $EntityLabelVi)
    $feReplacements.Add('nhân viên', $EntityLabelVi.ToLowerInvariant())
  }

  Rename-Tree -Root $feDst -Replacements $feReplacements
  Replace-InFiles -Root $feDst -Extensions @('ts', 'tsx', 'md') -Replacements $feReplacements -ExcludeFiles @('AppSwitcher.tsx', 'app-type.constants.ts')
  Write-Ok "Da doi ten + thay the noi dung (tru AppSwitcher.tsx / app-type.constants.ts)"

  # Khoi phuc 2 file "toan-app-type" nguyen ban (Copy-Template + Rename-Tree co the da doi TEN file
  # nhung KHONG doi NOI DUNG vi bi loai trong Replace-InFiles o tren - ghi de lai cho chac).
  [System.IO.File]::WriteAllText($appSwitcherPath, $appSwitcherBackup, (New-Object System.Text.UTF8Encoding($false)))
  [System.IO.File]::WriteAllText($appTypeConstPath, $appTypeConstBackup, (New-Object System.Text.UTF8Encoding($false)))

  # Sua route cua entry AppType.$Domain (da co san tu HRMApp, ke thua tu KiemThuApp) thanh /domain-kebab
  $asText = Get-Content $appSwitcherPath -Raw -Encoding UTF8
  $asPattern = "(\[AppType\.$Domain\]:\s*\{[^}]*?route:\s*')([^']*)(')"
  if ($asText -match $asPattern) {
    $asText = [regex]::Replace($asText, $asPattern, "`${1}/$domainKebab`${3}")
    [System.IO.File]::WriteAllText($appSwitcherPath, $asText, (New-Object System.Text.UTF8Encoding($false)))
    Write-Ok "Da sua route AppType.$Domain trong AppSwitcher.tsx -> /$domainKebab"
  } else {
    Write-Warn2 "Khong tim thay entry [AppType.$Domain] trong AppSwitcher.tsx - kiem tra thu cong"
  }

  # ApiConfig.ts: them HRM_API_URL/buildHrmApiUrl bien the moi (da duoc doi ten qua Replace-InFiles
  # o tren thanh {DOMAIN_UPPER}_API_URL / build{Domain}ApiUrl - khong can lam gi them o day)

  if (-not $SkipGitInit) {
    Push-Location $feDst
    try {
      git init -q
      git add -A
      git -c user.name="create-project-service-portal" -c user.email="noreply@local" commit -q -m "feat: scaffold ${Domain}App portal (cloned from HRMApp via create-project-service-portal)"
      Write-Ok "git init + commit dau tien tai $feDst"
    } finally { Pop-Location }
  }

  # ---- Sinh tai lieu kien truc tu template chung (khong dung noi dung tuong thuat rieng cua HRM) ----
  Write-Step "Sinh tai lieu kien truc"
  $docDst = Join-Path $feDst 'Docs'
  New-Item -ItemType Directory -Force -Path $docDst | Out-Null
  # Xoa file da duoc Copy-Template + Rename-Tree tao ra tu HRM-ARCHITECTURE-GUIDE.md goc
  # (noi dung cua no la tuong thuat rieng cua HRM, se bi ghi de boi template chung ben duoi —
  # xoa tuong minh thay vi dua vao trung ten file, vi he thong file phan biet hoa-thuong (Linux/
  # macOS) se giu lai CA HAI file thay vi ghi de).
  Get-ChildItem -Path $docDst -Filter '*-ARCHITECTURE-GUIDE.md' -ErrorAction SilentlyContinue | Remove-Item -Force
  $docText = Get-Content $TemplateDoc -Raw -Encoding UTF8
  $docTokens = [ordered]@{
    '{{Domain}}'        = $Domain
    '{{DomainLabelVi}}' = $DomainLabelVi
    '{{domain-kebab}}'  = $domainKebab
    '{{domainCamel}}'   = $domainCamel
    '{{DOMAIN_UPPER}}'  = $DOMAIN_UPPER
    '{{Port}}'          = "$Port"
    '{{Date}}'          = (Get-Date -Format 'yyyy-MM-dd')
    '{{entity-route}}'  = $entityKebab
  }
  foreach ($k in $docTokens.Keys) { $docText = $docText.Replace($k, $docTokens[$k]) }
  $docPath = Join-Path $docDst "$($DOMAIN_UPPER)-ARCHITECTURE-GUIDE.md"
  [System.IO.File]::WriteAllText($docPath, $docText, (New-Object System.Text.UTF8Encoding($false)))
  Write-Ok "Da tao $docPath"
}

# ============================================================================
# 5. Wiring vao app shell
# ============================================================================
Write-Step "Wiring vao Sasuco-web (App.tsx, useSwitchApp.ts, .env*, config.js, settings.json)"

if (-not $SkipFrontend) {
  # --- App.tsx ---
  $appTsxPath = Join-Path $WebRoot 'src\App.tsx'
  $lazyAnchor = "const HRMPortal = lazy\(\(\) =>\r?\n\s*import\('\./modules/HRMApp/layout/HRMPortal'\)\.then\(m => \(\{ default: m\.HRMPortal \}\)\)\r?\n\)"
  $lazyBlock = "`r`n// ${Domain}App Portal - Phan he $DomainLabelVi`r`nconst ${Domain}Portal = lazy(() =>`r`n  import('./modules/${Domain}App/layout/${Domain}Portal').then(m => ({ default: m.${Domain}Portal }))`r`n)"
  Insert-AfterAnchor -FilePath $appTsxPath -AnchorRegex $lazyAnchor -NewBlock $lazyBlock

  $routeAnchor = "\{/\* HRMApp Portal - Ph[^*]*\*/\}\r?\n\s*<Route\r?\n\s*path='/hrm/\*'\r?\n\s*element=\{\r?\n\s*<ErrorBoundary>\r?\n\s*<Suspense fallback=\{<PageLoader />\}>\r?\n\s*<HRMPortal />\r?\n\s*</Suspense>\r?\n\s*</ErrorBoundary>\r?\n\s*\}\r?\n\s*/>"
  $routeBlock = "`r`n`r`n        {/* ${Domain}App Portal - Phan he $DomainLabelVi */}`r`n        <Route`r`n          path='/$domainKebab/*'`r`n          element={`r`n            <ErrorBoundary>`r`n              <Suspense fallback={<PageLoader />}>`r`n                <${Domain}Portal />`r`n              </Suspense>`r`n            </ErrorBoundary>`r`n          }`r`n        />"
  Insert-AfterAnchor -FilePath $appTsxPath -AnchorRegex $routeAnchor -NewBlock $routeBlock

  # --- useSwitchApp.ts ---
  $switchAppPath = Join-Path $WebRoot 'src\modules\SsoApp\trang-public\hooks\useSwitchApp.ts'
  $switchAnchor = "// HRM.*?HRMApp portal\r?\n\s*if \(appType === AppType\.HRM\) \{\r?\n\s*navigate\('/hrm', \{ replace: true \}\)\r?\n\s*return\r?\n\s*\}"
  $switchBlock = "`r`n`r`n    // $Domain -> ${Domain}App portal`r`n    if (appType === AppType.$Domain) {`r`n      navigate('/$domainKebab', { replace: true })`r`n      return`r`n    }"
  Insert-AfterAnchor -FilePath $switchAppPath -AnchorRegex $switchAnchor -NewBlock $switchBlock

  # --- .env* ---
  foreach ($pair in @(
      @{ File = '.env.devlocal'; Url = "http://localhost:$Port" }
      @{ File = '.env.development'; Url = "https://$($domainKebab)api.vtax.id.vn" }
      @{ File = '.env.production'; Url = "https://$($domainKebab)api.sasuco.vn" }
    )) {
    $envPath = Join-Path $WebRoot $pair.File
    $envAnchor = "VITE_HRM_API_URL=[^\r\n]*"
    $envBlock = "`r`nVITE_${DOMAIN_UPPER}_API_URL=$($pair.Url)"
    Insert-AfterAnchor -FilePath $envPath -AnchorRegex $envAnchor -NewBlock $envBlock
  }

  # --- public/config.js ---
  $configJsPath = Join-Path $WebRoot 'public\config.js'
  $configAnchor = "HRM_API_URL: '',"
  $configBlock = "`r`n  ${DOMAIN_UPPER}_API_URL: '',"
  Insert-AfterAnchor -FilePath $configJsPath -AnchorRegex $configAnchor -NewBlock $configBlock
}

if (-not $SkipBackend) {
  # --- .claude/settings.json ---
  # Chen bang text (khong ConvertTo-Json lai toan bo) de giu nguyen dinh dang 2-space gon gang
  # cua file goc — ConvertTo-Json cua PowerShell tu format lai rat xau (thut le sau, khoang
  # trang thua) va se lam ban diff sau nay kho doc.
  $settingsPath = Join-Path $WebRoot '.claude\settings.json'
  $settingsText = Get-Content $settingsPath -Raw -Encoding UTF8
  $newDir = "../Sasuco/sasuco-$domainKebab"
  if ($settingsText -match [regex]::Escape($newDir)) {
    Write-Info "$newDir da co trong additionalDirectories"
  } else {
    $anchor = '"\.\./Sasuco/sasuco-accounting"'
    if ($settingsText -match $anchor) {
      $settingsText = [regex]::Replace($settingsText, $anchor, "`"../Sasuco/sasuco-accounting`",`r`n      `"$newDir`"", 1)
      [System.IO.File]::WriteAllText($settingsPath, $settingsText, (New-Object System.Text.UTF8Encoding($false)))
      Write-Ok "Da them $newDir vao additionalDirectories"
    } else {
      Write-Warn2 "Khong tim thay anchor trong $settingsPath - them $newDir vao additionalDirectories thu cong"
    }
  }
}

# ============================================================================
# 6. Tom tat
# ============================================================================
Write-Step "XONG"
Write-Host @"
  Domain           : $Domain ($DomainLabelVi)
  Backend          : $(if (-not $SkipBackend) { "../Sasuco/sasuco-$domainKebab/${Domain}Api (port $Port)" } else { "(bo qua)" })
  Frontend         : $(if (-not $SkipFrontend) { "src/modules/${Domain}App" } else { "(bo qua)" })
  Entity vi du     : $(if ($EntityName) { "$EntityName ($EntityLabelVi)" } else { "Employee / Nhan vien (mac dinh, chua doi ten)" })

  VIEC CON LAI (khong tu dong hoa duoc, lam thu cong hoac nho Claude lam tiep):
  1. npx tsc --noEmit -p tsconfig.json  (kiem tra toan bo Sasuco-web sau khi wiring)
  2. Chay dev-all.ps1-kieu (dotnet run + npm run dev), curl smoke-test tung file moi qua Vite
  3. Neu dung -EntityName: ra soat lai field cua entity (hien dang la field cua Employee)
  4. Dien lai muc "Da kiem chung nhung gi" trong Docs/$($DOMAIN_UPPER)-ARCHITECTURE-GUIDE.md
     bang ket qua that, dung de nguyen checklist rong
  5. git status o tung repo lien quan (sasuco-$domainKebab, ${Domain}App, Sasuco-web goc,
     SsoApp) truoc khi commit - script nay da tu commit 2 repo moi (sasuco-$domainKebab,
     ${Domain}App) nhung KHONG commit Sasuco-web goc / SsoApp (de nguoi dung tu review)
"@
