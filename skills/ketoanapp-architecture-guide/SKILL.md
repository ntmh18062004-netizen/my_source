---
name: ketoanapp-architecture-guide
description: 'Quy tắc kiến trúc KetoanApp bắt buộc — phân tầng Pages→Hooks→Services→Shared, cấu trúc feature, đặt tên, import order, data-qa, PAGE_ID, comments tiếng Việt. Dùng khi: code bất kỳ feature nào trong KetoanApp (danh mục, đối tượng, nghiệp vụ, thuế, kết chuyển, thiết lập, báo cáo), tạo dialog/page/hook/service mới trong KetoanApp. LUÔN LOAD KÈM với mọi skill khác khi làm việc trong KetoanApp.'
---

# Kiến Trúc KetoanApp — Quy Tắc Bắt Buộc

> **Nguồn gốc:** Từ `src/modules/KetoanApp/Docs/KETOANAPP-ARCHITECTURE-GUIDE.md`
> **Phạm vi:** Mọi code trong `src/modules/KetoanApp/` PHẢI tuân theo các quy tắc này.

---

## 1. Kiến Trúc Phân Tầng (BẮT BUỘC TUYỆT ĐỐI)

```
Pages / Components / Dialogs  ← Chỉ render UI (không logic, không gọi API)
        ↓ chỉ gọi hooks
      Hooks                   ← Business logic + state + validate
        ↓ chỉ gọi services
    API Services              ← Gọi backend (static class)
        ↓ dùng shared utilities
  apiCall() / buildKetoanApiUrl() / buildKetoanApiUrlWithParams()
```

### 🚫 Nghiêm cấm:
- ❌ Gọi API trực tiếp trong Pages / Components / Dialogs
- ❌ Viết business logic trong Pages / Components / Dialogs
- ❌ Hardcode API URL
- ❌ Dùng `any` trong TypeScript
- ❌ Tạo lại utils / components đã có trong `/shared`

---

## 2. Cấu Trúc Một Feature (BẮT BUỘC)

Mỗi feature trong KetoanApp PHẢI tuân theo cấu trúc sau:

```
features/{nhom}/{ten-feature}/
├── types/                       # TypeScript interfaces, enums
│   ├── index.ts
│   ├── {Feature}.types.api.ts   # 1:1 với BE DTO (response/request)
│   └── {Feature}.types.ui.ts    # Form state, filter state, dialog mode
│
├── services/                    # Gọi API backend
│   ├── index.ts
│   └── {Feature}ApiService.ts   # Static class, mỗi method = 1 endpoint
│
├── hooks/                       # Business logic
│   ├── index.ts
│   ├── use{Feature}.page.list.ts    # Fetch list + filter + phân trang
│   ├── use{Feature}.dlg.form.ts     # Form submit (create/edit/delete)
│   └── use{Feature}.special.ts      # Xử lý đặc thù (import, post, check…)
│
├── pages/                       # Trang route (UI thuần)
│   └── {Feature}Page.tsx            # Export PAGE_ID + PAGE_FEATURES
│
├── dialogs/                     # Dialog (create/edit/view)
│   ├── index.ts
│   └── {Feature}Dialog.tsx          # 3 mode: view/create/edit
│
├── components/                  # UI components con
│   ├── index.ts
│   └── com{Feature}.page.{X}.tsx
│
├── utils/                       # Helper riêng của feature
│   ├── index.ts
│   └── {Feature}.utils.ts
│
└── index.ts                     # Barrel export: types, services, hooks, dialogs, components, utils
```

---

## 3. Quy Tắc Đặt Tên File

| Loại | Pattern | Ví dụ |
|------|---------|-------|
| Page | `{Feature}Page.tsx` | `TaiKhoanPage.tsx` |
| Dialog | `{Feature}Dialog.tsx` | `SoDuDauKyOtherDialog.tsx` |
| Hook (list) | `use{Feature}.page.list.ts` | `useTK.page.list.ts` |
| Hook (form) | `use{Feature}.dlg.form.ts` | `useTK.dlg.form.ts` |
| Service | `{Feature}ApiService.ts` | `TKApiService.ts` |
| Types (API) | `{Feature}.types.api.ts` | `SoDuDauKy.types.api.ts` |
| Types (UI) | `{Feature}.types.ui.ts` | `SoDuDauKy.types.ui.ts` |
| Component | `com{Feature}.page.{X}.tsx` | `comSoDuDauKy.page.TabContent.tsx` |

