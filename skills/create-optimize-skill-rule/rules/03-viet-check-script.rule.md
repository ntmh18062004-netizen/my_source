# Rule 03 - Viết script kiểm tra tuân thủ (scripts/check-skill-*.mjs)

## Vì sao bắt buộc dùng script, không cho agent tự đọc lại code để soát lỗi

Khi 1 skill quy định quy tắc áp lên nhiều file/nhiều dòng code (VD: mọi Controller phải trả `ApiResponse<T>`, mọi DTO không được dùng `[Required]` inline...), để agent tự đọc từng file rồi tự đánh giá "đúng/sai" có 3 vấn đề:

1. **Tốn token khủng khiếp**: agent phải `read_file`/`get_code_snippet` toàn bộ nội dung file (hàng trăm dòng) chỉ để tìm 1 pattern vi phạm 1 dòng.
2. **Không nhất quán giữa các lượt**: agent có thể bỏ sót quy tắc, đọc nhầm ngữ cảnh (VD nhầm rethrow với throw business error), kết quả review khác nhau giữa 2 lần chạy cùng codebase.
3. **Không tái sử dụng được**: mỗi lần cần kiểm tra lại (sau khi sửa 1 file) phải đọc lại toàn bộ từ đầu.

→ Script kiểm tra bằng regex/AST đơn giản (không cần compiler đầy đủ) giải quyết cả 3: chạy nhanh, xác định (deterministic), chỉ trả về danh sách vi phạm dạng dòng text ngắn — agent chỉ cần đọc **output của script**, không đọc lại code nguồn trừ khi cần sửa đúng dòng bị báo.

## Tách logic kiểm tra ra `libs/` — BẮT BUỘC khi có ≥ 2 vấn đề/loại file khác nhau

Script chính `check-skill-{ten-skill}.mjs` chỉ đóng vai **orchestrator**: parse CLI, thu thập file, gọi các lib kiểm tra, gộp/in kết quả. **KHÔNG viết logic regex/parse của từng quy tắc trực tiếp trong file chính** — lý do: khi 1 skill có nhiều nhóm quy tắc (VD Document/Repository/CollectionNames/Seeder, hoặc nhiều rule code khác nhau), gộp hết vào 1 file khiến file chính phình to hàng trăm-nghìn dòng, khó đọc/sửa, và tự bản thân script vi phạm nguyên tắc "code không lớn/không lặp" mà skill đang cố áp cho code khác.

- Mỗi **vấn đề/nhóm kiểm tra độc lập** (VD: kiểm tra Document, kiểm tra Repository, kiểm tra 1 rule code cụ thể...) → 1 file riêng tại `scripts/libs/NNN-{ten-van-de-tieng-viet-khong-dau}.mjs` (số 3 chữ số tăng dần: `001-`, `002-`, ...).
- Mỗi lib **export 1 hàm** theo chữ ký thống nhất: `export function check(filePath, code) { ... return issues; }` — trả về mảng `{ level, rule, message, line }` đúng format ở mục "Output format chuẩn" bên dưới.
- Lib chỉ chứa hàm kiểm tra + helper riêng của nó (regex, hàm phụ trợ) — không tự đọc file/tự in ra console, không gọi `exit()`. Việc đọc file, in output, tính tổng kết, exit code là trách nhiệm của script chính.
- Script chính `import` từng lib theo tên, quyết định lib nào áp dụng cho loại file nào (dựa theo path/tên file), gọi và gộp `issues`.
- Chỉ 1 vấn đề kiểm tra duy nhất, đơn giản (VD skill chỉ có 1 rule code) → không bắt buộc tách `libs/`, có thể viết thẳng trong script chính; nhưng ngay khi thêm rule code/nhóm kiểm tra thứ 2 → tách ra `libs/` ngay, không để file chính phình dần.

## Ngôn ngữ & runtime

- **Node.js ESM (`.mjs`), chỉ dùng built-in module** (`node:fs`, `node:path`, `node:process`) — không thêm dependency ngoài, tránh phải `npm install` trước khi dùng skill. Nhất quán với `create-backend-api`, `quy-tac-call-http-internal`, `orchestrate-agents`.
- Có shebang `#!/usr/bin/env node` ở đầu file (không bắt buộc chạy trực tiếp, nhưng chuẩn hóa).

## CLI args chuẩn (bắt buộc hỗ trợ đủ các cờ sau)

