---
name: phan-quyen-portal
description: 'Quy tắc cấu hình phân quyền hiển thị menu & route trên các portal. Dùng khi: cấu hình route mới có phân quyền, thêm page vào NavMenu, sửa logic lọc route theo permission, export portal kèm sync mapping, kiểm tra sub-page được auto-allow đúng.'
---

# Phân Quyền Portal — SASUCO InvoiceEasy

## Sơ Đồ Logic Phân Quyền

```mermaid
flowchart TD
    LOGIN["🔑 User Login"] --> SSO["SSO trả về pages[]"]
    SSO --> PERM["PermissionService.savePermissions()"]
    PERM --> NORM["normalizeMenuPermissions()"]
    NORM --> MAP["Tra ALL_PERMISSION_MAPPINGS<br/>SSO code → NavMenu ID"]
    MAP --> STORE["Lưu vào localStorage<br/>key: vtn_user_permissions"]

    STORE --> CTX["PermissionContext cung cấp:<br/>isOwner, hasNavMenuAccess, hasPageAccess, hasActionAccess"]

    CTX --> TOP{"TopMenu check<br/>hasTopMenuAccess(topMenuCode)"}
    TOP -->|✅ pass| NAV{"NavMenu check<br/>hasNavMenuAccess(navMenuCode)"}
    TOP -->|❌ fail| HIDE_TOP["Ẩn TopMenu (disabled)"]
    NAV -->|✅ pass| ROUTE{"Route filter<br/>trong PortalContent"}
    NAV -->|❌ fail| HIDE_NAV["Ẩn NavMenu item"]

    ROUTE --> IS_NAV{"route.pageId ∈ NavMenu IDs?"}
    IS_NAV -->|❌ No: sub-page| ALLOW["✅ Auto-allow<br/>chỉ truy cập qua feature button"]
    IS_NAV -->|✅ Yes: main page| CHECK_PERM{"hasNavMenuAccess?"}
    CHECK_PERM -->|✅ pass| SHOW["Hiển thị trang"]
    CHECK_PERM -->|❌ fail| BLOCK["🔒 Chặn / NoPermission"]

    ALLOW --> FEATURE{"Feature button check<br/>hasActionAccess(pageCode, actionCode)"}
    FEATURE -->|✅ pass| SHOW
    FEATURE -->|❌ fail| HIDE_BTN["Ẩn nút feature"]
```

## Luồng Dữ Liệu Chuẩn

```
1. Đăng nhập → SSO trả về pages[]:
   {
     pageCode: "INV_HOA_DON_DANH_SACH_HOA_DON",
     topMenuCode: "INV_HOA_DON",
     navMenuCode: "INV_HOA_DON_DANH_SACH_HOA_DON",
     allowedActions: [1, 2, 3, ...],
     supportedFeatures: [{ permissionCode: "HoaDon.BtnCreate", ... }, ...]
   }

2. PermissionService.normalizeMenuPermissions():
   Tra ALL_PERMISSION_MAPPINGS → chuyển SSO code thành NavMenu ID:
   "INV_HOA_DON"                → topMenuCode: "invoice"
   "INV_HOA_DON_DANH_SACH_HOA_DON" → navMenuCode: "invoice-management"

3. Lưu vào localStorage: vtn_user_permissions = {
     isOwner: false,
     menus: [{ topMenuCode: "invoice", navMenuCode: "invoice-management", ... }]
   }

4. PermissionContext đọc từ localStorage → cung cấp:
   - isOwner: boolean
   - hasNavMenuAccess("invoice-management") → true
   - hasPageAccess("invoice-management-page") → false (không dùng suffix -page nữa)
   - hasActionAccess("INV_HOA_DON_DANH_SACH_HOA_DON", 2) → true (action Create)

5. Portal filter routes:
   - Route có pageId = "invoice-management" → trong NavMenu → check permission ✅
   - Route có pageId = "create-invoice" → KHÔNG trong NavMenu → auto-allow ✅
```

## Cấu Trúc Route Config (BẮT BUỘC)

Mỗi portal PHẢI có route config với `pageId`:

