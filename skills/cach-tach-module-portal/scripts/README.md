# scripts — cach-tach-module-portal

Node.js ESM, chỉ dùng built-in module. Chỉ là detector/công cụ gom file, không tự sửa nghiệp vụ.

## check-skill-cach-tach-module-portal.mjs

Kiểm tra repo portal độc lập: route sạch, import nằm trong repo, khung website đủ.

```
node .claude/skills/cach-tach-module-portal/scripts/check-skill-cach-tach-module-portal.mjs --dir sasuco-admin/admin-portal --prefix admin
```

| Cờ | Ý nghĩa |
|----|---------|
| `--dir <path>` | Thư mục gốc portal (bắt buộc). Bỏ qua `node_modules .git build dist docs .docs scripts` |
| `--prefix <x>` | Tiền tố URL cũ của module (vd `admin`) — bật kiểm tra `RT-03` |
| `--no-repo-check` | Bỏ kiểm tra khung (`FR-*`) |

Ví dụ output: `[ERROR] sasuco-admin/admin-portal/x.tsx:12 — RT-02: Đọc/ghi location.hash — dùng navigate()...`. Exit `0` = không có ERROR, `1` = có ERROR.
Cho phép có chủ đích: comment `// route-check:allow` cùng dòng hoặc dòng trên; thân hàm `normalizeLegacyHashUrl` được miễn.

| Mã | Mô tả | Chi tiết |
|----|-------|----------|
| RT-01..04 | HashRouter / location.hash / `#/` / tiền tố module / cắt tiền tố pathname (WARN) | `rules/02-quy-tac-route.rule.md` |
| IM-01..03 | Import vượt repo / không resolve / có version | `rules/01-tao-repo-doc-lap.rule.md` |
| FR-01..06 | Thiếu App/main/vite/index.html/config.js/package | `rules/01-tao-repo-doc-lap.rule.md` |

Cấu trúc: `libs/001-routing-hash.mjs`, `libs/002-import-doc-lap.mjs`, `libs/003-khung-website.mjs` (mỗi lib 1 nhóm kiểm tra).

## gom-phu-thuoc.mjs

Gom file portal gốc mà module còn phụ thuộc vào repo độc lập, đổi import sang `@/…`, bỏ `@x.y.z` ở package. **Dry-run mặc định**; `--apply` chỉ chạy 1 lần trên bản copy mới (git sạch). Xem `--help` và `rules/01-tao-repo-doc-lap.rule.md`.
