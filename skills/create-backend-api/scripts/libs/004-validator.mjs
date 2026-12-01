// VK-01..VK-03 — Kiem tra Validator: ke thua AbstractValidator<TRequest>, dung MessageCodes/MessageResources, dung FluentValidation
export function check(filePath, code) {
  const issues = [];

  // VK-01: Ke thua AbstractValidator<TRequest>
  if (!code.match(/\bAbstractValidator\s*</)) {
    issues.push({ level: 'ERROR', rule: 'VK-01', message: `Validator không kế thừa AbstractValidator<TRequest>`, line: null });
  }

  // VK-02: Dung MessageCodes hoac MessageResources
  const hasMsgCode = /\bMessageCodes\b/.test(code);
  const hasMsgRes = /\bMessageResources\b/.test(code);
  if (!hasMsgCode && !hasMsgRes) {
    issues.push({ level: 'WARN', rule: 'VK-02', message: `Validator không dùng MessageCodes hoặc MessageResources. Nên dùng để chuẩn hóa thông báo lỗi.`, line: null });
  }

  // VK-03: Dung FluentValidation
  const hasFluent = /\busing\s+FluentValidation\b/.test(code) || /\bAbstractValidator\b/.test(code);
  if (!hasFluent) {
    issues.push({ level: 'ERROR', rule: 'VK-03', message: `Validator không dùng FluentValidation (thiếu using FluentValidation hoặc AbstractValidator)`, line: null });
  }

  return issues;
}
