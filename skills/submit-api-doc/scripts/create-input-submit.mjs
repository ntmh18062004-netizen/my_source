#!/usr/bin/env node

/**
 * ============================================================================
 * create-input-submit.mjs — Sinh input JSON cho submit-api-doc từ source code
 * ============================================================================
 * 
 * Mục đích: Đọc Controller.cs (và trace sang Service + DTO + Enum) để tự động
 *           sinh ra file JSON chuẩn bị submit. Agent chỉ cần bổ sung phần mô tả
 *           và ý nghĩa nghiệp vụ, không phải gõ lại tên field/enum thủ công.
 * 
 * Cách dùng:
 *   node create-input-submit.mjs --controller <path> --project <CODE> --group <CODE>
 *   node create-input-submit.mjs --controller <path> --project <CODE> --group <CODE> --out result.json
 *   node create-input-submit.mjs --controller <path> --project <CODE> --group <CODE> --dry-run
 * 
 * Output: JSON array các endpoint (stdout hoặc file), sẵn sàng chỉnh sửa rồi validate.
 * ============================================================================
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join, basename } from 'node:path';
import { exit } from 'node:process';

// ============================================================================
// CONFIG
// ============================================================================

const WORKSPACE_ROOT = resolve(import.meta.dirname, '..', '..', '..', '..');

const VALID_PROJECT_CODES = [
  'SSO', 'ADMIN', 'PARTNER', 'INVOICE', 'CRM',
  'TAI_SAN', 'KETOAN', 'BASE_INDEX', 'KIEMTHU_API',
  'JPAY-API', 'JPAY-GATE', 'KTDV', 'HRM'
];

// ============================================================================
// PARSE ARGS
// ============================================================================

const args = process.argv.slice(2);
let controllerPath = null, projectCode = null, groupCode = null, outFile = null, dryRun = false;

for (let i = 0; i < args.length; i++) {
  switch (args[i]) {
    case '--controller':  controllerPath = args[++i]; break;
    case '--project':     projectCode = args[++i].toUpperCase(); break;
    case '--group':       groupCode = args[++i].toUpperCase(); break;
    case '--out':         outFile = args[++i]; break;
    case '--dry-run':     dryRun = true; break;
    case '--help': case '-h':
      printHelp(); exit(0);
  }
}

if (!controllerPath || !projectCode || !groupCode) {
  console.error('❌ Thiếu tham số. Cần: --controller, --project, --group');
  printHelp(); exit(1);
}

if (!VALID_PROJECT_CODES.includes(projectCode)) {
  console.error(`❌ projectCode "${projectCode}" không hợp lệ. Hợp lệ: ${VALID_PROJECT_CODES.join(', ')}`);
  exit(1);
}

const controllerAbs = controllerPath.startsWith('/') || /^[A-Z]:/.test(controllerPath)
  ? controllerPath : resolve(WORKSPACE_ROOT, controllerPath);

if (!existsSync(controllerAbs)) {
  console.error(`❌ Không tìm thấy file: ${controllerAbs}`);
  exit(1);
}

// ============================================================================
// MAIN
// ============================================================================

console.log(`\n📖 Đọc Controller: ${controllerAbs}`);
const controllerCode = readFileSync(controllerAbs, 'utf-8');
const controllerDir = dirname(controllerAbs);

// Bước 1: Parse controller
const controllerInfo = parseController(controllerCode, controllerAbs);
console.log(`   → ${controllerInfo.endpoints.length} endpoint(s), service: ${controllerInfo.serviceName || '(không xác định)'}`);

// Bước 2: Tìm & parse service interface (hoặc concrete class nếu không có interface)
let serviceMethods = null;
if (controllerInfo.serviceName || controllerInfo.concreteServiceName) {
  // Tìm project root chính xác: thư mục chứa "Controllers/" trong path (hỗ trợ Controllers/Auth/ subfolder)
  const sepIdx = controllerAbs.search(/[\\/]Controllers[\\/]/);
  const projectRoot = sepIdx >= 0
    ? controllerAbs.substring(0, sepIdx)
    : dirname(controllerDir);

  // Thử interface trước
  const serviceFileName = controllerInfo.serviceName?.replace(/^I/, ''); // IApprovalService → ApprovalService
  let serviceFile = serviceFileName ? findFileRecursive(projectRoot, serviceFileName, ['.cs']) : null;

  // Fallback: tìm theo tên concrete class
  if (!serviceFile && controllerInfo.concreteServiceName) {
    const concreteFile = controllerInfo.concreteServiceName;
    serviceFile = findFileRecursive(projectRoot, concreteFile, ['.cs']);
  }

  if (serviceFile) {
    console.log(`📖 Đọc Service: ${serviceFile}`);
    const svcCode = readFileSync(serviceFile, 'utf-8');
    // Thử parse interface trước, rồi đến class
    serviceMethods = parseServiceInterface(svcCode, controllerInfo.serviceName);
    if (serviceMethods.size === 0 && controllerInfo.concreteServiceName) {
      serviceMethods = parseServiceClass(svcCode, controllerInfo.concreteServiceName);
    }
    console.log(`   → ${serviceMethods.size} method(s)`);
  } else {
    console.log(`⚠️  Không tìm thấy file service: ${controllerInfo.serviceName || controllerInfo.concreteServiceName}`);
  }
}

// Bước 3: Với mỗi endpoint, trace DTO từ service method
const endpoints = [];
for (const ep of controllerInfo.endpoints) {
  console.log(`\n🔍 Trace: ${ep.httpMethod} ${ep.routePath}`);

  let responseDtoName = null;
  let requestDtoName = null;

  // Trace từ service method
  if (serviceMethods && ep.actionName) {
    const svcMethod = serviceMethods.get(ep.actionName) || serviceMethods.get(ep.actionName + 'Async');
    if (svcMethod) {
      responseDtoName = extractInnerType(svcMethod.returnType);
    }
  }

  // Request DTO từ parameter [FromBody]
  for (const param of ep.params) {
    if (param.location === 'body' && isDtoType(param.type)) {
      requestDtoName = param.type;
    }
  }

  // Parse Request DTO
  let requestFields = [];
  if (requestDtoName) {
    const reqDtoFile = findDtoFile(controllerAbs, requestDtoName);
    if (reqDtoFile) {
      console.log(`   📄 Request DTO: ${reqDtoFile}`);
      requestFields = parseDtoFields(readFileSync(reqDtoFile, 'utf-8'), requestDtoName);
    } else {
      console.log(`   ⚠️  Không tìm thấy Request DTO: ${requestDtoName}`);
    }
  }

  // Parse Response DTO
  let responseFields = [];
  let enumTables = [];
  if (responseDtoName) {
    const respDtoFile = findDtoFile(controllerAbs, responseDtoName);
    if (respDtoFile) {
      console.log(`   📄 Response DTO: ${respDtoFile}`);
      responseFields = parseDtoFields(readFileSync(respDtoFile, 'utf-8'), responseDtoName);

      // Trace enum cho từng field
      for (const field of responseFields) {
        if (isEnumType(field.type)) {
          const enumName = stripNullable(field.type);
          const enumFile = findEnumFile(controllerAbs, enumName);
          if (enumFile) {
            console.log(`   📄 Enum: ${enumFile} (${enumName})`);
            const values = parseEnumValues(readFileSync(enumFile, 'utf-8'), enumName);
            if (values.length > 0) {
              enumTables.push({ name: enumName, values });
            }
          }
        }
      }

      // Trace enum cho request fields
      for (const field of requestFields) {
        if (isEnumType(field.type)) {
          const enumName = stripNullable(field.type);
          const already = enumTables.some(e => e.name === enumName);
          if (!already) {
            const enumFile = findEnumFile(controllerAbs, enumName);
            if (enumFile) {
              console.log(`   📄 Enum: ${enumFile} (${enumName})`);
              const values = parseEnumValues(readFileSync(enumFile, 'utf-8'), enumName);
              if (values.length > 0) {
                enumTables.push({ name: enumName, values });
              }
            }
          }
        }
      }
    } else if (responseDtoName === 'bool') {
      responseFields = [{ name: 'Kết quả', type: 'bool', comment: 'true nếu thành công' }];
    } else if (responseDtoName === 'string') {
      responseFields = [{ name: 'Kết quả', type: 'string', comment: 'Giá trị trả về' }];
    } else if (responseDtoName) {
      console.log(`   ⚠️  Không tìm thấy Response DTO: ${responseDtoName}`);
    }
  }

  // Dựng description markdown
  const description = buildDescription(
    ep, requestFields, responseFields, enumTables
  );

  // Đếm input/output field count
  const { inputCount, outputCount } = countFields(description);

  // Dựng keywords tự động
  const autoKeywords = generateKeywords(ep, projectCode, groupCode);

  // Build endpoint object
  // Luôn thêm "/" prefix cho routePath
  const normalizedRoute = ep.routePath.startsWith('/') ? ep.routePath : '/' + ep.routePath;
  // Title: ưu tiên XML summary, fallback theo endpoint
  const title = ep.xmlSummary || `${ep.httpMethod} ${ep.routePath.split('/').pop()}`;
  // Summary: khác title. Nếu không có xml thì tạo summary dạng "Trả về danh sách/chi tiết/..."
  const summary = buildSummary(ep, title);

  endpoints.push({
    httpMethod: ep.httpMethod,
    routePath: normalizedRoute,
    controllerName: controllerInfo.className,
    actionName: ep.actionName,
    title,
    summary,
    description,
    inputFieldCount: inputCount,
    outputFieldCount: outputCount,
    requiresAuth: controllerInfo.requiresAuth,
    tags: generateTags(ep, projectCode, groupCode),
    keywords: autoKeywords,
    sourceFile: controllerPath,
  });
}

// ============================================================================
// OUTPUT
// ============================================================================

const addMeta = {
  projectCode,
  groupCode,
};

// Thêm projectCode & groupCode vào từng endpoint
const output = endpoints.map(ep => ({ projectCode, groupCode, ...ep }));

if (dryRun) {
  console.log(`\n${'='.repeat(70)}`);
  console.log('🏁 DRY RUN — không tạo file, hiển thị summary:');
  console.log(`${'='.repeat(70)}`);
  for (const ep of output) {
    console.log(`  ${ep.httpMethod} ${ep.routePath}`);
    console.log(`    title: "${ep.title}"`);
    console.log(`    inputFieldCount: ${ep.inputFieldCount} | outputFieldCount: ${ep.outputFieldCount}`);
  }
} else if (outFile) {
  writeFileSync(outFile, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`\n✅ Đã ghi ${output.length} endpoint(s) → ${outFile}`);
  console.log(`   Tiếp theo: chỉnh sửa title/summary/keywords → chạy validate-submit.mjs`);
} else {
  console.log(`\n${'='.repeat(70)}`);
  console.log(JSON.stringify(output, null, 2));
}

exit(0);

// ============================================================================
// PARSING FUNCTIONS
// ============================================================================

/**
 * Parse controller file, trả về metadata.
 * Dùng 2-pass: (1) tìm tất cả method signature → (2) tìm XML comment ngay trước mỗi method
 */
