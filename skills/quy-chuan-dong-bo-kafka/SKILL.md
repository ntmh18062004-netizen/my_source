---
name: quy-chuan-dong-bo-kafka
description: "Quy chuẩn đồng bộ dữ liệu qua Kafka trên nền tảng Sasuco. Dùng khi: tạo topic mới, tạo consumer group, cấu hình producer/consumer, implement OutboxRelayWorker, thiết lập đồng bộ cross-service, kiểm tra tuân thủ quy chuẩn Kafka."
---

# Quy chuẩn đồng bộ dữ liệu qua Kafka

> Skill này rút gọn từ tài liệu [12-quy-chuan-dong-bo-kafka.md](../../Kien-truc-he-thong/12-quy-chuan-dong-bo-kafka.md). Tham khảo tài liệu gốc để có giải thích chi tiết và ví dụ đầy đủ.

---

## 1. Quy chuẩn đặt tên Topic

```
jdx-topic.{service}.{collection}
```

| Quy tắc | Đúng ✅ | Sai ❌ |
|----------|---------|--------|
| Prefix `jdx-topic.` cố định | `jdx-topic.invoice.inv_invoices` | `sasuco.invoice.created` |
| Tên service snake_case | `ketoan`, `invoice` | `KetoanApi`, `INVOICE` |
| Tên collection giữ nguyên prefix + snake_case | `inv_invoices` | `invoices` (bỏ prefix) |
| **KHÔNG** gắn action vào topic | `jdx-topic.invoice.inv_invoices` | `jdx-topic.invoice.inv_invoices.created` |
| DLQ suffix `{topic}.dlq` | `jdx-topic.invoice.inv_invoices.dlq` | — |

---

## 2. Quy chuẩn đặt tên Consumer Group

```
jdx-group.{consumer}.{producer}.{collection}
```

| Thành phần | Ý nghĩa | Ví dụ |
|-----------|---------|-------|
| `consumer` | Ai đang lắng nghe | `ketoan` |
| `producer` | Ai sở hữu collection | `invoice` |
| `collection` | Collection phát event | `inv_invoices` |

> Group **cố định, không đổi** sau deploy. Thay đổi Group = mất offset → replay toàn bộ.

---

## 3. Cấu trúc Message Envelope

```json
{
  "messageId": "msg_20260721_a1b2c3d4",
  "eventType": "created",
  "timestamp": "2026-07-21T10:30:00Z",
  "schemaVersion": "1.0",
  "domainId": "64a1b2c3d4e5f6a7b8c9d0e1",
  "source": "InvoiceApi",
  "traceId": "trace_20260721_xyz789",
  "payload": { }
}
```

| Field | Bắt buộc | Ghi chú |
|-------|---------|---------|
| `messageId` | ✅ | Unique, dùng cho idempotency |
| `eventType` | ✅ | `created`, `updated`, `deleted`, `status_changed`, `issued`, `cancelled`, `replaced` |
| `timestamp` | ✅ | ISO 8601 UTC |
| `schemaVersion` | ✅ | Phiên bản schema |
| `domainId` | ✅ | **Partition Key** |
| `source` | ✅ | Tên service phát event |
| `traceId` | Không | Correlation ID |
| `payload` | ✅ | Fat Event: chứa **toàn bộ** dữ liệu consumer cần |

> **Message Key = `domainId`** — đảm bảo ordering per tenant.

---

## 4. Kiến trúc Producer: 2 Pattern + Outbox Fallback

> Nền tảng Sasuco hỗ trợ **2 pattern Produce**. Chọn theo đặc thù nghiệp vụ. Cả 2 đều dùng chung **Outbox Fallback** khi Kafka lỗi.

### Tổng quan

| Tiêu chí | Pattern A: Direct Produce | Pattern B: Change Stream + Leader Election |
|----------|--------------------------|---------------------------------------------|
| **Cơ chế** | Hook publish trong business code | Subscribe MongoDB Change Stream |
| **Độ trễ** | ~5-10ms (real-time) | ~1-3s (near real-time) |
| **Phù hợp** | Entity tạo/cập nhật từ 1-2 API endpoint | Entity cập nhật từ nhiều luồng (API, Background, callback) |
| **Multi-node** | Không cần — mỗi node produce độc lập | **Leader Election** — chỉ 1 node subscribe |