---

## 4. Import Order (BẮT BUỘC)

```typescript
// 1. React + thư viện ngoài
import { useState, useEffect } from 'react'

// 2. Shared components / utils
import { Button } from '@/shared/components/ui/button'
import { formatCurrency, cn } from '@/shared/utils'

// 3. Feature types
import type { AccountDto } from '../types'

// 4. Feature services
import { TKApiService } from '../services'

// 5. Feature hooks

// 6. Feature components
```

---

## 5. Data-qa Attributes (BẮT BUỘC)

Mọi element tương tác PHẢI có `data-qa`:

| Prefix | Loại element | Ví dụ |
|--------|-------------|-------|
| `btn_` | Button | `<Button data-qa='btn_tao_moi'>` |
| `i_` | Input | `<Input data-qa='i_tai_khoan' />` |
| `dt_` | DatePicker | `<DatePicker data-qa='dt_ngay' />` |
| `tbl_` | Table | `<Table data-qa='tbl_danh_sach' />` |
| `nav_` | Navigation | `<NavItem data-qa='nav_tai_khoan' />` |
| `dlg_` | Dialog | `<Dialog data-qa='dlg_them_moi' />` |

---

## 6. PAGE_ID + PAGE_FEATURES (BẮT BUỘC)

Mỗi page PHẢI export metadata:

```typescript
export const PAGE_ID = 'tai-khoan'
export const PAGE_FEATURES = [
  { label: 'Làm mới', code: 'btn-refresh' },
  { label: 'Thêm mới tài khoản', code: 'btn-create' },
  { label: 'Xem chi tiết', code: 'row-view' },
  // ...
]
```

---

## 7. Cách Gọi API Trong Service

```typescript
import { apiCall, buildKetoanApiUrl, buildKetoanApiUrlWithParams } from '@/shared/services/api'

export class XxxApiService {
  private static readonly BASE_PATH = '/api/accounting/v1/xxx'

  static async getList(params?: ListParams): Promise<ApiResponse<PagingInfo<XxxDto>>> {
    const url = buildKetoanApiUrlWithParams(this.BASE_PATH, toQuery(params))
    const r = await apiCall(url, { method: 'GET' })
    return r.json()
  }

  static async create(data: CreateRequest): Promise<ApiResponse<XxxDto>> { /* ... */ }
  static async update(id: string, data: UpdateRequest): Promise<ApiResponse<XxxDto>> { /* ... */ }
  static async delete(id: string): Promise<ApiResponse<void>> { /* ... */ }
}
```

---

## 8. Đăng Ký Route (BẮT BUỘC)

### 8.1 URL Pattern — `/ketoan/<phan-he>/<ten-menu>`

**TẤT CẢ** URL trong KetoanApp PHẢI theo pattern: `/ketoan/<phan-he>/<ten-menu>`

| Phân hệ (`mainMenu`) | URL pattern | Ví dụ |
|---|---|---|
| `dashboard` | `/ketoan/dashboard` | `/ketoan/dashboard` |
| `danh-muc` | `/ketoan/danh-muc/<ten-menu>` | `/ketoan/danh-muc/tai-khoan` |
| `tien-mat` | `/ketoan/tien-mat/<ten-menu>` | `/ketoan/tien-mat/phieu-thu` |
| `tien-gui` | `/ketoan/tien-gui/<ten-menu>` | `/ketoan/tien-gui/thu-tien` |
| `mua-hang` | `/ketoan/mua-hang/<ten-menu>` | `/ketoan/mua-hang/chung-tu-mua-hang` |
| `kho` | `/ketoan/kho/<ten-menu>` | `/ketoan/kho/nhap-kho` |
| `dau-ky` | `/ketoan/dau-ky/<ten-menu>` | `/ketoan/dau-ky/so-du-dau-ky` |
| `thue` | `/ketoan/thue/<ten-menu>` | `/ketoan/thue/thue-tncn` |
| `thiet-lap` | `/ketoan/thiet-lap/<ten-menu>` | `/ketoan/thiet-lap/tu-dong-hach-toan` |
| `bao-cao` | `/ketoan/bao-cao/<ten-menu>` | `/ketoan/bao-cao/so-chi-tiet-cac-tai-khoan` |

> ⚠️ **TUYỆT ĐỐI KHÔNG** dùng URL dạng `/ketoan/<ten-menu>` cũ (vd: `/ketoan/tai-khoan`, `/ketoan/phieu-thu`).

