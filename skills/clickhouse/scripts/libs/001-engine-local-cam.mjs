// CH-01 — Engine local bị cấm: mọi bảng ClickHouse Sasuco phải dùng Replicated*MergeTree
const LOCAL_ENGINE_RE = /\b(?<!Replicated)(MergeTree|ReplacingMergeTree|SummingMergeTree|AggregatingMergeTree)\s*\(/;

export function check(filePath, code) {
  const issues = [];
  const lines = code.split(/\r?\n/);

  lines.forEach((line, idx) => {
    if (LOCAL_ENGINE_RE.test(line) && !line.includes('Distributed(')) {
      issues.push({
        level: 'ERROR',
        rule: 'CH-01',
        message: 'Dùng engine local (MergeTree/ReplacingMergeTree/SummingMergeTree/AggregatingMergeTree) — BẮT BUỘC đổi sang Replicated* + ON CLUSTER (xem rules/00-quy-hoach-database-engine.rule.md).',
        line: idx + 1,
      });
    }
  });

  return issues;
}
