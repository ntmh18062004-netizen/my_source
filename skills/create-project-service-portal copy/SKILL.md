---
name: create-project-service-portal
description: Scaffold a brand-new backend service (.NET 8 + MongoDB, as its own top-level repo ../Sasuco/sasuco-{domain}, sibling to sasuco-accounting) paired with a brand-new frontend portal module (React/Vite, in Sasuco-web/src/modules) — e.g. "tạo mới XxxApi + XxxApp", "thêm 1 phân hệ mới", "xây dựng portal mới cho <domain>", "tạo skill để khởi tạo dự án mới". Runs a PowerShell generator script (cloned from HRMApi/HRMApp) that produces a runnable service+portal pair with one example CRUD feature, wired into the app shell, plus an architecture doc — in one shot, not by hand-copying files. Not for adding a feature to an EXISTING module — only for standing up a new module from scratch.
---

# Scaffold một service + portal mới (script hoá từ HRMApi + HRMApp)

Việc tạo `HRMApi`/`HRMApp` (2026-09-19, xem `HRMApp/Docs/HRM-ARCHITECTURE-GUIDE.md`) đã được
chuẩn hoá thành **một script chạy được**, không còn là quy trình copy-tay từng file:

```
.claude/skills/create-project-service-portal/
├── SKILL.md                              (file này)
├── scripts/New-ServicePortal.ps1         (script chính — LÀM MỌI VIỆC)
└── templates/ARCHITECTURE-GUIDE.template.md  (template tài liệu kiến trúc, tokens {{...}})
```

Script clone trực tiếp từ `HRMApi`/`HRMApp` (không phải từ `KetoanApi`/`KetoanApp` — 2 module đó
mang theo nhiều năm nghiệp vụ chồng chất, copy nguyên sẽ kéo theo rất nhiều thứ không cần thiết).
Đã test end-to-end 2 lần (đơn từ "Payroll", đa từ + đổi tên entity "ProjectManagement" +
"Project"/"Dự án") trước khi đưa vào dùng — xem lịch sử sửa lỗi trong git log của skill này nếu
cần hiểu các edge case đã gặp (case-sensitivity của PowerShell hashtable, encoding UTF-8 không
BOM, `.Directory` chỉ tồn tại trên `FileInfo` không phải `DirectoryInfo`...).

## 0. Tiền điều kiện — kiểm tra TRƯỚC khi chạy script

**`-DomainName` phải đã tồn tại như một giá trị trong enum `AppType` dùng chung**
(`Sasuco-web/src/modules/SsoApp/shared/constants/app-type.constants.ts`). Script sẽ tự kiểm tra
và dừng với thông báo lỗi rõ ràng nếu không thấy — nó **không tự thêm giá trị enum mới**, vì
enum này phải đồng bộ với backend/SSO (ngoài phạm vi 1 script scaffold cục bộ). Nếu domain muốn
tạo chưa có trong enum, phối hợp với người phụ trách shared contract đó trước.

Các giá trị đang **chưa được dùng** (đã có trong enum nhưng chưa có portal thật) tính đến
2026-09-19: `ProjectManagement` (8), `TimeTracking` (9), `Payroll` (10),
`InternalSocialNetwork` (11) — có thể chạy thử ngay với các domain này.

## 1. Hỏi người dùng trước khi chạy (nếu request chưa nói rõ)

Dùng `AskUserQuestion`:

1. **DomainName** (PascalCase, khớp enum AppType — vd `Payroll`, `ProjectManagement`).
2. **Entity ví dụ đầu tiên** — giữ mặc định (Employee/Nhân viên, generic, luôn hợp lệ cho mọi
   domain) hay đổi tên qua `-EntityName`/`-EntityLabelVi`? Nếu đổi tên: nói rõ với người dùng
   rằng **field list KHÔNG được thiết kế lại tự động** (vẫn là `code/fullName/department/
   position/email/phone/joinDate/isActive` — field của Employee) — chỉ định danh
   (class/route/tên hiển thị) được đổi, cần tự sửa field cho khớp domain thật sau khi script
   chạy xong.
3. **Port** — để script tự chọn (khuyến nghị) hay chỉ định?

## 2. Chạy script

```powershell
cd Sasuco-web
powershell -NoProfile -ExecutionPolicy Bypass -File ".\.claude\skills\create-project-service-portal\scripts\New-ServicePortal.ps1" -DomainName <Domain>
```

Có entity ví dụ riêng:
```powershell
... -DomainName ProjectManagement -EntityName Project -EntityLabelVi "Dự án"
```

Xem đầy đủ tham số + caveat trong docstring đầu file `New-ServicePortal.ps1` (`Get-Help
.\...\New-ServicePortal.ps1 -Full` nếu muốn xem qua PowerShell). Script tự làm:

- **Backend**: tạo repo top-level mới `../Sasuco/sasuco-{domain-kebab}/{Domain}Api` (mirror
  `sasuco-accounting`/`KetoanApi` — repo là thư mục top-level, project là thư mục con thường,
  KHÔNG nested `.git`), copy `Directory.Build.props`, đổi port, `dotnet build` để xác nhận,
  `git init` + commit.
