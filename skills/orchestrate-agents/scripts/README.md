# Scripts của skill `orchestrate-agents`

## `env-check.mjs` — Chụp nhanh trạng thái môi trường

Dùng **TRƯỚC khi dispatch** agent con (biết máy đang rảnh/bận, cổng nào đang bị chiếm) và
**TRƯỚC khi tin bất kỳ báo cáo "root cause"** nào về lỗi hạ tầng (build/dev server crash) —
đúng bài học rút ra 09/09/2026 (xem hộp cảnh báo trong `../SKILL.md` mục 6): môi trường bẩn
(tiến trình orphan chiếm cổng) từng khiến 1 agent chẩn đoán nhầm lỗi hạ tầng thành lỗi code.

**Chỉ ĐỌC** — không ghi/sửa file nào, không tự kill tiến trình nào. Muốn dọn tiến trình orphan,
tự quyết định sau khi đọc output (dùng lệnh riêng như PowerShell `Stop-Process`, không phải
script này).

### Chạy (từ gốc workspace đang điều phối, VD `sasuco-jpay/`)

```powershell
node .claude/skills/orchestrate-agents/scripts/env-check.mjs                 # chạy đủ 3 mục
node .claude/skills/orchestrate-agents/scripts/env-check.mjs --ports-only    # chỉ kiểm tra cổng
node .claude/skills/orchestrate-agents/scripts/env-check.mjs --repos-only    # chỉ git status gọn
node .claude/skills/orchestrate-agents/scripts/env-check.mjs --queue-only   # chỉ đọc queue.md
node .claude/skills/orchestrate-agents/scripts/env-check.mjs --queue-path "<duong dan khac>"
```

Không cần `npm install` — chỉ dùng module built-in của Node (`child_process`, `fs`, `path`).

### 3 mục kiểm tra

1. **Cổng đang lắng nghe** (`netstat -ano` + `tasklist`) — đối chiếu `known-ports.config.mjs`
   (cổng chuẩn từng project, lấy từ file cấu hình thật, không tin tài liệu mô tả có thể lỗi thời).
   Cổng nằm trong khoảng Vite tự nhảy (mặc định 3000-3010) nhưng KHÔNG phải cổng chuẩn (3004) →
   cảnh báo khả năng orphan. Đếm tổng `node.exe`/`dotnet.exe` đang chạy — nhiều bất thường là dấu
   hiệu dev server cũ chưa dọn.
2. **Git status gọn** các repo trong `known-repos.config.mjs` — chỉ đếm modified/untracked,
   KHÔNG in diff, tiết kiệm token.
3. **Trạng thái hàng đợi** — đọc `.orchestrator/queue.md` tại `<cwd>/.orchestrator/queue.md`
   (dùng `--queue-path` nếu chạy từ nơi khác), đếm task theo trạng thái. Cảnh báo nếu
   `Dispatched` > 5.

### Cấu hình đặc thù máy dev / workspace

⚠️ `known-ports.config.mjs` và `known-repos.config.mjs` **đặc thù theo máy dev + workspace hiện
tại** (`K:\Jdx-Source\sasuco-jpay` + `K:\Jdx-Portal`). Skill dùng chung toàn nền tảng, nhưng 2
file config này chỉ đúng khi điều phối trên đúng layout máy này. Đang điều phối workspace
`sasuco-{project}` khác hoặc máy khác → sửa lại danh sách cổng/repo trong 2 file trước khi chạy
`env-check.mjs` (KHÔNG sửa `env-check.mjs`).

### Không thay thế

- `checklist-sau-code` (`.claude-portal/skills/checklist-sau-code/SKILL.md`) — kiểm tra chất
  lượng/runtime FE thật sự (37 script tĩnh + Playwright thật). Script này chỉ là bước đo nhanh
  trước đó.
- `build-dotnet` (`.claude/skills/build-dotnet/`) — build an toàn BE, tự xử lý file bị khoá.
