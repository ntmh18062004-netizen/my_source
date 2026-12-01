// CH-03 — Cast truc tiep (ulong)/(uint)/(ushort) tu reader.GetDouble() -> InvalidCastException tren Octonica
const BAD_UINT_CAST_RE = /\((ulong|uint|ushort)\)\s*\w+\.GetDouble\(/;

export function check(filePath, code) {
  const issues = [];
  const lines = code.split(/\r?\n/);

  lines.forEach((line, idx) => {
    if (BAD_UINT_CAST_RE.test(line)) {
      issues.push({
        level: 'ERROR',
        rule: 'CH-03',
        message: 'Cast (ulong)/(uint)/(ushort) trực tiếp từ reader.GetDouble() gây InvalidCastException trên Octonica — dùng Convert.ToUInt64/32/16(reader.GetValue(n)) (xem rules/03-datetime-timezone.rule.md, Root Cause #3).',
        line: idx + 1,
      });
    }
  });

  return issues;
}
