# Rule 03 - ClickHouse DateTime & Timezone — Quy tắc bắt buộc

## Khi nào dùng file rule này

| Dấu hiệu | Nguyên nhân có thể |
|----------|-------------------|
| Query ClickHouse trả về 0 mặc dù dữ liệu có thật | Sai timezone trong `parseDateTimeBestEffort` |
| Chỉ query range rộng (24h+) mới có dữ liệu | Lệch đúng 7 tiếng, range rộng vô tình bao phủ |
| `InvalidCastException` khi đọc cột UInt64 | Dùng `reader.GetDouble()` thay vì `Convert.ToUInt64()` |
| Debug log timezone đúng nhưng query vẫn 0 | `parseDateTimeBestEffort` thiếu tham số timezone thứ 2 |
| DateTime `Kind=Local` mặc dù input có `Z` | ASP.NET trên Windows ICT auto-convert |

---

## 1. Kiến trúc lưu trữ DateTime trong ClickHouse Sasuco

```
FE (Browser UTC)
  ↓ gửi timestamp có Z (ISO 8601)
ASP.NET Controller
  ↓ Model Binding: DateTime.From / DateTime.To
  ↓ ⚠️ TRÊN WINDOWS ICT: Z → Kind=Local (đã +7 offset!)
Service Layer
  ↓ gọi Repository.QueryHistoryAsync(from, to, ...)
ClickHouse Repository
  ↓ Bước 1: NormalizeToUtc() — undo auto-convert của ASP.NET
  ↓ Bước 2: TimeZoneInfo.ConvertTimeFromUtc(utc, IctZone) → DateTime ICT
  ↓ Bước 3: .ToString("yyyy-MM-dd HH:mm:ss") → string
  ↓ Bước 4: parseDateTimeBestEffort('{str}', 'Asia/Ho_Chi_Minh') ← BẮT BUỘC CÓ TIMEZONE
ClickHouse Server
  ↓ Cột event_time: DateTime('Asia/Ho_Chi_Minh') — timezone-aware
  ↓ parseDateTimeBestEffort với timezone: hiểu đúng chuỗi ICT → timestamp ICT
Kết quả → trả về Service → Controller → FE
```

---

## 2. Root Cause #1: ASP.NET DateTime Kind trên Windows ICT

### Vấn đề

ASP.NET trên máy Windows chạy múi giờ ICT (+7). Khi FE gửi:
```
from=2026-06-12T05:35:01Z
```
Model Binding parse ra `DateTime` có **`Kind=Local`** (không phải `Kind=Utc`!), giá trị đã được +7 sẵn.

Nếu code check `if (dt.Kind == DateTimeKind.Utc)` → **không bao giờ khớp** trên Windows ICT.

### Fix: `NormalizeToUtc()`

```csharp
/// <summary>Múi giờ ICT — khai báo static readonly, dùng chung toàn class</summary>
private static readonly TimeZoneInfo IctZone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");

/// <summary>
/// Normalize DateTime về UTC bất kể Kind.
/// ASP.NET có thể parse Z timestamp thành Local (đã +offset) hoặc Unspecified.
/// Cần undo auto-convert trước khi ConvertTimeFromUtc sang ICT.
/// </summary>
private static DateTime NormalizeToUtc(DateTime dt) => dt.Kind switch
{
    DateTimeKind.Utc   => dt,                                    // Đã là UTC — giữ nguyên
    DateTimeKind.Local => dt.ToUniversalTime(),                  // ASP.NET đã convert Z→Local — undo
    _                  => DateTime.SpecifyKind(dt, DateTimeKind.Utc) // Unspecified — coi như UTC gốc
};
```

**Luồng đúng:**
```csharp
// Bước 1: Undo auto-convert của ASP.NET
var fromUtc = NormalizeToUtc(from);
var toUtc   = NormalizeToUtc(to);

// Bước 2: Convert UTC → ICT
var fromIct = TimeZoneInfo.ConvertTimeFromUtc(fromUtc, IctZone);
var toIct   = TimeZoneInfo.ConvertTimeFromUtc(toUtc,   IctZone);

// Bước 3: Format string KHÔNG timezone (sẽ gán timezone ở parseDateTimeBestEffort)
var fromStr = fromIct.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);
var toStr   = toIct.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);
```

---

## 3. Root Cause #2: `parseDateTimeBestEffort` thiếu timezone — BUG CHÍNH (3 tiếng debug)

### Vấn đề

ClickHouse server chạy trên **UTC**. Khi truyền chuỗi ICT không có timezone:
```sql
-- SAI: ClickHouse hiểu '2026-06-12 17:44:43' là UTC
WHERE event_time >= parseDateTimeBestEffort('2026-06-12 17:44:43')
```
→ ClickHouse hiểu đây là **17:44 UTC** = **00:44 ICT ngày hôm sau** → lệch +7 tiếng!

### Triệu chứng

