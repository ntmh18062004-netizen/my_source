#!/usr/bin/env node

/**
 * ============================================================================
 * check-skill-create-backend-api.mjs — Kiểm tra tuân thủ skill create-backend-api
 * ============================================================================
 *
 * Mục đích: Kiểm tra các file Controller/Service/DTO/Validator .cs có tuân thủ
 *           đúng quy tắc trong rules/*.rule.md của skill create-backend-api hay không.
 *           Bao gồm cả quy tắc chuẩn hóa response cho FE (gộp từ skill validation-response cũ,
 *           xem rules/03-response-format-cho-fe.rule.md).
 *
 * File này chỉ orchestrate (CLI, phân loại file, gọi lib, in output) — logic kiểm tra
 * thật nằm trong scripts/libs/NNN-{ten-van-de}.mjs (mỗi lib lo 1 loại file).
 *
 * Cách dùng:
 *   node check-skill-create-backend-api.mjs --controller <path>
 *   node check-skill-create-backend-api.mjs --service <path>
 *   node check-skill-create-backend-api.mjs --dto <path>
 *   node check-skill-create-backend-api.mjs --validator <path>
 *   node check-skill-create-backend-api.mjs --dir <directory>
 *   node check-skill-create-backend-api.mjs --all --dir <project-root>
 *
 * Output: Báo cáo lỗi (ERROR) + cảnh báo (WARN), exit code 1 nếu có lỗi.
 * ============================================================================
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, basename, relative } from 'node:path';
import { exit } from 'node:process';
import { check as checkController } from './libs/001-controller.mjs';
import { check as checkService } from './libs/002-service.mjs';
import { check as checkDto } from './libs/003-dto.mjs';
import { check as checkValidator } from './libs/004-validator.mjs';
import { check as checkIntegrationService } from './libs/005-integration-service.mjs';
import { check as checkInternalService } from './libs/006-internal-service.mjs';

// ============================================================================
// CONFIG
// ============================================================================

const WORKSPACE_ROOT = resolve(import.meta.dirname, '..', '..', '..', '..');

const CONTROLLER_PATTERN = /Controller\.cs$/;
const SERVICE_PATTERN = /Service\.cs$/;
const DTO_PATTERN = /(?:Requests?|Responses?|Queries|Documents?|DTOs?)\.cs$/;
const VALIDATOR_PATTERN = /Validator\.cs$/;
const INTERNAL_CONTROLLER_PATTERN = /InternalController\.cs$/;
const INTEGRATION_SERVICE_PATTERN = /IntegrationService\.cs$/;
const INTERNAL_SERVICE_PATTERN = /InternalService\.cs$/;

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
  const name = basename(filePath);
  if (INTERNAL_CONTROLLER_PATTERN.test(name)) return 'internal-controller';
  if (CONTROLLER_PATTERN.test(name)) return 'controller';
  if (INTEGRATION_SERVICE_PATTERN.test(name)) return 'integration-service';
  if (INTERNAL_SERVICE_PATTERN.test(name)) return 'internal-service';
  if (SERVICE_PATTERN.test(name)) return 'service';
  if (VALIDATOR_PATTERN.test(name)) return 'validator';
  if (DTO_PATTERN.test(name)) return 'dto';
  return 'other';
}

function checkFile(filePath) {
  const code = readFile(filePath);
  if (code === null) return [{ level: 'ERROR', rule: 'FILE', message: `Không đọc được file: ${filePath}`, line: null }];

  switch (classifyFile(filePath)) {
    case 'controller':
      return checkController(filePath, code);
    case 'internal-controller':
      // CK-04 trong 001-controller.mjs da chap nhan ca [InternalApiAuthorize] nen khong can loc rieng
      return checkController(filePath, code);
    case 'service':
      return checkService(filePath, code);
    case 'integration-service':
      return [...checkService(filePath, code, { isIntegration: true }), ...checkIntegrationService(filePath, code)];
    case 'internal-service':
      return [...checkService(filePath, code), ...checkInternalService(filePath, code)];
    case 'validator':
      return checkValidator(filePath, code);
    case 'dto':
      return checkDto(filePath, code, { workspaceRoot: WORKSPACE_ROOT });
    default:
      return [];
  }
}

// ============================================================================
// CLI
// ============================================================================

function printHelp() {
  console.log(`check-skill-create-backend-api.mjs — Kiểm tra tuân thủ skill create-backend-api

Cách dùng:
  node check-skill-create-backend-api.mjs --controller <path>
  node check-skill-create-backend-api.mjs --service <path>
  node check-skill-create-backend-api.mjs --dto <path>
  node check-skill-create-backend-api.mjs --validator <path>
  node check-skill-create-backend-api.mjs --dir <directory>
  node check-skill-create-backend-api.mjs --all --dir <project-root>

Output: Báo cáo lỗi (ERROR) + cảnh báo (WARN), exit code 1 nếu có lỗi.`);
}

function parseArgs() {
  const args = process.argv.slice(2);
  const files = { controllers: [], services: [], dtos: [], validators: [], dirs: [], all: false };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--controller': files.controllers.push(resolve(args[++i])); break;
      case '--service':    files.services.push(resolve(args[++i])); break;
      case '--dto':        files.dtos.push(resolve(args[++i])); break;
      case '--validator':  files.validators.push(resolve(args[++i])); break;
      case '--dir':        files.dirs.push(resolve(args[++i])); break;
      case '--all':        files.all = true; break;
      case '--help': case '-h':
        printHelp();
        exit(0);
        break;
      default:
        if (existsSync(args[i]) && args[i].endsWith('.cs')) {
          const p = resolve(args[i]);
          const type = classifyFile(p);
          if (type === 'controller' || type === 'internal-controller') files.controllers.push(p);
          else if (type === 'service' || type === 'integration-service' || type === 'internal-service') files.services.push(p);
          else if (type === 'dto') files.dtos.push(p);
          else if (type === 'validator') files.validators.push(p);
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
  allFiles.push(...config.controllers, ...config.services, ...config.dtos, ...config.validators);
  allFiles = [...new Set(allFiles)];

  if (!config.all) {
    allFiles = allFiles.filter(f => classifyFile(f) !== 'other');
  }

  if (allFiles.length === 0) {
    console.log('⚠️  Không có file nào để kiểm tra. Dùng --controller/--service/--dto/--validator/--dir.');
    console.log('   Xem hướng dẫn: node check-skill-create-backend-api.mjs --help');
    exit(0);
  }

  let totalErrors = 0;
  let totalWarns = 0;
  const MAX_PRINT = 50;
  let printed = 0;
  const ruleSet = new Set();

  for (const f of allFiles) {
    const rel = relative(WORKSPACE_ROOT, f).replace(/\\/g, '/');
    for (const issue of checkFile(f)) {
      ruleSet.add(issue.rule);
      if (issue.level === 'ERROR') totalErrors++; else totalWarns++;
      if (printed < MAX_PRINT) {
        console.log(`[${issue.level}] ${rel}${issue.line ? `:${issue.line}` : ''} — ${issue.rule}: ${issue.message}`);
        printed++;
      }
    }
  }

  if (totalErrors + totalWarns === 0) {
    console.log('✅ Tất cả file đều đạt quy tắc skill create-backend-api!');
    exit(0);
  }
  if (printed < totalErrors + totalWarns) {
    console.log(`... còn ${totalErrors + totalWarns - printed} vi phạm khác, xem lại sau khi sửa ${printed} lỗi đầu`);
  }
  console.log(`\n──────────────────────────────────────────`);
  console.log(`📊 Tổng kết: ${allFiles.length} file đã kiểm tra`);
  console.log(`   ❌ ERROR: ${totalErrors}  |  ⚠️ WARN: ${totalWarns}  |  Quy tắc vi phạm: ${ruleSet.size}`);
  console.log(`──────────────────────────────────────────`);

  if (totalErrors > 0) {
    console.log(`\n🔴 Có ${totalErrors} lỗi cần sửa trước khi commit.`);
    console.log('   Xem skill: .claude/skills/create-backend-api/SKILL.md');
  } else if (totalWarns > 0) {
    console.log(`\n🟡 Có ${totalWarns} cảnh báo — nên xem xét cải thiện.`);
  }

  exit(totalErrors > 0 ? 1 : 0);
}

main();
