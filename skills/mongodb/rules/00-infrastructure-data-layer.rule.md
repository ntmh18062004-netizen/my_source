# Mongo Infrastructure — Data Layer

## Nguyên tắc kiến trúc

> **Mỗi project sở hữu Infrastructure riêng, độc lập hoàn toàn.** Không có thư viện dùng chung.
> `sasuco-core` chỉ là template tham khảo — không còn dependency runtime.

Mọi thao tác liên quan đến dữ liệu đều tập trung trong `{ProjectApi}/Infrastructure/MongoDb/`.
Không được tạo Document hay Repository ở tầng API project (`InvoiceApi`, `KetoanApi`, ...).

---

## Cấu trúc thư mục (trong từng project)

```
{ProjectApi}/Infrastructure/MongoDb/
├── Base/
│   ├── BaseDocument.cs              ← Document cơ sở (Id, DomainId, IsDeleted, CreatedDate, ...)
│   ├── BaseRepository.cs            ← Repository base (CRUD, filter DomainId tự động)
│   ├── IBaseRepository.cs           ← Interface base (nếu dùng interface pattern)
│   ├── CollectionNames.cs           ← Đăng ký tên collection (flat class hoặc nested)
│   ├── MongoDbContext.cs
│   └── MongoDbSettings.cs
├── Documents/                       ← Các Document class — 1 file / 1 collection
│   ├── Base/                        ← BaseDocument + các base class nghiệp vụ chung
│   ├── Sales/                       ← VD: Documents nhóm Bán hàng
│   ├── Purchase/                    ← VD: Documents nhóm Mua hàng
│   └── {NghiepVu}/                  ← Phân nhóm theo nghiệp vụ
├── Repositories/                    ← Các Repository class — 1 file / 1 collection
│   └── {NghiepVu}/                  ← Cấu trúc mirror với Documents/
├── Initialization/                  ← (Tuỳ chọn) Index initializer của project
│   └── {Domain}/
│       └── {Domain}IndexInitializer.cs
├── Seeders/                         ← (Tuỳ chọn) Dữ liệu hệ thống mặc định
│   └── {Domain}/
└── Extensions/                      ← Extension methods, DI registration helpers
```

> **Lưu ý:** Cấu trúc `Documents/` và `Repositories/` phân nhóm theo **nghiệp vụ** (Sales, Purchase, MasterData, Ledger...) thay vì theo tên domain khác — vì mỗi project chỉ phục vụ 1 domain duy nhất.

---

## 1. Document

**Template:** [`.github/templates/infrastructure/document.md`](../../../templates/infrastructure/document.md)

### Quy tắc nhanh
- Đặt tại: `Infrastructure/MongoDb/Documents/{NghiepVu}/`
- **Bắt buộc** kế thừa `BaseDocument` (từ `Base/BaseDocument.cs` của chính project đó)
- `BaseDocument` đã có sẵn: `Id`, `DomainId`, `IsDeleted`, `CreatedDate`, `CreatedBy`, `UpdatedDate`, `UpdatedBy` — **không khai báo lại**
- **Class name và Property name phải dùng tiếng Anh** — cấm tên phiên âm tiếng Việt
  - ✅ `SalesVoucherDocument`, `VoucherNumber`, `IssueDate`, `CustomerId`
  - ❌ `PhieuThuDocument`, `SoPhieu`, `NgayLap`, `MaKhachHang`
- `BsonElement` value: tiếng Anh, **camelCase** — VD: `"refNo"`, `"refDate"`, `"accountObjectId"`
  - ✅ `"refNo"`, `"goodsType"`, `"paymentMethod"` — ❌ `"so_phieu"`, `"ma_hang"`

### Quy tắc bắt buộc — DateTime & Enum trong Document

#### DateTime → `[BsonDateTimeOptions(Kind = DateTimeKind.Local)]`

**BẮT BUỘC** thêm attribute `[BsonDateTimeOptions(Kind = DateTimeKind.Local)]` cho MỌI property `DateTime` trong Document. Không có ngoại lệ.

```csharp
// ✅ ĐÚNG
[BsonElement("refDate")]
[BsonDateTimeOptions(Kind = DateTimeKind.Local)]
public DateTime RefDate { get; set; }

// ❌ SAI — thiếu BsonDateTimeOptions, MongoDB lưu UTC gây lệch múi giờ
[BsonElement("refDate")]
public DateTime RefDate { get; set; }
```

> **Lý do:** MongoDB driver mặc định serialize `DateTime` sang UTC BSON. Khi đọc ngược lại, C# deserialize thành `DateTimeKind.Utc`. Nếu code dùng `DateTime.Now` hoặc so sánh với local time → lệch 7 giờ (GMT+7). `[BsonDateTimeOptions(Kind = DateTimeKind.Local)]` đảm bảo driver tự convert UTC↔Local.

#### Enum → `[BsonRepresentation(BsonType.Int32)]`

