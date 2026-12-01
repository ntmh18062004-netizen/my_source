# MongoDB Query Patterns — Sasuco

## Khi nào dùng
- Tạo mới Repository
- Thêm method query vào Repository đã có
- Viết aggregation pipeline
- Xử lý transaction

---

## 1. Kế thừa BaseRepository

Mọi Repository **bắt buộc** kế thừa `BaseRepository<TDocument>`:

```csharp
public class InvoiceRepository : BaseRepository<InvoiceDocument>
{
    public InvoiceRepository(IMongoDatabase database)
        : base(database, CollectionNames.Invoice.Invoices) { }
}
```

**Không được** khởi tạo `IMongoCollection<T>` trực tiếp trong constructor — dùng tên collection từ `CollectionNames`.

---

## 2. Tên Collection — CollectionNames

Mọi tên collection phải khai báo trong class `CollectionNames` (Infrastructure):

```csharp
// ✅ Đúng
CollectionNames.Invoice.Invoices      // "inv_invoices"
CollectionNames.Invoice.Customers     // "inv_customers"
CollectionNames.TaiSan.Assets         // "taisan_assets"
CollectionNames.TaiSan.SyncQueue      // "taisan_sync_queue"

// ❌ Sai — string literal trực tiếp
base(database, "inv_invoices")
```

Quy tắc đặt tên: `{prefix}_{collection}` — chữ thường, số nhiều, có prefix theo domain.

---

## 3. Các Method của BaseRepository — Dùng đúng chỗ

| Method | Dùng khi |
|--------|---------|
| `GetByIdAsync(id, domainId)` | Lấy 1 document theo Id |
| `GetAllAsync(domainId)` | Lấy tất cả (tránh dùng — chỉ cho danh mục nhỏ) |
| `FindAsync(expression, domainId)` | Lấy nhiều theo điều kiện đơn giản |
| `FindWithPagingAsync(filter, domainId, skip, limit, sortField, sortDesc)` | **Ưu tiên dùng cho danh sách paginate** |
| `FindAsync(FilterDefinition, skip, limit, SortDefinition)` | Query phức tạp, nhiều điều kiện |
| `CountAsync(expression, domainId)` | Đếm — dùng khi báo cáo hoặc check exists |
| `ExistsAsync(id, domainId)` | Kiểm tra tồn tại (nhanh hơn GetById) |
| `CreateAsync(document, createdBy)` | Tạo mới |
| `UpdateAsync(document, updatedBy)` | Cập nhật — replace toàn bộ document |
| `SoftDeleteAsync(id, domainId, deletedBy)` | **Ưu tiên** — set IsDeleted=true |
| `HardDeleteAsync(id, domainId)` | Xóa vĩnh viễn — chỉ dùng khi thực sự cần |
| `BulkWriteAsync(List<WriteModel<T>>)` | Import hàng loạt |

---

## 4. Filter DomainId — BẮT BUỘC

**Mọi query đều phải filter DomainId** để phân vùng dữ liệu theo khách hàng. Trừ các dữ liệu cấu hình toàn cục (system-level) không có DomainId.

```csharp
// ✅ Pattern chuẩn — xây dựng filter dần dần
var fb = Builders<InvoiceDocument>.Filter;
var filter = fb.And(
    fb.Eq(x => x.DomainId, domainId),
    fb.Eq(x => x.IsDeleted, false)
);

// Thêm điều kiện optional
if (!string.IsNullOrEmpty(status))
    filter = fb.And(filter, fb.Eq(x => x.Status, status));

if (fromDate.HasValue)
    filter = fb.And(filter, fb.Gte(x => x.InvoiceDate, fromDate.Value));
```

**Không được** bỏ qua DomainId dù với bất kỳ lý do nào trong Repository thông thường (chỉ ngoại lệ cho Admin system-level).

---

## 5. Pagination — Dùng Helper của BaseService

Không tự tính skip/limit — dùng helper từ `BaseService`:

```csharp
// Service layer
var (page, limit) = GetPaginationParams(request.Page, request.Limit);
var skip = CalculateSkip(page, limit);
var (items, total) = await _repository.GetPagedAsync(filter, domainId, skip, limit);
return SuccessPaginated(items, total, page, limit);
```

Repository trả về tuple `(List<T> items, long total)` cho các method paginate.