### 8.2 Cách Đăng Ký Route Mới

Trong `src/modules/KetoanApp/routes/routeConfig.tsx`:

```typescript
const XxxPage = lazy(() => import('../features/.../pages/XxxPage'))

// Thêm vào pageIdToPath (theo pattern /ketoan/<phan-he>/<ten-menu>):
'xxx': '/ketoan/danh-muc/xxx',

// Thêm vào ketoanRouteConfig (path là <phan-he>/<ten-menu>):
{ path: 'danh-muc/xxx', element: <XxxPage />, pageId: 'xxx', mainMenu: 'danh-muc' },
```

### 8.3 Điều Hướng Trong Code

- **Trong KetoanApp:** Dùng `useKetoanNavigation().navigateToPage(pageId)` — tự map pageId → URL đúng
- **Nếu bắt buộc dùng `navigate()` hoặc `useNavigate()`:** Phải dùng URL đầy đủ theo pattern `/ketoan/<phan-he>/<ten-menu>`
- **Không hardcode URL cũ** `/ketoan/<ten-menu>` trong bất kỳ file `.tsx`/`.ts` nào

---

## 9. Đăng Ký Menu

Trong `TopMenuKetoan.tsx` (nếu là menu top mới) và `NavMenuKetoan.tsx`:

```typescript
// NavMenuKetoan.tsx — thêm vào menuItems['danh-muc']
{ id: 'xxx', label: 'Tên menu', icon: XxxIcon },
```

---

## 10. Các Nhóm Feature Trong KetoanApp

| Nhóm | Thư mục | Ví dụ |
|------|---------|-------|
| Dashboard | `features/dashboard/` | Tổng quan |
| Danh mục | `features/danh-muc/` | Tài khoản, hàng hóa, kho, ngân hàng... |
| Đối tượng | `features/doi-tuong/` | Khách hàng, nhà cung cấp, nhân viên |
| Nghiệp vụ | `features/nghiep-vu/` | Số dư đầu kỳ |
| Thuế | `features/thue/` | TNCN, TTĐB, tài nguyên |
| Kết chuyển | `features/ket-chuyen/` | Cặp tài khoản |
| Thiết lập | `features/thiet-lap/` | TK ngầm định, tự động hạch toán |
| Báo cáo | `features/bao-cao/` | Báo cáo |

---

## 11. Quy Trình Phát Triển Tính Năng Mới

1. **Tạo cấu trúc thư mục** theo Section 2
2. **Định nghĩa Types** — API types (1:1 BE DTO) và UI types (FormState, DialogMode)
3. **Tạo API Service** — static class với `buildKetoanApiUrl`
4. **Tạo Hooks** — `useXxx.page.list.ts` + `useXxx.dlg.form.ts`
5. **Tạo Page** — UI thuần, dùng hooks
6. **Đăng ký Route** trong `routeConfig.tsx`
7. **Đăng ký Menu** trong `NavMenuKetoan.tsx`
8. **Kiểm tra** — export PAGE_ID + PAGE_FEATURES, data-qa, barrel index.ts

---

## 12. Xử Lý Lỗi

| Loại lỗi | Cách xử lý |
|----------|-----------|
| Client-side (validate form) | Inline error (border đỏ) + Toast tổng hợp |
| Server-side (API lỗi) | `ValidationErrorDialog` (modal) |
| 401 Unauthorized | TokenRefreshService tự refresh |

---

## 13. Shared Components Thường Dùng

| Component | Khi dùng |
|-----------|----------|
| `ConfirmDialog` | Xác nhận xóa / hành động nguy hiểm |
| `ValidationErrorDialog` | Hiển thị lỗi từ server |
| `PageLoader` | Loading toàn trang |
| `Pagination` / `PagingUtils` | Phân trang server-side |
| `DatePicker` | Chọn ngày (format yyyy-MM-dd) |
| `SearchCombobox` | Dropdown tìm kiếm (FK) |
| `FormFieldInput` / `FormFieldTextarea` | Input/Textarea với label + error |

---

> **Lưu ý quan trọng:** Skill này là nền tảng cho MỌI công việc trong KetoanApp. Khi làm việc với KetoanApp, LUÔN load skill này cùng với các skill chuyên biệt khác (tao-dialog, tao-master-page, refactor-ketoan-crud-page...).
