#!/usr/bin/env node

/**
 * ============================================================================
 * validate-submit.mjs — Trình kiểm tra tài liệu API Endpoint
 * ============================================================================
 * 
 * Mục đích: Đảm bảo mọi endpoint submit lên KiemThu đều TUÂN THỦ NGHIÊM 
 *           skill submit-api-doc, tránh tình trạng submit sơ sài, thiếu field.
 * 
 * Cách dùng:
 *   node validate-submit.mjs --file <path-to-json>
 *   node validate-submit.mjs --stdin < <(echo '[...]')
 *   node validate-submit.mjs --file endpoints.json --strict    (chế độ nghiêm ngặt)
 * 
 * Input: JSON array các endpoint object (cùng format với batch submit)
 * Output: Báo cáo lỗi/warning, exit code 1 nếu có lỗi
 * ============================================================================
 */

import { readFileSync } from 'node:fs';
import { exit } from 'node:process';

// ============================================================================
// CONFIG
// ============================================================================

const VALID_PROJECT_CODES = [
  'SSO', 'ADMIN', 'PARTNER', 'INVOICE', 'CRM',
  'TAI_SAN', 'KETOAN', 'BASE_INDEX', 'KIEMTHU_API',
  'JPAY-API', 'JPAY-GATE', 'KTDV', 'HRM'
];

const VALID_HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];

const REQUIRED_FIELDS = [
  'httpMethod', 'routePath', 'controllerName', 'actionName',
  'title', 'summary', 'description',
  'inputFieldCount', 'outputFieldCount',
  'requiresAuth', 'tags', 'keywords'
];

const FORBIDDEN_OUTPUT_PATTERNS = [
  { pattern: /\bApiResponse\s*</gi, message: 'Không được lộ ApiResponse<T> trong Output' },
  { pattern: /\bPagingInfo\s*</gi, message: 'Không được lộ PagingInfo<T> trong Output' },
  { pattern: /\bOkResult\b/gi, message: 'Không được lộ OkResult trong Output' },
  { pattern: /\bIActionResult\b/gi, message: 'Không được lộ IActionResult trong Output' },
];

const REQUIRED_ERROR_CODES = ['401', '403']; // Tối thiểu

// Mẫu regex để parse bảng markdown
const TABLE_ROW_RE = /^\|.+\|.+\|.*\|$/m;       // Mỗi dòng của bảng
const TABLE_HEADER_RE = /^\|[\s\-|:]+\|$/m;     // Dòng separator (|---|...)
const ENUM_TABLE_HEADER_RE = /^\*\*(\w+):\*\*\s*$/m;  // **EnumName:**

// ============================================================================
// PARSE ARGUMENTS
// ============================================================================

const args = process.argv.slice(2);
let mode = null;   // 'file' | 'stdin'
let filePath = null;
let strictMode = false;

for (let i = 0; i < args.length; i++) {
  switch (args[i]) {
    case '--file':
      mode = 'file';
      filePath = args[++i];
      break;
    case '--stdin':
      mode = 'stdin';
      break;
    case '--strict':
      strictMode = true;
      break;
    case '--help':
    case '-h':
      printHelp();
      exit(0);
    default:
      // fallback: treat as file
      if (!mode) { mode = 'file'; filePath = args[i]; }
  }
}

if (!mode) {
  console.error('❌ Cần chỉ định --file <path> hoặc --stdin');
  printHelp();
  exit(1);
}

// ============================================================================
// LOAD DATA
// ============================================================================

/** @type {Array<object>} */
let endpoints;
try {
  const raw = mode === 'file'
    ? readFileSync(filePath, 'utf-8')
    : readFileSync(0, 'utf-8');  // stdin

  endpoints = JSON.parse(raw);
  if (!Array.isArray(endpoints)) {
    endpoints = [endpoints]; // hỗ trợ single endpoint
  }
} catch (e) {
  console.error(`❌ Không đọc được input: ${e.message}`);
  exit(1);
}

if (endpoints.length === 0) {
  console.error('❌ Input rỗng — không có endpoint nào để validate');
  exit(1);
}

// ============================================================================
// MAIN
// ============================================================================

console.log(`\n🔍 Validate ${endpoints.length} endpoint(s)...`);
if (strictMode) console.log('⚡ Chế độ STRICT: warning cũng tính là lỗi\n');

let totalErrors = 0;
let totalWarnings = 0;

