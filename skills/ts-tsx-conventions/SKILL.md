---
name: ts-tsx-conventions
description: 'Quy tắc TypeScript + React (`**/*.{ts,tsx}`) trong SASUCO InvoiceEasy — naming convention, kiến trúc phân tầng Pages→Hooks→Services, cấm PowerShell Get-Content/Set-Content khi sửa file có tiếng Việt. Dùng khi: tạo hoặc sửa bất kỳ file `.ts`/`.tsx`.'
---

# TypeScript + React Conventions — SASUCO InvoiceEasy

## Naming Convention

| Loại file | Business / Partner | Admin |
|-----------|-------------------|-------|
| Page | `{Name}Page.tsx` | `{Name}PageAdmin.tsx` |
| Dialog | `{shortName}Dialog.tsx` | `{shortName}DialogAdmin.tsx` |
| Component (page) | `com{shortName}.page.{Name}.tsx` | `com{shortName}Admin.page.{Name}.tsx` |
| Component (dialog) | `com{shortName}.dlg.{Name}.tsx` | `com{shortName}Admin.dlg.{Name}.tsx` |
| Hook (page) | `use{shortName}.page.{name}.ts` | `use{shortName}Admin.page.{name}.ts` |
| Hook (dialog) | `use{shortName}.dlg.{name}.ts` | `use{shortName}Admin.dlg.{name}.ts` |
| Service | `{shortName}ApiService.ts` | `{shortName}ApiServiceAdmin.ts` |
| Types | `{shortName}.types.ts` | *(không có suffix Admin)* |
| Utils | `{shortName}.util.ts` | *(không có suffix Admin)* |

> `shortName` = chữ cái đầu của tên feature nếu ≥ 3 từ (VD: `InvoiceIssuanceManagement` → `IIM`). Nếu ≤ 2 từ: giữ nguyên.
> Đặt tên chi tiết: load skill `dat-ten`.

## Kiến Trúc Phân Tầng (BẮT BUỘC)

```
Pages / Dialogs / Components  →  Hooks  →  Services  →  apiCall()
       (UI thuần, không logic)   (state)   (gọi API)   (shared)
```

- **Page / Dialog / Component**: chỉ render + truyền props + gọi callback từ hooks. **Không có if/else business logic.**
- **Hook**: quản lý state, gọi service, xử lý response
- **Service**: static class methods, gọi `apiCall()` + `buildApiUrl()`

## Quy Tắc Bắt Buộc

- Không dùng `any` — dùng generic hoặc unknown
- Không gọi `apiCall()` / `fetch()` / `axios` trực tiếp trong `.tsx`
- Comments và JSDoc bằng **tiếng Việt**
- `data-qa` attribute **bắt buộc** cho mọi input, button, table row action
- Không `console.log` / `console.error` — dùng `ApiLogger`
- Import order: React → Third-party → Shared → Module-local

## Phân Tầng Shared

- `@/shared/services/api/` → `apiCall`, `buildApiUrl`, `buildApiHeadersAsync`, `ApiLogger`
- `@/shared/utils/` → `formatCurrency`, `formatNumber`, `formatDate`, `PagingUtils`
- `@/shared/components/common/` → `ConfirmDialog`, `ValidationErrorDialog`, `PageLoader`

> Kiểm tra `/shared/` trước khi tạo util/component/hook mới — không tạo lại cái đã có.

---

## ⛔ NGHIÊM CẤM: Dùng PowerShell Get-Content / Set-Content Để Sửa File Source Code

**Lý do:** PowerShell 5.1 đọc file UTF-8 no BOM như Windows-1252. Khi ghi lại bằng `Set-Content -Encoding UTF8`, mỗi byte multi-byte của tiếng Việt bị encode lại một lần nữa → **toàn bộ tiếng Việt trong file bị garbled**, giao diện hiển thị ký tự rác.

```
❌ Trước:  "Giám sát hóa đơn CQT"
✅ Sau PS: "GiÃ¡m sÃ¡t hÃ³a Ä'Æ¡n CQT"   ← corrupt không thể dùng được
```

### Lệnh tuyệt đối KHÔNG dùng với file `.ts` / `.tsx` / `.md` có tiếng Việt:

```powershell
# ❌ NGHIÊM CẤM
Get-Content file.tsx | Select-Object -First N | Set-Content -Encoding UTF8 file.tsx
(Get-Content file.tsx) | Set-Content file.tsx
Get-Content file.tsx | Out-File file.tsx
```

### Thay thế bắt buộc (Claude Code):

| Thao tác | Cách an toàn |
|---|---|
| Sửa nội dung file | tool `Edit` (replace chuỗi chính xác, giữ encoding) |
| Cắt bỏ phần cuối file | Node.js: `fs.readFileSync(f,'utf8')` → `lines.slice(0,N)` → `fs.writeFileSync(f,…,'utf8')` |
| Đọc file | tool `Read` |
| Tìm kiếm | tool `Grep` (hoặc `Glob` để tìm theo tên file) |
| Phục hồi file bị corrupt | `git restore --source=<commit-hash> path/to/file` |

> **Quy tắc ngón tay cái:** Nếu cần thao tác file qua terminal (Bash/PowerShell) → **bắt buộc dùng Node.js**, không dùng PowerShell cmdlet nào liên quan đến đọc/ghi file `.ts`/`.tsx`/`.md`.
