---
name: build-dotnet
description: "Build .NET project an toàn cho agent — tự stop hot reload nếu file bị khóa, parse output chỉ hiện lỗi & kết quả. Dùng khi: build project, dotnet build, kiểm tra compile, build trước commit, build báo lỗi file lock, build nhanh."
---

# Build .NET — An toàn & Tối ưu cho Agent

> **Vấn đề:** `dotnet build` thường fail vì process hot reload khóa file `.dll`/`.exe`.
> **Giải pháp:** Script tự phát hiện file khóa → stop process → build → trả về output gọn.

---

## Script

| Script | Chức năng |
|--------|----------|
| `build-dotnet-safe.ps1` | Tự stop nếu khóa → build → parse lỗi → output gọn |

Đường dẫn: `.claude/skills/build-dotnet/scripts/build-dotnet-safe.ps1`

---

## Cách dùng

```powershell
$scripts = "$root\.claude\skills\build-dotnet\scripts"

# Build cơ bản — auto-stop nếu file bị khóa
& "$scripts\build-dotnet-safe.ps1" -CsprojPath "sasuco-sso/SsoApi/SsoApi.csproj"

# Build có hiện warnings
& "$scripts\build-dotnet-safe.ps1" -CsprojPath "sasuco-sso/SsoApi/SsoApi.csproj" -ShowWarnings
```

| Tham số | Mặc định | Mô tả |
|---------|----------|-------|
| `-CsprojPath` | *(bắt buộc)* | Đường dẫn tới `.csproj` (tương đối từ workspace root) |
| `-AutoStop` | `$true` | Tự stop process nếu file bị khóa |
| `-Configuration` | `"Debug"` | Build config |
| `-ShowWarnings` | `$false` | Hiện chi tiết warnings (luôn hiện count) |

---

## Output (ví dụ)

```
[BUILD] Detect file bi khoa: SsoApi.dll — stopping SsoApi...
[BUILD] SsoApi da stop.
[BUILD] Building SsoApi (Debug)...

[BUILD] PASS  SsoApi  |  3.2s
  (2 warning(s) — dung -ShowWarnings de xem chi tiet)
```

Khi có lỗi:
```
[BUILD] FAIL  SsoApi  |  2 error(s)
------------------------------------------------------------
ERRORS (2):
  Services/AuthService.cs(45,17): error CS1061: '...' does not contain a definition for '...'
  DTOs/Responses/LoginResponse.cs(12,5): error CS0246: The type or namespace name '...' could not be found
```

---

## Mapping tên project → csproj

| Project name | CsprojPath |
|-------------|------------|
| `SsoApi` | `sasuco-sso/SsoApi/SsoApi.csproj` |
| `InvoiceApi` | `sasuco-invoice/InvoiceApi/InvoiceApi.csproj` |
| `AdminApi` | `sasuco-admin/AdminApi/AdminApi.csproj` |
| ~~`BaseIndexApi`~~ | `sasuco-baseindex/BaseIndexApi/BaseIndexApi.csproj` | ⛔ DEPRECATED |
| `KiemThuApi` | `sasuco-kiemthu/KiemThuApi/KiemThuApi.csproj` |
| `KetoanHKDApi` | `sasuco-accounting/KetoanHKDApi/KetoanHKDApi.csproj` |
| `PartnerApi` | `sasuco-partner/PartnerApi/PartnerApi.csproj` |
| `TaiSanApi` | `sasuco-taisan/TaiSanApi/TaiSanApi.csproj` |
| `CrmApi` | `sasuco-crm/CrmApi/CrmApi.csproj` |

---

## Quy trình agent

```
1. Xác định project cần build
2. Gọi build-dotnet-safe.ps1 -CsprojPath "..."
3. Đọc kết quả: PASS → tiếp tục | FAIL → đọc errors, sửa, build lại
4. Nếu cần restart → thêm -RestartAfter
```

### Khi nào dùng skill này

| Tình huống | Dùng |
|-----------|------|
| Build trước commit | ✅ |
| Kiểm tra lỗi compile sau khi sửa code | ✅ |
| Build fail vì "file is being used by another process" | ✅ (auto-fix) |
| Cần restart project sau build | ✅ `-RestartAfter` |
| Build nhiều project cùng lúc | ❌ Gọi riêng từng project |


