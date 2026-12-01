// CK-01..CK-12 — Kiem tra Controller: ke thua BaseController, attribute, khong inject Repository,
// khong try-catch, khong tra ve Ok/BadRequest/NotFound truc tiep, do dai method, summary tieng Viet,
// khong hard-code ErrorResponse, POST co CreatedAtAction, co ProducesResponseType (gop tu validation-response).
import { basename } from 'node:path';
import { hasVietnamese, countLines, findActionMethods } from './000-shared-helpers.mjs';

export function check(filePath, code) {
  const issues = [];
  const fileName = basename(filePath);

  // CK-01: Ke thua BaseController
  const classMatch = code.match(/class\s+(\w+)\s*:\s*(\w+)/);
  if (!classMatch) {
    issues.push({ level: 'ERROR', rule: 'CK-01', message: `Không tìm thấy khai báo class hoặc class không kế thừa`, line: null });
  } else if (classMatch[2] !== 'BaseController') {
    issues.push({ level: 'ERROR', rule: 'CK-01', message: `Class "${classMatch[1]}" phải kế thừa BaseController, hiện tại kế thừa "${classMatch[2]}"`, line: null });
  }

  // CK-02: Co [ApiController]
  if (!code.match(/\[ApiController\]/)) {
    issues.push({ level: 'ERROR', rule: 'CK-02', message: `Thiếu attribute [ApiController]`, line: null });
  }

  // CK-03: Co [Route]
  const routeMatch = code.match(/\[Route\("([^"]+)"\)\]/);
  if (!routeMatch) {
    issues.push({ level: 'ERROR', rule: 'CK-03', message: `Thiếu attribute [Route("...")]`, line: null });
  } else if (!routeMatch[1].startsWith('api/')) {
    issues.push({ level: 'WARN', rule: 'CK-03', message: `Route "${routeMatch[1]}" nên bắt đầu bằng "api/"`, line: null });
  }

  // CK-04: Co [JwtAuthorize] hoac auth attribute khac
  const authAttrs = [
    /\[JwtAuthorize\]/, /\[JwtAuthorize\(/, /\[AllowAnonymous\]/, /\[AllowAnonymous\(/,
    /\[InternalApiOnly\]/, /\[InternalApiOnly\(/, /\[AgentTokenAuthorize\]/, /\[AgentTokenAuthorize\(/,
    /\[InternalApiAuthorize\]/, /\[InternalApiAuthorize\(/,
  ];
  if (!authAttrs.some(r => r.test(code))) {
    issues.push({ level: 'ERROR', rule: 'CK-04', message: `Thiếu attribute xác thực ([JwtAuthorize], [AllowAnonymous], [InternalApiOnly], [InternalApiAuthorize], hoặc [AgentTokenAuthorize])`, line: null });
  }

  // CK-05: Constructor chi inject I*Service/hoac *Service (khong Repository)
  const ctorMatch = code.match(/public\s+\w+\(([\s\S]*?)\)/);
  if (ctorMatch) {
    const repoParams = [...ctorMatch[1].matchAll(/(\w*[Rr]epository)\s+\w+/g)];
    if (repoParams.length > 0) {
      issues.push({ level: 'ERROR', rule: 'CK-05', message: `Controller không được inject Repository: ${repoParams.map(m => m[1]).join(', ')}. Chỉ inject Service.`, line: null });
    }
  }

  const actionMethods = findActionMethods(code);

  // CK-06: Method khong dung try-catch
  for (const m of actionMethods) {
    if (m.body.includes('try') && m.body.includes('catch')) {
      issues.push({ level: 'ERROR', rule: 'CK-06', message: `Method "${m.name}" có try-catch. Controller không được bắt exception.`, line: m.line });
    }
  }

  // CK-07: Cam return Ok()/BadRequest()/NotFound()/... truc tiep — phai qua helper cua BaseController
  // (VD ValidationErrorResult(...) noi bo goi BadRequest(...), controller khong duoc goi thang)
  for (const m of actionMethods) {
    const match = m.body.match(/\breturn\s+(Ok|BadRequest|NotFound|Unauthorized|Forbid|StatusCode)\(/);
    if (match) {
      issues.push({ level: 'ERROR', rule: 'CK-07', message: `Method "${m.name}" dùng return ${match[1]}(). Phải dùng OkResult / OkPaginatedResult / ValidationErrorResult (helper của BaseController) thay thế — xem rules/03-response-format-cho-fe.rule.md.`, line: m.line });
    }
  }

  // CK-08: Moi action method < 30 dong
  for (const m of actionMethods) {
    const lines = countLines(m.body);
    if (lines > 30) {
      issues.push({ level: 'WARN', rule: 'CK-08', message: `Method "${m.name}" dài ${lines} dòng (>30). Nên tách logic vào Service.`, line: m.line });
    }
  }

  // CK-09: Moi endpoint co XML summary tieng Viet
  for (const m of actionMethods) {
    if (!m.summary) {
      issues.push({ level: 'WARN', rule: 'CK-09', message: `Method "${m.name}" thiếu /// <summary>. Mỗi endpoint cần mô tả tiếng Việt.`, line: m.line });
    } else if (!hasVietnamese(m.summary)) {
      issues.push({ level: 'WARN', rule: 'CK-09', message: `Summary của "${m.name}" không có tiếng Việt: "${m.summary.substring(0, 80)}"`, line: m.line });
    }
  }

  // CK-10 (tu validation-response VR-03): Cam ErrorResponse("...") hard-code string thay vi MessageCodes
  for (const m of actionMethods) {
    const errMatch = m.body.match(/\bErrorResponse\s*\(\s*"([^"]*)"\s*,/);
    if (errMatch) {
      issues.push({ level: 'ERROR', rule: 'CK-10', message: `Method "${m.name}" dùng ErrorResponse("${errMatch[1]}"). Phải dùng MessageCodes.* thay vì hard-code string error code.`, line: m.line });
    }
  }

  // CK-11 (tu validation-response VR-04): POST nen dung CreatedAtAction khi tao moi thanh cong
  for (const m of actionMethods) {
    if (m.httpMethod === 'POST' && !m.body.includes('CreatedAtAction')) {
      issues.push({ level: 'WARN', rule: 'CK-11', message: `Method "${m.name}" là POST nhưng không dùng CreatedAtAction. Nên trả về 201 Created với CreatedAtAction(nameof(GetById), ...) khi tạo mới thành công.`, line: m.line });
    }
  }

  // CK-12 (tu validation-response VR-10): nen co [ProducesResponseType] khai bao HTTP status co the tra ve
  if (actionMethods.length > 0 && !/\[ProducesResponseType\]/.test(code) && !/\[ProducesResponseType\(/.test(code)) {
    issues.push({ level: 'WARN', rule: 'CK-12', message: `Controller "${fileName}" thiếu [ProducesResponseType]. Nên khai báo rõ HTTP status có thể trả về cho mỗi endpoint.`, line: null });
  }

  return issues;
}