**BẮT BUỘC** thêm attribute `[BsonRepresentation(BsonType.Int32)]` cho MỌI property kiểu `enum` trong Document. **Cấm lưu enum dạng string trong MongoDB.**

```csharp
// ✅ ĐÚNG — lưu số nguyên
[BsonElement("status")]
[BsonRepresentation(BsonType.Int32)]
public InvoiceStatus Status { get; set; }

// ❌ SAI — lưu string "Draft" thay vì 0, gây lỗi khi đổi tên enum member
[BsonElement("status")]
public InvoiceStatus Status { get; set; }
```

> **Lý do:** Mặc định MongoDB driver serialize enum thành string (tên member). Khi refactor đổi tên member (VD: `Draft` → `Nhap`), toàn bộ dữ liệu cũ thành rác. Lưu số nguyên (`0`, `1`, `2`) đảm bảo giá trị ổn định dù tên member thay đổi.

---

## 2. CollectionNames — Đăng ký tên collection

**File:** `Infrastructure/MongoDb/Base/CollectionNames.cs` (hoặc `{Domain}CollectionNames.cs`)

Có 2 pattern — chọn 1, giữ nhất quán trong project:

### Pattern A: Flat static class (dùng trong KetoanApi, TaiSanApi)

```csharp
public static class KetoanCollectionNames
{
    public const string SalesVoucher  = "accounting_sa_voucher";
    public const string Account       = "accounting_account";
    public const string BankAccount   = "accounting_bank_account";
    // ...
}
```

### Pattern B: Nested class theo nhóm (dùng trong InvoiceApi, AdminApi)

```csharp
public static class CollectionNames
{
    public static class Hoadon
    {
        public const string Invoice = "inv_invoices";
        public const string Template = "inv_templates";
    }
    public static class System
    {
        public const string Config = "inv_config";
    }
}
```

### Quy tắc đặt tên collection

- Format: `{prefix}_{english_name}` — chữ thường, **phần sau prefix là tiếng Anh**
- Prefix theo project: `inv_` / `accounting_` / `taisan_` / `sso_` / `admin_` / `bi_` / `kt_`
- ✅ `accounting_sa_voucher`, `taisan_fixed_assets` — ❌ `accounting_phieu_thu`, `taisan_tai_san`
- Tên có thể chứa nhiều dấu gạch dưới: `accounting_sa_voucher`, `accounting_bank_account`
- Kiểm tra trùng tên trước khi thêm hằng số mới

---

## 3. Repository

**Template:** [`.github/templates/infrastructure/repository.md`](../../../templates/infrastructure/repository.md)

### 2 pattern — chọn 1, giữ nhất quán trong project

#### Pattern A: Interface + Class (khuyến nghị — dùng trong KetoanApi)

```csharp
public interface ISalesVoucherRepository : IBaseRepository<SalesVoucherDocument>
{
    Task<SalesVoucherDocument?> GetByIdAsync(string id, string domainId);
    Task<List<SalesVoucherDocument>> GetPagedAsync(string domainId, int skip, int limit, ...);
    // ...
}

public class SalesVoucherRepository : BaseRepository<SalesVoucherDocument>, ISalesVoucherRepository
{
    public SalesVoucherRepository(IMongoDatabase database)
        : base(database, KetoanCollectionNames.SalesVoucher) { }

    public async Task<SalesVoucherDocument?> GetByIdAsync(string id, string domainId)
    {
        var filter = Builders<SalesVoucherDocument>.Filter.And(
            Builders<SalesVoucherDocument>.Filter.Eq(x => x.Id, id),
            Builders<SalesVoucherDocument>.Filter.Eq(x => x.DomainId, domainId),
            Builders<SalesVoucherDocument>.Filter.Ne(x => x.IsDeleted, true)
        );
        return await _collection.Find(filter).FirstOrDefaultAsync();
    }
}
```

#### Pattern B: Class-only (dùng trong InvoiceApi, AdminApi, TaiSanApi)

```csharp
public class InvoiceRepository : BaseRepository<InvoiceDocument>
{
    public InvoiceRepository(IMongoDatabase database)
        : base(database, CollectionNames.Hoadon.Invoice) { }
    // Các method custom nếu cần
}
```

### Quy tắc nhanh
- Đặt tại: `Infrastructure/MongoDb/Repositories/{NghiepVu}/`
- **Bắt buộc** kế thừa `BaseRepository<TDocument>` (từ `Base/BaseRepository.cs` của chính project)
- Constructor: nhận `IMongoDatabase` (hoặc `MongoDbContext`), truyền hằng số collection lên base
- Luôn filter `DomainId` + `IsDeleted = false` trong mọi query custom
- Chỉ thêm method khi `BaseRepository` chưa đáp ứng (`GetAllAsync`, `FindWithPagingAsync`, `SoftDeleteAsync`... đã có sẵn)
- Transaction: thêm `IClientSessionHandle? session = null` ở cuối tham số nếu cần

