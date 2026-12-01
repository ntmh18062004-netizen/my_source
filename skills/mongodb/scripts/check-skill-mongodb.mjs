#!/usr/bin/env node

/**
 * ============================================================================
 * check-skill-mongodb.mjs — Kiểm tra tuân thủ skill mongodb (tầng Infrastructure)
 * ============================================================================
 *
 * Mục đích: Kiểm tra các file Document/Repository/CollectionNames/IndexInitializer/Seeder
 *           trong Infrastructure/MongoDb có tuân thủ đúng quy tắc trong rules/00 và rules/01 hay không.
 *
 * File này chỉ orchestrate (CLI, phân loại file, gọi lib, in output) — logic kiểm tra
 * thật nằm trong scripts/libs/NNN-{ten-van-de}.mjs (mỗi lib lo 1 loại file/1 nhóm rule code).
 *
 * Cách dùng:
 *   node check-skill-mongodb.mjs --document <path>
 *   node check-skill-mongodb.mjs --repository <path>
 *   node check-skill-mongodb.mjs --collection-names <path>
 *   node check-skill-mongodb.mjs --index-init <path>
 *   node check-skill-mongodb.mjs --seeder <path>
 *   node check-skill-mongodb.mjs --dir <directory>
 *   node check-skill-mongodb.mjs --all --dir <project-root>
 *
 * Output: Báo cáo lỗi (ERROR) + cảnh báo (WARN), exit code 1 nếu có lỗi.
 * ============================================================================
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, basename, relative } from 'node:path';
import { exit } from 'node:process';
import { check as checkDocument } from './libs/001-document.mjs';
import { check as checkRepository } from './libs/002-repository.mjs';
import { check as checkCollectionNames } from './libs/003-collection-names.mjs';
import { check as checkIndexInitializer } from './libs/004-index-initializer.mjs';
import { check as checkSeeder } from './libs/005-seeder.mjs';

// ============================================================================
// CONFIG
// ============================================================================

const WORKSPACE_ROOT = resolve(import.meta.dirname, '..', '..', '..', '..');

const DOCUMENT_PATH = /[\\/]Documents[\\/]/;
const REPOSITORY_PATH = /[\\/]Repositories[\\/]/;
const COLLECTION_NAMES_FILE = /CollectionNames\.cs$/;
const INDEX_INIT_PATH = /[\\/]Initialization[\\/]/;
const SEEDER_PATH = /[\\/]Seeders?[\\/]/;

// ============================================================================
// HELPERS
// ============================================================================

function readFile(path) {
  try { return readFileSync(path, 'utf-8'); } catch { return null; }
}

function collectCsFiles(dir) {
  const result = [];
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return result;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (['obj', 'bin', 'node_modules', '.git'].includes(entry)) continue;
      result.push(...collectCsFiles(full));
    } else if (st.isFile() && entry.endsWith('.cs') && !entry.endsWith('.g.cs')) {
      result.push(full);
    }
  }
  return result;
}

function classifyFile(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  const name = basename(filePath);
  if (COLLECTION_NAMES_FILE.test(name) && normalized.includes('/Base/')) return 'collection-names';
  if (DOCUMENT_PATH.test(normalized)) return 'document';
  if (REPOSITORY_PATH.test(normalized)) return 'repository';
  if (INDEX_INIT_PATH.test(normalized)) return 'index-init';
  if (SEEDER_PATH.test(normalized)) return 'seeder';
  return 'other';
}

function checkFile(filePath) {
  const code = readFile(filePath);
  if (code === null) return [{ level: 'ERROR', rule: 'FILE', message: `Không đọc được file: ${filePath}`, line: null }];

  switch (classifyFile(filePath)) {
    case 'document':         return checkDocument(filePath, code);
    case 'repository':       return checkRepository(filePath, code);
    case 'collection-names': return checkCollectionNames(filePath, code);
    case 'index-init':       return checkIndexInitializer(filePath, code);
    case 'seeder':           return checkSeeder(filePath, code);
    default:                 return [];
  }
}

// ============================================================================
// CLI
// ============================================================================

function printHelp() {
  console.log(`check-skill-mongodb.mjs — Kiểm tra tuân thủ skill mongodb

Cách dùng:
  node check-skill-mongodb.mjs --document <path>
  node check-skill-mongodb.mjs --repository <path>
  node check-skill-mongodb.mjs --collection-names <path>
  node check-skill-mongodb.mjs --index-init <path>
  node check-skill-mongodb.mjs --seeder <path>
  node check-skill-mongodb.mjs --dir <directory>
  node check-skill-mongodb.mjs --all --dir <project-root>

Output: Báo cáo lỗi (ERROR) + cảnh báo (WARN), exit code 1 nếu có lỗi.`);
}

function parseArgs() {
  const args = process.argv.slice(2);
  const files = { documents: [], repos: [], collNames: [], indexInits: [], seeders: [], dirs: [], all: false };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--document':          files.documents.push(resolve(args[++i])); break;
      case '--repository':        files.repos.push(resolve(args[++i])); break;
      case '--collection-names':  files.collNames.push(resolve(args[++i])); break;
      case '--index-init':        files.indexInits.push(resolve(args[++i])); break;
      case '--seeder':            files.seeders.push(resolve(args[++i])); break;
      case '--dir':               files.dirs.push(resolve(args[++i])); break;
      case '--all':               files.all = true; break;
      case '--help': case '-h':
        printHelp();
        exit(0);
        break;
      default:
        if (existsSync(args[i]) && args[i].endsWith('.cs')) {
          const p = resolve(args[i]);
          const type = classifyFile(p);
          if (type === 'document') files.documents.push(p);
          else if (type === 'repository') files.repos.push(p);
          else if (type === 'collection-names') files.collNames.push(p);
          else if (type === 'index-init') files.indexInits.push(p);
          else if (type === 'seeder') files.seeders.push(p);
        }
        break;
    }
  }

  return files;
}

// ============================================================================
// MAIN
// ============================================================================

function main() {
  const config = parseArgs();
  let allFiles = [];

  for (const dir of config.dirs) {
    allFiles.push(...collectCsFiles(dir));
  }
  allFiles.push(...config.documents, ...config.repos, ...config.collNames, ...config.indexInits, ...config.seeders);
  allFiles = [...new Set(allFiles)];

  if (!config.all) {
    allFiles = allFiles.filter(f => classifyFile(f) !== 'other');
  }

  if (allFiles.length === 0) {
    console.log('⚠️  Không có file nào để kiểm tra. Dùng --document/--repository/--collection-names/--index-init/--seeder/--dir.');
    console.log('   Xem hướng dẫn: node check-skill-mongodb.mjs --help');
    exit(0);
  }

  let totalErrors = 0;
  let totalWarns = 0;
  const MAX_PRINT = 50;
  let printed = 0;
  const ruleSet = new Set();
  let checkedCount = 0;

  for (const f of allFiles) {
    const rel = relative(WORKSPACE_ROOT, f).replace(/\\/g, '/');
    const issues = checkFile(f);
    checkedCount++;
    for (const issue of issues) {
      ruleSet.add(issue.rule);
      if (issue.level === 'ERROR') totalErrors++; else totalWarns++;
      if (printed < MAX_PRINT) {
        console.log(`[${issue.level}] ${rel}${issue.line ? `:${issue.line}` : ''} — ${issue.rule}: ${issue.message}`);
        printed++;
      }
    }
  }

  if (totalErrors + totalWarns === 0) {
    console.log('✅ Tất cả file đều đạt quy tắc skill mongodb!');
    exit(0);
  }
  if (printed < totalErrors + totalWarns) {
    console.log(`... còn ${totalErrors + totalWarns - printed} vi phạm khác, xem lại sau khi sửa ${printed} lỗi đầu`);
  }
  console.log(`\n──────────────────────────────────────────`);
  console.log(`📊 Tổng kết: ${checkedCount} file đã kiểm tra`);
  console.log(`   ❌ ERROR: ${totalErrors}  |  ⚠️ WARN: ${totalWarns}  |  Quy tắc vi phạm: ${ruleSet.size}`);
  console.log(`──────────────────────────────────────────`);

  if (totalErrors > 0) {
    console.log(`\n🔴 Có ${totalErrors} lỗi cần sửa trước khi commit.`);
    console.log('   Xem skill: .claude/skills/mongodb/SKILL.md');
  } else if (totalWarns > 0) {
    console.log(`\n🟡 Có ${totalWarns} cảnh báo — nên xem xét cải thiện.`);
  }

  exit(totalErrors > 0 ? 1 : 0);
}

main();