function parseController(code, filePath) {
  const result = {
    className: '',
    routePrefix: '',
    serviceName: '',
    requiresAuth: false,
    endpoints: [],
  };

  // Class name
  const classMatch = code.match(/class\s+(\w+Controller)\b/);
  if (classMatch) {
    result.className = classMatch[1];
    const base = classMatch[1].replace(/Controller$/, '');
    result.serviceName = 'I' + base + 'Service'; // Ưu tiên interface
    result.concreteServiceName = base + 'Service'; // Fallback: concrete class
  }

  // Route prefix
  const routeMatch = code.match(/\[Route\("([^"]+)"\)\]/);
  if (routeMatch) result.routePrefix = routeMatch[1];

  // Auth — kiểm tra nhiều pattern attribute xác thực
  result.requiresAuth = /\[JwtAuthorize[\]\(]/.test(code)
    || /\[Authorize[\]\(]/.test(code)
    || /\[RequireAdmin\]/.test(code)
    || /\[RequirePartner\]/.test(code)
    || /\[InternalApiOnly\]/.test(code);

  // --- Pass 1: Tìm tất cả method signature (vị trí) ---
  // Regex cho phép các attributes khác xen giữa [HttpXxx] và public async Task
  // Hỗ trợ cả Task<IActionResult> (API chuẩn) lẫn Task<AppResponse<T>> (gate đối tác)
  const methodSigRegex = /\[(HttpGet|HttpPost|HttpPut|HttpDelete|HttpPatch)(?:\("([^"]*)"\))?\][\s\S]*?public\s+async\s+Task<(?:IActionResult|AppResponse<[^>]*>)>\s+(\w+)\(/g;
  const methodPositions = [];
  let ms;
  while ((ms = methodSigRegex.exec(code)) !== null) {
    methodPositions.push({
      index: ms.index,
      httpAttr: ms[1],
      methodRoute: ms[2] || '',
      actionName: ms[3],
      matchLength: ms[0].length, // Lưu độ dài full match để tính vị trí (
    });
  }

  // --- Pass 2: Với mỗi method, tìm XML comment ngay trước nó ---
  for (const mp of methodPositions) {
    // Lấy đoạn code trước method này (tối đa 500 ký tự)
    const beforeStart = Math.max(0, mp.index - 800);
    const beforeCode = code.substring(beforeStart, mp.index);

    // Tìm <summary> cuối cùng trong đoạn trước
    const summaryMatches = [...beforeCode.matchAll(/<summary>\s*([\s\S]*?)\s*<\/summary>/g)];
    let xmlSummary = '';
    if (summaryMatches.length > 0) {
      xmlSummary = summaryMatches[summaryMatches.length - 1][1].trim();
      // Clean up: bỏ /// prefix, join multi-line
      xmlSummary = xmlSummary.replace(/\n\s*\/\/\/\s*/g, ' ').replace(/^\/\/\/\s*/, '').replace(/\s+/g, ' ').trim();
    }

    const httpMethod = mp.httpAttr.replace('Http', '').toUpperCase();

    // Build full route
    let fullRoute = result.routePrefix || '';
    if (mp.methodRoute.startsWith('/')) {
      fullRoute = mp.methodRoute;
    } else if (mp.methodRoute) {
      fullRoute += '/' + mp.methodRoute;
    }

    // Parse params: tìm dấu ( ngay sau tên method
    // Regex kết thúc bằng \(, capture group cuối là actionName
    // Dùng mp[0].length để xác định vị trí kết thúc match
    const matchEnd = mp.index + mp.matchLength;
    // matchEnd trỏ tới vị trí ngay sau dấu ( (regex kết thúc bằng \()
    const openParen = matchEnd - 1;
    const closeParen = findMatchingClose(code, openParen);
    const paramsStr = code.substring(openParen + 1, closeParen);
    const params = parseParams(paramsStr);

    // Fix location: nếu param name xuất hiện trong route template {name} → route
    for (const p of params) {
      if (p.location === 'body' && new RegExp(`\\{${escapeRegex(p.name)}\\}`).test(fullRoute)) {
        p.location = 'route';
      }
    }

    result.endpoints.push({
      httpMethod,
      routePath: fullRoute,
      actionName: mp.actionName,
      xmlSummary,
      params,
    });
  }

  return result;
}

/**
 * Parse danh sách tham số từ method signature
 */
function parseParams(paramsStr) {
  const params = [];
  if (!paramsStr.trim()) return params;

  // Tách params: cẩn thận với generic types
  const parts = splitParams(paramsStr);

  for (const part of parts) {
    const pt = part.trim();
    if (!pt) continue;

    let location = 'body'; // default
    let type = '';
    let name = '';
    let defaultValue = '';

    // Check location attributes
    const locMatch = pt.match(/\[(FromRoute|FromQuery|FromBody)\]/);
    if (locMatch) {
      location = locMatch[1].replace('From', '').toLowerCase();
    }

    // Extract type & name: "TypeName varName" or "TypeName varName = default"
    const typeNameMatch = pt.match(/([\w<>\[\]?,]+)\s+(\w+)\s*(?:=\s*([^,)]+))?$/);
    if (typeNameMatch) {
      type = typeNameMatch[1].trim();
      name = typeNameMatch[2];
      if (typeNameMatch[3]) defaultValue = typeNameMatch[3].trim();
    }

    if (name) {
      params.push({ name, type, location, defaultValue });
    }
  }

  return params;
}

/**
 * Parse service interface, trả về Map<methodName, {returnType}>
 */
function parseServiceInterface(code, interfaceName) {
  const methods = new Map();

  // Tìm interface block
  const ifaceRegex = new RegExp(`interface\\s+${escapeRegex(interfaceName)}\\s*\\{([\\s\\S]*?)\\n\\s*\\}`, 'm');
  const ifaceMatch = code.match(ifaceRegex);
  if (!ifaceMatch) return methods;

  const ifaceBody = ifaceMatch[1];

  // Parse từng method: Task<ReturnType> MethodName(params);
  const methodRegex = /Task<([\s\S]*?)>\s+(\w+)\s*\(/g;
  let m;
  while ((m = methodRegex.exec(ifaceBody)) !== null) {
    const returnType = m[1].trim();
    const methodName = m[2];
    methods.set(methodName, { returnType });
  }

  return methods;
}

/**
 * Parse concrete service class (khi không có interface), trả về Map<methodName, {returnType}>
 */
function parseServiceClass(code, className) {
  const methods = new Map();

  // Tìm class block
  const classRegex = new RegExp(`class\\s+${escapeRegex(className)}\\s*[^{]*\\{`);
  const classMatch = code.match(classRegex);
  if (!classMatch) return methods;

  const startIdx = code.indexOf(classMatch[0]) + classMatch[0].length;
  const classBody = extractBraces(code, startIdx);

  // Parse từng public method: public [virtual/override/static] async Task<ReturnType> MethodName(
  // hoặc: public async Task<ReturnType> MethodName(
  const methodRegex = /public\s+(?:(?:virtual|override|static|abstract)\s+)?(?:async\s+)?Task<([\s\S]*?)>\s+(\w+)\s*\(/g;
  let m;
  while ((m = methodRegex.exec(classBody)) !== null) {
    const returnType = m[1].trim();
    const methodName = m[2];
    methods.set(methodName, { returnType });
  }

  return methods;
}

/**
 * Trích xuất inner DTO type từ chuỗi return type
 * "ApiResponse<PagingInfo<XxxResponse>>" → "XxxResponse"
 * "ApiResponse<bool>" → "bool"
 * "ApiResponse<string>" → "string"
 * "Task<ApprovalStatusDto?>" → "ApprovalStatusDto"
 */
function extractInnerType(returnType) {
  if (!returnType) return null;

  // Bỏ ApiResponse<...>
  let inner = returnType;
  inner = inner.replace(/^ApiResponse<(.+)>$/, '$1');

  // Bỏ PagingInfo<...>
  inner = inner.replace(/^PagingInfo<(.+)>$/, '$1');

  // Bỏ Task<...>
  inner = inner.replace(/^Task<(.+)>$/, '$1');

  // Bỏ ? ở cuối (nullable wrapper)
  inner = inner.replace(/\?$/, '');

  // Nếu còn generic → lấy type cuối cùng (dạng chuỗi đơn)
  if (inner.includes('<')) {
    const match = inner.match(/<([^<>]+)>$/);
    if (match) inner = match[1];
  }

  return inner.trim() || null;
}

/**
 * Parse DTO class, trả về danh sách properties
 */
function parseDtoFields(code, dtoName) {
  const fields = [];

  // Tìm class
  const classRegex = new RegExp(`class\\s+${escapeRegex(dtoName)}\\s*[:{]`);
  const classMatch = code.match(classRegex);
  if (!classMatch) return fields;

  // Tìm block của class đó
  const startIdx = code.indexOf(classMatch[0]) + classMatch[0].length;
  const classBody = extractBraces(code, startIdx);

  // Parse properties: public Type Name { get; set; }
  let propRegex = /public\s+([\w<>\[\]?,]+)\s+(\w+)\s*\{[^}]*\}/g;
  let m;
  while ((m = propRegex.exec(classBody)) !== null) {
    const type = m[1].trim();
    const name = m[2];
    // Bỏ qua các property đặc biệt
    if (['DomainId', 'Id', 'CreatedDate', 'ModifiedDate', 'CreatedBy', 'ModifiedBy'].includes(name)) {
      // Vẫn giữ Id và CreatedDate vì có thể cần cho output
    }
    fields.push({ name, type, comment: '' });
  }

  return fields;
}

/**
 * Parse enum values từ file enum
 */
function parseEnumValues(code, enumName) {
  const values = [];

  // Tìm enum
  const enumRegex = new RegExp(`enum\\s+${escapeRegex(enumName)}\\s*\\{`);
  const enumMatch = code.match(enumRegex);
  if (!enumMatch) return values;

  const startIdx = code.indexOf(enumMatch[0]) + enumMatch[0].length;
  const enumBody = extractBraces(code, startIdx, false);

  // Parse từng giá trị
  const lines = enumBody.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed === '}') continue;

    // Format: NAME = VALUE, // comment
    const match = trimmed.match(/^(\w+)\s*=\s*(\d+)\s*,?\s*(?:\/\/\s*(.*))?$/);
    if (match) {
      values.push({
        value: parseInt(match[2]),
        name: match[1],
        comment: (match[3] || '').trim(),
      });
    }
  }

  return values;
}

// ============================================================================
// DESCRIPTION BUILDER
// ============================================================================

/**
 * Chuyển PascalCase → camelCase (cho tên field JSON)
 */
function toCamelCase(str) {
  if (!str || str.length === 0) return str;
  return str[0].toLowerCase() + str.slice(1);
}

/**
 * Sinh summary khác với title
 */
function buildSummary(ep, title) {
  const methodMap = { GET: 'Truy vấn', POST: 'Thực hiện', PUT: 'Cập nhật', DELETE: 'Xóa', PATCH: 'Sửa' };
  const action = methodMap[ep.httpMethod] || 'Xử lý';
  if (ep.xmlSummary && ep.xmlSummary.length > title.length + 5) {
    return ep.xmlSummary;
  }
  // Tạo summary từ route
  const parts = ep.routePath.replace(/\/$/, '').split('/').filter(Boolean);
  const resource = parts[parts.length - 1] || parts[parts.length - 2] || '';
  return `${action} ${resource}`;
}

function buildDescription(ep, requestFields, responseFields, enumTables) {
  let desc = '';

  // --- Input ---
  desc += '## Input\n\n';
  if (requestFields.length > 0 || ep.params.filter(p => p.location !== 'body').length > 0) {
    desc += '| Tên | Kiểu | Vị trí | Bắt buộc | Mô tả |\n';
    desc += '|-----|------|--------|----------|-------|\n';

    // Non-body params
    for (const param of ep.params.filter(p => p.location !== 'body')) {
      const type = mapType(param.type);
      const required = param.defaultValue ? 'Không' : 'Có';
      const desc_ = param.defaultValue ? `(mặc định ${param.defaultValue})` : 'TODO: mô tả';
      desc += `| ${param.name} | ${type} | ${param.location} | ${required} | ${desc_} |\n`;
    }

    // Body params từ Request DTO
    for (const field of requestFields) {
      const type = mapType(field.type);
      desc += `| ${toCamelCase(field.name)} | ${type} | body | TODO | TODO: mô tả |\n`;
    }

    // Nếu không có request fields, mô tả tham số từ controller
    if (requestFields.length === 0) {
      for (const param of ep.params.filter(p => p.location === 'body')) {
        const type = mapType(param.type);
        desc += `| ${param.name} | ${type} | body | TODO | TODO: mô tả |\n`;
      }
    }
  } else {
    desc += 'Không có tham số đầu vào.\n';
  }

  // --- Output ---
  desc += '\n## Output\n\n';
  if (responseFields.length > 0) {
    desc += '| Field | Kiểu | Mô tả |\n';
    desc += '|-------|------|-------|\n';
    for (const field of responseFields) {
      const type = mapType(field.type);
      const comment = field.comment || 'TODO: mô tả';
      desc += `| ${toCamelCase(field.name)} | ${type} | ${comment} |\n`;
    }
  } else {
    desc += 'TODO: mô tả dữ liệu trả về\n';
  }

  // --- Enum tables ---
  for (const et of enumTables) {
    desc += `\n**${et.name}:**\n`;
    desc += '| Giá trị | Tên | Mô tả |\n';
    desc += '|---------|-----|-------|\n';
    for (const v of et.values) {
      desc += `| ${v.value} | ${v.name} | ${v.comment || 'TODO: mô tả'} |\n`;
    }
  }

  // --- Bảng mã lỗi ---
  desc += '\n## Bảng mã lỗi\n\n';
  desc += '| HTTP | Error Code | Mô tả |\n';
  desc += '|------|-----------|-------|\n';
  if (ep.requiresAuth !== false) {
    desc += '| 401 | UNAUTHORIZED | Chưa đăng nhập |\n';
    desc += '| 403 | FORBIDDEN | Không có quyền truy cập |\n';
  }
  desc += '| 404 | NOT_FOUND | Không tìm thấy dữ liệu |\n';

  return desc;
}

// ============================================================================
// COUNTING
// ============================================================================

function countFields(description) {
  const inputSection = extractSection(description, '## Input');
  const outputSection = extractSection(description, '## Output');

  let inputCount = 0;
  if (inputSection) {
    inputCount = countDataRows(inputSection);
  }

  let outputCount = 0;
  if (outputSection) {
    outputCount = countAllRowsInOutput(outputSection);
  }

  return { inputCount, outputCount };
}

function extractSection(markdown, heading) {
  const idx = markdown.indexOf(heading);
  if (idx === -1) return null;
  const start = idx + heading.length;
  const nextHeading = markdown.indexOf('\n## ', start);
  const end = nextHeading === -1 ? markdown.length : nextHeading;
  return markdown.substring(start, end).trim();
}

function countDataRows(section) {
  if (section.startsWith('Không có')) return 0;

  const lines = section.split('\n');
  let count = 0;
  let passedSeparator = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\|[\s\-:|]+$/.test(trimmed)) { passedSeparator = true; continue; }
    if (passedSeparator && /^\|.+\|$/.test(trimmed)) { count++; }
    else if (passedSeparator && !/^\|/.test(trimmed)) break;
  }
  return count;
}