| Query | Range FE (UTC) | Range ICT (đúng) | Range ClickHouse hiểu (sai) | Kết quả |
|-------|---------------|-------------------|---------------------------|---------|
| 1h | 10:44→11:44 | 17:44→18:44 ✅ có data | 00:44→01:44 hôm sau ❌ | 0 |
| 6h | 05:44→11:44 | 12:44→18:44 ✅ có data | 19:44→01:44 ❌ | 0 |
| 24h | (hôm trước)→11:44 | →18:44 | →01:44 hôm sau | **có** (range đủ rộng) |

### Fix: THÊM THAM SỐ TIMEZONE

```sql
-- ĐÚNG: ClickHouse biết chuỗi là giờ ICT → convert đúng
WHERE event_time >= parseDateTimeBestEffort('2026-06-12 17:44:43', 'Asia/Ho_Chi_Minh')
  AND event_time <= parseDateTimeBestEffort('2026-06-12 18:44:43', 'Asia/Ho_Chi_Minh')
```

### Code mẫu hoàn chỉnh

```csharp
// ✅ ĐÚNG — cả 2 tham số
var sql = $@"
    SELECT ... FROM `{Database}`.{TableName}
    WHERE event_time >= parseDateTimeBestEffort('{fromStr}', 'Asia/Ho_Chi_Minh')
      AND event_time <= parseDateTimeBestEffort('{toStr}', 'Asia/Ho_Chi_Minh')
    ORDER BY event_time DESC
    LIMIT {limit}";
```

```csharp
// ❌ SAI — thiếu timezone, ClickHouse mặc định hiểu là UTC
var sql = $@"
    SELECT ... FROM `{Database}`.{TableName}
    WHERE event_time >= parseDateTimeBestEffort('{fromStr}')
      AND event_time <= parseDateTimeBestEffort('{toStr}')
    LIMIT {limit}";
```

---

## 4. Root Cause #3: Octonica `InvalidCastException` UInt64 → Double

### Vấn đề

ClickHouse column `mem_total UInt64`, code gọi `reader.GetDouble(12)` → `InvalidCastException`.

### Fix

```csharp
// ❌ SAI
MemTotal = (ulong)reader.GetDouble(12),

// ✅ ĐÚNG — dùng Convert.ToUInt64 với GetValue()
MemTotal  = Convert.ToUInt64(reader.GetValue(12)),
MemUsed   = Convert.ToUInt64(reader.GetValue(13)),
SwapTotal = Convert.ToUInt64(reader.GetValue(15)),
SwapUsed  = Convert.ToUInt64(reader.GetValue(16)),
```

Áp dụng tương tự cho `UInt16`: `Convert.ToUInt16(reader.GetValue(11))`, `UInt64`: `Convert.ToUInt64(reader.GetValue(26))`.

---

## 5. Root Cause #4: Biến SQL không visible trong catch

### Vấn đề

```csharp
try
{
    if (...)
    {
        string sql = "...";  // ← CHỈ visible trong block if này
    }
    else
    {
        string sql = "...";  // ← CHỈ visible trong block else này
    }
    // sql không tồn tại ở đây
}
catch (Exception ex)
{
    _logger.LogError(ex, "SQL: {Sql}", sql);  // ← CS0103: sql không tồn tại
}
```

### Fix

```csharp
string sql = string.Empty; // ← Khai báo TRƯỚC try

try
{
    sql = string.Empty; // Reset trước mỗi lần dùng
    if (...)
    {
        sql = $@"...";   // ← Gán, không khai báo lại
    }
    else
    {
        sql = $@"...";   // ← Gán, không khai báo lại
    }
    // sql visible ở đây
}
catch (Exception ex)
{
    _logger.LogError(ex, "... SQL: {Sql} ...", sql);  // ✅ OK
}
```

---

## 6. Root Cause #5: JSON Deserialize sai cấu trúc / thiếu `PropertyNameCaseInsensitive`

### Vấn đề

Khi parse JSON từ ClickHouse (vd: cột `containers` lưu JSON array từ Docker), `System.Text.Json` mặc định **case-sensitive**. Nếu DTO class dùng PascalCase nhưng JSON có camelCase:

```json
// Docker JSON — camelCase
{"name":"clickhouse.1.abc","cpu":{"total":3.16},"memory":{"usage":1234,"limit":4096}}
```

```csharp
// ❌ SAI: case-sensitive mặc định → không map được → toàn null/default
class ContainerSnapshot
{
    public string Name { get; set; }        // ← map với "Name"? Không có!
    public double CpuPercent { get; set; }  // ← map với "CpuPercent"? Không có!
}

// ❌ SAI: cấu trúc DTO không khớp JSON lồng nhau
class ContainerSnapshot
{
    public double MemUsage { get; set; }  // ← "memory.usage" không map trực tiếp
}
```

### Triệu chứng

- Parse không báo lỗi (silent fail), DTO toàn `null`/`default`
- Query có rows nhưng `ParseContainerFromJson` luôn trả null
- `JsonSerializer` ánh xạ sai → `Name` luôn null → không match container name

### Fix