### Pattern A — Direct Produce (chính) + Outbox Fallback

```
MongoDB COMMIT business data
    │
    ├──► Kafka.ProduceAsync() (retry 3 lần: 100ms → 200ms → 400ms)
    │       │
    │       ├── OK (~99.9%) → Trả response ngay
    │       └── FAIL sau 3 retry → Fallback Outbox
    │
    └──► INSERT OutboxKafkaMessage (transaction riêng)
            └──► OutboxRelayWorker (BackgroundService) đẩy sau
```

| # | Quy tắc Pattern A |
|---|-------------------|
| **P1** | Direct Produce **trước**, Outbox chỉ làm **fallback** |
| **P2** | Retry Kafka 3 lần với backoff trước khi fallback Outbox |

### Pattern B — Change Stream + Leader Election + Outbox Fallback

> **KHI NÀO DÙNG**: Entity được cập nhật từ nhiều luồng (API, BackgroundService, callback bên thứ 3...). Không thể kiểm soát tất cả điểm set trạng thái bằng hook thủ công.

```
BẤT KỲ luồng nào UPDATE collection → Status thay đổi
         │
         ▼
ChangeStreamWatcher (BackgroundService)
├── ① Leader Election (MongoDB atomic lease)
├── ② Subscribe Change Stream (ReadPreference=SecondaryPreferred)
├── ③ Filter Pipeline: operationType + field filter
├── ④ Time-Delta Filter: |clusterTime - businessTime| ≤ 10s
├── ⑤ Map Document → Kafka Message → ProduceAsync
│   ├── OK → advance resume token
│   └── FAIL → INSERT OutboxKafkaMessage
```

| # | Quy tắc Pattern B |
|---|-------------------|
| **P2** | Subscribe Change Stream thay vì hook thủ công |
| **P8** | Time-Delta Filter: `|clusterTime - SignedDate| ≤ 10s` — tránh re-publish khi update field khác |
| **P9** | Resume Token: persist sau mỗi event thành công. Crash → resume từ token |
| **P10** | Feature Flag: `UseChangeStreamPublish` — tắt/mở không cần deploy |
| **P11** | Read Secondary: subscribe từ `ReadPreference=SecondaryPreferred` |

### Quy tắc chung cho cả 2 Pattern

| # | Quy tắc |
|---|---------|
| **P3** | Outbox làm fallback — chỉ INSERT khi produce thất bại sau 3 retry |
| **P4** | Producer config: `acks=all`, `enable.idempotence=true`, `compression=lz4`, `MaxInFlight=5` |
| **P5** | Message Key = `domainId` |

---

## 5. OutboxKafkaMessage Document

```csharp
// Collection: {prefix}_outbox_kafka_message (VD: inv_outbox_kafka_message)
public class OutboxKafkaMessageDocument : BaseDocument
{
    public string Topic { get; set; }            // Tên topic đích
    public string MessageKey { get; set; }       // domainId
    public string MessageValue { get; set; }     // JSON envelope
    public OutboxStatus Status { get; set; }     // Pending=0, Processing=1, Published=2, Failed=3
    public int RetryCount { get; set; }
    public string LastError { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    
    // Distributed lock fields
    public string LockedBy { get; set; }         // InstanceId của node đang xử lý
    public DateTime? LockedAt { get; set; }
    public DateTime? LockExpiresAt { get; set; }  // Lock TTL = 30s
}
```

### Index bắt buộc

```javascript
// Index 1: Tìm Pending/Processing message, sắp xếp theo thời gian
{ Status: 1, LockExpiresAt: 1, CreatedAt: 1 }

// Index 2: Heartbeat — gia hạn lock cho message đang xử lý
{ Status: 1, LockedBy: 1 }
```

---

## 6. OutboxRelayWorker — Multi-node + Backoff (Pattern A)

### Cơ chế lock: MongoDB FindOneAndUpdate