function countAllRowsInOutput(section) {
  let total = 0;
  const lines = section.split('\n');
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (/^\|.+\|$/.test(trimmed)) {
      let dataRows = 0;
      let separatorPassed = false;
      let j = i;
      while (j < lines.length) {
        const t = lines[j].trim();
        if (/^\|[\s\-:|]+$/.test(t)) { separatorPassed = true; j++; continue; }
        if (separatorPassed && /^\|.+\|$/.test(t)) { dataRows++; j++; continue; }
        if (separatorPassed && !/^\|/.test(t)) break;
        j++;
      }
      total += dataRows;
      i = j;
      continue;
    }
    if (/^\*\*(\w+):\*\*\s*$/.test(trimmed)) {
      i++;
      while (i < lines.length && lines[i].trim() === '') i++;
      if (i < lines.length && /^\|.+\|$/.test(lines[i].trim())) {
        let dataRows = 0;
        let separatorPassed = false;
        let j = i;
        while (j < lines.length) {
          const t = lines[j].trim();
          if (/^\|[\s\-:|]+$/.test(t)) { separatorPassed = true; j++; continue; }
          if (separatorPassed && /^\|.+\|$/.test(t)) { dataRows++; j++; continue; }
          if (separatorPassed && !/^\|/.test(t)) break;
          j++;
        }
        total += 1 + dataRows; // +1 cho header bảng con
        i = j;
        continue;
      }
    }
    i++;
  }
  return total;
}

