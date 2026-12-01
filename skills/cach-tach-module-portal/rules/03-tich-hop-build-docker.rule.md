# Rule 03 - Tích hợp vào BuildDocker

Chỉ làm khi user yêu cầu build website này bằng `BuildDocker\scripts\build.ps1`. Mẫu hoàn chỉnh: `jpayportal`, `adminportal`.

## 1. `BuildDocker/config/projects.json`

- Thêm project `type: "frontend"`:
  ```json
  { "alias": "<x>portal", "group": "<x>", "groupName": "<X> (API / Portal)",
    "displayName": "<X> Portal (Frontend)", "type": "frontend",
    "repoFolder": "sasuco-<x>\\<x>-portal", "imageName": "<x>-portal",
    "dockerfilePath": "projects\\<x>portal\\Dockerfile", "buildContext": "repoRoot",
    "basePath": "/<x>/", "dependsOnCore": false, "projectCode": "<MÃ>",
    "note": "<x>-portal (React/Vite + nginx)", "portainerKey": "<X>Portal", "deprecated": false }
  ```
- Dự án backend cùng dịch vụ: thêm `group`/`groupName` giống nhau (menu hiện 2 cấp: dịch vụ → dự án con) và đổi `repoFolder` sang `sasuco-<x>\\<x>-backend` nếu `.git` đã chuyển vào đó. **Giữ nguyên alias cũ** của backend (lịch sử `versions/<alias>-*.md`, lệnh `-Projects <alias>`).
- `basePath` = base path đích (`/admin/`, `/jpay/`); `build.ps1` truyền `--build-arg BASE_PATH` và `BUILD_MODE`.

## 2. `BuildDocker/projects/<x>portal/`

- `Dockerfile`: copy `projects/adminportal/Dockerfile`; sửa tên cache `id=npm-<x>-portal`, tên entrypoint `40-<x>-config.sh`, danh sách biến runtime (mọi khóa `window.ENV` portal đọc — kiểm tra `ApiConfig.ts`), `NODE_OPTIONS=--max-old-space-size=4096` nếu bundle lớn.
- `Dockerfile.dockerignore`: copy từ `jpayportal` (không loại `.env.development/.production`).
- `npm ci` cần `package-lock.json` đã commit trong repo portal.

## 3. Secrets / Portainer

- `config/secrets.template.json`: thêm `"<X>Portal": 0` vào `stacks`. File `secrets.json` thật chứa mật khẩu → **không mở**, nhắc user tự thêm stack id.

## 4. Kiểm tra

```powershell
cd BuildDocker\scripts; . .\lib\logger.ps1; . .\lib\config.ps1; . .\lib\safety-guard.ps1; . .\lib\security-check.ps1
$c = Get-BuildDockerConfig; $t = Resolve-RequestedProjects -Config $c -Projects "<x>,<x>portal"
Get-MenuEntries -ActiveList @(Get-ActiveProjects $c) | ? Key -eq '<x>'     # menu gom đúng nhóm
Invoke-PreBuildSecurityChecks -Config $c -TargetProjects $t                # Dockerfile + dockerignore đạt chuẩn
```

`docker build` thử nếu Docker khả dụng; không khả dụng → ghi rõ "chưa build thật" khi báo cáo. `build.ps1` đồng bộ git (có thể tự commit working tree) → **push commit của portal trước khi build**, nếu không bước sync kéo bản cũ.
