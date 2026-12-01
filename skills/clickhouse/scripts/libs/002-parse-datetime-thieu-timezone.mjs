// CH-02 — parseDateTimeBestEffort chỉ có 1 tham số (thiếu timezone) — nguyên nhân chính query trả 0
const PARSE_DT_SINGLE_ARG_RE = /parseDateTimeBestEffort\(\s*'[^']*'\s*\)/;
const PARSE_DT_ANY_RE = /parseDateTimeBestEffort\(/;

export function check(filePath, code) {
  const issues = [];
  const lines = code.split(/\r?\n/);

  lines.forEach((line, idx) => {
    if (PARSE_DT_ANY_RE.test(line) && PARSE_DT_SINGLE_ARG_RE.test(line)) {
      issues.push({
        level: 'ERROR',
        rule: 'CH-02',
        message: "parseDateTimeBestEffort thiếu tham số timezone thứ 2 — thêm 'Asia/Ho_Chi_Minh' (xem rules/03-datetime-timezone.rule.md, Root Cause #2).",
        line: idx + 1,
      });
    }
  });

  return issues;
}
