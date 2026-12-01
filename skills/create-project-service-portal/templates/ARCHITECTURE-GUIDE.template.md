# Tài Liệu Kiến Trúc — {{Domain}}Api + {{Domain}}App ({{DomainLabelVi}})

> **Cập nhật:** {{Date}}
> **Backend:** `{{Domain}}Api/` trong repo riêng `sasuco-{{domain-kebab}}` — `../Sasuco/sasuco-{{domain-kebab}}/{{Domain}}Api`
> **Frontend:** `{{Domain}}App/` trong repo `Sasuco-web` — `src/modules/{{Domain}}App/`
> Cả hai được scaffold bằng skill [`create-project-service-portal`](../../../.claude/skills/create-project-service-portal/SKILL.md),
> clone từ `HRMApi`/`HRMApp` (service+portal đầu tiên dựng theo mẫu này).

---

## 1. Tổng quan

| Tầng | Đường dẫn | Stack | Port dev |
|------|-----------|-------|----------|
| Frontend | `Sasuco-web/src/modules/{{Domain}}App/` | React 18 + TS + Vite | chung server FE |
| Backend  | `sasuco-{{domain-kebab}}/{{Domain}}Api/` | .NET 8 Web API + MongoDB | `:{{Port}}` |

FE gọi BE qua `VITE_{{DOMAIN_UPPER}}_API_URL` (mặc định `http://localhost:{{Port}}` khi chạy
local — xem `.env.devlocal` ở gốc `Sasuco-web`).

**Git:**
- `{{Domain}}Api/` **không** có git riêng — nó là project folder bên trong repo
  `sasuco-{{domain-kebab}}` (`../Sasuco/sasuco-{{domain-kebab}}`, repo top-level riêng, cùng cấp
  `sasuco-accounting`/`sasuco-admin`/`sasuco-taisan`/`sasuco-kiemthu`/`sasuco-sso`/`sasuco-ocr`/
  `sasuco-hrm` trong `Sasuco/`). Quan hệ `sasuco-{{domain-kebab}}` ↔ `{{Domain}}Api` giống hệt
  `sasuco-accounting` ↔ `KetoanApi` — 1 repo backend cho mỗi domain, project chính nằm ngay
  trong đó (không nested repo).
- `{{Domain}}App/` **có** git riêng (repo lồng bên trong `Sasuco-web`, không phải submodule
  chính thức) theo đúng convention của các module frontend khác.
- `../Sasuco/sasuco-{{domain-kebab}}` cần có trong `additionalDirectories` của
  `Sasuco-web/.claude/settings.json` để phiên Claude Code đọc/sửa được cả hai không cần prompt
  lại.

---

## 2. Kiến trúc Backend — {{Domain}}Api

Xem chi tiết đầy đủ tại **[`{{Domain}}Api/structure.md`](../../../../Sasuco/sasuco-{{domain-kebab}}/{{Domain}}Api/structure.md)**.
Tóm tắt:

```
Controller → Service → Repository → MongoDB
```

- **Multi-tenant**: mọi document có `DomainId`, mọi query bắt buộc filter theo `DomainId`
  (lấy từ JWT qua `DomainIdMiddleware`, fail-closed 403 nếu thiếu/sai định dạng).
- **Soft delete**: không xóa cứng, chỉ set `IsDeleted = true`.
- **Auth**: JWT Bearer do SSO phát hành — `{{Domain}}Api` dùng **chung** `JwtSettings:SecretKey`/
  `Issuer`/`Audience` với KetoanApi/HRMApi, nên **1 token SSO đăng nhập dùng được cho mọi
  service** (single sign-on giữa các portal).
- **Response chuẩn**: `ApiResponse<T>` (Success/Data/Message/ErrorCode) +
  `PagingInfo<T>` cho danh sách phân trang.
- **Cố ý lược bớt** (như HRMApi, thêm lại khi thực sự cần — copy nguyên mẫu từ `KetoanApi`,
  đừng viết lại từ đầu): Kafka, S3/CDN, request-tracing (ClickHouse), localization đa ngôn ngữ
  (resx).

**Feature ví dụ**: `GET/POST/PUT/DELETE /api/{{domain-kebab}}/v1/master/{{entity-route}}` —
xem `{{Domain}}Api/structure.md` mục "Cách thêm một entity mới" để nhân bản thêm entity.

---

## 3. Kiến trúc Frontend — {{Domain}}App

Theo đúng pattern trong `KetoanApp/Docs/KETOANAPP-ARCHITECTURE-GUIDE.md` §5–§11 (Pages → Hooks →
Services → `apiCall()`).