---

## 6. Sort

```csharp
// ✅ Descending theo CreatedDate (default cho hầu hết danh sách)
var sort = Builders<InvoiceDocument>.Sort.Descending(x => x.CreatedDate);

// ✅ Dynamic sort field (nếu client truyền lên)
SortDefinition<T> sort = sortDescending
    ? Builders<T>.Sort.Descending(sortField)
    : Builders<T>.Sort.Ascending(sortField);
```

---

## 7. Transaction — IClientSessionHandle

Khi cần atomic operation nhiều collection:

```csharp
// ✅ Nhận session từ bên ngoài — Repository không tự mở session
public async Task CreateWithItemsAsync(
    InvoiceDocument invoice,
    IClientSessionHandle? session = null)
{
    if (session != null)
        await _collection.InsertOneAsync(session, invoice);
    else
        await _collection.InsertOneAsync(invoice);
}
```

**Service** chịu trách nhiệm mở/commit/abort session:
```csharp
using var session = await _mongoClient.StartSessionAsync();
session.StartTransaction();
try
{
    await _invoiceRepository.CreateAsync(invoice, session);
    await _auditRepository.LogAsync(auditLog, session);
    await session.CommitTransactionAsync();
}
catch
{
    await session.AbortTransactionAsync();
    throw;
}
```

---

## 8. Aggregation Pipeline

Chỉ dùng khi query phức tạp mà `Find()` không đủ (join, group, lookup):

```csharp
// ✅ Dùng BsonDocument pipeline qua Collection property của BaseRepository
var pipeline = new[]
{
    new BsonDocument("$match", new BsonDocument("DomainId", domainId)),
    new BsonDocument("$group", new BsonDocument { ["_id"] = "$Status", ["count"] = new BsonDocument("$sum", 1) })
};

var result = await Collection.Aggregate<BsonDocument>(pipeline).ToListAsync();
```

Chỉ expose `Collection` property khi thực sự cần aggregation — không dùng để bypass filter DomainId.

---

## 9. Naming Convention cho method Repository

| Pattern | Ví dụ |
|---------|-------|
| `Get{Property}Async` | `GetByInvoiceNumberAsync`, `GetByTaxCodeAsync` |
| `Exists{Property}Async` | `ExistsByInvoiceNumberAsync`, `ExistsByEmailAsync` |
| `GetPaged{Entity}Async` | `GetPagedInvoicesAsync` |
| `GetAll{Entity}Async` | `GetAllActiveTemplatesAsync` |
| `Count{Condition}Async` | `CountByStatusAsync` |

---

## 10. TTL Index — Collection time-series / log

Dùng cho collection nhận dữ liệu liên tục theo thời gian (heartbeat, audit log, queue history...) để tự động xóa dữ liệu cũ:

```js
// Tạo TTL index — tự xóa document sau N ngày kể từ ngày createdDate
db.taisan_agent_heartbeats.createIndex(
  { "createdDate": 1 },
  { expireAfterSeconds: 7776000 }  // 90 ngày = 90 * 24 * 60 * 60
)
```

- Trường index phải là `DateTime` (BsonDateTimeOptions)
- **Chỉ dùng** cho collection không cần giữ dữ liệu vĩnh viễn (log, history ngắn hạn)
- **Không dùng** cho collection nghiệp vụ chính — dữ liệu phải được xóa mềm (SoftDelete)
- Khai báo trong `Repository` hoặc được thực thi khi khởi động qua `EnsureIndexes()`:

```csharp
// ✅ Trong EnsureIndexes của Repository
var ttlKey = Builders<AgentHeartbeatDocument>.IndexKeys.Ascending(x => x.CreatedDate);
var ttlOpts = new CreateIndexOptions { ExpireAfter = TimeSpan.FromDays(90), Name = "ttl_90d" };
await Collection.Indexes.CreateOneAsync(new CreateIndexModel<AgentHeartbeatDocument>(ttlKey, ttlOpts));
```

---

## 11. Không được làm trong Repository

- ❌ Không gọi Service khác
- ❌ Không throw exception — trả về null hoặc empty list
- ❌ Không chứa business logic (tính toán, validate nghiệp vụ)
- ❌ Không tự mở MongoDB session/transaction
- ❌ Không bypass DomainId filter (trừ System Admin explicit)