```typescript
// ✅ ĐÚNG — route config có pageId
export interface BusinessRoute {
  path: string
  element: ReactElement
  pageId: string        // BẮT BUỘC — dùng để map với NavMenu ID
  mainMenu?: string     // TopMenu mà route thuộc về
  isNavItem?: boolean   // true = hiển thị trong NavMenu, false = sub-page
}

export const routeConfig: BusinessRoute[] = [
  // Main pages (có trong NavMenu)
  { path: 'invoices/management', element: <InvoiceManagementPage />, pageId: 'invoice-management', mainMenu: 'invoice' },

  // Sub-pages (KHÔNG có trong NavMenu) — auto-allow
  { path: 'invoices/create', element: <CreateInvoicePage />, pageId: 'create-invoice', mainMenu: 'invoice' },
  { path: 'invoices/edit/:id', element: <CreateInvoicePage />, pageId: 'edit-invoice', mainMenu: 'invoice' },
]
```

```typescript
// ❌ SAI — route config thiếu pageId
export interface KiemThuRouteConfig {
  path: string
  element: React.ReactNode
  // THIẾU pageId!
}
```

## Cấu Trúc Portal Filter (BẮT BUỘC — ÁP DỤNG CHO MỌI PORTAL)

```typescript
function PortalContent() {
  const { isOwner, hasNavMenuAccess, hasPageAccess } = usePermission()

  // ✅ Bước 1: Xác định tập pageId có trong NavMenu chính
  const navMenuPageIds = useMemo(
    () => new Set(routeConfig
      .filter(r => r.pageId && r.isNavItem !== false)  // Chỉ lấy main pages
      .map(r => r.pageId as string)
    ),
    []
  )

  // ✅ Bước 2: Filter routes
  const filteredRoutes = useMemo(() => {
    return routeConfig.filter(route => {
      if (route.pageId === 'profile' || route.pageId?.startsWith('profile-')) return true
      if (isOwner) return true
      if (!route.pageId) return false

      // 🔑 KEY: Sub-pages (không trong NavMenu) → auto-allow
      if (!navMenuPageIds.has(route.pageId)) return true

      // Main pages → kiểm tra permission
      return hasNavMenuAccess(route.pageId) || hasPageAccess(`${route.pageId}-page`)
    })
  }, [isOwner, hasNavMenuAccess, hasPageAccess, navMenuPageIds])

  // ✅ Bước 3: Render filtered routes
  return (
    <Routes>
      {filteredRoutes.map(route => (
        <Route key={route.path} path={route.path} element={route.element} />
      ))}
      <Route path='*' element={<Navigate to={defaultRoute} replace />} />
    </Routes>
  )
}
```

## Quy Tắc Auto-Allow Sub-Pages

| Loại route | pageId | Trong NavMenu? | Permission behavior |
|---|---|---|---|
| **Main page** | `invoice-management` | ✅ Có | Check `hasNavMenuAccess("invoice-management")` |
| **Sub-page** | `create-invoice` | ❌ Không | **Auto-allow** — chỉ truy cập qua feature button |
| **Sub-page** | `edit-invoice` | ❌ Không | **Auto-allow** — chỉ truy cập qua feature button |
| **Profile** | `profile-info` | Đặc biệt | Luôn allow |

**Lý do an toàn:** Sub-pages không có link trực tiếp từ NavMenu — chỉ truy cập được qua các nút feature (Tạo mới, Sửa, Xem...) trên parent page. Mà parent page + feature button đã được kiểm soát bởi `allowedActions` từ SSO.

## Quy Tắc Cho Route Config Không Có pageId (KiemThuApp, KetoanHKD,...)

Nếu route config không có `pageId`, dùng path segment làm key:

```typescript
// KiemThuApp: route config không có pageId → dùng path segment 1
const navMenuPathKeys = useMemo(
  () => new Set(routeConfig
    .filter(r => r.path.split('/').length <= 1)  // Route cha (1 segment)
    .map(r => getPermissionKeyFromRoutePath(r.path))
  ),
  []
)

const canAccessByKey = (key: string): boolean => {
  if (!key || isOwner) return true
  if (!navMenuPathKeys.has(key)) return true  // Sub-page → auto-allow
  return hasNavMenuAccess(key) || hasPageAccess(`${key}-page`)
}
```

> ⚠️ **CẢNH BÁO:** Các portal dùng path làm key (KiemThuApp) sẽ KHÔNG export được menu qua `export-menu.cjs` và KHÔNG có sync mapping. Cần nâng cấp route config thêm `pageId`.

## Bảng Tổng Hợp Portal

