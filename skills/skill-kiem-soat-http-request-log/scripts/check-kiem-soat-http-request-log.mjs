#!/usr/bin/env node
// ============================================================================
// Script: check-kiem-soat-http-request-log.mjs
// Mô tả: Kiểm tra tuân thủ quy chuẩn kiểm soát HTTP Request Log
//        theo .github/Kien-truc-he-thong/08-kiem-soat-http-request-log.md
//        và skill .claude/skills/skill-kiem-soat-http-request-log/SKILL.md
//
// 🎯 Từ 29/07/2026: Mọi service dùng TraceActionRequestLib — chỉ cần 3 dòng code.
//    Script kiểm tra: config, DI, middleware, package reference, code cũ đã xóa.
//
// Cách dùng:
//   node .claude/skills/skill-kiem-soat-http-request-log/scripts/check-kiem-soat-http-request-log.mjs \
//       --servicePath sasuco-invoice
//
//   node ... --servicePath sasuco-invoice --json
// ============================================================================

import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { resolve, relative, join } from 'path';
import { argv, exit, cwd } from 'process';

// ─── CLI args ──────────────────────────────────────────────────────────────

function parseArgs() {
    const args = {};
    for (let i = 2; i < argv.length; i++) {
        if (argv[i] === '--servicePath' && i + 1 < argv.length) {
            args.servicePath = argv[++i];
        } else if (argv[i] === '--json') {
            args.json = true;
        } else if (argv[i] === '--help' || argv[i] === '-h') {
            console.log(`
Usage: node check-kiem-soat-http-request-log.mjs [options]

Kiểm tra tuân thủ quy chuẩn kiểm soát HTTP Request Log (TraceActionRequestLib).

Options:
  --servicePath <path>    Đường dẫn service (e.g., sasuco-invoice, sasuco-admin)
  --json                  Xuất kết quả dạng JSON
  --help, -h              Hiển thị trợ giúp này

Ví dụ:
  node ... --servicePath sasuco-admin
  node ... --servicePath sasuco-invoice --json
`);
            exit(0);
        }
    }

    if (!args.servicePath) {
        console.error('ERROR: --servicePath is required');
        console.error('Use --help for usage info');
        exit(1);
    }

    return args;
}

// ─── Collector ─────────────────────────────────────────────────────────────

class Collector {
    constructor() {
        this.violations = [];
        this.warnings = [];
        this.passes = [];
    }

    violation(category, rule, detail, location) {
        this.violations.push({ category, rule, detail, location });
    }

    warning(category, rule, detail, location) {
        this.warnings.push({ category, rule, detail, location });
    }

    pass(category, rule) {
        this.passes.push({ category, rule });
    }

    summary() {
        return {
            violations: this.violations.length,
            warnings: this.warnings.length,
            passes: this.passes.length,
            ok: this.violations.length === 0,
        };
    }
}

// ─── File scanner ──────────────────────────────────────────────────────────

function* walkDir(dir, filePattern = null) {
    try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = resolve(dir, entry.name);
            if (entry.isDirectory()) {
                if (['bin', 'obj', 'node_modules', '.git', '.vs', 'Migrations'].includes(entry.name)) continue;
                yield* walkDir(fullPath, filePattern);
            } else if (entry.isFile()) {
                if (!filePattern || entry.name.endsWith(filePattern.replace('*', ''))) {
                    yield fullPath;
                }
            }
        }
    } catch (e) {
        // Dir not found — skip
    }
}

/**
 * Tự động phát hiện thư mục project API thực sự từ đường dẫn repo.
 */
function resolveProjectPath(basePath) {
    if (existsSync(join(basePath, 'Program.cs'))) {
        return basePath;
    }

    let candidates = [];
    try {
        const entries = readdirSync(basePath, { withFileTypes: true });
        for (const entry of entries) {
            if (!entry.isDirectory()) continue;
            if (['bin', 'obj', 'node_modules', '.git', '.vs', 'Migrations', 'Docs', 'Scripts'].includes(entry.name)) continue;
            const subDir = join(basePath, entry.name);
            if (existsSync(join(subDir, 'Program.cs'))) {
                candidates.push(subDir);
            }
        }
    } catch (e) {
        return basePath;
    }

    const gateFiltered = candidates.filter(c => !/gate/i.test(c.split(/[\\/]/).pop()));
    if (gateFiltered.length > 0) candidates = gateFiltered;

    if (candidates.length === 1) return candidates[0];
    if (candidates.length > 1) {
        const apiCandidate = candidates.find(c => /Api$/i.test(c.split(/[\\/]/).pop()));
        if (apiCandidate) return apiCandidate;
        return candidates[0];
    }

    return basePath;
}

