// MK-11..MK-12 — Kiem tra IndexInitializer: co _initialized volatile, compound index DomainId dung dau
export function check(filePath, code) {
  const issues = [];

  // MK-11: Co `private static volatile bool _initialized`
  if (!/_initialized/.test(code)) {
    issues.push({ level: 'ERROR', rule: 'MK-11', message: `IndexInitializer thiếu cờ _initialized. Phải có "private static volatile bool _initialized = false".`, line: null });
  } else {
    const initMatch = code.match(/(private\s+static\s+)(volatile\s+)?(bool\s+_\w*initialized\w*)/);
    if (initMatch && !initMatch[2]) {
      issues.push({ level: 'ERROR', rule: 'MK-11', message: `_initialized thiếu từ khóa "volatile". Phải là "private static volatile bool _initialized".`, line: null });
    }
  }

  // MK-12: Compound index co DomainId dung dau
  const indexDefs = code.match(/Builders<[^>]+>\.IndexKeys\.\w+\([^;]+/g) || [];
  for (const def of indexDefs) {
    const fields = def.match(/\.\w+\(x\s*=>\s*x\.(\w+)\)/g) || [];
    if (fields.length >= 2) {
      const firstField = fields[0].match(/x\.(\w+)/)?.[1];
      if (firstField && firstField !== 'DomainId') {
        issues.push({
          level: 'WARN', rule: 'MK-12',
          message: `Compound index có field đầu tiên là "${firstField}" thay vì DomainId. DomainId phải luôn đứng đầu trong compound index.`,
          line: null,
        });
      }
    }
  }

  return issues;
}
