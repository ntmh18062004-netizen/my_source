---
name: export-menu-page-permission
description: 'Xuất cấu trúc menu & page permission của portal ra file JSON chuẩn. Tự quét source lấy PAGE_FEATURES, báo thiếu và khai báo bổ sung.'
---

# Export Menu & Page Permission

## 🆕 Portal dùng manifest (thí điểm: `ketoan`)

Danh mục menu/page/feature của các portal này sinh thành **manifest lúc build** (`/menu-manifest/{portal}.json` trong image); quản trị hệ thống **import thủ công** qua trang admin sau khi deploy — KHÔNG chạy script export/`--sync-mapping` bên dưới.
Script duy nhất: `Docker/Scripts/menu-manifest/menu-manifest.cjs` (build tự chạy bước `[2b] MENU CHECK`, sai → dừng build).
Công cụ test dev (không cần Docker): `--push` đăng nhập SSO dev bằng tài khoản trong `.env.e2e.local`, mặc định chỉ in domain của token; ghi thật cần `--apply --confirm-domain <id>`.

```bash
node Docker/Scripts/menu-manifest/menu-manifest.cjs --validate --portal ketoan   # kiểm tra trước khi commit
node Docker/Scripts/menu-manifest/menu-manifest.cjs --suggest --portal ketoan    # gợi ý menuCode cho mục mới
node Docker/Scripts/menu-manifest/menu-manifest.cjs --validate --fix --portal ketoan  # tự điền menuCode còn thiếu vào code
```

`--fix`: mục chưa có `menuCode` được điền vào TopMenu/NavMenu (mã sinh từ nhãn, không dấu; nhãn trùng trong cùng top menu thì thêm tên nhóm; trùng mã đã có thì thêm hậu tố `-2`). **Không bao giờ sửa mã đã có**; sai định dạng, trùng, mã con không theo mã cha vẫn chặn. Mã vừa điền là cố định → commit ngay. Build Development tự chạy `--fix`; Production không (thiếu mã → dừng build).

Khi thêm trang/menu mới vào portal đã đồng bộ:
1. Thêm mục vào TopMenu/NavMenu kèm **`menuCode` khai báo tường minh** (quy tắc: mục 9 file rule).
2. Khai báo `PAGE_ID` + `PAGE_FEATURES` trong page (thiếu → script tự gán feature `row-view` + cảnh báo).
3. Chạy `--validate`. **`menuCode` đã phát hành KHÔNG được sửa** (vai trò mất quyền trang) — đổi tên chỉ sửa `label`.

Danh sách portal đồng bộ: `$MenuManifestPortals` trong `Docker/build-docker-all.ps1`. Tài liệu: `.github/Nang-cap/nc-tu-dong-cap-nhat-menu-permission-2026-10-07.md`.

## Portal chưa đồng bộ — quy trình cũ (export JSON + mapping)

> ⚠️ Skill này **chỉ hướng dẫn cách chạy script** — không tự chạy.
> Toàn bộ nguyên tắc cấu trúc portal, menuCode và PAGE_FEATURES nằm trong file quy tắc:
> `rule-tao-json-menu-phan-quyen/export-cau-truc-phan-quyen.rule.md` (Agent phải đọc trước khi khai báo).

## Cách chạy script

```bash
# Chạy trực tiếp (interactive): chọn portal → Bước 1 kiểm tra cấu trúc → Bước 2 export
node .claude/skills/export-menu-page-permission/scripts/export-menu-page-permission.cjs

# Export 1 portal cụ thể (bỏ qua interactive)
node .claude/skills/export-menu-page-permission/scripts/export-menu-page-permission.cjs --portal invoice

# Export tất cả portal
node .claude/skills/export-menu-page-permission/scripts/export-menu-page-permission.cjs --all

# Sync permission mapping (tự động cập nhật PermissionMapping.{Portal}.ts)
node .claude/skills/export-menu-page-permission/scripts/export-menu-page-permission.cjs --portal invoice --sync-mapping
node .claude/skills/export-menu-page-permission/scripts/export-menu-page-permission.cjs --all --sync-mapping

# Liệt kê danh sách portal
node .claude/skills/export-menu-page-permission/scripts/export-menu-page-permission.cjs --list
```

Output: `.claude/skills/export-menu-page-permission/export-json/{shortName}_export_{ddMMyyyy}.json`

## Luồng khi chạy trực tiếp (interactive)

```
1. Hiển thị danh sách portal (1..N) → người dùng chọn portal
2. BƯỚC 1 — Kiểm tra điều kiện cấu trúc portal (file TopMenu/NavMenu, PAGE_ID + PAGE_FEATURES)
   ├── PASS → chuyển BƯỚC 2
   └── FAIL → DỪNG, báo Agent kiểm tra + khai báo lại đúng cấu trúc
3. BƯỚC 2 — Export JSON vào export-json/
```

## Khi nào Agent phải can thiệp

- Script báo "CHƯA có PAGE_FEATURES" → Agent đọc từng file page `.tsx` còn thiếu → khai báo `PAGE_ID` + `PAGE_FEATURES`.
- Portal còn trang nào chưa khai báo features → Agent phải báo cáo và tự khai báo lại đầy đủ, rồi chạy lại script.
- Sau khi khai báo xong → chạy `check-master-page.cjs` để kiểm tra tính đúng đắn.

## Tham chiếu

- Quy tắc chi tiết: `rule-tao-json-menu-phan-quyen/export-cau-truc-phan-quyen.rule.md`
- Kiểm tra PAGE_FEATURES: `.claude/skills/tao-ui-master-page/check-master-page.cjs`