Mỗi message được lock **độc lập** bằng atomic operation. 3 node cùng chạy relay, cùng quét — `FindOneAndUpdate` đảm bảo chỉ 1 node thắng mỗi message.

```csharp
// Filter lock: Pending HOẶC Processing nhưng lock hết hạn (node cũ crash)
var filter = Status IN [Pending, Processing]
             AND LockExpiresAt IN [null, < now];

// Atomic lock
var locked = await collection.FindOneAndUpdateAsync(filter, update);
// → null = thua, document = thắng
```

### Exponential Backoff

| Trạng thái | Poll Interval |
|-----------|---------------|
| **Kafka khỏe** | 500ms |
| **Kafka lỗi** | 500ms → 1s → 2s → 4s → ... → **max 60s** (×2 mỗi lần fail) |
| **Kafka hồi phục** | Reset ngay về 500ms (chỉ cần 1 lần produce thành công) |

### Lock TTL & Crash Recovery

- Lock TTL = `30s`
- Heartbeat gia hạn lock mỗi `10s` cho message đang xử lý
- Node crash → lock tự hết hạn → node khác tiếp quản
- `enable.idempotence=true` + consumer Redis SET NX → chống duplicate khi retry

---

## 6b. ChangeStreamWatcher — Multi-node + Leader Election (Pattern B)

> **Vấn đề:** 3 node cùng subscribe Change Stream → mỗi event publish 3 lần. Cần đảm bảo **chỉ 1 node** subscribe.
>
> **Giải pháp:** MongoDB Atomic Lease — `FindOneAndUpdate` giành quyền leader.

### Cơ chế Leader Election

```
3 node cùng chạy ChangeStreamWatcher:

Node 1: TryAcquireLease("collection", "node1") → THẮNG → subscribe Change Stream
Node 2: TryAcquireLease("collection", "node2") → THUA → poll retry 3s
Node 3: TryAcquireLease("collection", "node3") → THUA → poll retry 3s
```

### CdcLeaseDocument

```csharp
// Collection: {prefix}_cdc_lease
public class CdcLeaseDocument : BaseDocument
{
    public string SourceCollection { get; set; }   // Tên collection Change Stream
    public string LeaderNodeId { get; set; }       // NodeId đang giữ lease
    public long LeaseVersion { get; set; }         // Fencing token — tăng dần
    public DateTime LeaseExpiresAt { get; set; }   // Thời điểm lease hết hạn
    public DateTime LastRenewedAt { get; set; }    // Lần cuối renew
    public DateTime? CleanupAt { get; set; }       // TTL cleanup (24h)
}
```

### ResumeTokenDocument

```csharp
// Collection: {prefix}_cdc_resume_token
public class ResumeTokenDocument : BaseDocument
{
    public string SourceCollection { get; set; }       // Tên collection Change Stream
    public BsonDocument ResumeToken { get; set; }      // MongoDB resume token
    public BsonTimestamp ClusterTime { get; set; }     // Fallback khi token hết hạn
    public DateTime PersistedAt { get; set; }
}
```

### Cấu hình khuyến nghị

| Tham số | Giá trị | Ghi chú |
|--------|---------|---------|
| Lease Duration | 15s | Node leader renew mỗi 5s |
| Renew Interval | 5s | `PeriodicTimer(5s)` → RenewLeaseAsync |
| Leader Poll Interval | 3s | Node không giữ lease poll mỗi 3s |
| Lease TTL Cleanup | 24h | TTL index trên `CleanupAt` |
| Resume Token Persist | Sau mỗi event thành công | Upsert |
| Time-Delta Threshold | 10s | `|clusterTime - businessTime| ≤ 10s` |

### Index bắt buộc cho CDC

```javascript
// CdcLease: TTL cleanup
{ CleanupAt: 1 }  // expireAfterSeconds: 0

// CdcLease: tìm lease theo collection
{ SourceCollection: 1, DomainId: 1 }  // unique
```

---

## 7. Nguyên tắc Consumer

