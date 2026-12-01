#!/usr/bin/env node
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { exit } from 'node:process';
import { check as checkEngineLocal } from './libs/001-engine-local-cam.mjs';
import { check as checkParseDatetime } from './libs/002-parse-datetime-thieu-timezone.mjs';
import { check as checkUintCast } from './libs/003-uint-cast-tu-getdouble.mjs';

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

// Mỗi vấn đề kiểm tra nằm trong 1 lib riêng ở scripts/libs/ — file này chỉ orchestrate
function checkFile(filePath, code) {
  return [
    ...checkEngineLocal(filePath, code),
    ...checkParseDatetime(filePath, code),
    ...checkUintCast(filePath, code),
  ];
}

function printHelp() {
  console.log(
    'check-skill-clickhouse.mjs — Kiểm tra tuân thủ skill clickhouse\n\n' +
    'Cách dùng:\n' +
    '  node check-skill-clickhouse.mjs --file <path>\n' +
    '  node check-skill-clickhouse.mjs --dir <directory>\n' +
    '  node check-skill-clickhouse.mjs --all --dir <project-root>'
  );
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    exit(0);
  }

  const fileIdx = args.indexOf('--file');
  const dirIdx = args.indexOf('--dir');

  let files = [];
  if (fileIdx !== -1 && args[fileIdx + 1]) {
    files = [resolve(args[fileIdx + 1])];
  } else if (dirIdx !== -1 && args[dirIdx + 1]) {
    files = collectFiles(resolve(args[dirIdx + 1]), '.cs');
  } else {
    printHelp();
    exit(1);
  }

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
    console.log('✅ Tất cả file đều đạt quy tắc skill clickhouse!');
    exit(0);
  }
  if (printed < totalErrors + totalWarns) {
    console.log(`... còn ${totalErrors + totalWarns - printed} vi phạm khác, xem lại sau khi sửa ${printed} lỗi đầu`);
  }
  console.log('\n──────────────────────────────────────────');
  console.log(`📊 Tổng kết: ${files.length} file đã kiểm tra`);
  console.log(`   ❌ ERROR: ${totalErrors}  |  ⚠️ WARN: ${totalWarns}  |  Quy tắc vi phạm: ${ruleSet.size}`);
  console.log('──────────────────────────────────────────');
  exit(totalErrors > 0 ? 1 : 0);
}

main();