| Cờ | Ý nghĩa |
|----|---------|
| `--file <path>` (hoặc cờ theo loại file cụ thể như `--controller`/`--service`/`--dto`) | Kiểm tra đúng 1 file |
| `--dir <path>` | Quét đệ quy 1 thư mục (bỏ qua `obj/`, `bin/`, `node_modules/`, `.git/`) |
| `--all --dir <root>` | Quét toàn bộ, không lọc theo loại file nhận diện được |
| `--help` / `-h` | In hướng dẫn dùng, `exit(0)` |

## Output format chuẩn — BẮT BUỘC, tối ưu token cho agent đọc lại

**1 dòng / 1 vi phạm**, đúng cấu trúc:

```
[LEVEL] relative/path/to/File.cs:LINE — RULE_CODE: message ngắn gọn (≤ 1-2 câu, nêu rõ hướng fix)
```

- `LEVEL` = `ERROR` (vi phạm bắt buộc phải sửa) hoặc `WARN` (nên xem xét, không chặn commit).
- Đường dẫn **relative** tính từ workspace root (`resolve(import.meta.dirname, '..', '..', '..', '..')` — tính từ `scripts/` lên 4 cấp là workspace root, điều chỉnh số cấp theo độ sâu thật của skill), **không in absolute path** — giảm token, dễ đối chiếu giữa các máy.
- `LINE` = số dòng cụ thể (1-indexed) nếu xác định được; bỏ qua (không in `:LINE`) nếu lỗi ở cấp file (VD "thiếu 1 attribute nào đó trong toàn file").
- `RULE_CODE` = mã ngắn gọn định nghĩa trong skill (VD `VR-01`, `HTP-02`) — cho phép agent/user tra lại đúng mục trong `rules/*.rule.md` mà không cần đọc lại message dài.
- **Không in code snippet, không in toàn bộ dòng vi phạm** — message chỉ tóm tắt + hướng fix, đủ để agent quyết định sửa gì mà không cần mở lại file trước (chỉ mở khi thực sự sửa).

## Tổng kết cuối output (bắt buộc)

```
──────────────────────────────────────────
📊 Tổng kết: N file đã kiểm tra
   ❌ ERROR: X  |  ⚠️ WARN: Y  |  Quy tắc vi phạm: Z
──────────────────────────────────────────
```

- Nếu KHÔNG có vi phạm → in đúng 1 dòng `✅ Tất cả file đều đạt quy tắc skill {ten-skill}!` và dừng — không in "0 lỗi" dài dòng.
- Nếu số vi phạm quá nhiều (> 50 dòng) → chỉ in 50 dòng đầu + dòng `... còn N vi phạm khác, xem lại sau khi sửa {50 lỗi đầu}` — tránh 1 lần chạy làm phình context response quá lớn, ưu tiên sửa từng lô.

## Exit code (bắt buộc — để agent/pipeline biết pass/fail không cần parse text)

- `0` — không có `ERROR` (có thể còn `WARN`).
- `1` — có ít nhất 1 `ERROR`.

## Giới hạn của script — KHÔNG tự động sửa code

Script chỉ là **detector**, không phải **fixer**. Không tự sửa file, không tự xóa code — đúng nguyên tắc toàn platform "phân tích trước, chờ user duyệt mới sửa" (`CLAUDE.md` gốc workspace). Agent đọc output script → tự quyết định sửa (hoặc đề xuất "XIN XÁC NHẬN GIẢI PHÁP" nếu vi phạm nhiều/phức tạp) → sửa bằng Edit tool như bình thường → chạy lại script để verify.

## Độ bền khi parse code (không cần AST đầy đủ)

- Dùng regex + đếm cặp dấu `{}`/`<>` thủ công (xem hàm `extractBraces`/`findMatchingAngle` trong `create-backend-api/scripts/libs/000-shared-helpers.mjs` làm mẫu) — đủ chính xác cho C#/TS thông thường, không cần cài Roslyn/TS-Compiler.
- 1 file lỗi parse (code dở/không hợp lệ tạm thời) → bỏ qua file đó với 1 dòng `[ERROR] path — FILE: Không đọc/parse được file`, KHÔNG crash toàn bộ script (không để 1 file lỗi làm mất kết quả của N file khác).

## Mẫu khung script (rút gọn, script chính chỉ orchestrate — logic thật nằm trong `libs/`)

`scripts/libs/001-{ten-van-de}.mjs`:

```javascript
// Mỗi lib chỉ lo 1 vấn đề — không đọc file, không console.log, không exit().
export function check(filePath, code) {
  const issues = [];
  // ... regex/parse riêng của vấn đề này, gắn đúng 1 (hoặc 1 nhóm) rule code ...
  // issues.push({ level: 'ERROR'|'WARN', rule: 'XX-NN', message, line });
  return issues;
}
```

`scripts/check-skill-{ten-skill}.mjs` (orchestrator — KHÔNG chứa logic regex/parse):

```javascript
#!/usr/bin/env node
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, basename, relative } from 'node:path';
import { exit } from 'node:process';
import { check as check001 } from './libs/001-{ten-van-de}.mjs';
import { check as check002 } from './libs/002-{ten-van-de-khac}.mjs';
// ... import thêm lib khi thêm vấn đề kiểm tra mới ...

const WORKSPACE_ROOT = resolve(import.meta.dirname, '..', '..', '..', '..');
const SKIP_DIRS = ['obj', 'bin', 'node_modules', '.git'];

function collectFiles(dir, ext) {
  const result = [];
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return result;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) { if (!SKIP_DIRS.includes(entry)) result.push(...collectFiles(full, ext)); }
    else if (entry.endsWith(ext)) result.push(full);
  }
  return result;
}

// checkFile(filePath, code) → gộp kết quả từ các lib áp dụng cho file này
// (nếu mỗi lib chỉ áp dụng cho 1 loại file cụ thể, lọc theo path/tên trước khi gọi)
function checkFile(filePath, code) {
  return [
    ...check001(filePath, code),
    ...check002(filePath, code),
  ];
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('check-skill-{ten-skill}.mjs — Kiểm tra tuân thủ skill {ten-skill}\n\nCách dùng:\n  node check-skill-{ten-skill}.mjs --file <path>\n  node check-skill-{ten-skill}.mjs --dir <directory>\n  node check-skill-{ten-skill}.mjs --all --dir <project-root>');
    exit(0);
  }
  // ... parse --file / --dir / --all giống mẫu check-skill-create-backend-api.mjs ...
  const files = [] /* thu thập theo args */;
  let totalErrors = 0, totalWarns = 0;
  const MAX_PRINT = 50;
  let printed = 0;
  const ruleSet = new Set();

  for (const f of files) {
    const rel = relative(WORKSPACE_ROOT, f).replace(/\\/g, '/');
    let code;
    try { code = readFileSync(f, 'utf-8'); }
    catch { console.log(`[ERROR] ${rel} — FILE: Không đọc được file`); totalErrors++; continue; }

    for (const issue of checkFile(f, code)) {
      ruleSet.add(issue.rule);
      if (issue.level === 'ERROR') totalErrors++; else totalWarns++;
      if (printed < MAX_PRINT) {
        console.log(`[${issue.level}] ${rel}${issue.line ? `:${issue.line}` : ''} — ${issue.rule}: ${issue.message}`);
        printed++;
      }
    }
  }

  if (totalErrors + totalWarns === 0) {
    console.log('✅ Tất cả file đều đạt quy tắc skill {ten-skill}!');
    exit(0);
  }
  if (printed < totalErrors + totalWarns) {
    console.log(`... còn ${totalErrors + totalWarns - printed} vi phạm khác, xem lại sau khi sửa ${printed} lỗi đầu`);
  }
  console.log(`\n──────────────────────────────────────────`);
  console.log(`📊 Tổng kết: ${files.length} file đã kiểm tra`);
  console.log(`   ❌ ERROR: ${totalErrors}  |  ⚠️ WARN: ${totalWarns}  |  Quy tắc vi phạm: ${ruleSet.size}`);
  console.log(`──────────────────────────────────────────`);
  exit(totalErrors > 0 ? 1 : 0);
}

main();
```

## Bắt buộc trước khi coi script hoàn thành

1. Test script trên **ít nhất 1 file có vi phạm thật** (tạo file mẫu tạm trong scratchpad nếu chưa có sẵn trong repo) — xác nhận output đúng format, đúng `RULE_CODE`, đúng số dòng.
2. Test script trên **1 file KHÔNG vi phạm** — xác nhận in đúng dòng `✅ Tất cả file đều đạt...` và `exit(0)`.
3. Thêm `scripts/README.md` mô tả: mục đích script, cách gọi, ví dụ output, bảng `RULE_CODE` ↔ mô tả ngắn (trỏ tới `rules/*.rule.md` nếu cần chi tiết).