```
{{Domain}}App/
├── layout/
│   ├── {{Domain}}Portal.tsx       # Layout chính: PermissionProvider + Header + Sidebar + Routes
│   ├── TopMenu{{Domain}}.tsx       # Header: logo + AppSwitcher + user menu
│   └── NavMenu{{Domain}}.tsx       # Sidebar
├── routes/
│   └── routeConfig.tsx            # {{domainCamel}}RouteConfig — mảng { path, element, pageId }
├── features/
│   └── danh-muc/                  # Feature ví dụ — xem cấu trúc chi tiết trong structure.md BE
└── shared/                        # Bản copy riêng của {{Domain}}App (KHÔNG import chéo module khác)
    ├── services/api/               # apiCall, build{{Domain}}ApiUrl, TokenManager...
    ├── contexts/                   # PermissionContext, PortalContainerContext
    ├── components/                 # ui/ (Radix-based) + common/ (ConfirmDialog, PageLoader...)
    ├── constants/app-type.constants.ts   # COPY NGUYÊN — enum AppType dùng chung toàn hệ thống,
    │                                     # KHÔNG sửa file này khi scaffold module mới
    └── features/login-popup-notification/
```

### 3.1 Đăng ký portal vào ứng dụng gốc

Portal được mount vào `Sasuco-web/src/App.tsx` (route `/{{domain-kebab}}/*`, active — không
comment-out) và điều hướng sau đăng nhập trong
`SsoApp/trang-public/hooks/useSwitchApp.ts` (`AppType.{{Domain}}` → `/{{domain-kebab}}`).
`AppType.{{Domain}}` phải đã tồn tại sẵn trong `SsoApp/shared/constants/app-type.constants.ts`
trước khi scaffold (skill không tự thêm giá trị enum mới — cần đồng bộ với backend/SSO).

`AppSwitcher.tsx` (duplicate trong nhiều module, bản copy trong `{{Domain}}App/` cũng có) đã có
sẵn entry `[AppType.{{Domain}}]` kế thừa từ HRMApp — script scaffold chỉ sửa lại `route:` của
entry đó thành `/{{domain-kebab}}` trong **bản copy của `{{Domain}}App/` và mọi module khác**
đang chạy script wiring — kiểm tra `git status`/`git diff` ở từng module (mỗi module là repo
riêng) trước khi commit.

### 3.2 Phân quyền (Permission)

Dùng `PermissionProvider` giống mọi module khác — đọc `localStorage['vtn_user_permissions']`.
Owner bypass tất cả; user thường cần được SSO/Admin cấp quyền `navMenuCode`/`pageCode` tương
ứng. Ngoài ra, **icon app trong popup "Chuyển ứng dụng" (AppSwitcher) chỉ hiện khi tài khoản
được cấp `AppType.{{Domain}}` trong `allowedApps`** (SSO → Quản lý người dùng con → sửa quyền
ứng dụng) — đây là một tầng quyền KHÁC với `PermissionProvider`, đừng nhầm lẫn khi debug "sao
không thấy icon/trang".

### 3.3 Cách thêm trang/danh mục mới

1. **Backend**: làm theo checklist trong `{{Domain}}Api/structure.md`.
2. **Frontend**: copy 1 feature hiện có trong `features/danh-muc/` làm mẫu, thêm route vào
   `routes/routeConfig.tsx`, thêm sidebar entry vào `layout/NavMenu{{Domain}}.tsx`.

---

## 4. Đã kiểm chứng những gì (điền lại phần này sau khi scaffold xong — đừng để nguyên placeholder)

- [ ] `dotnet build` `{{Domain}}Api` — 0 lỗi?
- [ ] `dotnet run` — Swagger UI hiển thị đúng endpoint?
- [ ] Gọi endpoint không kèm JWT → `401`?
- [ ] `npx tsc --noEmit` toàn bộ `Sasuco-web` — 0 lỗi?
- [ ] Vite dev server transform từng file mới (không lỗi import/syntax)?
- [ ] Đã chạy qua trình duyệt thật (đăng nhập SSO + cấp quyền Owner hoặc `AppType.{{Domain}}`)
      chưa, hay mới chỉ verify tới mức compile/transform?
- [ ] MongoDB local có sẵn để test thật CRUD chưa, hay mới verify được auth pipeline (401)?

**Follow-up chưa tự động hóa** (nếu dùng `-EntityName` để đổi tên entity ví dụ): field list của
entity (`code`, `fullName`, `department`, `position`, `email`, `phone`, `joinDate`, `isActive`)
được giữ nguyên từ Employee/Nhân viên — cần tự rà soát và sửa lại cho khớp domain thật của entity
mới (script chỉ đổi tên định danh, không thiết kế lại field).