function searchContent(servicePath, pattern, filePattern = '.cs') {
    const results = [];
    for (const filePath of walkDir(servicePath, filePattern)) {
        try {
            const content = readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            const regex = typeof pattern === 'string' ? new RegExp(pattern, 'gi') : pattern;
            for (let i = 0; i < lines.length; i++) {
                if (regex.test(lines[i])) {
                    regex.lastIndex = 0;
                    results.push({ path: filePath, line: lines[i].trim(), lineno: i + 1 });
                }
            }
        } catch (e) {
            // Cannot read file — skip
        }
    }
    return results;
}

function findFile(servicePath, fileNamePattern) {
    const results = [];
    for (const filePath of walkDir(servicePath, '*.cs')) {
        if (filePath.includes(fileNamePattern)) {
            results.push(filePath);
        }
    }
    return results;
}

function findFileAny(servicePath, fileNamePattern) {
    const results = [];
    for (const filePath of walkDir(servicePath)) {
        if (filePath.includes(fileNamePattern)) {
            results.push(filePath);
        }
    }
    return results;
}

function readJsonConfig(servicePath, fileName) {
    for (const filePath of walkDir(servicePath, '*.json')) {
        if (filePath.endsWith(fileName)) {
            try {
                return { path: filePath, content: JSON.parse(readFileSync(filePath, 'utf-8')) };
            } catch (e) {
                return null;
            }
        }
    }
    return null;
}

function readFileContent(servicePath, fileName) {
    for (const filePath of walkDir(servicePath, fileName.endsWith('.cs') ? '*.cs' : '*.json')) {
        if (filePath.endsWith(fileName) || filePath.endsWith('/' + fileName) || filePath.endsWith('\\' + fileName)) {
            try {
                return { path: filePath, content: readFileSync(filePath, 'utf-8') };
            } catch (e) {
                return null;
            }
        }
    }
    return null;
}

// ─── Color helpers ─────────────────────────────────────────────────────────

const C = {
    reset: '\x1b[0m', red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m',
    cyan: '\x1b[36m', gray: '\x1b[90m', bold: '\x1b[1m',
};

// ─── Main validation ───────────────────────────────────────────────────────