| # | Quy tắc |
|---|---------|
| **C1** | Idempotency bắt buộc: Redis `SET NX` key `kafka:processed:{messageId}`, TTL 24h |
| **C2** | Commit offset **sau** khi xử lý thành công (`enable.auto.commit=false`) |
| **C3** | Retry 3 lần với backoff: 1s → 5s → 25s |
| **C4** | Sau 3 lần thất bại → DLQ (`{topic}.dlq`) + Telegram alert |
| **C5** | Xử lý batch (100-500 message) thay vì từng message |
| **C6** | Consumer chỉ lưu **cache read-only**, không sửa dữ liệu của Owner |

---

## 8. Cấu hình Kafka Client tối thiểu

### Producer

```json
{
  "Acks": "all",
  "EnableIdempotence": true,
  "MaxInFlight": 5,
  "CompressionType": "lz4",
  "LingerMs": 5,
  "BatchSize": 16384
}
```

### Consumer

```json
{
  "GroupId": "jdx-group.{consumer}.{producer}.{collection}",
  "AutoOffsetReset": "Earliest",
  "EnableAutoCommit": false,
  "MaxPollRecords": 100,
  "SessionTimeoutMs": 30000,
  "HeartbeatIntervalMs": 10000
}
```

---

## 9. Partition & Retention

| Lưu lượng | Partitions | Ví dụ |
|-----------|------------|-------|
| > 10,000 msg/h | 12 | `jdx-topic.invoice.inv_invoices` |
| 1,000-10,000 msg/h | 6 | `jdx-topic.crm.crm_customers` |
| 100-1,000 msg/h | 3 | `jdx-topic.ketoan.ketoan_chungtu` |
| < 100 msg/h | 1 | `jdx-topic.admin.admin_configs` |

| Loại | Retention |
|------|-----------|
| Topic nghiệp vụ | 7 ngày |
| Topic cấu hình | 30 ngày + `compact` |
| DLQ | 30 ngày |

---

## 11. Quy hoạch vị trí đặt file trong project

> **Nguyên tắc:** Kafka là hạ tầng — Producer/Consumer base class đặt trong `Infrastructure/Kafka/` để dùng chung, copy được sang service khác.

### Producer (Service sở hữu dữ liệu — nơi publish event)

| Thư mục | Nội dung | Pattern |
|---------|----------|---------|
| `Infrastructure/Kafka/Base/IKafkaProducer.cs` | Interface `ProduceAsync(topic, key, value)` | A, B |
| `Infrastructure/Kafka/Base/KafkaProducerBase.cs` | Abstract class: retry 3 lần, health check, dispose | A, B |
| `Infrastructure/Kafka/Models/KafkaProducerConfig.cs` | Config POCO | A, B |
| `Infrastructure/Kafka/KafkaProducerService.cs` | Concrete implementation (Confluent.Kafka) | A, B |
| `Infrastructure/MongoDb/Documents/Outbox/OutboxKafkaMessageDocument.cs` | Document MongoDB Outbox | A, B |
| `Infrastructure/MongoDb/Repositories/Outbox/OutboxKafkaMessageRepository.cs` | Repository MongoDB Outbox | A, B |
| `Background/OutboxKafka/OutboxKafkaRelayBackground.cs` | Background Service Outbox relay | A, B |
| `DTOs/Kafka/{Entity}KafkaMessage.cs` | DTO payload (đã lọc) | A, B |
| **Pattern B — thêm các file sau:** | | |
| `Infrastructure/MongoDb/Documents/Cdc/CdcLeaseDocument.cs` | Document atomic lease | B |
| `Infrastructure/MongoDb/Documents/Cdc/ResumeTokenDocument.cs` | Document lưu resume token | B |
| `Infrastructure/MongoDb/Repositories/Cdc/CdcLeaseRepository.cs` | TryAcquire/Renew/Release lease | B |
| `Infrastructure/MongoDb/Repositories/Cdc/ResumeTokenRepository.cs` | Save/Get resume token | B |
| `Infrastructure/MongoDb/Initialization/{Service}/MongoDbIndexInitializer.Cdc.cs` | TTL index CleanupAt + index Outbox | B |

### Consumer (Service lắng nghe — nơi subscribe event)