- **Frontend**: tạo `Sasuco-web/src/modules/{Domain}App` (repo lồng riêng, đúng convention các
  module FE khác), sửa lại `route:` của entry `AppType.{Domain}` có sẵn trong `AppSwitcher.tsx`
  (KHÔNG đụng vào nội dung enum/`AppSwitcher.tsx` ngoài đúng chỗ đó — 2 file này liệt kê MỌI
  app, không riêng gì domain mới), sinh `Docs/{DOMAIN}-ARCHITECTURE-GUIDE.md` từ template
  chung, `git init` + commit.
- **Wiring**: `App.tsx` (route active), `useSwitchApp.ts`, 3 file `.env*`, `public/config.js`,
  `.claude/settings.json` (`additionalDirectories`) — chèn bằng anchor sau block HRM tương ứng
  trong từng file, KHÔNG commit các file này (thuộc repo `Sasuco-web`/`SsoApp` chính).

Script **idempotent ở bước wiring** (kiểm tra block đã tồn tại trước khi chèn) nhưng **không**
idempotent ở bước tạo thư mục mới (sẽ báo lỗi và dừng nếu `sasuco-{domain-kebab}` hoặc
`{Domain}App` đã tồn tại — xoá thủ công trước nếu muốn chạy lại từ đầu).

## 3. Sau khi script chạy xong — việc KHÔNG tự động hoá được

Script tự in ra checklist này ở cuối, nhưng nhắc lại vì đây là phần dễ bị bỏ qua:

1. `cd Sasuco-web && npx tsc --noEmit -p tsconfig.json` — phải 0 lỗi trên TOÀN repo.
2. Chạy `dotnet run` (BE) + `npm run dev` (FE) đồng thời, `curl` từng file mới qua Vite dev
   server để bắt lỗi resolve-import mà `tsc` không thấy (xem
   `HRM-ARCHITECTURE-GUIDE.md` §6 — đây là cách đã bắt được 1 bug thật khi scaffold HRMApp).
   `curl` endpoint CRUD của BE (không JWT) phải trả `401`.
3. Nếu dùng `-EntityName`: rà soát lại field của entity (đang là field của Employee) cho khớp
   domain thật, theo checklist 12 bước trong `{Domain}Api/structure.md`.
4. Điền lại mục "Đã kiểm chứng những gì" trong `{Domain}App/Docs/{DOMAIN}-ARCHITECTURE-GUIDE.md`
   bằng kết quả thật — đừng để nguyên checklist rỗng.
5. `git status` ở từng repo liên quan (`sasuco-{domain-kebab}`, `{Domain}App`, `Sasuco-web` gốc,
   `SsoApp`) trước khi commit phần còn lại — script đã tự commit 2 repo mới, nhưng KHÔNG commit
   `Sasuco-web`/`SsoApp` (chỉ commit khi người dùng yêu cầu rõ ràng).
6. **Chưa tự động**: sửa `route:` của entry `AppType.{Domain}` trong bản copy `AppSwitcher.tsx`
   ở CÁC MODULE KHÁC (KetoanApp, TaisanApp, KiemThuApp, BaseIndexApp, AdminApp, SsoApp,
   InvoiceApp...) — mỗi module là repo git riêng, ngoài phạm vi 1 lần chạy script. Icon domain
   mới trong popup "Chuyển ứng dụng" ở các module đó vẫn trỏ route cũ cho tới khi sửa tay. Icon
   cũng chỉ HIỆN RA khi tài khoản đang test được cấp `AppType.{Domain}` trong `allowedApps` qua
   SSO → Quản lý người dùng con (một tầng quyền khác, không phải bug thiếu code — xem
   `HRM-ARCHITECTURE-GUIDE.md` §4.2).

## 4. Nếu cần sửa lại script

`New-ServicePortal.ps1` xử lý theo 3 tầng token, thứ tự chèn quan trọng (đổi thứ tự = bug):
`HRM_` → `{DOMAIN_UPPER}_` (env var/const), rồi `HRM`/`Hrm` → `{Domain}` (PascalCase), rồi
`hrm` → `{domain-kebab}` (route/db name). Riêng `hrmRouteConfig` (định danh camelCase duy nhất
chứa "hrm" viết thường) PHẢI được đổi tên TRƯỚC quy tắc `hrm`→kebab chung, nếu không domain đa
từ (vd "ProjectManagement" → "project-management") sẽ tạo ra tên biến JS có dấu gạch ngang,
không hợp lệ — xem comment trong hàm xử lý frontend của script. `AppSwitcher.tsx` và
`app-type.constants.ts` được copy **nguyên bản, không token-substitute** (chỉ `route:` của đúng
1 entry bị sửa) vì 2 file này liệt kê toàn bộ enum, áp quy tắc chung sẽ tạo entry trùng khoá.
