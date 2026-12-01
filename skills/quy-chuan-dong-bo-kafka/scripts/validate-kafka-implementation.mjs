#!/usr/bin/env node
// ============================================================================
// Script: validate-kafka-implementation.mjs
// Mô tả: Kiểm tra toàn bộ kiến trúc Kafka trong 1 service theo quy chuẩn
//        tại .github/Kien-truc-he-thong/12-quy-chuan-dong-bo-kafka.md
// Cách dùng:
//   node .claude/skills/quy-chuan-dong-bo-kafka/scripts/validate-kafka-implementation.mjs \
//       --servicePath sasuco-invoice --serviceName invoice
//   node ... --servicePath sasuco-invoice --serviceName invoice --json
// ============================================================================

import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { resolve, relative, extname, join } from 'path';
import { argv, exit, cwd } from 'process';

// ─── CLI args ──────────────────────────────────────────────────────────────

function parseArgs() {
    const args = {};
    for (let i = 2; i < argv.length; i++) {
        if (argv[i] === '--servicePath' && i + 1 < argv.length) {
            args.servicePath = argv[++i];
        } else if (argv[i] === '--serviceName' && i + 1 < argv.length) {
            args.serviceName = argv[++i];
        } else if (argv[i] === '--json') {
            args.json = true;
        } else if (argv[i] === '--help' || argv[i] === '-h') {
            console.log(`
Usage: node validate-kafka-implementation.mjs [options]

Options:
  --servicePath <path>    Path to service folder (e.g., sasuco-invoice)
  --serviceName <name>    Service name in snake_case (e.g., invoice, ketoan)
  --json                  Output results as JSON
  --help, -h              Show this help
`);
            exit(0);
        }
    }

    if (!args.servicePath || !args.serviceName) {
        console.error('ERROR: --servicePath and --serviceName are required');
        console.error('Use --help for usage info');
        exit(1);
    }
    return args;
}

// ─── Collector ─────────────────────────────────────────────────────────────

class Collector {
    constructor() {
        this.violations = [];
        this.warnings = [];
        this.passes = [];
    }

    violation(category, rule, detail, location) {
        this.violations.push({ category, rule, detail, location });
    }

    warning(category, rule, detail, location) {
        this.warnings.push({ category, rule, detail, location });
    }

    pass(category, rule) {
        this.passes.push({ category, rule });
    }
}

// ─── File scanner ──────────────────────────────────────────────────────────

function* walkDir(dir, filePattern = null) {
    try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = resolve(dir, entry.name);
            if (entry.isDirectory()) {
                // Skip common non-code dirs
                if (['bin', 'obj', 'node_modules', '.git', '.vs'].includes(entry.name)) continue;
                yield* walkDir(fullPath, filePattern);
            } else if (entry.isFile()) {
                if (!filePattern || entry.name.endsWith(filePattern.replace('*', ''))) {
                    yield fullPath;
                }
            }
        }
    } catch (e) {
        // Dir not found — skip
    }
}

/**
 * Tự động phát hiện thư mục project API thực sự từ đường dẫn repo.
 *
 * Vấn đề: --servicePath thường trỏ đến thư mục repo (VD: sasuco-invoice),
 * nhưng repo chứa nhiều project con (InvoiceApi, InvoiceGate).
 * Hàm này phát hiện đúng project API (chứa Program.cs) và bỏ qua
 * các project phụ như *Gate, *Gateway, *Worker không liên quan.
 *
 * Logic:
 *   1. Nếu basePath đã chứa Program.cs ở gốc → trả về luôn (đã là project path)
 *   2. Duyệt thư mục con 1 cấp, tìm thư mục chứa Program.cs
 *   3. Bỏ qua thư mục có tên chứa "Gate" (InvoiceGate, PartnerGate...)
 *   4. Nếu có đúng 1 → trả về; nhiều → ưu tiên thư mục *Api; 0 → fallback basePath
 *
 * @param {string} basePath - Đường dẫn tuyệt đối đến repo hoặc project
 * @returns {string} Đường dẫn tuyệt đối đến thư mục project API
 */
function resolveProjectPath(basePath) {
    // 1. Nếu basePath đã chứa Program.cs ở gốc → đây là project path
    if (existsSync(join(basePath, 'Program.cs'))) {
        return basePath;
    }

    // 2. Duyệt thư mục con 1 cấp, tìm ứng viên
    let candidates = [];
    try {
        const entries = readdirSync(basePath, { withFileTypes: true });
        for (const entry of entries) {
            if (!entry.isDirectory()) continue;
            if (['bin', 'obj', 'node_modules', '.git', '.vs', 'Migrations', 'Docs', 'Scripts'].includes(entry.name)) continue;
            const subDir = join(basePath, entry.name);
            if (existsSync(join(subDir, 'Program.cs'))) {
                candidates.push(subDir);
            }
        }
    } catch (e) {
        return basePath;
    }

    // 3. Lọc bỏ thư mục Gate / Gateway
    const gateFiltered = candidates.filter(c => !/gate/i.test(c.split(/[\\/]/).pop()));
    if (gateFiltered.length > 0) {
        candidates = gateFiltered;
    }

    // 4. Chọn ứng viên
    if (candidates.length === 1) {
        return candidates[0];
    } else if (candidates.length > 1) {
        const apiCandidate = candidates.find(c => /Api$/i.test(c.split(/[\\/]/).pop()));
        if (apiCandidate) return apiCandidate;
        return candidates[0];
    }

    return basePath;
}

