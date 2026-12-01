// SK-01..SK-10 — Kiem tra Service: ke thua BaseService, return ApiResponse<T>, naming Async,
// try-catch + Success=false, logger, summary tieng Viet, khong truy cap MongoDB truc tiep,
// dang ky DI dung pattern, khong throw business error, dung MessageCodes (2 rule sau gop tu validation-response).
import { basename, dirname } from 'node:path';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  hasVietnamese, readFile, findPublicServiceMethods, findDiRegistrationFiles, escapeRegex,
} from './000-shared-helpers.mjs';

export function check(filePath, code, opts = {}) {
  const issues = [];
  const fileName = basename(filePath);

  // SK-01: Ke thua BaseService (bo qua IntegrationService)
  if (!opts.isIntegration) {
    const classMatch = code.match(/class\s+(\w+)\s*:\s*([\s\S]+?)(?=\s*\{)/);
    if (!classMatch) {
      issues.push({ level: 'ERROR', rule: 'SK-01', message: `Không tìm thấy khai báo class hoặc class không kế thừa`, line: null });
    } else if (!classMatch[2].includes('BaseService')) {
      issues.push({ level: 'ERROR', rule: 'SK-01', message: `Class "${classMatch[1]}" phải kế thừa BaseService, hiện tại kế thừa "${classMatch[2].trim()}"`, line: null });
    }
  }

  const publicMethods = findPublicServiceMethods(code);

  // SK-02: Method public tra ve async Task<ApiResponse<T>>
  for (const m of publicMethods) {
    if (!m.returnType.includes('ApiResponse')) {
      issues.push({ level: 'WARN', rule: 'SK-02', message: `Method "${m.name}" không trả về ApiResponse<T>. Return type: ${m.returnType}`, line: m.line });
    }
  }

  // SK-03: Naming [Action][Entity]Async
  for (const m of publicMethods) {
    if (!m.name.endsWith('Async')) {
      issues.push({ level: 'WARN', rule: 'SK-03', message: `Method "${m.name}" nên kết thúc bằng hậu tố "Async"`, line: m.line });
    }
  }

  // SK-04: Method co try-catch va return ApiResponse voi Success=false
  for (const m of publicMethods) {
    if (!m.body.includes('try') || !m.body.includes('catch')) {
      issues.push({ level: 'WARN', rule: 'SK-04', message: `Method "${m.name}" không có try-catch. Service nên bắt exception.`, line: m.line });
    } else if (!/\bSuccess\s*=\s*false\b/.test(m.body)) {
      issues.push({ level: 'WARN', rule: 'SK-04', message: `Method "${m.name}" có try-catch nhưng không thấy "Success = false" trong catch.`, line: m.line });
    }
  }

  // SK-05: Co dung logger
  if (!/\b_logger\b|_logger\s*\.\s*Log(?:Information|Warning|Error)/.test(code)) {
    issues.push({ level: 'WARN', rule: 'SK-05', message: `Không thấy sử dụng _logger trong service. Nên log Info/Warning/Error.`, line: null });
  }

  // SK-06: Moi public method co XML summary tieng Viet
  for (const m of publicMethods) {
    if (!m.summary) {
      issues.push({ level: 'WARN', rule: 'SK-06', message: `Method "${m.name}" thiếu /// <summary>. Cần mô tả tiếng Việt.`, line: m.line });
    } else if (!hasVietnamese(m.summary)) {
      issues.push({ level: 'WARN', rule: 'SK-06', message: `Summary của "${m.name}" không có tiếng Việt: "${m.summary.substring(0, 80)}"`, line: m.line });
    }
  }

  // SK-07: Service khong duoc tu trien khai logic MongoDB (phai goi Repository)
  const mongoDirectPatterns = [
    { regex: /\bBuilders</g,            name: 'Builders<T>' },
    { regex: /\bFilterDefinition</g,    name: 'FilterDefinition<T>' },
    { regex: /\bSortDefinition</g,      name: 'SortDefinition<T>' },
    { regex: /\bUpdateDefinition</g,    name: 'UpdateDefinition<T>' },
    { regex: /\bProjectionDefinition</g,name: 'ProjectionDefinition<T>' },
    { regex: /\bIMongoCollection\b/g,   name: 'IMongoCollection' },
    { regex: /\bIMongoDatabase\b/g,     name: 'IMongoDatabase' },
    { regex: /\bAggregateExpressionDefinition</g, name: 'AggregateExpressionDefinition' },
    { regex: /\bPipelineDefinition</g,  name: 'PipelineDefinition' },
  ];
  for (const { regex, name } of mongoDirectPatterns) {
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(code)) !== null) {
      const lineStart = code.lastIndexOf('\n', match.index) + 1;
      if (/^\s*\/\//.test(code.substring(lineStart, match.index))) continue;
      const line = code.substring(0, match.index).split('\n').length;
      issues.push({ level: 'ERROR', rule: 'SK-07', message: `Service tự dùng "${name}" — truy cập trực tiếp MongoDB. Phải chuyển logic này vào Repository, Service chỉ gọi phương thức của Repository.`, line });
    }
  }
  for (const m of publicMethods) {
    if (/\b_collection\s*\./.test(m.body)) {
      issues.push({ level: 'ERROR', rule: 'SK-07', message: `Method "${m.name}" dùng "_collection" — truy cập trực tiếp MongoDB collection. Phải chuyển vào Repository.`, line: m.line });
    }
    if (/\b_database\s*\./.test(m.body)) {
      issues.push({ level: 'ERROR', rule: 'SK-07', message: `Method "${m.name}" dùng "_database" — truy cập trực tiếp MongoDB database. Phải chuyển vào Repository.`, line: m.line });
    }
  }

  // SK-08: Interface service PHAI duoc dang ky DI dang AddScoped<IX, X>()
  issues.push(...checkServiceDiRegistration(filePath, code));

  // SK-09 (tu validation-response VR-05): khong throw exception cho business error (tru rethrow trong catch)
  for (const m of publicMethods) {
    if (/\bthrow\b/.test(m.body) && !/\bthrow\b[\s\S]*?\bcatch\b/.test(m.body)) {
      issues.push({ level: 'WARN', rule: 'SK-09', message: `Method "${m.name}" có throw. Service không nên throw exception cho business error — trả về ApiResponse với Success=false.`, line: m.line });
    }
  }

  // SK-10 (tu validation-response VR-09b): nen dung MessageCodes thay vi hard-code string error code
  if (!/\bMessageCodes\b/.test(code)) {
    issues.push({ level: 'WARN', rule: 'SK-10', message: `Service "${fileName}" không sử dụng MessageCodes. Nên dùng MessageCodes.* thay vì hard-code string error code.`, line: null });
  }

  return issues;
}

