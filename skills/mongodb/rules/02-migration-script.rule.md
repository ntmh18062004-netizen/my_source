# MongoDB Migration Script Standards

## Nguyên tắc cốt lõi

Script migrate MongoDB **phải** tương thích với parser ANTLR của `mongosh` (và `mongo` legacy shell). Parser này **rất nhạy cảm** với cú pháp, không giống Node.js/V8 đầy đủ.

## 1. Encoding — ASCII ONLY

```
TẤT CẢ byte trong file PHẢI ≤ 127 (ASCII 7-bit).
TUYỆT ĐỐI KHÔNG: tiếng Việt có dấu, box-drawing (═─│┌), mũi tên (→⇒), em-dash (—), dấu ngoặc kép Unicode.
```

| ❌ Cấm | ✅ Dùng thay |
|--------|------------|
| `// ═══════ Mục đích ═══════` | `// === Purpose ===` |
| `─` `→` `⇒` | `--` `->` `=>` |
| Tiếng Việt có dấu (CẢNH BÁO, Đang xử lý...) | English (WARN, Processing...) |
| File có BOM (EF BB BF) | UTF-8 without BOM |

**Kiểm tra**: Dùng lệnh PowerShell để xác minh 0 byte non-ASCII trước khi giao script:
```powershell
$bytes = [System.IO.File]::ReadAllBytes("script.js")
($bytes | Where-Object { $_ -gt 127 }).Count  # phải = 0
```

## 2. Chỉ dùng cú pháp JavaScript cổ (ES5)

| ❌ Cấm | ✅ Dùng |
|--------|--------|
| `let`, `const` | `var` |
| Arrow function `(x) => ...` | `function(x) { ... }` |
| `Array.isArray()` | `arr instanceof Array` |
| `.map()`, `.some()`, `.filter()` | `for (var i = 0; ...)` |
| Template literal `` `...` `` | `"..."` + `'...'` |
| `Object.keys()`, `Object.values()` | Duyệt thủ công nếu cần |
| Destructuring `var {a,b} = obj` | `var a = obj.a; var b = obj.b;` |

## 3. Cấu trúc dữ liệu phẳng tuyệt đối

Mongosh ANTLR parser **thất bại** với object/array lồng sâu ≥ 3 cấp.

```javascript
// ❌ LỖI PARSER — object 3 cấp + function trả về function
var Mapping = {
    ApprovalStatus: {
        "PENDING": 0,
        "APPROVED": 1
    }
};
var collections = [
    {
        name: "taisan_x",
        fields: [
            { bsonName: "status", converter: convertField("ApprovalStatus", "status") }
        ]
    }
];

// ✅ ĐÚNG — map phẳng, gọi trực tiếp từng lần
var MAP_ApprovalStatus = { "PENDING": 0, "APPROVED": 1 };
migrateField("taisan_x", "status", MAP_ApprovalStatus);
```

**Quy tắc**:
- Mỗi enum type → 1 biến `var MAP_TenEnum = {...}` riêng
- KHÔNG gom các map vào 1 object lớn `var Mapping = {...}`
- KHÔNG tạo array `collections` để loop — gọi `migrateField()` trực tiếp
- KHÔNG tạo function trả về function để gán vào object field

## 4. Số nguyên — LUÔN dùng NumberInt()

JavaScript mặc định tạo số kiểu `double` (64-bit float). MongoDB driver C# đọc `double` sẽ không map đúng vào `enum` (vốn là `Int32`).

```javascript
// ❌ LƯU THÀNH 0.0 (double) — C# không deserialize được
return 0;

// ✅ LƯU THÀNH NumberInt(0) — C# map đúng enum
return NumberInt(0);
```

**Pattern hàm convert chuẩn**:

```javascript
function cv(mapObj, doc, fieldName) {
    var val = doc[fieldName];
    if (val === undefined || val === null) { return null; }

    // Đã là NumberInt/NumberLong → bỏ qua (idempotent)
    if (val instanceof NumberInt || val instanceof NumberLong) { return null; }

    // Là double (0.0) từ lần migrate lỗi trước → sửa lại thành NumberInt
    if (typeof val === 'number') {
        if (val % 1 === 0) { return NumberInt(val); }
        return null;
    }

    // Là string → chuyển đổi lần đầu
    if (typeof val === 'string') {
        var intVal = mapObj[val];
        if (intVal === undefined) {
            print("  [WARN] Unknown: " + fieldName + "='" + val + "'");
            return null;
        }
        return NumberInt(intVal);
    }
    return null;
}
```

## 5. Idempotent — chạy lại an toàn

Script phải an toàn khi chạy nhiều lần:

1. **Kiểm tra `instanceof NumberInt` / `NumberLong`** → bỏ qua nếu đã convert
2. **Xử lý double** (`0.0`) từ lần chạy lỗi trước → sửa thành `NumberInt`
3. **Không throw exception** → chỉ `print()` warning, tiếp tục
4. **Giá trị lạ không có trong mapping** → `print` warning, giữ nguyên

## 6. Cấu trúc script chuẩn

```javascript
// Mô tả script (comment tiếng Anh, ASCII only)
// Usage: mongosh DatabaseName script.js

print("=== START ===");
print("Time: " + new Date().toISOString());

// ---- PHẦN 1: Khai báo mapping (phẳng) ----
var MAP_EnumA = { "VALUE_1": 0, "VALUE_2": 1 };
var MAP_EnumB = { "X": 0, "Y": 1 };
// ... tất cả các map khác

// ---- PHẦN 2: Hàm helper (function declaration, không arrow) ----
function cv(mapObj, doc, fieldName) { ... }
function cvArray(doc) { ... }  // nếu có array field

// ---- PHẦN 3: Hàm migrate (gọi trực tiếp từng field) ----
function migrateField(colName, fieldName, mapObj) {
    var col = db.getCollection(colName);
    var total = col.countDocuments({});
    if (total === 0) { return; }
    var updated = 0;
    col.find({}).forEach(function(doc) {
        var newVal = cv(mapObj, doc, fieldName);
        if (newVal !== null) {
            var setObj = {};
            setObj[fieldName] = newVal;
            col.updateOne({ _id: doc._id }, { $set: setObj });
            updated = updated + 1;
        }
    });
    print(colName + "." + fieldName + " --> updated " + updated + " / " + total);
}

// ---- PHẦN 4: Execute — gọi TRỰC TIẾP, không loop ----
var startTime = new Date();
migrateField("coll_a", "field1", MAP_EnumA);
migrateField("coll_a", "field2", MAP_EnumB);
// ...
var elapsed = (new Date() - startTime) / 1000;
print("=== DONE (" + elapsed.toFixed(2) + "s) ===");

// ---- PHẦN 5: Verify (tùy chọn) ----
function verifyField(colName, fieldName) {
    var query = {};
    query[fieldName] = { $type: "string" };
    var remaining = db.getCollection(colName).countDocuments(query);
    if (remaining > 0) {
        print("  [WARN] " + colName + "." + fieldName + " -- " + remaining + " docs still string");
    }
}
verifyField("coll_a", "field1");
// ...
```

## 7. Check-list trước khi giao script

- [ ] File **0 byte non-ASCII**. Đã kiểm tra bằng PowerShell.
- [ ] Không BOM.
- [ ] Chỉ dùng `var`, không `let`/`const`.
- [ ] Chỉ dùng `function`, không arrow function.
- [ ] Map dữ liệu phẳng (`var MAP_X = ...`), không object lồng.
- [ ] Gọi migrate **trực tiếp**, không loop qua array `collections`.
- [ ] Mọi giá trị số nguyên được bọc `NumberInt()`.
- [ ] Hàm `cv()` idempotent: bỏ qua `NumberInt`/`NumberLong`, sửa `double`→`NumberInt`.
- [ ] Có `print` thông báo tiến trình cho từng field.
- [ ] Script chạy bằng `mongosh DBName script.js`.