| Portal | Route Config | Có pageId? | NavMenu IDs | Sub-page auto-allow | Sync Mapping |
|---|---|---|---|---|---|
| **Business** | `routeConfig.tsx` | ✅ | `topMenuNavMenus` | ✅ | ✅ PermissionMapping.Invoice.ts |
| **Admin** | `routeConfig.tsx` | ✅ | `allNavMenuIds` từ routeConfig | ✅ | ✅ PermissionMapping.Admin.ts (thủ công) |
| **Partner** | `routeConfig.tsx` | ✅ | `topMenuNavMenus` | ✅ | ✅ PermissionMapping.Partner.ts |
| **KetoanHKD** | `routeConfig.tsx` | ✅ | unique pageId từ route cha | ✅ | ❌ Chưa có (cần thêm) |
| **TaiSanApp** | `routeConfig.tsx` | ✅ | `TAI_SAN_NAV_MENU_IDS` (const) | ✅ | ❌ Chưa có (cần thêm) |
| **CrmApp** | `routeConfig.tsx` | ✅ | `PAGE_TO_TOP_MENU` | ✅ | ❌ Chưa có (cần thêm) |
| **KiemThuApp** | `routeConfig.tsx` | ❌ | Path segment | ✅ | ❌ Cần thêm pageId vào route config |
| **SsoApp** | `ssoRouteConfig.tsx` | ✅ | Custom mapper `getPermissionPageCode` | ✅ | ❌ Đặc thù (pageCode format khác) |

## Export Portal + Sync Mapping

```bash
# Export + tự động cập nhật PermissionMapping.{Portal}.ts
node .claude/skills/export-menu-page-permission/export-menu.cjs --portal business --sync-mapping
node .claude/skills/export-menu-page-permission/export-menu.cjs --portal partner --sync-mapping
node .claude/skills/export-menu-page-permission/export-menu.cjs --all --sync-mapping
```

## Các Portal Chưa Hỗ Trợ Sync Mapping

| Portal | Nguyên nhân | Cách xử lý |
|---|---|---|
| **KetoanHKD** | Route config có pageId nhưng chưa đăng ký `mappingFile` trong export-menu.cjs | Thêm `mappingFile: 'PermissionMapping.KetoanHKD.ts'` vào PORTALS config |
| **TaiSanApp** | Route config có pageId nhưng dùng hardcoded Set | Chuyển sang dùng routeConfig + thêm mappingFile |
| **CrmApp** | Route config có pageId nhưng dùng `PAGE_TO_TOP_MENU` | Thêm mappingFile + sync |
| **KiemThuApp** | Route config **KHÔNG có pageId** | Cần thêm `pageId` vào `KiemThuRouteConfig` interface + tất cả route entries |
| **SsoApp** | Dùng pageCode format khác (có suffix `-page`) | Không sync tự động được — duy trì thủ công trong `PermissionMapping.Admin.ts` |

## Checklist Khi Thêm Page Mới Vào Portal

> 🆕 Portal dùng manifest (thí điểm: **KetoanApp**; sau deploy quản trị hệ thống import qua trang admin): thay bước 5–6 bằng — khai báo `menuCode` cho mục TopMenu/NavMenu mới
> rồi chạy `node Docker/Scripts/menu-manifest/menu-manifest.cjs --validate --portal ketoan`. Không dùng mapping:
> SSO trả `topMenuClientId`/`navMenuClientId` (ID React) trong `pages[]`, SsoApp `PermissionService` dùng trực tiếp
> (`pageCode = ${navMenuClientId}-page`). Chi tiết: skill `export-menu-page-permission`.

1. [ ] Thêm route vào `routeConfig` với `pageId` + `isNavItem`
2. [ ] Nếu là main page → thêm vào NavMenu (`menuItems` / `GROUP_NAV_ITEMS`)
3. [ ] Nếu là main page → thêm vào TopMenu (`BUSINESS_MENU_CONFIG`)
4. [ ] Khai báo `PAGE_ID` + `PAGE_FEATURES` trong file page `.tsx`
5. [ ] Chạy `export-menu.cjs --portal {portal} --sync-mapping`
6. [ ] Kiểm tra mapping trong `PermissionMapping.{Portal}.ts`
7. [ ] Verify: sub-pages không cần thêm vào NavMenu (auto-allow)