/**
 * SK-08 — Kiem tra Service co interface (IX) duoc dang ky trong DI khong.
 * Cach hoat dong:
 *   1. Tim interface cua service: tu "class X : IX" trong file, hoac file IX.cs cung thu muc
 *   2. Tim file DI registration cua project (ServiceRegistrationExtensions.cs / *Registration*.cs / Program.cs)
 *   3. Xac nhan co dong "Add(Scoped|Singleton|Transient)<IX, X>()" — KHONG chap nhan AddScoped<X>() thuan
 * Bo qua khi: service khong co interface (class-only) hoac khong tim thay file DI.
 */
function checkServiceDiRegistration(filePath, code) {
  const issues = [];

  const classMatch = code.match(/class\s+(\w+)\s*:\s*([\s\S]+?)(?=\s*\{)/);
  if (!classMatch) return issues;
  const className = classMatch[1];
  const baseList = classMatch[2];

  let interfaceName = null;
  const inlineInterface = baseList.match(/\b(I[A-Z]\w+)\b/);
  if (inlineInterface) interfaceName = inlineInterface[1];

  if (!interfaceName) {
    const sibling = join(dirname(filePath), `I${className}.cs`);
    if (existsSync(sibling)) {
      const ifaceCode = readFile(sibling) || '';
      const ifaceMatch = ifaceCode.match(/interface\s+(I[A-Z]\w+)/);
      if (ifaceMatch) interfaceName = ifaceMatch[1];
    }
  }

  if (!interfaceName) return issues; // service class-only

  const diFiles = findDiRegistrationFiles(filePath);
  if (diFiles.length === 0) return issues;

  const requiredPattern = new RegExp(
    `Add(?:Scoped|Singleton|Transient)\\s*<\\s*${escapeRegex(interfaceName)}\\s*,\\s*${escapeRegex(className)}\\s*>`
  );
  const diContent = diFiles.map(f => readFile(f) || '').join('\n');

  if (!requiredPattern.test(diContent)) {
    issues.push({
      level: 'ERROR',
      rule: 'SK-08',
      message: `Interface "${interfaceName}" của "${className}" KHÔNG được đăng ký DI dạng "AddScoped<${interfaceName}, ${className}>" trong ${diFiles.map(f => basename(f)).join(', ')}. Nếu Controller/MCP Tool inject "${interfaceName}" mà thiếu registration → app crash lúc startup "Unable to resolve service".`,
      line: classMatch.index ? code.substring(0, classMatch.index).split('\n').length : null,
    });
  }

  return issues;
}
