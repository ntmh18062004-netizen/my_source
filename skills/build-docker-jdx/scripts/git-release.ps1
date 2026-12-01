# ============================================
# git-release.ps1 — Dong bo development (hoac hotfix) -> main, tao tag va luu changelog
# Goi tu build-all.ps1 sau khi build Docker Production thanh cong.
#
# Su dung:
#   .\git-release.ps1 -RepoPath "C:\...\sasuco-sso" -Alias "sso" -Version "1.0.5" -VersionsDir "..\versions"
#
# Tag format : <alias>-v<version>   vi du: sso-v1.0.5 | gate-v1.0.5.1
# Changelog  : <VersionsDir>\<alias>-<version>.md
#
# Logic:
#   - Neu dang o nhanh hotfix/* → merge hotfix -> main, sau do merge hotfix -> development
#   - Neu dang o nhanh khac      → merge development -> main (flow cu)
#
# Luu y: Branch protection tren GitHub can cho phep Owner push truc tiep len main.
# ============================================

param(
    [Parameter(Mandatory)] [string]$RepoPath,
    [Parameter(Mandatory)] [string]$Alias,
    [Parameter(Mandatory)] [string]$Version,
    [Parameter(Mandatory)] [string]$VersionsDir
)

chcp 65001 | Out-Null
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$Tag = "$Alias-v$Version"
$utf8NoBom = New-Object System.Text.UTF8Encoding $false

Write-Host ""
Write-Host "  [git-release] $Alias -> merge development + tag $Tag" -ForegroundColor Cyan

# ---- Kiem tra repo ton tai ----
if (!(Test-Path $RepoPath)) {
    Write-Host "  [ERROR] RepoPath khong ton tai: $RepoPath" -ForegroundColor Red
    exit 1
}

Push-Location $RepoPath

# ---- Kiem tra uncommitted changes — tu dong commit neu co ----
$status = git status --porcelain --ignore-submodules=dirty 2>&1
if ($status) {
    Write-Host "  [INFO] Phat hien uncommitted changes trong repo $Alias — tu dong commit truoc release." -ForegroundColor Yellow
    git status --short --ignore-submodules=dirty

    git add -A
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Khong the stage changes trong $Alias." -ForegroundColor Red
        Pop-Location
        exit 1
    }

    $autoMsg = "chore($Alias): commit pending changes truoc release $Tag"
    git commit -m $autoMsg
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Commit tu dong that bai trong $Alias." -ForegroundColor Red
        Pop-Location
        exit 1
    }
    Write-Host "  [OK] Da commit: $autoMsg" -ForegroundColor Green
}

# ---- Phat hien nhanh hotfix ----
$originalBranch = git rev-parse --abbrev-ref HEAD 2>&1
$isHotfix = $originalBranch -match '^hotfix/'
$hotfixBranch = if ($isHotfix) { $originalBranch } else { $null }