| Thư mục | Nội dung | Ghi chú |
|---------|----------|---------|
| `Infrastructure/Kafka/Base/IKafkaConsumer.cs` | Interface consumer | Dùng chung |
| `Infrastructure/Kafka/Base/KafkaConsumerBase.cs` | Abstract class: batch consume, retry, DLQ, idempotency | Kế thừa, không viết lại |
| `Background/KafkaConsumer/{Topic}ConsumerBackground.cs` | Background Service | Kế thừa `ManagedBackgroundService` |

> **Quy tắc copy:** `Infrastructure/Kafka/` được copy nguyên từ service đã triển khai đầu tiên (InvoiceApi) sang các service khác (Accounting, CRM, BHXH) khi cần. Không tự viết lại retry/config/health check.

---

## 12. Checklist triển khai

> Áp dụng **Pattern A** (Direct Produce) cho entity có 1-2 điểm set trạng thái, **Pattern B** (Change Stream) cho entity cập nhật từ nhiều luồng.

### Chung cho cả 2 Pattern
- [ ] Topic đúng chuẩn `jdx-topic.{service}.{collection}`
- [ ] Collection Outbox `{prefix}_outbox_kafka_message`
- [ ] Index `{ Status:1, LockExpiresAt:1, CreatedAt:1 }` + `{ Status:1, LockedBy:1 }`
- [ ] TTL index `SentCleanupAt` (3 ngày) cho cleanup Outbox
- [ ] Producer config: `acks=all`, `enable.idempotence=true`, `compression=lz4`, `MaxInFlight=5`
- [ ] OutboxRelayWorker với exponential backoff + heartbeat
- [ ] **Producer infrastructure**: `Infrastructure/Kafka/` đủ 4 file

### Pattern A — thêm
- [ ] Direct-first: MongoDB COMMIT → ProduceAsync (retry 3) → fallback Outbox

### Pattern B — thêm
- [ ] `CdcLeaseDocument` + TTL index `CleanupAt` (24h) + `TryAcquireLeaseAsync/RenewLeaseAsync/ReleaseLeaseAsync`
- [ ] `ResumeTokenDocument` + `SaveResumeTokenAsync/GetLastResumeTokenAsync`
- [ ] ChangeStreamWatcher: Leader Election → WatchAsync → Time-Delta Filter → Produce → Outbox fallback
- [ ] Feature Flag `UseChangeStreamPublish` để instant rollback
- [ ] Cấu hình Lease Duration (15s), Renew Interval (5s), Leader Poll Interval (3s)

### Consumer
- [ ] Group ID đúng chuẩn `jdx-group.{consumer}.{producer}.{collection}`
- [ ] Idempotency: Redis SET NX, TTL 24h
- [ ] Retry 3 lần → DLQ + Telegram alert
- [ ] `enable.auto.commit=false`, `auto.offset.reset=earliest`
- [ ] Xử lý tất cả event type từ topic
- [ ] Reconciliation Job định kỳ (full sync từ Owner API)
- [ ] **Consumer infrastructure**: `Infrastructure/Kafka/Base/IKafkaConsumer.cs` + `KafkaConsumerBase.cs`
- [ ] Health check Kafka consumer

### Vận hành
- [ ] Prometheus metrics: consumer lag, error rate, DLQ count
- [ ] Grafana dashboard + alert rules
- [ ] Đăng ký vào Topic Catalog

---

## 13. Kiểm tra tuân thủ

Chạy script kiểm tra tự động:

```bash
# Từ thư mục gốc workspace:
node .claude/skills/quy-chuan-dong-bo-kafka/scripts/validate-kafka-implementation.mjs \
    --servicePath sasuco-invoice --serviceName invoice

# Xuất JSON:
node ... --servicePath sasuco-invoice --serviceName invoice --json
```

Script sẽ kiểm tra toàn bộ các quy chuẩn trên và báo cáo vi phạm.

---

> **Tài liệu gốc:** [12-quy-chuan-dong-bo-kafka.md](../../Kien-truc-he-thong/12-quy-chuan-dong-bo-kafka.md)