async function main() {
    const args = parseArgs();
    const { servicePath } = args;
    const rawPath = resolve(cwd(), servicePath);

    try { statSync(rawPath); } catch (e) {
        console.error(`ERROR: Service path not found: ${rawPath}`);
        exit(1);
    }

    const absPath = resolveProjectPath(rawPath);
    if (absPath !== rawPath) {
        if (!args.json) console.log(`${C.gray}  ℹ Auto-detected project: ${relative(rawPath, absPath)}${C.reset}`);
    }

    const c = new Collector();

    if (!args.json) {
        console.log('');
        console.log(`${C.cyan}${C.bold}══════════════════════════════════════════════════════════${C.reset}`);
        console.log(`${C.cyan}${C.bold}  KIỂM TRA TUÂN THỦ HTTP REQUEST TRACING (TraceActionRequestLib)${C.reset}`);
        console.log(`${C.cyan}  Path: ${absPath}${C.reset}`);
        console.log(`${C.cyan}══════════════════════════════════════════════════════════${C.reset}`);
        console.log('');
    }

    // ════════════════════════════════════════════════════════════════════
    // 1. CONFIG — TraceActionRequest section trong appsettings.json
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}${C.bold}━━━ 1. Config (appsettings.json) ━━━${C.reset}`);

    const appSettings = readJsonConfig(absPath, 'appsettings.json');
    const tracingConfig = appSettings?.content?.TraceActionRequest;

    if (!tracingConfig) {
        c.violation('Config', 'CFG-01',
            'Thiếu section "TraceActionRequest" trong appsettings.json. Phải có Project + ClickHouseConnectionString.',
            appSettings?.path || absPath);
    } else {
        c.pass('Config', 'CFG-01: Section TraceActionRequest tồn tại');

        // 1.1 Project
        if (!tracingConfig.Project) {
            c.violation('Config', 'CFG-02', 'TraceActionRequest.Project là bắt buộc', appSettings.path);
        } else {
            c.pass('Config', `CFG-02: Project = "${tracingConfig.Project}"`);
        }

        // 1.2 ClickHouseConnectionString
        if (!tracingConfig.ClickHouseConnectionString) {
            c.violation('Config', 'CFG-03', 'TraceActionRequest.ClickHouseConnectionString là bắt buộc', appSettings.path);
        } else {
            c.pass('Config', 'CFG-03: ClickHouseConnectionString đã cấu hình');
            // Kiểm tra port 9000 (native protocol)
            if (!/Port\s*=\s*9000/i.test(tracingConfig.ClickHouseConnectionString)) {
                c.warning('Config', 'CFG-03b',
                    'ClickHouseConnectionString nên dùng Port=9000 (native protocol), không dùng 8123 (HTTP)',
                    appSettings.path);
            }
            // Kiểm tra database
            if (!/Database\s*=\s*sasuco_logs/i.test(tracingConfig.ClickHouseConnectionString)) {
                c.warning('Config', 'CFG-03c',
                    'ClickHouseConnectionString nên có Database=sasuco_logs',
                    appSettings.path);
            }
        }

        // 1.3 SlowRequestThresholdMs
        if (tracingConfig.SlowRequestThresholdMs !== undefined) {
            c.pass('Config', `CFG-04: SlowRequestThresholdMs = ${tracingConfig.SlowRequestThresholdMs}ms`);
        } else {
            c.pass('Config', 'CFG-04: SlowRequestThresholdMs dùng mặc định (3000ms)');
        }
    }

    // ════════════════════════════════════════════════════════════════════
    // 2. NUGET PACKAGE — TraceActionRequestLib trong .csproj
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}${C.bold}━━━ 2. NuGet Package ━━━${C.reset}`);

    const csprojFiles = findFileAny(absPath, '.csproj');
    let packageFound = false;
    for (const csproj of csprojFiles) {
        try {
            const content = readFileSync(csproj, 'utf-8');
            if (/TraceActionRequestLib/i.test(content)) {
                packageFound = true;
                c.pass('NuGet', `PKG-01: TraceActionRequestLib có trong ${relative(absPath, csproj)}`);
                break;
            }
        } catch (e) { /* skip */ }
    }
    if (!packageFound) {
        c.violation('NuGet', 'PKG-01',
            'Không tìm thấy TraceActionRequestLib trong file .csproj. Cài: dotnet add package TraceActionRequestLib --version 1.1.1',
            absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 3. DI — AddTraceActionRequest() trong Program.cs
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}${C.bold}━━━ 3. DI Registration (Program.cs) ━━━${C.reset}`);

    const programFile = readFileContent(absPath, 'Program.cs');
    if (programFile) {
        const content = programFile.content;

        // 3.1 AddTraceActionRequest
        if (/AddTraceActionRequest\s*\(/.test(content)) {
            c.pass('DI', 'DI-01: builder.Services.AddTraceActionRequest() đã đăng ký');
        } else {
            // Check if old DI is still there
            if (/AddRequestTracing\s*\(/.test(content)) {
                c.violation('DI', 'DI-01',
                    'Đang dùng AddRequestTracing() cũ. Phải thay bằng AddTraceActionRequest() từ TraceActionRequestLib.',
                    programFile.path);
            } else {
                c.violation('DI', 'DI-01',
                    'Thiếu builder.Services.AddTraceActionRequest() trong Program.cs',
                    programFile.path);
            }
        }

        // 3.2 UseTraceActionRequest — middleware ĐẦU TIÊN
        const lines = content.split('\n');
        let useTracingLine = -1;
        let useAuthLine = -1;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (/UseTraceActionRequest\(\)/.test(line) && useTracingLine === -1) useTracingLine = i;
            if (/UseRequestTracing\(\)/.test(line) && useTracingLine === -1) useTracingLine = i; // check old too
            if (/UseAuthentication\(\)/.test(line) && useAuthLine === -1) useAuthLine = i;
        }

        if (useTracingLine === -1) {
            c.violation('DI', 'DI-02', 'Không tìm thấy app.UseTraceActionRequest() trong Program.cs', programFile.path);
        } else if (useAuthLine !== -1 && useTracingLine > useAuthLine) {
            c.violation('DI', 'DI-02',
                `UseTraceActionRequest() phải đặt TRƯỚC UseAuthentication() (dòng ${useTracingLine + 1} > dòng ${useAuthLine + 1})`,
                programFile.path);
        } else {
            c.pass('DI', 'DI-02: UseTraceActionRequest() đặt ĐẦU TIÊN trong pipeline');
        }
    } else {
        c.warning('DI', 'DI-01', 'Không tìm thấy Program.cs để kiểm tra DI', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 4. CODE CŨ — KHÔNG được tồn tại
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}${C.bold}━━━ 4. Code cũ — Phải xóa ━━━${C.reset}`);

    const oldCodeFiles = [
        { name: 'RemoteTracingWorker.cs', desc: 'RemoteTracingWorker (gửi HTTP sang AdminApi) — đã thay bằng Lib' },
        { name: 'RequestTracingMiddleware.cs', desc: 'RequestTracingMiddleware code thủ công — đã thay bằng Lib' },
        { name: 'RequestTracingChannel.cs', desc: 'RequestTracingChannel code thủ công — đã thay bằng Lib' },
        { name: 'RequestTracingWorker.cs', desc: 'RequestTracingWorker code thủ công — đã thay bằng Lib' },
        { name: 'TracingExtensions.cs', desc: 'TracingExtensions code thủ công — đã thay bằng AddTraceActionRequest()' },
    ];

    let oldCodeFound = false;
    for (const old of oldCodeFiles) {
        const found = findFile(absPath, old.name);
        if (found.length > 0) {
            // Check if marked Obsolete
            try {
                const content = readFileSync(found[0], 'utf-8');
                if (/\[Obsolete\]|Obsolete|#if false/.test(content)) {
                    c.warning('OldCode', 'OLD-01',
                        `${old.name} vẫn tồn tại nhưng đã đánh dấu Obsolete — nên xóa hẳn`,
                        found[0]);
                } else {
                    c.violation('OldCode', 'OLD-01',
                        `${old.desc}`,
                        found[0]);
                    oldCodeFound = true;
                }
            } catch (e) { /* skip */ }
        }
    }
    if (!oldCodeFound) {
        c.pass('OldCode', 'OLD-01: Không có code tracing cũ — đã migrate sang Lib');
    }

    // 4.2 HttpClient AdminApiInternal
    const adminApiInternalMatches = searchContent(absPath, /AdminApiInternal/);
    if (adminApiInternalMatches.length > 0) {
        for (const m of adminApiInternalMatches) {
            // Bỏ qua nếu trong comment
            if (/^\s*\/\//.test(m.line)) continue;
            c.violation('OldCode', 'OLD-02',
                `HttpClient "AdminApiInternal" vẫn được tham chiếu: "${m.line}" — phải xóa (Lib ghi thẳng ClickHouse)`,
                m.path);
            oldCodeFound = true;
        }
    }

    // 4.3 TracingInternalController
    const internalCtrl = findFile(absPath, 'TracingInternalController');
    if (internalCtrl.length > 0) {
        c.violation('OldCode', 'OLD-03',
            'TracingInternalController vẫn tồn tại — endpoint /api/internal/tracing/submit đã bị xóa (Lib ghi thẳng ClickHouse)',
            internalCtrl[0]);
    }

    // ════════════════════════════════════════════════════════════════════
    // 5. MONGODB TRACING — KHÔNG ĐƯỢC TỒN TẠI
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}${C.bold}━━━ 5. MongoDB Tracing — Đã xóa ━━━${C.reset}`);

    const mongoFiles = [
        'TraceLogDocument.cs',
        'TraceIssueDocument.cs',
        'TraceLogMongoRepository.cs',
        'TraceIssueMongoRepository.cs',
    ];
    let mongoViolation = false;
    for (const f of mongoFiles) {
        if (findFile(absPath, f).length > 0) {
            c.violation('MongoDB', 'MON-01',
                `File MongoDB tracing '${f}' vẫn tồn tại — PHẢI xóa (đã migrate sang ClickHouse-only)`,
                absPath);
            mongoViolation = true;
        }
    }
    if (!mongoViolation) {
        c.pass('MongoDB', 'MON-01: Không có file MongoDB tracing nào — đã migrate sang ClickHouse-only');
    }

    const mongoCollMatches = searchContent(absPath, /monitor_trace_log|monitor_trace_issues/);
    if (mongoCollMatches.length > 0) {
        for (const m of mongoCollMatches) {
            c.violation('MongoDB', 'MON-02',
                `Tham chiếu MongoDB collection tracing: "${m.line}" — PHẢI xóa`,
                m.path);
        }
    } else {
        c.pass('MongoDB', 'MON-02: Không tham chiếu MongoDB tracing collections');
    }

    // ════════════════════════════════════════════════════════════════════
    // 6. ERROR FINGERPRINT — SHA256 (not MD5)
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}${C.bold}━━━ 6. ErrorFingerprint — SHA256 ━━━${C.reset}`);

    const md5Matches = searchContent(absPath, /MD5|ComputeMD5|MD5Crypto|System\.Security\.Cryptography\.MD5/);
    if (md5Matches.length > 0) {
        for (const m of md5Matches) {
            if (/fingerprint|trace|error/i.test(m.line)) {
                c.violation('Fingerprint', 'FP-01',
                    `Dùng MD5 cho fingerprint/trace: "${m.line}" — phải dùng SHA256`,
                    m.path);
            }
        }
    }

    const shaMatches = searchContent(absPath, /SHA256|ComputeSha256|SHA256\.Create|SHA256\.HashData/);
    if (shaMatches.length > 0) {
        c.pass('Fingerprint', 'FP-01: SHA256 được sử dụng');
    }

    // ════════════════════════════════════════════════════════════════════
    // OUTPUT
    // ════════════════════════════════════════════════════════════════════

    if (args.json) {
        console.log(JSON.stringify({
            servicePath: absPath,
            summary: c.summary(),
            violations: c.violations,
            warnings: c.warnings,
            passes: c.passes,
        }, null, 2));
    } else {
        const s = c.summary();
        console.log('');
        console.log(`${C.cyan}${C.bold}══════════════════════════════════════════════════════════${C.reset}`);
        console.log(`${C.cyan}${C.bold}  KẾT QUẢ KIỂM TRA${C.reset}`);
        console.log(`${C.cyan}══════════════════════════════════════════════════════════${C.reset}`);
        console.log('');
        console.log(`  ${C.green}✓ Pass:   ${s.passes}${C.reset}`);
        console.log(`  ${C.yellow}⚠ Warn:   ${s.warnings}${C.reset}`);
        console.log(`  ${C.red}✗ Violations: ${s.violations}${C.reset}`);
        console.log('');

        if (c.violations.length > 0) {
            console.log(`${C.red}${C.bold}  VI PHẠM:${C.reset}`);
            for (const v of c.violations) {
                console.log(`  ${C.red}✗ [${v.rule}]${C.reset} ${v.detail}`);
                if (v.location !== absPath) {
                    console.log(`    ${C.gray}→ ${relative(absPath, v.location)}${C.reset}`);
                }
            }
            console.log('');
        }

        if (c.warnings.length > 0) {
            console.log(`${C.yellow}${C.bold}  CẢNH BÁO:${C.reset}`);
            for (const w of c.warnings) {
                console.log(`  ${C.yellow}⚠ [${w.rule}]${C.reset} ${w.detail}`);
                if (w.location !== absPath) {
                    console.log(`    ${C.gray}→ ${relative(absPath, w.location)}${C.reset}`);
                }
            }
            console.log('');
        }

        if (s.ok) {
            console.log(`${C.green}${C.bold}  ✅ TẤT CẢ KIỂM TRA ĐẠT YÊU CẦU${C.reset}`);
        } else {
            console.log(`${C.red}${C.bold}  ❌ CÓ ${s.violations} VI PHẠM CẦN SỬA${C.reset}`);
        }
        console.log('');
    }

    exit(c.violations.length > 0 ? 1 : 0);
}

main().catch(e => {
    console.error('FATAL:', e.message);
    exit(2);
});