// ============================================================================
// FILE FINDERS (theo convention)
// ============================================================================

/**
 * Tìm dấu ngoặc đóng tương ứng với dấu ngoặc mở tại openIdx
 */
function findMatchingClose(code, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < code.length; i++) {
    if (code[i] === '(') depth++;
    else if (code[i] === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return code.length - 1;
}

function findDtoFile(controllerPath, dtoName) {
  const controllerDir = dirname(controllerPath);
  // Tìm project root: thư mục chứa "Controllers/" trong path
  const sepIdx = controllerPath.search(/[\\/]Controllers[\\/]/);
  const projectDir = sepIdx >= 0
    ? controllerPath.substring(0, sepIdx)
    : controllerDir.replace(/Controllers[\\/]?$/, '');

  const searchPaths = [
    join(projectDir, 'DTOs'),
    controllerDir,
    join(projectDir, 'Share', 'DTOs'),
  ];

  for (const base of searchPaths) {
    if (!existsSync(base)) continue;
    // Tìm file chứa class (có thể nhiều class trong 1 file)
    const result = findTypeInFile(base, dtoName);
    if (result) return result;
  }

  return null;
}

/**
 * Tìm file .cs chứa class/enum có tên targetName trong thư mục (đệ quy)
 */
function findTypeInFile(baseDir, targetName) {
  if (!existsSync(baseDir)) return null;

  const queue = [baseDir];
  while (queue.length > 0) {
    const dir = queue.shift();
    let entries;
    try { entries = readdirSync(dir); } catch { continue; }

    for (const entry of entries) {
      const full = join(dir, entry);
      let st;
      try { st = statSync(full); } catch { continue; }

      if (st.isDirectory()) {
        if (!['node_modules', 'bin', 'obj', '.git', '.vs'].includes(entry)) {
          queue.push(full);
        }
      } else if (st.isFile() && entry.endsWith('.cs')) {
        try {
          const content = readFileSync(full, 'utf-8');
          const escaped = escapeRegex(targetName);
          if (new RegExp(`\\b(?:class|enum|struct|record)\\s+${escaped}\\b`).test(content)) {
            return full;
          }
        } catch { /* skip */ }
      }
    }
  }
  return null;
}

function findFileRecursive(baseDir, name, extensions) {
  if (!existsSync(baseDir)) return null;

  const queue = [baseDir];

  while (queue.length > 0) {
    const dir = queue.shift();
    let entries;
    try { entries = readdirSync(dir); } catch { continue; }

    for (const entry of entries) {
      const full = join(dir, entry);
      let st;
      try { st = statSync(full); } catch { continue; }

      if (st.isDirectory()) {
        // Không đệ quy vào node_modules, bin, obj
        if (!['node_modules', 'bin', 'obj', '.git', '.vs'].includes(entry)) {
          queue.push(full);
        }
      } else if (st.isFile()) {
        for (const ext of extensions) {
          if (entry === name + ext || (entry.endsWith(ext) && entry.includes(name))) {
            return full;
          }
        }
      }
    }
  }
  return null;
}

function findEnumFile(controllerPath, enumName) {
  const controllerDir = dirname(controllerPath);
  // Tìm project root: thư mục chứa "Controllers/" trong path
  const sepIdx = controllerPath.search(/[\\/]Controllers[\\/]/);
  const projectDir = sepIdx >= 0
    ? controllerPath.substring(0, sepIdx)
    : controllerDir.replace(/Controllers[\\/]?$/, '');

  const searchPaths = [
    join(projectDir, 'Share', 'Enums'),
    join(projectDir, 'Share'),
    projectDir,
  ];

  for (const base of searchPaths) {
    if (!existsSync(base)) continue;
    // Tìm file chứa enum (có thể nhiều enum trong 1 file)
    const result = findTypeInFile(base, enumName);
    if (result) return result;
  }

  return null;
}

// ============================================================================
// KEYWORD & TAG GENERATORS
// ============================================================================

function generateKeywords(ep, projectCode, groupCode) {
  const keywords = [];

  // Từ route path — tách hyphen và lấy từng từ riêng, bỏ qua route params {xxx}
  const segments = ep.routePath.split('/').filter(Boolean);
  for (const seg of segments) {
    // Bỏ qua segment là route param: {id}, {domainId}...
    if (/^\{.+\}$/.test(seg)) continue;
    if (seg.length > 1 && seg !== 'api' && seg !== 'v1') {
      // Tách hyphen: "audit-invoice-logs" → "audit", "invoice", "logs"
      for (const word of seg.split('-')) {
        if (word.length > 1 && !keywords.includes(word)) {
          keywords.push(word);
        }
      }
    }
  }

  // Từ group + project
  for (const w of groupCode.toLowerCase().split('_')) {
    if (!keywords.includes(w)) keywords.push(w);
  }
  for (const w of projectCode.toLowerCase().split('_')) {
    if (!keywords.includes(w)) keywords.push(w);
  }

  // Bổ sung nếu chưa đủ 5
  const extras = ['tra cứu', 'danh sách', 'chi tiết', 'lọc', 'tìm kiếm', 'dữ liệu', 'quản lý'];
  for (const extra of extras) {
    if (keywords.length >= 5) break;
    if (!keywords.includes(extra)) keywords.push(extra);
  }

  return keywords.slice(0, 10);
}

function generateTags(ep, projectCode, groupCode) {
  const tags = [];

  // Từ route — bỏ qua segment là route param {xxx}
  const segments = ep.routePath.split('/').filter(s => s !== 'api' && s !== 'v1' && !/^\{.+\}$/.test(s));
  if (segments.length > 0) tags.push(segments[0]);
  if (segments.length > 1) tags.push(segments[1]);

  // Từ group
  tags.push(groupCode.toLowerCase());

  // Từ HTTP method
  tags.push(ep.httpMethod.toLowerCase());

  return [...new Set(tags)].slice(0, 5);
}

// ============================================================================
// UTILS
// ============================================================================

function extractBraces(code, startIdx, includeNested = true) {
  // Bắt đầu với depth=1 vì dấu { mở đã bị consume bởi regex
  let depth = 1;
  let i = startIdx;
  for (; i < code.length; i++) {
    if (code[i] === '{') depth++;
    else if (code[i] === '}') {
      depth--;
      if (depth === 0) break;
    }
  }
  return code.substring(startIdx, i);
}

function splitParams(paramsStr) {
  // Tách params cẩn thận với generic types (có dấu < >)
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of paramsStr) {
    if (ch === '<') depth++;
    else if (ch === '>') depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function mapType(csharpType) {
  const map = {
    'string': 'string', 'String': 'string',
    'int': 'int', 'Int32': 'int', 'long': 'long', 'Int64': 'long',
    'bool': 'bool', 'Boolean': 'bool',
    'decimal': 'decimal', 'double': 'double', 'float': 'float',
    'DateTime': 'DateTime', 'Guid': 'Guid',
    'object': 'object',
  };
  let t = csharpType.replace(/\?$/, '');
  t = map[t] || t;

  // Giữ ? nếu nullable
  if (csharpType.endsWith('?')) t += '?';

  // Nếu là List<T> → giữ nguyên
  if (t.startsWith('List<')) return t;

  // Nếu là enum → thêm (int)
  if (isEnumType(csharpType)) {
    return stripNullable(t) + ' (int)' + (csharpType.endsWith('?') ? '?' : '');
  }

  return t;
}

function isEnumType(type) {
  const primitives = ['string', 'String', 'int', 'Int32', 'long', 'Int64',
    'bool', 'Boolean', 'decimal', 'double', 'float', 'DateTime', 'Guid', 'object'];
  const clean = type.replace(/\?$/, '').replace(/List<|>/g, '');
  if (primitives.includes(clean)) return false;
  // Loại trừ DTO/Response/Request/Document/Model/Query — đây là class, không phải enum
  if (/Dto$|Response$|Request$|Document$|Model$|Query$|Command$/.test(clean)) return false;
  return true;
}

function isDtoType(type) {
  return isEnumType(type) && !type.startsWith('List<');
}

function stripNullable(type) {
  return type.replace(/\?$/, '');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function printHelp() {
  console.log(`
📋 create-input-submit.mjs — Sinh input JSON cho submit-api-doc

Cách dùng:
  node create-input-submit.mjs --controller <path> --project <CODE> --group <CODE>
  node create-input-submit.mjs --controller <path> --project <CODE> --group <CODE> --out result.json
  node create-input-submit.mjs --controller <path> --project <CODE> --group <CODE> --dry-run

Tham số:
  --controller <path>   Đường dẫn file Controller.cs (tương đối từ workspace root)
  --project <CODE>      Mã project (TAI_SAN, INVOICE, KETOAN...)
  --group <CODE>        Mã nhóm chức năng (APPROVAL, DASHBOARD...)
  --out <path>          Ghi ra file JSON (mặc định: stdout)
  --dry-run             Chỉ hiển thị summary, không tạo output

Quy trình:
  1. Đọc Controller → lấy route, HTTP method, params
  2. Trace sang Service interface → lấy return type
  3. Tìm & parse DTO Response/Request → liệt kê fields
  4. Tìm & parse Enum → liệt kê giá trị
  5. Dựng description markdown + đếm field count
  6. Xuất JSON → agent chỉ cần bổ sung mô tả

Output sẵn sàng cho validate-submit.mjs kiểm tra trước khi submit.
`);
}