function searchContent(servicePath, pattern, filePattern = '*.cs') {
    const results = [];
    for (const filePath of walkDir(servicePath, filePattern)) {
        try {
            const content = readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            const regex = typeof pattern === 'string' ? new RegExp(pattern, 'gi') : pattern;
            for (let i = 0; i < lines.length; i++) {
                if (regex.test(lines[i])) {
                    regex.lastIndex = 0; // Reset
                    results.push({ path: filePath, line: lines[i].trim(), lineno: i + 1 });
                }
            }
        } catch (e) {
            // Cannot read file — skip
        }
    }
    return results;
}

function readJsonConfig(servicePath, fileName) {
    for (const filePath of walkDir(servicePath, '*.json')) {
        if (filePath.endsWith(fileName)) {
            try {
                return JSON.parse(readFileSync(filePath, 'utf-8'));
            } catch (e) {
                return null;
            }
        }
    }
    return null;
}

// ─── Color helpers ─────────────────────────────────────────────────────────

const C = { reset: '\x1b[0m', red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m', magenta: '\x1b[35m', gray: '\x1b[90m', orange: '\x1b[38;5;214m' };

// ─── Main validation ───────────────────────────────────────────────────────

async function main() {
    const args = parseArgs();
    const { servicePath, serviceName } = args;
    const rawPath = resolve(cwd(), servicePath);

    try { statSync(rawPath); } catch (e) {
        console.error(`ERROR: Service path not found: ${rawPath}`);
        exit(1);
    }

    // Tự động phát hiện thư mục project API thực sự (bỏ qua *Gate, *Gateway...)
    const absPath = resolveProjectPath(rawPath);
    if (absPath !== rawPath) {
        if (!args.json) console.log(`${C.gray}  ℹ Auto-detected project: ${relative(rawPath, absPath)}${C.reset}`);
    }

    const c = new Collector();

    if (!args.json) {
        console.log('');
        console.log(`${C.cyan}══════════════════════════════════════════════════════════${C.reset}`);
        console.log(`${C.cyan}  KIỂM TRA TUÂN THỦ QUY CHUẨN KAFKA${C.reset}`);
        console.log(`${C.cyan}  Service: ${serviceName}${C.reset}`);
        console.log(`${C.cyan}  Path:    ${absPath}${C.reset}`);
        console.log(`${C.cyan}══════════════════════════════════════════════════════════${C.reset}`);
        console.log('');
    }

    // ════════════════════════════════════════════════════════════════════
    // 1. TOPIC NAMING
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 1. Quy chuẩn đặt tên Topic ━━━${C.reset}`);

    const topicMatches = searchContent(absPath, /jdx-topic\./);
    if (topicMatches.length === 0) {
        c.violation('Topic', 'TOPIC-01', 'Không tìm thấy topic nào trong code. Service có dùng Kafka không?', absPath);
    } else {
        const topicsFound = new Map();
        const topicRegex = /jdx-topic\.([a-z_]+)\.([a-z_]+)/g;

        for (const m of topicMatches) {
            let match;
            topicRegex.lastIndex = 0;
            while ((match = topicRegex.exec(m.line)) !== null) {
                const topic = match[0];
                const svc = match[1];
                const coll = match[2];
                if (!topicsFound.has(topic)) {
                    topicsFound.set(topic, { service: svc, collection: coll, file: m.path });
                }
            }
        }

        for (const [topic, t] of topicsFound) {
            // Prefix
            if (/^jdx-topic\./.test(topic)) {
                c.pass('Topic', `TOPIC-01: Prefix jdx-topic. đúng → ${topic}`);
            } else {
                c.violation('Topic', 'TOPIC-01', `Topic '${topic}' không có prefix jdx-topic.`, t.file);
            }

            // No action suffix
            if (/\.(created|updated|deleted|issued|cancelled)$/.test(topic)) {
                c.violation('Topic', 'TOPIC-04', `Topic '${topic}' có action suffix — action phải nằm trong message header/payload`, t.file);
            } else {
                c.pass('Topic', `TOPIC-04: Không action suffix → ${topic}`);
            }

            // Service name snake_case
            if (/^[a-z][a-z_]*$/.test(t.service)) {
                c.pass('Topic', `TOPIC-02: Tên service snake_case → ${t.service}`);
            } else {
                c.violation('Topic', 'TOPIC-02', `Tên service '${t.service}' không đúng snake_case`, t.file);
            }

            // Collection has prefix
            if (/^[a-z]+_[a-z_]+$/.test(t.collection)) {
                c.pass('Topic', `TOPIC-07: Collection giữ prefix → ${t.collection}`);
            } else {
                c.warning('Topic', 'TOPIC-07', `Collection '${t.collection}' có thể thiếu prefix (mong đợi: ${serviceName}_...)`, t.file);
            }
        }
    }

    // DLQ topic
    const dlqMatches = searchContent(absPath, /\.dlq/);
    if (dlqMatches.length > 0) {
        for (const m of dlqMatches) {
            if (/\.dlq["\s,;)]|$/.test(m.line)) {
                c.pass('Topic', `DLQ-01: DLQ topic đúng suffix .dlq → ${m.line}`);
            } else {
                c.violation('Topic', 'DLQ-01', `DLQ topic sai suffix → ${m.line}`, m.path);
            }
        }
    } else {
        c.warning('Topic', 'DLQ-01', 'Không tìm thấy DLQ topic. Mỗi topic chính cần có DLQ topic tương ứng.', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 2. CONSUMER GROUP NAMING
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 2. Quy chuẩn đặt tên Consumer Group ━━━${C.reset}`);

    const groupMatches = searchContent(absPath, /jdx-group\./);
    if (groupMatches.length === 0) {
        c.warning('ConsumerGroup', 'GROUP-01', 'Không tìm thấy consumer group — nếu service chỉ là Producer thì không cần.', absPath);
    } else {
        const groupRegex = /jdx-group\.([a-z_]+)\.([a-z_]+)\.([a-z_]+)/g;
        for (const m of groupMatches) {
            let match;
            groupRegex.lastIndex = 0;
            while ((match = groupRegex.exec(m.line)) !== null) {
                const group = match[0];
                const parts = group.split('.');
                if (parts.length === 4) {
                    c.pass('ConsumerGroup', `GROUP-02: Group có đủ 3 thành phần → ${group}`);
                } else {
                    c.violation('ConsumerGroup', 'GROUP-02', `Group '${group}' thiếu thành phần (cần: jdx-group.{consumer}.{producer}.{collection})`, m.path);
                }
                if (/^jdx-group\./.test(group)) {
                    c.pass('ConsumerGroup', 'GROUP-01: Prefix jdx-group. đúng');
                } else {
                    c.violation('ConsumerGroup', 'GROUP-01', `Group '${group}' không có prefix jdx-group.`, m.path);
                }
            }
        }
    }

    // ════════════════════════════════════════════════════════════════════
    // 3. MESSAGE ENVELOPE
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 3. Cấu trúc Message Envelope ━━━${C.reset}`);

    const envelopeMatches = searchContent(absPath, /class\s+MessageEnvelope/);
    if (envelopeMatches.length === 0) {
        c.warning('Envelope', 'MSG-01', 'Không tìm thấy class MessageEnvelope — service có thể dùng tên khác.', absPath);
    } else {
        const envelopePath = envelopeMatches[0].path;
        const content = readFileSync(envelopePath, 'utf-8');
        const requiredFields = ['messageId|MessageId', 'eventType|EventType', 'timestamp|Timestamp', 'schemaVersion|SchemaVersion', 'domainId|DomainId', 'source|Source', 'payload|Payload'];

        for (const field of requiredFields) {
            const [a, b] = field.split('|');
            if (new RegExp(`\\b(${a}|${b})\\b`).test(content)) {
                c.pass('Envelope', `MSG-01: Field ${a} có mặt`);
            } else {
                c.violation('Envelope', 'MSG-01', `MessageEnvelope thiếu field bắt buộc: ${a}`, envelopePath);
            }
        }
    }

    // ════════════════════════════════════════════════════════════════════
    // 4. OUTBOX DOCUMENT
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 4. OutboxKafkaMessage Document ━━━${C.reset}`);

    const outboxDocMatches = searchContent(absPath, /class\s+OutboxKafkaMessageDocument/);
    if (outboxDocMatches.length === 0) {
        c.violation('Outbox', 'OUT-01', 'Không tìm thấy class OutboxKafkaMessageDocument — bắt buộc cho Producer.', absPath);
    } else {
        const outboxPath = outboxDocMatches[0].path;
        const content = readFileSync(outboxPath, 'utf-8');

        const requiredFields = ['Topic', 'MessageKey', 'MessageValue', 'Status', 'RetryCount', 'LastError', 'CreatedAt', 'PublishedAt', 'LockedBy', 'LockedAt', 'LockExpiresAt'];
        for (const field of requiredFields) {
            if (new RegExp(`\\b${field}\\b`).test(content)) {
                c.pass('Outbox', `OUT-01: Field ${field} có mặt`);
            } else {
                c.violation('Outbox', 'OUT-01', `OutboxKafkaMessageDocument thiếu field: ${field}`, outboxPath);
            }
        }

        // Enum OutboxStatus
        if (/enum\s+OutboxStatus/.test(content)) {
            const checks = [
                { name: 'Pending=0', re: /Pending\s*=\s*0/ },
                { name: 'Processing=1', re: /Processing\s*=\s*1/ },
                { name: 'Published=2', re: /Published\s*=\s*2/ },
                { name: 'Failed=3', re: /Failed\s*=\s*3/ },
            ];
            const allOk = checks.every(ch => ch.re.test(content));
            if (allOk) {
                c.pass('Outbox', 'OUT-02: Enum OutboxStatus đủ 4 giá trị');
            } else {
                c.violation('Outbox', 'OUT-02', 'Enum OutboxStatus thiếu giá trị (cần: Pending=0, Processing=1, Published=2, Failed=3)', outboxPath);
            }
        }
    }

    // Outbox collection name
    const outboxCollMatches = searchContent(absPath, /outbox_kafka_message/);
    if (outboxCollMatches.length === 0) {
        c.violation('Outbox', 'OUT-03', "Không tìm thấy collection name 'outbox_kafka_message' — collection phải có dạng {prefix}_outbox_kafka_message", absPath);
    } else {
        for (const m of outboxCollMatches) {
            if (/[a-z]+_outbox_kafka_message/.test(m.line)) {
                c.pass('Outbox', `OUT-03: Collection name đúng → ${m.line}`);
            } else {
                c.violation('Outbox', 'OUT-03', `Collection name sai định dạng → ${m.line} (mong đợi: {prefix}_outbox_kafka_message)`, m.path);
            }
        }
    }

    // ════════════════════════════════════════════════════════════════════
    // 5. DIRECT-FIRST PATTERN
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 5. Kiểm tra Direct-First Pattern ━━━${C.reset}`);

    const produceMatches = searchContent(absPath, /ProduceAsync.*kafka|kafka.*ProduceAsync/);
    if (produceMatches.length > 0) {
        c.pass('DirectFirst', 'DIR-01: Có gọi ProduceAsync → Direct Produce');
    } else {
        c.warning('DirectFirst', 'DIR-01', 'Không tìm thấy ProduceAsync trong code — cần có Direct Produce trước Outbox', absPath);
    }

    // Anti-pattern: Outbox trong cùng transaction business data
    const outboxInsertMatches = searchContent(absPath, /InsertOneAsync.*outbox|outbox.*InsertOne/);
    if (outboxInsertMatches.length > 0) {
        for (const m of outboxInsertMatches) {
            try {
                const fileContent = readFileSync(m.path, 'utf-8');
                if (/session\.|StartTransaction|CommitTransaction/.test(fileContent)) {
                    c.violation('DirectFirst', 'DIR-02', 'Phát hiện Outbox INSERT trong transaction — đây là Outbox-first ANTI-PATTERN. Phải Direct Produce trước, Outbox là fallback riêng.', m.path);
                }
            } catch (e) { /* skip */ }
        }
    }

    // Retry logic
    const retryMatches = searchContent(absPath, /[Rr]etry.*3|for.*int.*retry/);
    if (retryMatches.length > 0) {
        c.pass('DirectFirst', 'DIR-03: Có retry logic trước fallback Outbox');
    } else {
        c.warning('DirectFirst', 'DIR-03', 'Không tìm thấy retry logic — cần retry 3 lần trước khi fallback Outbox', absPath);
    }

    // P4: Message Key = domainId
    const msgKeyMatches = searchContent(absPath, /MessageKey\s*=.*domainId|Key\s*=.*domainId|new\s+Message<.*Key.*domainId/);
    if (msgKeyMatches.length > 0) {
        c.pass('DirectFirst', 'DIR-04: Message Key = domainId (P4)');
    } else {
        c.warning('DirectFirst', 'DIR-04', 'Không xác nhận được Message Key = domainId — producer phải set Key = domainId để đảm bảo ordering per tenant', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 6. PRODUCER CONFIG
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 6. Cấu hình Producer ━━━${C.reset}`);

    const jsonConfig = readJsonConfig(absPath, 'appsettings.json');
    const devConfig = readJsonConfig(absPath, 'appsettings.Development.json');
    const allConfigs = [jsonConfig, devConfig].filter(Boolean);

    let producerConfigFound = false;
    for (const cfg of allConfigs) {
        const producer = cfg?.Kafka?.Producer;
        if (!producer) continue;
        producerConfigFound = true;

        // Acks
        if (producer.Acks === 'all') {
            c.pass('ProducerConfig', 'PROD-01: Acks=all');
        } else {
            c.violation('ProducerConfig', 'PROD-01', `Acks phải là 'all', hiện tại: '${producer.Acks}'`, 'appsettings.json');
        }

        // EnableIdempotence
        if (producer.EnableIdempotence === true || producer.EnableIdempotence === 'true') {
            c.pass('ProducerConfig', 'PROD-02: EnableIdempotence=true');
        } else {
            c.violation('ProducerConfig', 'PROD-02', 'EnableIdempotence phải là true', 'appsettings.json');
        }

        // CompressionType
        const comp = String(producer.CompressionType || '').toLowerCase();
        if (comp === 'lz4') {
            c.pass('ProducerConfig', 'PROD-03: CompressionType=lz4');
        } else if (comp === 'snappy') {
            c.violation('ProducerConfig', 'PROD-03', 'CompressionType=snappy (sai) → phải là lz4', 'appsettings.json');
        } else if (comp) {
            c.violation('ProducerConfig', 'PROD-03', `CompressionType phải là 'lz4', hiện tại: '${producer.CompressionType}'`, 'appsettings.json');
        }

        // MaxInFlight
        const mif = Number(producer.MaxInFlight);
        if (mif === 5) {
            c.pass('ProducerConfig', 'PROD-04: MaxInFlight=5');
        } else if (mif === 1) {
            c.violation('ProducerConfig', 'PROD-04', 'MaxInFlight=1 (sai) → phải là 5', 'appsettings.json');
        } else if (!isNaN(mif)) {
            c.violation('ProducerConfig', 'PROD-04', `MaxInFlight phải là 5, hiện tại: '${producer.MaxInFlight}'`, 'appsettings.json');
        }

        if (producer.LingerMs) {
            c.pass('ProducerConfig', `PROD-05: LingerMs=${producer.LingerMs}`);
        }
    }

    if (!producerConfigFound) {
        c.warning('ProducerConfig', 'PROD-00', 'Không tìm thấy Kafka.Producer config trong appsettings.json — kiểm tra thủ công', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 7. CONSUMER CONFIG
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 7. Cấu hình Consumer ━━━${C.reset}`);

    let consumerConfigFound = false;
    for (const cfg of allConfigs) {
        const consumer = cfg?.Kafka?.Consumer;
        if (!consumer) continue;
        consumerConfigFound = true;

        if (consumer.EnableAutoCommit === false || consumer.EnableAutoCommit === 'false') {
            c.pass('ConsumerConfig', 'CONS-01: EnableAutoCommit=false');
        } else {
            c.violation('ConsumerConfig', 'CONS-01', 'EnableAutoCommit phải là false (commit offset thủ công sau xử lý)', 'appsettings.json');
        }

        const reset = String(consumer.AutoOffsetReset || '').toLowerCase();
        if (reset === 'earliest') {
            c.pass('ConsumerConfig', 'CONS-02: AutoOffsetReset=Earliest');
        } else if (reset) {
            c.violation('ConsumerConfig', 'CONS-02', "AutoOffsetReset phải là 'Earliest'", 'appsettings.json');
        }

        if (/^jdx-group\.[a-z_]+\.[a-z_]+\.[a-z_]+$/.test(consumer.GroupId || '')) {
            c.pass('ConsumerConfig', `CONS-03: GroupId theo chuẩn → ${consumer.GroupId}`);
        } else if (consumer.GroupId) {
            c.violation('ConsumerConfig', 'CONS-03', `GroupId '${consumer.GroupId}' không theo chuẩn jdx-group.{consumer}.{producer}.{collection}`, 'appsettings.json');
        }

        if (consumer.MaxPollRecords) {
            c.pass('ConsumerConfig', `CONS-04: MaxPollRecords=${consumer.MaxPollRecords}`);
        }
    }

    if (!consumerConfigFound) {
        c.warning('ConsumerConfig', 'CONS-00', 'Không tìm thấy Kafka.Consumer config — nếu service chỉ là Producer thì không cần.', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 7b. CONSUMER RETRY + DLQ (C3/C4/C5/C6)
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 7b. Consumer Retry & DLQ ━━━${C.reset}`);

    const consumerRetryMatches = searchContent(absPath, /[Rr]etry|backoff|DLQ|dead.?letter|dlq/i);
    // Chỉ kiểm tra nếu có consumer config hoặc code consumer
    if (consumerConfigFound || consumerRetryMatches.length > 0) {
        // C3: Retry 3 lần với backoff
        let hasRetryWithBackoff = false;
        for (const m of consumerRetryMatches) {
            if (/[Rr]etry.*backoff|backoff.*[Rr]etry|Thread\.Sleep.*[Rr]etry|Task\.Delay.*[Rr]etry/.test(m.line)
                || (/[Rr]etry/.test(m.line) && (/\b3\b/.test(m.line) || /[Tt]hree/.test(m.line)))) {
                hasRetryWithBackoff = true;
                break;
            }
        }
        if (hasRetryWithBackoff) {
            c.pass('ConsumerRetry', 'CONS-R1: Consumer có retry 3 lần + backoff (C3)');
        } else {
            c.warning('ConsumerRetry', 'CONS-R1', 'Chưa xác nhận consumer retry 3 lần với backoff (1s → 5s → 25s) — C3', absPath);
        }

        // C4: DLQ + Telegram alert sau 3 lần fail
        const dlqSendMatches = searchContent(absPath, /DLQ|dead.?letter|SendToDlq|ProduceToDlq|dlq.*topic|SendTelegram|Telegram.*alert/);
        if (dlqSendMatches.length > 0) {
            c.pass('ConsumerRetry', 'CONS-R2: Có xử lý DLQ sau retry fail (C4)');
        } else {
            c.warning('ConsumerRetry', 'CONS-R2', 'Không tìm thấy DLQ send hoặc Telegram alert sau retry fail — C4', absPath);
        }

        // C5: Batch processing (100-500 message)
        const batchMatches = searchContent(absPath, /[Bb]atch|ConsumeBatch|ProcessBatch|BatchSize|MaxPollRecords/);
        if (batchMatches.length > 0) {
            c.pass('ConsumerRetry', 'CONS-R3: Có xử lý batch (C5)');
        } else {
            c.warning('ConsumerRetry', 'CONS-R3', 'Không tìm thấy batch processing — nên xử lý 100-500 message/lần (C5)', absPath);
        }

        // C6: Consumer chỉ cache read-only
        const cacheReadonlyMatches = searchContent(absPath, /[Cc]ache.*read.?only|[Rr]ead.?[Oo]nly.*[Cc]ache|[Rr]eadOnly.*[Cc]ollection|[Cc]ache.*[Cc]ollection/);
        if (cacheReadonlyMatches.length > 0) {
            c.pass('ConsumerRetry', 'CONS-R4: Consumer dùng cache read-only (C6)');
        } else {
            c.warning('ConsumerRetry', 'CONS-R4', 'Không xác nhận consumer chỉ lưu cache read-only — không được sửa dữ liệu của Owner (C6)', absPath);
        }
    }

    // ════════════════════════════════════════════════════════════════════
    // 8. OUTBOX RELAY WORKER
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 8. OutboxRelayWorker ━━━${C.reset}`);

    const relayMatches = searchContent(absPath, /class\s+OutboxRelayWorker/);
    if (relayMatches.length === 0) {
        c.warning('RelayWorker', 'RELAY-01', 'Không tìm thấy OutboxRelayWorker — bắt buộc cho Producer.', absPath);
    } else {
        const relayPath = relayMatches[0].path;
        const content = readFileSync(relayPath, 'utf-8');

        if (/FindOneAndUpdate/.test(content)) {
            c.pass('RelayWorker', 'RELAY-02: Dùng FindOneAndUpdate atomic lock');
        } else {
            c.violation('RelayWorker', 'RELAY-02', 'OutboxRelayWorker không dùng FindOneAndUpdate — cần atomic lock', relayPath);
        }

        if (/Processing|Pending.*Processing|Status.*Pending.*Processing/.test(content)) {
            c.pass('RelayWorker', 'RELAY-03: Filter có cả Pending + Processing (crash recovery)');
        } else {
            c.violation('RelayWorker', 'RELAY-03', 'Filter chỉ có Pending — thiếu Processing, sẽ không phục hồi được message của node crash', relayPath);
        }

        if (/PollMin|PollMax|BackoffMultiplier|_currentPollInterval|[Bb]ackoff/.test(content)) {
            c.pass('RelayWorker', 'RELAY-04: Có exponential backoff');
        } else {
            c.violation('RelayWorker', 'RELAY-04', 'Thiếu exponential backoff — cần PollMin=500ms, PollMax=60s, BackoffMultiplier=2.0', relayPath);
        }

        if (/Heartbeat|UpdateManyAsync.*LockExpiresAt/.test(content)) {
            c.pass('RelayWorker', 'RELAY-05: Có heartbeat gia hạn lock');
        } else {
            c.warning('RelayWorker', 'RELAY-05', 'Không tìm thấy heartbeat — lock có thể hết hạn khi đang xử lý lô lớn', relayPath);
        }

        if (/LockTtl.*30|LockTtl.*seconds.*30|TimeSpan\.FromSeconds\(30\)/.test(content)) {
            c.pass('RelayWorker', 'RELAY-06: Lock TTL = 30s');
        } else {
            c.warning('RelayWorker', 'RELAY-06', 'Không xác nhận được Lock TTL=30s', relayPath);
        }

        if (/LockExpiresAt.*[<l].*now|LockExpiresAt.*\$lt|LockExpiresAt.*\</.test(content)) {
            c.pass('RelayWorker', 'RELAY-07: Filter LockExpiresAt < now (lock hết hạn tự giải phóng)');
        } else {
            c.violation('RelayWorker', 'RELAY-07', 'Thiếu filter LockExpiresAt < now — lock hết hạn không được giải phóng', relayPath);
        }
    }

    // ════════════════════════════════════════════════════════════════════
    // 9. INDEX OUTBOX COLLECTION
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 9. Index Outbox Collection ━━━${C.reset}`);

    const indexMatches = searchContent(absPath, /CreateIndex|CreateIndexes|IndexKeys|outbox.*index|index.*outbox/);

    let hasStatusIndex = false;
    let hasLockedByIndex = false;

    for (const m of indexMatches) {
        if (/Status.*LockExpiresAt.*CreatedAt|Status.*1.*LockExpiresAt.*1.*CreatedAt.*1/.test(m.line)) {
            hasStatusIndex = true;
        }
        if (/Status.*LockedBy|Status.*1.*LockedBy.*1/.test(m.line)) {
            hasLockedByIndex = true;
        }
    }

    if (hasStatusIndex) {
        c.pass('Index', 'IDX-01: Index {Status, LockExpiresAt, CreatedAt}');
    } else {
        c.violation('Index', 'IDX-01', 'Thiếu index { Status:1, LockExpiresAt:1, CreatedAt:1 } cho Outbox collection', absPath);
    }

    if (hasLockedByIndex) {
        c.pass('Index', 'IDX-02: Index {Status, LockedBy}');
    } else {
        c.violation('Index', 'IDX-02', 'Thiếu index { Status:1, LockedBy:1 } cho heartbeat', absPath);
    }

    // TTL cleanup Outbox: SentCleanupAt
    const ttlOutboxMatches = searchContent(absPath, /SentCleanupAt/);
    if (ttlOutboxMatches.length > 0) {
        c.pass('Index', 'IDX-03: Có trường SentCleanupAt cho TTL Outbox cleanup');
    } else {
        c.warning('Index', 'IDX-03', 'Không tìm thấy trường SentCleanupAt — Outbox cần TTL index 3 ngày để tự xóa message đã gửi', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 9b. PATTERN B — CDC LEASE & LEADER ELECTION
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 9b. Pattern B: CDC Lease & Leader Election ━━━${C.reset}`);

    const cdcLeaseMatches = searchContent(absPath, /class\s+CdcLeaseDocument/);
    if (cdcLeaseMatches.length === 0) {
        c.warning('CdcLease', 'CDC-01', 'Không tìm thấy CdcLeaseDocument — nếu không dùng Pattern B thì không cần.', absPath);
    } else {
        const leasePath = cdcLeaseMatches[0].path;
        const leaseContent = readFileSync(leasePath, 'utf-8');

        const leaseFields = ['SourceCollection', 'LeaderNodeId', 'LeaseVersion', 'LeaseExpiresAt', 'LastRenewedAt', 'CleanupAt'];
        for (const field of leaseFields) {
            if (new RegExp(`\\b${field}\\b`).test(leaseContent)) {
                c.pass('CdcLease', `CDC-01: CdcLeaseDocument.${field} có mặt`);
            } else {
                c.violation('CdcLease', 'CDC-01', `CdcLeaseDocument thiếu field: ${field}`, leasePath);
            }
        }

        // Kiểm tra có TTL index trên CleanupAt
        if (/CleanupAt.*TTL|TTL.*CleanupAt|expireAfterSeconds.*CleanupAt|CleanupAt.*expire/.test(leaseContent)) {
            c.pass('CdcLease', 'CDC-02: Có TTL index trên CleanupAt (24h)');
        } else {
            c.warning('CdcLease', 'CDC-02', 'Không xác nhận TTL index trên CleanupAt (cần expireAfterSeconds: 0, 24h)', leasePath);
        }
    }

    // TryAcquireLeaseAsync / RenewLeaseAsync / ReleaseLeaseAsync
    const acquireMatches = searchContent(absPath, /TryAcquireLease[Aa]sync|RenewLease[Aa]sync|ReleaseLease[Aa]sync/);
    if (acquireMatches.length >= 3) {
        c.pass('CdcLease', 'CDC-03: Có TryAcquire + Renew + Release lease');
    } else if (acquireMatches.length > 0) {
        c.warning('CdcLease', 'CDC-03', `Thiếu method lease: cần TryAcquireLeaseAsync, RenewLeaseAsync, ReleaseLeaseAsync (mới tìm thấy ${acquireMatches.length})`, absPath);
    } else {
        // Not a violation if Pattern B not used
    }

    // ════════════════════════════════════════════════════════════════════
    // 9c. PATTERN B — RESUME TOKEN
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 9c. Pattern B: Resume Token ━━━${C.reset}`);

    const resumeMatches = searchContent(absPath, /class\s+ResumeTokenDocument/);
    if (resumeMatches.length === 0) {
        c.warning('ResumeToken', 'CDC-04', 'Không tìm thấy ResumeTokenDocument — nếu không dùng Pattern B thì không cần.', absPath);
    } else {
        const resumePath = resumeMatches[0].path;
        const resumeContent = readFileSync(resumePath, 'utf-8');

        const resumeFields = ['SourceCollection', 'ResumeToken', 'ClusterTime', 'PersistedAt'];
        for (const field of resumeFields) {
            if (new RegExp(`\\b${field}\\b`).test(resumeContent)) {
                c.pass('ResumeToken', `CDC-04: ResumeTokenDocument.${field} có mặt`);
            } else {
                c.violation('ResumeToken', 'CDC-04', `ResumeTokenDocument thiếu field: ${field}`, resumePath);
            }
        }
    }

    // ════════════════════════════════════════════════════════════════════
    // 9d. PATTERN B — CHANGE STREAM WATCHER
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 9d. Pattern B: ChangeStreamWatcher ━━━${C.reset}`);

    const watcherMatches = searchContent(absPath, /ChangeStreamWatcher|[Cc]hange.?[Ss]tream|[Ww]atch[Aa]sync.*[Cc]hange/);
    const hasCdc = cdcLeaseMatches.length > 0 || resumeMatches.length > 0;

    if (watcherMatches.length === 0 && hasCdc) {
        c.warning('ChangeStream', 'CDC-05', 'Có CDC documents nhưng không tìm thấy ChangeStreamWatcher / WatchAsync', absPath);
    } else if (watcherMatches.length > 0) {
        c.pass('ChangeStream', 'CDC-05: Có ChangeStreamWatcher hoặc WatchAsync');

        // Time-Delta Filter
        const timeDeltaMatches = searchContent(absPath, /clusterTime.*SignedDate|SignedDate.*clusterTime|TimeDelta|\|.*clusterTime.*-.*\|/);
        if (timeDeltaMatches.length > 0) {
            c.pass('ChangeStream', 'CDC-06: Có Time-Delta Filter (|clusterTime - businessTime| ≤ 10s)');
        } else {
            c.warning('ChangeStream', 'CDC-06', 'Không tìm thấy Time-Delta Filter — cần filter |clusterTime - businessTime| ≤ 10s tránh re-publish', absPath);
        }
    }

    // Feature Flag UseChangeStreamPublish
    const ffMatches = searchContent(absPath, /UseChangeStreamPublish/);
    if (ffMatches.length > 0) {
        c.pass('ChangeStream', 'CDC-07: Có Feature Flag UseChangeStreamPublish');
    } else if (hasCdc) {
        c.warning('ChangeStream', 'CDC-07', 'Không tìm thấy Feature Flag UseChangeStreamPublish — cần để instant rollback Pattern B', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 10. EVENT TYPE STANDARD
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 10. Event Type chuẩn ━━━${C.reset}`);

    const standardEvents = new Set(['created', 'updated', 'deleted', 'status_changed', 'issued', 'cancelled', 'replaced']);
    const skipValues = new Set(['messageId', 'eventType', 'timestamp', 'schemaVersion', 'domainId', 'source', 'traceId', 'payload',
        'InvoiceApi', 'KetoanApi', 'AdminApi', 'CrmApi', 'SsoApi', 'PartnerApi', 'TaiSanApi', 'BhxhApi',
        'Pending', 'Processing', 'Published', 'Failed',
        '_id', 'id', 'ref', 'key', 'val', 'msg', 'log', 'doc', 'row',
        'InvoiceStatus', 'ChungTuStatus', 'OutboxStatus', 'CdnFileStatus',
        'delete', 'insert', 'update', 'upsert', 'select', 'replace']);

    const eventTypeMatches = searchContent(absPath, /eventType|EventType/);
    const nonStandard = new Map();

    for (const m of eventTypeMatches) {
        // Chỉ bắt các chuỗi string literal gần EventType context
        const valRegex = /["']([a-z_]{3,})["']/g;
        let match;
        while ((match = valRegex.exec(m.line)) !== null) {
            const val = match[1];
            // Bỏ qua nếu là event chuẩn, skip list, hoặc không giống event type
            if (standardEvents.has(val) || skipValues.has(val)) continue;
            // Bỏ qua nếu chứa dấu gạch dưới nhưng không phải dạng status_changed
            if (val.includes('_') && !val.includes('_changed') && val.split('_').length > 2) continue;
            if (!nonStandard.has(val)) nonStandard.set(val, []);
            nonStandard.get(val).push({ value: val, file: m.path });
        }
    }

    for (const [val, occurrences] of nonStandard) {
        c.warning('EventType', 'EVT-01', `Event type không chuẩn: '${val}' (xuất hiện ${occurrences.length} lần). Chuẩn: ${[...standardEvents].join(', ')}`, occurrences[0].file);
    }
    if (nonStandard.size === 0) {
        c.pass('EventType', 'EVT-01: Chỉ dùng event type chuẩn');
    }

    // ════════════════════════════════════════════════════════════════════
    // 11. HEALTH CHECK
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 11. Health Check Kafka ━━━${C.reset}`);

    const healthMatches = searchContent(absPath, /AddKafka|KafkaHealthCheck|[Kk]afka.*[Hh]ealth|[Hh]ealth.*[Kk]afka/);
    if (healthMatches.length > 0) {
        c.pass('HealthCheck', 'HC-01: Có health check cho Kafka');
    } else {
        c.warning('HealthCheck', 'HC-01', 'Không tìm thấy health check Kafka — nên thêm AddKafka health check', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 12. IDEMPOTENCY
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 12. Idempotency Consumer ━━━${C.reset}`);

    const idempotencyMatches = searchContent(absPath, /StringSetAsync.*kafka:processed|kafka:processed.*StringSetAsync|[Ii]dempotency|IdempotencyKey/);
    if (idempotencyMatches.length > 0) {
        c.pass('Idempotency', 'IDEM-01: Có idempotency check với Redis SET NX');
    } else {
        c.warning('Idempotency', "IDEM-01", "Không tìm thấy idempotency check — Consumer cần kiểm tra Redis SET NX key 'kafka:processed:{messageId}'", absPath);
    }

    const ttlMatches = searchContent(absPath, /TimeSpan\.FromHours\(24\)|TTL.*24|24.*hour|TimeSpan\.FromDays\(1\)/);
    if (ttlMatches.length > 0) {
        c.pass('Idempotency', 'IDEM-02: Idempotency TTL = 24h');
    } else {
        c.warning('Idempotency', 'IDEM-02', 'Không xác nhận được TTL=24h cho idempotency key', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // 13. RECONCILIATION JOB
    // ════════════════════════════════════════════════════════════════════
    if (!args.json) console.log(`${C.yellow}━━━ 13. Reconciliation Job ━━━${C.reset}`);

    const reconMatches = searchContent(absPath, /ReconciliationJob|[Rr]econciliation|[Ff]ull.?[Ss]ync|ReconJob/);
    if (reconMatches.length > 0) {
        c.pass('Reconciliation', 'RECON-01: Có Reconciliation Job');
    } else {
        c.warning('Reconciliation', 'RECON-01', 'Không tìm thấy Reconciliation Job — Consumer nên có job full sync định kỳ', absPath);
    }

    // ════════════════════════════════════════════════════════════════════
    // OUTPUT
    // ════════════════════════════════════════════════════════════════════

    if (args.json) {
        const result = {
            service: serviceName,
            path: absPath,
            summary: {
                passes: c.passes.length,
                warnings: c.warnings.length,
                violations: c.violations.length,
            },
            violations: c.violations,
            warnings: c.warnings,
            passes: c.passes,
        };
        console.log(JSON.stringify(result, null, 2));
        exit(c.violations.length > 0 ? 1 : 0);
    }

    console.log('');
    console.log(`${C.cyan}══════════════════════════════════════════════════════════${C.reset}`);
    console.log(`${C.cyan}  KẾT QUẢ KIỂM TRA${C.reset}`);
    console.log(`${C.cyan}══════════════════════════════════════════════════════════${C.reset}`);
    console.log('');

    // Group by category
    const groupBy = (arr) => {
        const map = new Map();
        for (const item of arr) {
            if (!map.has(item.category)) map.set(item.category, []);
            map.get(item.category).push(item);
        }
        return map;
    };

    // Violations
    if (c.violations.length > 0) {
        console.log(`${C.red}❌ VI PHẠM (${c.violations.length}):${C.reset}`);
        console.log('');
        for (const [cat, items] of groupBy(c.violations)) {
            console.log(`${C.magenta}  [${cat}]${C.reset}`);
            for (const item of items) {
                console.log(`${C.red}    ❌ ${item.rule}: ${item.detail}${C.reset}`);
                console.log(`${C.gray}       → ${item.location}${C.reset}`);
            }
            console.log('');
        }
    }

    // Warnings
    if (c.warnings.length > 0) {
        console.log(`${C.yellow}⚠️  CẢNH BÁO (${c.warnings.length}):${C.reset}`);
        console.log('');
        for (const [cat, items] of groupBy(c.warnings)) {
            console.log(`${C.orange}  [${cat}]${C.reset}`);
            for (const item of items) {
                console.log(`${C.yellow}    ⚠️  ${item.rule}: ${item.detail}${C.reset}`);
                console.log(`${C.gray}       → ${item.location}${C.reset}`);
            }
            console.log('');
        }
    }

    // Passes
    if (c.passes.length > 0) {
        console.log(`${C.green}✅ ĐẠT (${c.passes.length}):${C.reset}`);
        console.log('');
        for (const [cat, items] of groupBy(c.passes)) {
            console.log(`${C.green}  [${cat}]: ${items.map(i => i.rule).join(', ')}${C.reset}`);
        }
        console.log('');
    }

    console.log(`${C.cyan}──────────────────────────────────────────────────────────${C.reset}`);
    console.log(`  TỔNG: ${C.red}${c.violations.length} vi phạm${C.reset}, ${C.yellow}${c.warnings.length} cảnh báo${C.reset}, ${C.green}${c.passes.length} đạt${C.reset}`);
    console.log(`${C.cyan}──────────────────────────────────────────────────────────${C.reset}`);

    if (c.violations.length > 0) {
        console.log('');
        console.log(`${C.red}Kết luận: ❌ KHÔNG ĐẠT — Cần sửa ${c.violations.length} vi phạm.${C.reset}`);
        exit(1);
    } else {
        console.log('');
        console.log(`${C.green}Kết luận: ✅ ĐẠT — Tuân thủ quy chuẩn Kafka.${C.reset}`);
        exit(0);
    }
}

main().catch(err => {
    console.error('FATAL:', err.message);
    exit(2);
});