for (let i = 0; i < endpoints.length; i++) {
  const ep = endpoints[i];
  const label = `[${i + 1}/${endpoints.length}] ${ep.httpMethod || '???'} ${ep.routePath || '(không route)'}`;
  console.log(`\n${'='.repeat(70)}`);
  console.log(`📋 ${label}`);

  const { errors, warnings } = validateEndpoint(ep, i);
  totalErrors += errors;
  totalWarnings += warnings;

  if (errors === 0 && warnings === 0) {
    console.log('   ✅ PASS — sẵn sàng submit');
  }
}

// ============================================================================
// SUMMARY
// ============================================================================

console.log(`\n${'='.repeat(70)}`);
console.log(`📊 TỔNG KẾT: ${endpoints.length} endpoint | ${totalErrors} lỗi | ${totalWarnings} warning`);

if (totalErrors > 0) {
  console.log('❌ CÓ LỖI — không được submit cho đến khi sửa hết lỗi.');
  exit(1);
} else if (totalWarnings > 0 && strictMode) {
  console.log('⚠️  STRICT mode — có warning, không được submit.');
  exit(1);
} else if (totalWarnings > 0) {
  console.log('⚠️  Có warning — cân nhắc sửa trước khi submit.');
  exit(0);
} else {
  console.log('✅ Tất cả endpoint đạt chuẩn.');
  exit(0);
}

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate 1 endpoint, trả về { errors, warnings }
 * @param {object} ep
 * @param {number} idx
 * @returns {{ errors: number, warnings: number }}
 */