if ($isHotfix) {
    Write-Host "  [hotfix] Phat hien build tu nhanh hotfix: $hotfixBranch" -ForegroundColor Yellow
    
    # ---- Thu thap commits tu hotfix (can thiet cho changelog + tag message) ----
    $lastTag = git tag -l "$Alias-v*" --sort=-version:refname 2>$null | Select-Object -First 1
    $rawCommits = if ($lastTag) {
        git log "$lastTag..HEAD" --oneline --no-merges 2>&1
    } else {
        git log HEAD --oneline --no-merges --max-count=50 2>&1
    }
    $commitLines = @($rawCommits | Where-Object { $_ -and $_ -notmatch '^fatal' })

    # ---- Build noi dung tag message (luu vao file tam) ----
    $changelogLines = [System.Collections.Generic.List[string]]::new()
    $changelogLines.Add("Release $Tag (hotfix)")
    $changelogLines.Add("")
    $changelogLines.Add("## Commits")
    if ($commitLines.Count -eq 0) {
        $changelogLines.Add("(Khong co commit moi)")
    } else {
        foreach ($line in $commitLines) { $changelogLines.Add("- $line") }
    }
    $tempFile = [System.IO.Path]::GetTempFileName()
    [System.IO.File]::WriteAllLines($tempFile, $changelogLines, $utf8NoBom)
    
    # Pull hotfix moi nhat
    Write-Host "  Pull origin $hotfixBranch..." -ForegroundColor DarkGray
    git pull origin $hotfixBranch
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [WARN] Pull hotfix that bai, tiep tuc voi code local." -ForegroundColor Yellow
    }

    # Chuyen sang main, pull moi nhat
    Write-Host "  Checkout main..." -ForegroundColor DarkGray
    git checkout main
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Khong the checkout main" -ForegroundColor Red
        Pop-Location
        exit 1
    }

    Write-Host "  Pull origin main..." -ForegroundColor DarkGray
    git pull origin main
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [WARN] Pull main that bai, tiep tuc voi code local." -ForegroundColor Yellow
    }

    # Merge hotfix -> main (thay vi development -> main)
    Write-Host "  Merge $hotfixBranch -> main (--no-ff)..." -ForegroundColor DarkGray
    git merge $hotfixBranch --no-ff -m "release: $Tag"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Merge conflict $hotfixBranch -> main trong $Alias." -ForegroundColor Red
        Write-Host "          Giai quyet conflict, commit, roi chay: git push origin main" -ForegroundColor Yellow
        git merge --abort 2>$null
        git checkout $hotfixBranch 2>$null
        Pop-Location
        exit 1
    }

    # Tao tag tren main
    Write-Host "  Tao tag $Tag..." -ForegroundColor DarkGray
    git tag -a $Tag -F "$tempFile"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Khong the tao tag $Tag. Rollback merge..." -ForegroundColor Red
        Remove-Item $tempFile -Force -ErrorAction SilentlyContinue
        git reset --hard HEAD~1
        git checkout $hotfixBranch 2>$null
        Pop-Location
        exit 1
    }
    Remove-Item $tempFile -Force -ErrorAction SilentlyContinue

    # Push main + tag
    Write-Host "  Push origin main..." -ForegroundColor DarkGray
    git push origin main
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Push main that bai. Rollback..." -ForegroundColor Red
        git tag -d $Tag 2>$null
        git reset --hard HEAD~1
        git checkout $hotfixBranch 2>$null
        Pop-Location
        exit 1
    }

    Write-Host "  Push tag $Tag..." -ForegroundColor DarkGray
    git push origin $Tag
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [WARN] Push tag that bai. Tag da co tren local." -ForegroundColor Yellow
        Write-Host "         Chay thu cong: git -C `"$RepoPath`" push origin $Tag" -ForegroundColor Yellow
    }

    # ---- Luu changelog ra file ----
    if (!(Test-Path $VersionsDir)) { New-Item -ItemType Directory -Path $VersionsDir -Force | Out-Null }
    $changelogFile = Join-Path $VersionsDir "$Alias-$Version.md"
    $mdLines = [System.Collections.Generic.List[string]]::new()
    $mdLines.Add("# $Tag")
    $mdLines.Add("")
    $mdLines.Add("> $(Get-Date -Format 'yyyy-MM-dd HH:mm')")
    $mdLines.Add("")
    $mdLines.Add("## Thay doi (tu hotfix: $hotfixBranch)")
    if ($commitLines.Count -eq 0) {
        $mdLines.Add("> Khong co commit moi")
    } else {
        foreach ($line in $commitLines) { $mdLines.Add("- $line") }
    }
    if (![string]::IsNullOrWhiteSpace($extraNotes)) {
        $mdLines.Add("")
        $mdLines.Add("## Ghi chu")
        $mdLines.Add($extraNotes)
    }
    [System.IO.File]::WriteAllLines($changelogFile, $mdLines, $utf8NoBom)
    Write-Host "  [OK] Changelog: $changelogFile" -ForegroundColor DarkGray

    # ---- Merge hotfix -> development (dong bo fix len dev) ----
    Write-Host "  Merge $hotfixBranch -> development (dong bo fix len dev)..." -ForegroundColor DarkGray
    git checkout development
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [WARN] Khong the checkout development, bo qua dong bo dev." -ForegroundColor Yellow
    } else {
        git pull origin development
        git merge $hotfixBranch --no-ff -m "merge: $Tag tu hotfix $hotfixBranch vao development"
        if ($LASTEXITCODE -ne 0) {
            Write-Host "  [WARN] Merge hotfix -> development bi conflict. Can resolve thu cong." -ForegroundColor Yellow
            Write-Host "         git checkout development && git pull && git merge $hotfixBranch" -ForegroundColor Yellow
            git merge --abort 2>$null
        } else {
            git push origin development
            if ($LASTEXITCODE -eq 0) {
                Write-Host "  [OK] Development da duoc dong bo tu hotfix." -ForegroundColor Green
            }
        }
    }

    # ---- Quay lai nhanh hotfix ban dau ----
    git checkout $hotfixBranch 2>$null

    Write-Host "  [OK] ${Alias}: main da cap nhat tu hotfix, tag $Tag da push." -ForegroundColor Green
    Pop-Location
    exit 0
}

# ---- Flow cu: development -> main (khong phai hotfix) ----

# ---- Chuyen sang development, pull moi nhat ----
$currentBranch = git rev-parse --abbrev-ref HEAD 2>&1
if ($currentBranch -ne "development") {
    Write-Host "  Chuyen sang development (hien tai: $currentBranch)..." -ForegroundColor DarkGray
    git checkout development
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Khong the checkout development" -ForegroundColor Red
        Pop-Location
        exit 1
    }
}

Write-Host "  Pull origin development..." -ForegroundColor DarkGray
git pull origin development
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [WARN] Pull development that bai, tiep tuc voi code local." -ForegroundColor Yellow
}

# ---- Kiem tra tag chua ton tai ----
$existingTag = git tag -l $Tag
if ($existingTag) {
    Write-Host "  [ERROR] Tag '$Tag' da ton tai trong repo $Alias." -ForegroundColor Red
    Pop-Location
    exit 1
}

# ---- Thu thap commits tu tag truoc den HEAD ----
Write-Host "  Thu thap danh sach thay doi..." -ForegroundColor DarkGray
$lastTag = git tag -l "$Alias-v*" --sort=-version:refname 2>$null | Select-Object -First 1

$rawCommits = if ($lastTag) {
    git log "$lastTag..HEAD" --oneline --no-merges 2>&1
} else {
    git log HEAD --oneline --no-merges --max-count=50 2>&1
}

$commitLines = @($rawCommits | Where-Object { $_ -and $_ -notmatch '^fatal' })

Write-Host ""
Write-Host "  ===== Thay doi [$(if ($lastTag) { "$lastTag -> $Tag" } else { "khoi dau -> $Tag" })] ====="  -ForegroundColor Cyan
if ($commitLines.Count -eq 0) {
    Write-Host "  (Khong co commit moi)" -ForegroundColor DarkGray
} else {
    foreach ($line in $commitLines) {
        Write-Host "  - $line" -ForegroundColor White
    }
}
Write-Host ""

# ---- Tu dong sinh ghi chu tu danh sach file thay doi ----
$diffStat = if ($lastTag) {
    git diff --stat "$lastTag..HEAD" 2>&1
} else {
    git diff --stat HEAD~10..HEAD 2>&1
}
$diffLines = @($diffStat | Where-Object { $_ -match '\|.+[+-]+' -or $_ -match '\d+ files? changed' })
if ($diffLines.Count -gt 0) {
    $extraNotes = "Files thay doi:`n" + ($diffLines -join "`n")
    Write-Host "  [auto] Ghi chu tu dong: $($diffLines.Count) dong thay doi" -ForegroundColor DarkGray
} else {
    $extraNotes = ""
    Write-Host "  [auto] Khong co ghi chu bo sung" -ForegroundColor DarkGray
}

# ---- Build noi dung tag message (luu vao file tam) ----
$changelogLines = [System.Collections.Generic.List[string]]::new()
$changelogLines.Add("Release $Tag")
$changelogLines.Add("")
$changelogLines.Add("## Commits")
if ($commitLines.Count -eq 0) {
    $changelogLines.Add("(Khong co commit moi)")
} else {
    foreach ($line in $commitLines) { $changelogLines.Add("- $line") }
}
if (![string]::IsNullOrWhiteSpace($extraNotes)) {
    $changelogLines.Add("")
    $changelogLines.Add("## Ghi chu")
    $changelogLines.Add($extraNotes)
}

$tempFile = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllLines($tempFile, $changelogLines, $utf8NoBom)

# ---- Checkout main, pull moi nhat ----
Write-Host "  Checkout main..." -ForegroundColor DarkGray
git checkout main
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [ERROR] Khong the checkout main" -ForegroundColor Red
    Pop-Location
    exit 1
}

Write-Host "  Pull origin main..." -ForegroundColor DarkGray
git pull origin main
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [WARN] Pull main that bai, tiep tuc voi code local." -ForegroundColor Yellow
}

# ---- Merge development -> main ----
Write-Host "  Merge development -> main (--no-ff)..." -ForegroundColor DarkGray
git merge development --no-ff -m "release: $Tag"
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [ERROR] Merge conflict trong $Alias." -ForegroundColor Red
    Write-Host "          Giai quyet conflict, commit, roi chay: git push origin main" -ForegroundColor Yellow
    git merge --abort 2>$null
    git checkout development 2>$null
    Pop-Location
    exit 1
}

# ---- Tao annotated tag voi changelog ----
Write-Host "  Tao tag $Tag..." -ForegroundColor DarkGray
git tag -a $Tag -F "$tempFile"
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [ERROR] Khong the tao tag $Tag. Rollback merge..." -ForegroundColor Red
    Remove-Item $tempFile -Force -ErrorAction SilentlyContinue
    git reset --hard HEAD~1
    git checkout development 2>$null
    Pop-Location
    exit 1
}
Remove-Item $tempFile -Force -ErrorAction SilentlyContinue

# ---- Push main ----
Write-Host "  Push origin main..." -ForegroundColor DarkGray
git push origin main
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [ERROR] Push main that bai. Rollback..." -ForegroundColor Red
    git tag -d $Tag 2>$null
    git reset --hard HEAD~1
    git checkout development 2>$null
    Pop-Location
    exit 1
}

# ---- Push tag ----
Write-Host "  Push tag $Tag..." -ForegroundColor DarkGray
git push origin $Tag
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [WARN] Push tag that bai. Tag da co tren local." -ForegroundColor Yellow
    Write-Host "         Chay thu cong: git -C `"$RepoPath`" push origin $Tag" -ForegroundColor Yellow
}

