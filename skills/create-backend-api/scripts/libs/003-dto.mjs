// DK-01..DK-05 — Kiem tra DTO: dung thu muc Requests/Queries, field PascalCase, enum serialize int,
// khong dung inline validation attribute (gop tu validation-response, phai dung FluentValidation).
import { basename, dirname, relative } from 'node:path';

export function check(filePath, code, opts = {}) {
  const issues = [];
  const fileName = basename(filePath);
  const relPath = relative(opts.workspaceRoot ?? '', filePath).replace(/\\/g, '/');

  // DK-01: Request DTO dung thu muc Requests/
  if (fileName.endsWith('Request.cs') && !relPath.includes('/Requests/')) {
    issues.push({ level: 'WARN', rule: 'DK-01', message: `File Request "${fileName}" nên nằm trong thư mục DTOs/Requests/ thay vì "${dirname(relPath)}"`, line: null });
  }

  // DK-02: Query DTO dung thu muc Queries/
  if (fileName.includes('Query') && fileName.endsWith('.cs') && !relPath.includes('/Queries/')) {
    issues.push({ level: 'WARN', rule: 'DK-02', message: `File Query "${fileName}" nên nằm trong thư mục DTOs/Queries/ thay vì "${dirname(relPath)}"`, line: null });
  }

  // DK-03: Field name PascalCase — chi canh bao neu co field snake_case
  const snakeProps = code.match(/public\s+\S+\s+([a-z]+_[a-z_]+)\s*\{/g);
  if (snakeProps) {
    issues.push({ level: 'WARN', rule: 'DK-03', message: `Phát hiện field snake_case: ${snakeProps.slice(0, 3).join(', ')}. DTO nên dùng PascalCase.`, line: null });
  }

  // DK-04: Enum phai serialize ve int, khong duoc string
  const stringEnumPatterns = [
    { regex: /\[JsonConverter\s*\(\s*typeof\s*\(\s*JsonStringEnumConverter\s*\)\s*\)\]/g, name: 'JsonStringEnumConverter' },
    { regex: /\[JsonConverter\s*\(\s*typeof\s*\(\s*StringEnumConverter\s*\)\s*\)\]/g, name: 'StringEnumConverter' },
    { regex: /\[Newtonsoft\s*\.\s*Json\s*\.\s*JsonConverter\s*\(\s*typeof\s*\(\s*StringEnumConverter\s*\)\s*\)\]/g, name: 'Newtonsoft StringEnumConverter' },
  ];
  for (const { regex, name } of stringEnumPatterns) {
    let m;
    while ((m = regex.exec(code)) !== null) {
      const line = code.substring(0, m.index).split('\n').length;
      issues.push({ level: 'ERROR', rule: 'DK-04', message: `Phát hiện ${name} — enum sẽ serialize thành chuỗi. Enum trong DTO PHẢI serialize về int. Xóa attribute này, thay bằng [JsonConverter(typeof(JsonNumberEnumConverter))] nếu cần.`, line });
    }
  }

  // DK-05 (tu validation-response VR-09): cam inline validation attribute — phai dung FluentValidation
  const inlineValidationAttrs = [
    { name: '[Required]',          regex: /\[\s*Required\s*(?:\(|\])/g },
    { name: '[StringLength]',      regex: /\[\s*StringLength\s*\(/g },
    { name: '[Range]',             regex: /\[\s*Range\s*\(/g },
    { name: '[MinLength]',         regex: /\[\s*MinLength\s*\(/g },
    { name: '[MaxLength]',         regex: /\[\s*MaxLength\s*\(/g },
    { name: '[RegularExpression]', regex: /\[\s*RegularExpression\s*\(/g },
    { name: '[EmailAddress]',      regex: /\[\s*EmailAddress\s*\(?\]/g },
    { name: '[Phone]',             regex: /\[\s*Phone\s*\(?\]/g },
    { name: '[Url]',               regex: /\[\s*Url\s*\(?\]/g },
    { name: '[Compare]',           regex: /\[\s*Compare\s*\(/g },
    { name: '[CreditCard]',        regex: /\[\s*CreditCard\s*\(?\]/g },
    { name: '[Length]',            regex: /\[\s*Length\s*\(/g },
  ];
  for (const { name, regex } of inlineValidationAttrs) {
    let m;
    while ((m = regex.exec(code)) !== null) {
      const line = code.substring(0, m.index).split('\n').length;
      issues.push({ level: 'ERROR', rule: 'DK-05', message: `Phát hiện ${name} inline trên DTO. Quy định: validate input dùng FluentValidation (AbstractValidator<T>), không inline attribute vào DTO. Tạo class {TênDTO}Validator : AbstractValidator<{TênDTO}> trong thư mục Validations/.`, line });
    }
  }

  return issues;
}