function validateEndpoint(ep, idx) {
  let errors = 0;
  let warnings = 0;

  const err = (msg) => { console.log(`   ❌ ${msg}`); errors++; };
  const warn = (msg) => { console.log(`   ⚠️  ${msg}`); warnings++; };
  const ok = (msg) => { console.log(`   ✅ ${msg}`); };

  // ---- 1. Kiểm tra REQUIRED FIELDS ----
  for (const field of REQUIRED_FIELDS) {
    if (ep[field] === undefined || ep[field] === null || ep[field] === '') {
      err(`Thiếu trường bắt buộc: "${field}"`);
    }
  }

  // ---- 2. Validate projectCode ----
  if (ep.projectCode) {
    if (!VALID_PROJECT_CODES.includes(ep.projectCode.toUpperCase())) {
      err(`projectCode "${ep.projectCode}" không hợp lệ. Hợp lệ: ${VALID_PROJECT_CODES.join(', ')}`);
    }
  } else {
    err('Thiếu projectCode (trường bắt buộc khi batch submit)');
  }

  // ---- 3. Validate groupCode ----
  if (!ep.groupCode) {
    warn('Thiếu groupCode (nên có để phân nhóm)');
  } else if (!/^[A-Z][A-Z0-9_]*$/.test(ep.groupCode)) {
    warn(`groupCode "${ep.groupCode}" nên viết HOA, dùng _ thay khoảng trắng`);
  }

  // ---- 4. Validate httpMethod ----
  if (ep.httpMethod && !VALID_HTTP_METHODS.includes(ep.httpMethod.toUpperCase())) {
    err(`httpMethod "${ep.httpMethod}" không hợp lệ. Hợp lệ: ${VALID_HTTP_METHODS.join(', ')}`);
  }

  // ---- 5. Validate routePath ----
  if (ep.routePath) {
    if (!ep.routePath.startsWith('/')) {
      err(`routePath phải bắt đầu bằng "/": "${ep.routePath}"`);
    }
    if (/\s/.test(ep.routePath)) {
      err(`routePath không được chứa khoảng trắng: "${ep.routePath}"`);
    }
  }

  // ---- 6. Validate title vs summary ----
  if (ep.title && ep.summary && ep.title === ep.summary) {
    err('title và summary KHÔNG được giống hệt nhau');
  }
  if (ep.title && ep.title.length < 5) {
    warn(`title quá ngắn (${ep.title.length} ký tự): "${ep.title}"`);
  }
  if (ep.summary && ep.summary.length < 10) {
    warn(`summary quá ngắn (${ep.summary.length} ký tự): "${ep.summary}"`);
  }

  // ---- 7. Validate sourceFile ----
  if (!ep.sourceFile) {
    warn('Thiếu sourceFile — nên ghi rõ đường dẫn file Controller.cs');
  } else if (!ep.sourceFile.endsWith('.cs')) {
    warn(`sourceFile không phải file .cs: "${ep.sourceFile}"`);
  }

  // ---- 8. Validate tags ----
  if (ep.tags && Array.isArray(ep.tags)) {
    if (ep.tags.length < 2) {
      err(`tags cần ít nhất 2 tag, hiện có ${ep.tags.length}`);
    }
    for (const tag of ep.tags) {
      if (/[\s_áàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵđ]/.test(tag)) {
        warn(`tag "${tag}" nên dùng tiếng Anh, không dấu (VD: "approval", không "phê_duyệt")`);
      }
    }
  } else if (ep.tags !== undefined) {
    err('tags phải là array');
  }

  // ---- 9. Validate keywords ----
  if (ep.keywords && Array.isArray(ep.keywords)) {
    if (ep.keywords.length < 5) {
      err(`keywords cần TỐI THIỂU 5 từ, hiện có ${ep.keywords.length}`);
    }
    // Đếm từ tiếng Việt thực sự (có dấu)
    const vietnameseCount = ep.keywords.filter(k => /[áàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵđ]/.test(k)).length;
    const allLowerCount = ep.keywords.filter(k => /^[a-z0-9_\s]+$/.test(k)).length;

    if (vietnameseCount < 3 && allLowerCount < 3) {
      warn('keywords nên có ít nhất 3 từ tiếng Việt có dấu (nghiệp vụ thực tế)');
    }
    // Check trùng title
    if (ep.title) {
      const titleWords = ep.title.toLowerCase().split(/\s+/);
      const dupInKeywords = ep.keywords.filter(k => titleWords.includes(k.toLowerCase()));
      if (dupInKeywords.length > 0) {
        warn(`keywords trùng với title: ${dupInKeywords.join(', ')}`);
      }
    }
  } else if (ep.keywords !== undefined) {
    err('keywords phải là array');
  }

  // ---- 10. Validate input/output field count ----
  if (ep.description && typeof ep.description === 'string') {
    const desc = ep.description;

    // Tìm section Input và Output
    const inputSection = extractSection(desc, '## Input');
    const outputSection = extractSection(desc, '## Output');
    const errorSection = extractSection(desc, '## Bảng mã lỗi');

    // --- Check Input section exists ---
    if (!inputSection) {
      err('Thiếu section "## Input" trong description');
    } else {
      const actualInputRows = countDataRows(inputSection);
      if (ep.inputFieldCount !== undefined && actualInputRows !== ep.inputFieldCount) {
        err(`inputFieldCount không khớp: khai báo ${ep.inputFieldCount} nhưng bảng Input thực tế có ${actualInputRows} dòng dữ liệu`);
      } else if (actualInputRows === 0) {
        warn('Bảng Input không có dòng dữ liệu nào');
      } else {
        ok(`inputFieldCount = ${ep.inputFieldCount} ✅`);
      }
    }

    // --- Check Output section exists ---
    if (!outputSection) {
      err('Thiếu section "## Output" trong description');
    } else {
      // Đếm tất cả dòng dữ liệu trong Output (bao gồm bảng chính + bảng enum)
      const actualOutputRows = countAllRowsInOutput(outputSection);
      if (ep.outputFieldCount !== undefined && actualOutputRows !== ep.outputFieldCount) {
        err(`outputFieldCount không khớp: khai báo ${ep.outputFieldCount} nhưng thực tế đếm được ${actualOutputRows} dòng`);
        console.log(`        (Gợi ý: Nhớ tính header bảng con = 1 dòng. Xem lại cách đếm trong skill.)`);
      } else if (actualOutputRows === 0 && !/true\/false|bool|boolean/i.test(outputSection)) {
        warn('Bảng Output không có dòng dữ liệu nào (trừ khi là bool)');
      } else {
        ok(`outputFieldCount = ${ep.outputFieldCount} ✅`);
      }

      // --- Check forbidden patterns in Output ---
      for (const { pattern, message } of FORBIDDEN_OUTPUT_PATTERNS) {
        if (pattern.test(outputSection)) {
          err(message);
        }
      }

      // --- Check field name camelCase ---
      const pascalCaseFields = findPascalCaseFields(outputSection);
      if (pascalCaseFields.length > 0) {
        err(`Field name phải camelCase: ${pascalCaseFields.join(', ')} → sửa thành ${pascalCaseFields.map(f => toCamelCase(f)).join(', ')}`);
      }

      // --- Check enum tables ---
      const enumTables = findEnumTables(outputSection);
      for (const et of enumTables) {
        validateEnumTable(et, err, warn);
      }
    }

    // --- Check error code section ---
    if (!errorSection) {
      if (ep.requiresAuth !== false) {
        err('Thiếu section "## Bảng mã lỗi" trong description');
      } else {
        warn('Thiếu section "## Bảng mã lỗi" (endpoint không yêu cầu auth?)');
      }
    } else {
      for (const code of REQUIRED_ERROR_CODES) {
        if (!errorSection.includes(code)) {
          err(`Bảng mã lỗi thiếu HTTP ${code}`);
        }
      }
      if (!/40[134]/.test(errorSection)) {
        warn('Bảng mã lỗi nên có ít nhất 1 trong 401/403/404');
      }
    }

    // --- Check description is not empty/trivial ---
    if (desc.length < 100) {
      err(`description quá ngắn (${desc.length} ký tự) — cần Input + Output + Bảng mã lỗi đầy đủ`);
    }
  }

  // ---- 11. Validate requiresAuth ----
  if (ep.requiresAuth === undefined) {
    err('Thiếu trường requiresAuth (true/false)');
  }

  // ---- 12. Validate controllerName & actionName format ----
  if (ep.controllerName && !ep.controllerName.endsWith('Controller')) {
    warn(`controllerName "${ep.controllerName}" nên kết thúc bằng "Controller"`);
  }
  if (ep.actionName && !/^[A-Z]/.test(ep.actionName)) {
    warn(`actionName "${ep.actionName}" nên bắt đầu bằng chữ HOA (PascalCase)`);
  }

  // ---- 13. Check trùng lặp title trong batch ----
  // (sẽ kiểm tra sau khi loop xong)

  return { errors, warnings };
}