```csharp
// ✅ ĐÚNG: PropertyNameCaseInsensitive + cấu trúc lồng khớp JSON
public class ContainerSnapshot
{
    public string Name { get; set; }     // "name" → Name
    public string Status { get; set; }   // "status" → Status
    public ContainerCpu Cpu { get; set; }     // "cpu"  → Cpu (lồng)
    public ContainerMemory Memory { get; set; } // "memory" → Memory (lồng)
}

public class ContainerCpu
{
    public double Total { get; set; }  // "cpu.total" → Cpu.Total
}

public class ContainerMemory
{
    public ulong Usage { get; set; }   // "memory.usage" → Memory.Usage
    public ulong Limit { get; set; }   // "memory.limit" → Memory.Limit
}

// Khi deserialize:
var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
var parsed = JsonSerializer.Deserialize<List<ContainerSnapshot>>(json, options);

// Tính MemPercent từ usage/limit (không có sẵn trong Docker JSON)
var memPercent = memory.Limit > 0 ? (double)memory.Usage / memory.Limit * 100 : 0;
```

---

## 7. Checklist: Code Review ClickHouse Repository (DateTime/timezone)

Khi review code ClickHouse Repository mới, kiểm tra:

- [ ] Có `private static readonly TimeZoneInfo IctZone` không?
- [ ] Có `NormalizeToUtc()` hoặc logic tương đương không?
- [ ] Gọi `NormalizeToUtc()` trước `ConvertTimeFromUtc()` không?
- [ ] `parseDateTimeBestEffort` có tham số thứ 2 `'Asia/Ho_Chi_Minh'` không? ⭐
- [ ] Các cột UInt64/UInt16 dùng `Convert.ToUInt64(reader.GetValue(n))` không?
- [ ] Biến `sql` khai báo trước `try` để visible trong `catch` không?
- [ ] Có Debug log ghi `fromIct`/`toIct` không?
- [ ] JSON deserialize dùng `PropertyNameCaseInsensitive = true` không? ⭐
- [ ] DTO JSON có cấu trúc lồng khớp với JSON nguồn không?

> Có thể chạy `node .claude/skills/clickhouse/scripts/check-skill-clickhouse.mjs --dir <path>` để tự động phát hiện 2 mục ⭐ (engine local + `parseDateTimeBestEffort` thiếu timezone + UInt64 cast sai) trước khi tự đọc lại code.

---

## 8. Debug Log Mẫu

### Query history thông thường

```csharp
_logger.LogDebug("[ClickHouse] from={FromKind} to={ToKind} | fromIct={FromIct} toIct={ToIct}",
    $"{from:O} (Kind={from.Kind})", $"{to:O} (Kind={to.Kind})", fromStr, toStr);
```

Output mẫu:
```
[ClickHouse] from=2026-06-12T05:35:01.0000000+07:00 (Kind=Local) to=2026-06-12T11:35:01.0000000+07:00 (Kind=Local) | fromIct=2026-06-12 12:35:01 toIct=2026-06-12 18:35:01
```

→ Nếu `fromIct`/`toIct` đúng nhưng query vẫn 0 → **kiểm tra `parseDateTimeBestEffort` có timezone chưa!**

### Container history (có parse JSON)

```csharp
_logger.LogDebug("[ClickHouse] QueryContainerHistory => rows={Rows}, matches={Matches}, nullJson={NullJson} | lookingFor='{Name}'",
    rowCount, matchCount, nullJsonCount, containerName);
```

- `rows` = 0 → query SQL sai (timezone/parseDateTimeBestEffort)
- `rows > 0, matches = 0` → JSON parse fail (cấu trúc DTO hoặc PropertyNameCaseInsensitive)
- `rows > 0, matches > 0` → mọi thứ OK ✅

---

## 9. Tổng kết: 5 lỗi — 4 tiếng debug

| # | Root Cause | Triệu chứng | Fix | Thời gian |
|---|-----------|-------------|-----|-----------|
| 1 | `Kind==Utc` guard không khớp vì ASP.NET parse `Z`→`Local` | Timezone sai 1 chiều | `NormalizeToUtc()` với `dt.ToUniversalTime()` | 45 phút |
| 2 | `parseDateTimeBestEffort` thiếu `'Asia/Ho_Chi_Minh'` | Query range hẹp trả 0, range rộng OK | Thêm tham số thứ 2 | ⭐ 90 phút |
| 3 | `(ulong)reader.GetDouble()` → InvalidCastException | Exception nuốt, trả empty list | `Convert.ToUInt64(reader.GetValue())` | 20 phút |
| 4 | `string sql` khai báo trong `if` → CS0103 ở `catch` | Không build được | Khai báo trước `try` | 5 phút |
| 5 | JSON DTO sai cấu trúc + thiếu `PropertyNameCaseInsensitive` | Container history luôn empty | Nested DTO + `PropertyNameCaseInsensitive = true` | 60 phút |

> ⚠️ **Lỗi #2 là nguyên nhân chính** gây ra "query trả 0 dù có dữ liệu". Dấu hiệu: range rộng có data, range hẹp không có. Luôn kiểm tra `parseDateTimeBestEffort` đầu tiên!
