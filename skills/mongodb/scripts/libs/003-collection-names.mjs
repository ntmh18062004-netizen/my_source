// MK-09..MK-10 — Kiem tra CollectionNames: format {prefix}_{name}, khong tieng Viet
const VIETNAMESE_CHAR = /[àáảãạâầấẩẫậăằắẳẵặèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

function hasVietnamese(text) {
  return VIETNAMESE_CHAR.test(text);
}

function cleanLines(code) {
  let cleaned = code.replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1));
  cleaned = cleaned.replace(/(?<!https?:)\/\/.*$/gm, '');
  return cleaned.split('\n');
}

export function check(filePath, code) {
  const issues = [];
  const lines = cleanLines(code);

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/public\s+const\s+string\s+(\w+)\s*=\s*"([^"]+)"/);
    if (!m) continue;

    const value = m[2];
    const line = i + 1;

    // MK-09: Format {prefix}_{name} hoac {prefix-name}
    if (!value.includes('_') && !value.includes('-')) {
      issues.push({
        level: 'WARN', rule: 'MK-09',
        message: `Collection "${value}" không có prefix. Format chuẩn: {prefix}_{name} (VD: accounting_sa_voucher).`,
        line,
      });
    }

    // MK-10: Khong chua tieng Viet
    if (hasVietnamese(value)) {
      issues.push({
        level: 'ERROR', rule: 'MK-10',
        message: `Collection "${value}" chứa tiếng Việt. Phần sau prefix phải là tiếng Anh.`,
        line,
      });
    }
  }

  return issues;
}