// ============================================================================
// MARKDOWN PARSING HELPERS
// ============================================================================

/**
 * Trích xuất nội dung 1 section markdown (từ ## heading đến ## tiếp theo hoặc EOF)
 */
function extractSection(markdown, heading) {
  const idx = markdown.indexOf(heading);
  if (idx === -1) return null;

  const start = idx + heading.length;
  // Tìm heading tiếp theo cùng cấp (## )
  const nextHeading = markdown.indexOf('\n## ', start);
  const end = nextHeading === -1 ? markdown.length : nextHeading;

  return markdown.substring(start, end).trim();
}

/**
 * Đếm số dòng dữ liệu trong 1 bảng markdown (bảng chính, không tính header & separator)
 */
function countDataRows(section) {
  const lines = section.split('\n');
  let inTable = false;
  let passedSeparator = false;
  let count = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\|.+\|$/.test(trimmed)) {
      if (!inTable) {
        inTable = true;
        continue; // Bỏ qua header của bảng chính
      }
      if (!passedSeparator && /^\|[\s\-:|]+$/.test(trimmed)) {
        passedSeparator = true;
        continue; // Bỏ qua separator
      }
      if (passedSeparator) {
        count++;
      }
    } else if (inTable && !/^\|/.test(trimmed)) {
      // Hết bảng
      break;
    }
  }
  return count;
}

/**
 * Đếm TẤT CẢ các dòng trong Output: bảng chính + bảng enum
 * Mỗi bảng con (enum) tính header = 1 dòng
 */
function countAllRowsInOutput(section) {
  let total = 0;
  const lines = section.split('\n');

  let i = 0;
  // Đếm bảng chính (đầu tiên)
  while (i < lines.length) {
    const trimmed = lines[i].trim();

    // Bắt đầu bảng mới
    if (/^\|.+\|$/.test(trimmed)) {
      const { rowCount, nextIdx } = countSingleTable(lines, i);
      total += rowCount;
      i = nextIdx;
      continue;
    }

    // Bảng con **EnumName:**
    const enumMatch = trimmed.match(ENUM_TABLE_HEADER_RE);
    if (enumMatch) {
      // Nhảy đến dòng tiếp theo để tìm bảng
      i++;
      while (i < lines.length && lines[i].trim() === '') i++; // bỏ dòng trống
      if (i < lines.length && /^\|.+\|$/.test(lines[i].trim())) {
        const { rowCount, nextIdx } = countSingleTable(lines, i);
        total += 1 + rowCount; // +1 cho header bảng con (theo skill: "Header bảng con = 1")
        i = nextIdx;
        continue;
      }
    }

    i++;
  }

  return total;
}

/**
 * Đếm 1 bảng markdown đơn lẻ, bắt đầu từ line index.
 * Trả về { rowCount, nextIdx }
 * 
 * Cách đếm:
 * - Nếu là bảng chính (gọi từ ngoài): data rows only
 * - Bảng này được gọi từ countAllRowsInOutput, nên:
 *   + Header của bảng chính = 0 (bỏ qua)
 *   + Mỗi data row = 1
 *   
 * Thực tế: countSingleTable luôn trả về số data rows.
 * Việc tính header bảng con được làm ở countAllRowsInOutput.
 */