# ---- Luu changelog ra file ----
if (!(Test-Path $VersionsDir)) { New-Item -ItemType Directory -Path $VersionsDir -Force | Out-Null }
$changelogFile = Join-Path $VersionsDir "$Alias-$Version.md"
$mdLines = [System.Collections.Generic.List[string]]::new()
$mdLines.Add("# $Tag")
$mdLines.Add("")
$mdLines.Add("> $(Get-Date -Format 'yyyy-MM-dd HH:mm')")
$mdLines.Add("")
$mdLines.Add("## Thay doi")
if ($commitLines.Count -eq 0) {
    $mdLines.Add("> Khong co commit moi")
} else {
    foreach ($line in $commitLines) { $mdLines.Add("- $line") }
}
if (![string]::IsNullOrWhiteSpace($extraNotes)) {
    $mdLines.Add("")
    $mdLines.Add("## Ghi chu")
    $mdLines.Add($extraNotes)
}
[System.IO.File]::WriteAllLines($changelogFile, $mdLines, $utf8NoBom)
Write-Host "  [OK] Changelog: $changelogFile" -ForegroundColor DarkGray

# ---- Quay lai development ----
git checkout development 2>$null

Write-Host "  [OK] ${Alias}: main da cap nhat, tag $Tag da push." -ForegroundColor Green

Pop-Location
exit 0
