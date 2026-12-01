// MK-01..MK-05 — Kiem tra Document: ke thua BaseDocument, BsonDateTimeOptions, BsonRepresentation, ten tieng Anh, BsonElement camelCase
import { basename } from 'node:path';

const VIETNAMESE_CHAR = /[àáảãạâầấẩẫậăằắẳẵặèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

const NON_ENUM_TYPES = new Set([
  'string', 'int', 'long', 'bool', 'DateTime', 'DateTimeOffset',
  'decimal', 'double', 'float', 'Guid', 'byte', 'short', 'object',
  'ObjectId', 'Decimal128', 'BsonValue', 'BsonDocument',
]);

function hasVietnamese(text) {
  return VIETNAMESE_CHAR.test(text);
}

/** Loc code: xoa comment // va block comment, tra ve mang line da clean */
function cleanLines(code) {
  let cleaned = code.replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1));
  cleaned = cleaned.replace(/(?<!https?:)\/\/.*$/gm, '');
  return cleaned.split('\n');
}

function findDateTimeProperties(code) {
  const results = [];
  const lines = cleanLines(code);

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/public\s+(DateTime\??)\s+(\w+)\s*\{/);
    if (match) {
      const propLine = i + 1;
      const propName = match[2];
      let hasBsonDateTimeOptions = false;
      for (let j = i - 1; j >= Math.max(0, i - 6); j--) {
        if (/public\s+\S+\s+\w+\s*\{/.test(lines[j])) break;
        if (j < i - 1 && /\[BsonElement\(/.test(lines[j])) break;
        if (/BsonDateTimeOptions/.test(lines[j])) { hasBsonDateTimeOptions = true; break; }
      }
      results.push({ name: propName, line: propLine, hasBsonDateTimeOptions });
    }
  }
  return results;
}

function findEnumProperties(code) {
  const results = [];
  const lines = cleanLines(code);

  const localTypes = new Set();
  for (const line of lines) {
    const cm = line.match(/(?:public|private|protected|internal)?\s*(?:class|enum|struct|record)\s+(\w+)/);
    if (cm) localTypes.add(cm[1]);
  }

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/public\s+(\??\s*)([\w.]+)\s+(\w+)\s*\{/);
    if (!match) continue;

    let typeName = match[2].trim();

    if (NON_ENUM_TYPES.has(typeName) || typeName.includes('<') || typeName.endsWith('[]')) continue;
    if (localTypes.has(typeName)) continue;

    const propLine = i + 1;

    let hasBsonRepresentation = false;
    let isObjectId = false;
    for (let j = i - 1; j >= Math.max(0, i - 5); j--) {
      if (/public\s+\S+\s+\w+\s*\{/.test(lines[j])) break;
      if (j < i - 1 && /\[BsonElement\(/.test(lines[j])) break;
      if (/BsonRepresentation\s*\(/.test(lines[j])) {
        hasBsonRepresentation = true;
        if (/BsonRepresentation\s*\(\s*BsonType\s*\.\s*ObjectId\s*\)/.test(lines[j])) isObjectId = true;
      }
    }

    if (isObjectId) continue;

    results.push({ name: match[3], typeName, line: propLine, hasBsonRepresentation });
  }
  return results;
}

function findAllPropertyNames(code) {
  const results = [];
  const lines = cleanLines(code);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/public\s+\S+\s+(\w+)\s*\{/);
    if (m) results.push({ name: m[1], line: i + 1 });
  }
  return results;
}

function findAllBsonElements(code) {
  const results = [];
  const lines = cleanLines(code);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/\[BsonElement\s*\(\s*"([^"]+)"\s*\)\]/);
    if (m) results.push({ value: m[1], line: i + 1 });
  }
  return results;
}

function toCamelCase(str) {
  return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

export function check(filePath, code) {
  const issues = [];
  const fileName = basename(filePath);

  // MK-01: Ke thua BaseDocument
  if (!/\bBaseDocument\b/.test(code)) {
    issues.push({ level: 'ERROR', rule: 'MK-01', message: `Document "${fileName}" không kế thừa BaseDocument.`, line: null });
  }

  // MK-02: DateTime property co [BsonDateTimeOptions(Kind = DateTimeKind.Local)]
  for (const p of findDateTimeProperties(code)) {
    if (!p.hasBsonDateTimeOptions) {
      issues.push({
        level: 'ERROR', rule: 'MK-02',
        message: `Property "${p.name}" (DateTime) thiếu [BsonDateTimeOptions(Kind = DateTimeKind.Local)].`,
        line: p.line,
      });
    }
  }

  // MK-03: Enum property co [BsonRepresentation(BsonType.Int32)]
  for (const p of findEnumProperties(code)) {
    if (!p.hasBsonRepresentation) {
      issues.push({
        level: 'ERROR', rule: 'MK-03',
        message: `Property "${p.name}" (enum "${p.typeName}") thiếu [BsonRepresentation(BsonType.Int32)]. Cấm lưu enum dạng string.`,
        line: p.line,
      });
    }
  }

  // MK-04: Class + Property name tieng Anh
  const classMatch = code.match(/class\s+(\w+)/);
  if (classMatch && hasVietnamese(classMatch[1])) {
    issues.push({ level: 'WARN', rule: 'MK-04', message: `Tên class "${classMatch[1]}" chứa tiếng Việt. Dùng tiếng Anh.`, line: null });
  }
  for (const pn of findAllPropertyNames(code)) {
    if (hasVietnamese(pn.name)) {
      issues.push({ level: 'WARN', rule: 'MK-04', message: `Tên property "${pn.name}" chứa tiếng Việt. Dùng tiếng Anh.`, line: pn.line });
    }
  }

  // MK-05: BsonElement value camelCase tieng Anh
  for (const be of findAllBsonElements(code)) {
    if (hasVietnamese(be.value)) {
      issues.push({ level: 'ERROR', rule: 'MK-05', message: `BsonElement("${be.value}") chứa tiếng Việt. Dùng tiếng Anh, camelCase.`, line: be.line });
    } else if (/^[A-Z]/.test(be.value)) {
      issues.push({ level: 'WARN', rule: 'MK-05', message: `BsonElement("${be.value}") bắt đầu bằng chữ HOA. Nên dùng camelCase.`, line: be.line });
    } else if (be.value.includes('_')) {
      issues.push({ level: 'WARN', rule: 'MK-05', message: `BsonElement("${be.value}") dùng snake_case. Nên dùng camelCase ("${toCamelCase(be.value)}").`, line: be.line });
    }
  }

  return issues;
}