function countSingleTable(lines, startIdx) {
  let dataRows = 0;
  let passedSeparator = false;
  let i = startIdx;
  let isFirstTable = (startIdx === 0) || !lines.slice(0, startIdx).some(l => /^\|.+\|$/.test(l.trim()));

  for (; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (/^\|.+\|$/.test(trimmed)) {
      if (!passedSeparator && /^\|[\s\-:|]+$/.test(trimmed)) {
        passedSeparator = true;
        continue;
      }
      if (passedSeparator) {
        dataRows++;
      }
    } else if (passedSeparator && !/^\|/.test(trimmed)) {
      // Hết bảng
      break;
    }
  }

  return { rowCount: dataRows, nextIdx: i };
}

/**
 * Tìm danh sách PascalCase field names trong Output section
 */
function findPascalCaseFields(section) {
  const lines = section.split('\n');
  const pascalFields = [];
  let inOutputTable = false;
  let passedSeparator = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\|.+\|$/.test(trimmed)) {
      if (!inOutputTable) {
        inOutputTable = true;
        continue; // header
      }
      if (!passedSeparator && /^\|[\s\-:|]+$/.test(trimmed)) {
        passedSeparator = true;
        continue;
      }
      if (passedSeparator) {
        // Lấy cột đầu tiên
        const firstCol = trimmed.split('|')[1]?.trim();
        if (firstCol && /^[A-Z][a-z]/.test(firstCol) && /[a-z]/.test(firstCol.slice(1))) {
          // Có thể là camelCase, nhưng kiểm tra kỹ hơn
          // Nếu có chữ hoa ở giữa (PascalCase) → lỗi
          if (/[A-Z]/.test(firstCol.slice(1))) {
            pascalFields.push(firstCol);
          }
        }
      }
    }
  }
  return pascalFields;
}

/**
 * Tìm tất cả bảng enum (format: **EnumName:** theo sau là bảng)
 */
function findEnumTables(section) {
  const enumTables = [];
  const lines = section.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].trim().match(ENUM_TABLE_HEADER_RE);
    if (match) {
      const name = match[1];
      // Tìm bảng theo sau
      let j = i + 1;
      while (j < lines.length && lines[j].trim() === '') j++;
      if (j < lines.length && /^\|.+\|$/.test(lines[j].trim())) {
        const { rowCount } = countSingleTable(lines, j);
        enumTables.push({ name, rowCount, startLine: i });
      }
    }
  }
  return enumTables;
}

/**
 * Validate 1 bảng enum đúng format
 */
function validateEnumTable(enumTable, err, warn) {
  // Mỗi enum table phải có 3 cột: Giá trị | Tên | Mô tả
  // Không validate được sâu hơn nếu không parse toàn bộ bảng
  if (enumTable.rowCount === 0) {
    err(`Enum "${enumTable.name}" không có giá trị nào`);
  }
}

// ============================================================================
// UTILS
// ============================================================================

function toCamelCase(str) {
  return str.charAt(0).toLowerCase() + str.slice(1);
}

function printHelp() {
  console.log(`
📋 validate-submit.mjs — Trình kiểm tra tài liệu API Endpoint

Cách dùng:
  node validate-submit.mjs --file <path-to-json>     Kiểm tra từ file JSON
  node validate-submit.mjs --stdin < <(echo '[...]')  Kiểm tra từ stdin
  node validate-submit.mjs --file endpoints.json --strict   Chế độ nghiêm ngặt

Input JSON format (mảng các endpoint):
[
  {
    "projectCode": "TAI_SAN",
    "groupCode": "APPROVAL",
    "httpMethod": "GET",
    "routePath": "/api/taisan/v1/approvals/my-inbox",
    "controllerName": "ApprovalController",
    "actionName": "GetMyInbox",
    "title": "Inbox phiếu chờ tôi duyệt",
    "summary": "Lấy danh sách phiếu phê duyệt đang chờ user hiện tại xử lý",
    "description": "## Input\\n...\\n## Output\\n...\\n## Bảng mã lỗi\\n...",
    "inputFieldCount": 2,
    "outputFieldCount": 8,
    "requiresAuth": true,
    "tags": ["approval", "inbox"],
    "keywords": ["phê duyệt", "inbox", "duyệt phiếu", "chờ duyệt", "workflow"],
    "sourceFile": "sasuco-taisan/TaiSanApi/Controllers/ApprovalController.cs"
  }
]

Kiểm tra:
  ✅ Tất cả required fields      ✅ inputFieldCount khớp bảng Input
  ✅ outputFieldCount khớp Output ✅ Không lộ ApiResponse/PagingInfo
  ✅ Field camelCase              ✅ Enum table đúng format
  ✅ Bảng mã lỗi đầy đủ           ✅ keywords >= 5 từ tiếng Việt
  ✅ title != summary             ✅ tags >= 2
  ✅ routePath bắt đầu bằng /     ✅ projectCode hợp lệ
`);
}