---

## 4. Index Initializer (tuỳ chọn)

> **Không bắt buộc.** Một số project (InvoiceApi, AdminApi, TaiSanApi) dùng IndexInitializer để tạo index khi startup.
> Một số project khác (KetoanApi) tạo index qua migration script hoặc không cần index phức tạp.

**Khi nào cần:** Collection cần compound index, unique index, hoặc TTL index mà không thể tạo thủ công.

### Pattern: `{Domain}IndexInitializer`

Mỗi project tự quản lý index của mình — không phụ thuộc project khác.

**Cách tạo:**

1. Tạo file: `Initialization/{Domain}/{Domain}IndexInitializer.cs`

```csharp
namespace {ProjectApi}.Infrastructure.MongoDb.Initialization.{Domain}
{
    /// <summary>Index initializer cho {Domain}Api — chạy 1 lần khi startup</summary>
    public partial class {Domain}IndexInitializer
    {
        private readonly MongoDbContext _context;
        private readonly ILogger<{Domain}IndexInitializer> _logger;
        private static volatile bool _initialized = false;

        public {Domain}IndexInitializer(MongoDbContext context, ILogger<{Domain}IndexInitializer> logger)
        {
            _context = context ?? throw new ArgumentNullException(nameof(context));
            _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        }

        public async Task InitializeAllAsync()
        {
            if (_initialized) return;
            try
            {
                _logger.LogInformation("🔧 [{Domain}] Starting index initialization...");
                await InitializeAllDomainIndexesAsync();
                _initialized = true;
                _logger.LogInformation("✅ [{Domain}] Index initialization completed.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "❌ [{Domain}] Failed to initialize indexes");
                throw;
            }
        }
    }
}
```

2. Đăng ký DI + gọi startup trong `Program.cs`:

```csharp
builder.Services.AddScoped<{Domain}IndexInitializer>();

// Sau app.MapControllers()
using (var scope = app.Services.CreateScope())
{
    var indexInit = scope.ServiceProvider.GetRequiredService<{Domain}IndexInitializer>();
    await indexInit.InitializeAllAsync();
}
```

### Quy tắc nhanh
- **`private static volatile bool _initialized`** — bắt buộc `volatile` để thread-safe
- Compound index: `DomainId` luôn đứng **đầu**
- Index phải idempotent — `CreateIndexIfNotExistsAsync` chạy nhiều lần không lỗi
- Mỗi project tự quản lý index của mình — không thêm index của project này vào project khác

---

## 5. Seeder (tuỳ chọn)

**Template:** [`.github/templates/infrastructure/seeder.md`](../../../templates/infrastructure/seeder.md)

### Khi nào cần Seeder
- Dữ liệu hệ thống mặc định (system seed): danh mục tài khoản kế toán, template email, ...
- **Không dùng** cho dữ liệu tenant — chỉ dùng cho `SystemDomainId`

### Quy tắc nhanh
- Đặt tại: `Infrastructure/MongoDb/Seeders/{Domain}/`
- Method chính: `SeedSystemAsync(CancellationToken = default)`
- **Bắt buộc** kiểm tra tồn tại trước khi insert (dùng `AnyAsync` hoặc `CountDocumentsAsync`)
- Không dùng `BackgroundService` — gọi trực tiếp từ `Program.cs` sau `app.Build()`

---

## 6. Checklist trước khi tạo

1. Xác định đúng project → Infrastructure nằm trong project đó, không phải project khác
2. Khai báo hằng số collection trong `CollectionNames.cs` (hoặc `{Domain}CollectionNames.cs`) — kiểm tra chưa có tên trùng
3. Document kế thừa `BaseDocument` — không khai báo lại field đã có
4. **Mọi property `DateTime`** đều có `[BsonDateTimeOptions(Kind = DateTimeKind.Local)]`
5. **Mọi property `enum`** đều có `[BsonRepresentation(BsonType.Int32)]`
6. Repository: kế thừa `BaseRepository<T>`, truyền hằng số collection vào constructor
7. Index (nếu cần): tạo `{Domain}IndexInitializer` + đăng ký DI trong `Program.cs`
8. Seeder (nếu cần): kiểm tra tồn tại trước insert, chỉ seed system data
9. **Hỏi xác nhận** trước khi tạo file mới nếu chưa chắc về cấu trúc

---

## 7. Lưu ý về Build sau khi sửa Infrastructure

> ⚠️ **`dotnet watch` KHÔNG tự apply thay đổi trong `Infrastructure`** vì đây là project dependency.

Mỗi khi thêm/sửa code trong `Infrastructure`:
1. Kill process API đang chạy (`dotnet watch`)
2. Rebuild thủ công API project
3. Restart `dotnet watch`

Nếu không restart, hot-reload sẽ dùng code cũ hoặc gây `BadImageFormatException`.
