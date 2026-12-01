// Kiểm tra không nhúng code mẫu (chỉ cho phép fenced block mermaid/text/trống).
const CODE_FENCE_RE = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
const ALLOWED_FENCE_LANG = new Set(['mermaid', '', 'text', 'txt']);

export function check(filePath, code) {
  const issues = [];
  let match;
  CODE_FENCE_RE.lastIndex = 0;
  while ((match = CODE_FENCE_RE.exec(code)) !== null) {
    const lang = match[1].trim().toLowerCase();
    if (!ALLOWED_FENCE_LANG.has(lang)) {
      const line = code.slice(0, match.index).split('\n').length;
      issues.push({ level: 'WARN', rule: 'BR-06', message: `Phát hiện code block "${lang || '(không ngôn ngữ)'}" — chỉ mô tả bằng ngôn ngữ tự nhiên, không nhúng mẫu code (trừ sơ đồ mermaid).`, line });
    }
  }
  return issues;
}
