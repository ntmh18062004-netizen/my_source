---
name: cach-tach-module-portal
description: "Biến 1 module app (src/modules/<X>App của portal gốc) thành 1 website React độc lập (repo riêng, Vite + nginx, BrowserRouter, URL sạch) và chuẩn hóa route theo quy định (basename = BASE_URL, bỏ tiền tố module, bỏ HashRouter/#/). Dùng khi: tách module thành website độc lập, tách portal, quy hoạch <x>-portal giống jpay-portal/admin-portal, chuẩn hóa URL hash về URL sạch, thêm module portal vào BuildDocker, tạo stack Docker Swarm + route nginx cho portal (doc-deploy-sasuco), kiểm tra route/import của portal độc lập."
---

# Tách module portal thành website độc lập

> Quy trình đã áp dụng thật cho `jpay-portal` và `admin-portal` (workspace Sasuco). Mẫu tham chiếu: `sasuco-jpay/jpay-portal`, `sasuco-admin/admin-portal`.
> **Bản rút gọn tham chiếu** — chi tiết nằm trong `.claude/skills/cach-tach-module-portal/rules/*.rule.md`, chỉ nạp file đúng bước đang cần.
> Toàn skill chạy **1 agent duy nhất trong phiên chính** — không gọi subagent riêng cho review/kiểm tra.

## 📂 Nạp file rule theo nhu cầu

| File rule | Nội dung | Nạp khi |
|-----------|----------|---------|
| [`rules/00-nguyen-tac.rule.md`](rules/00-nguyen-tac.rule.md) | Cấu trúc đích, quyết định bắt buộc, bẫy đã gặp | Luôn — đầu phiên |
| [`rules/01-tao-repo-doc-lap.rule.md`](rules/01-tao-repo-doc-lap.rule.md) | Clone module, gom phụ thuộc, khung website (App/main/vite/env/package) | Bước dựng repo |
| [`rules/02-quy-tac-route.rule.md`](rules/02-quy-tac-route.rule.md) | Chuẩn route: BrowserRouter+basename, bỏ tiền tố, thay mọi `#/`, link sang portal gốc | Bước chuẩn hóa route |
| [`rules/03-tich-hop-build-docker.rule.md`](rules/03-tich-hop-build-docker.rule.md) | Thêm vào `BuildDocker` (projects.json, Dockerfile, Portainer) | Bước tích hợp build |
| [`rules/04-kiem-tra-hoan-thanh.rule.md`](rules/04-kiem-tra-hoan-thanh.rule.md) | Build/tsc/test trình duyệt, checklist, commit | Cuối phiên |
| [`rules/05-tao-stack-docker-swarm.rule.md`](rules/05-tao-stack-docker-swarm.rule.md) | Tạo `stack-<x>-portal` (compose + route nginx) trong `doc-deploy-sasuco`, mẫu invoice-portal | **Luôn chạy** sau khi dựng + chuẩn hóa route xong (không cần BuildDocker) |

## ✅ Bước đầu tiên khi nhận lệnh

1. Nạp `00`. Xác định: module nguồn, thư mục đích (`sasuco-<x>/<x>-portal`), **tiền tố URL cũ** (`/admin`...), base path đích (`/<x>/`).
2. **GATE 1** — repo module đã có git riêng? working tree sạch? Nếu không → dừng, hỏi user (không tự commit hộ).
3. Dựng repo (`01`) → chuẩn hóa route (`02`) → tích hợp BuildDocker nếu được yêu cầu (`03`) → kiểm tra (`04`).
3b. **Tạo `.env.devlocal`** từ `.env.devlocal.example` (file bị gitignore, không theo clone; thiếu → không đăng nhập được). Chi tiết: rule `01` bước 3b.
3c. **Stack Docker Swarm** (LUÔN làm, không chờ user yêu cầu): rule `05` — tạo `doc-deploy-sasuco/He-thong-Development/Dockerswarm/stack-<x>-portal/` theo mẫu `stack-invoice-portal`; chỉ tạo file, không tác động server.
4. **GATE 2** — trước khi commit: báo user số file đổi + kết quả script/build; commit theo `commit-local-push-server`, **không push** nếu user chưa yêu cầu.

## Công cụ / Script liên quan

| Khi cần | Dùng |
|---------|------|
| Gom file phụ thuộc ngoài module + đổi import sang `@/` (dry-run trước, `--apply` đúng 1 lần) | `node .claude/skills/cach-tach-module-portal/scripts/gom-phu-thuoc.mjs --src-root <portal>/src --module <XApp> --dest <x-portal> [--apply]` |
| Kiểm tra route/import/khung website — **bắt buộc chạy trước khi báo hoàn thành và trước commit** | `node .claude/skills/cach-tach-module-portal/scripts/check-skill-cach-tach-module-portal.mjs --dir <x-portal> --prefix <tien-to-cu>` |

Exit code `1` = còn `ERROR` (phải sửa); `WARN IM-02` thường là lỗi có sẵn từ mã gốc (ghi nhận, không tự sửa nếu không liên quan).
