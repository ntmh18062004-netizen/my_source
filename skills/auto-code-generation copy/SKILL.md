---
name: auto-code-generation
description: "Tích hợp sinh mã tự động (AutoCodeConfig) vào entity nghiệp vụ. Dùng khi: tạo mã nhân viên tự động, sinh mã khách hàng, mã hàng hóa tự động, tích hợp GenerateNextCodeAsync, preview mã tiếp theo cho FE, gắn auto code vào service."
---

# Auto Code Generation — Sinh mã tự động cho danh mục

## Khi nào dùng
- Một entity cần có trường `Code` được sinh tự động thay vì FE nhập tay
- FE muốn hiển thị preview "Mã tiếp theo sẽ là NV005" khi mở form tạo mới
- BE cần sinh mã atomic (không trùng dù có concurrent request) khi lưu entity

---

## ⚠️ Kiến trúc bắt buộc — Luồng hybrid (FE optional + BE auto-gen)

> ⛔ **`BaseIndexApi` đã bị loại bỏ.** Mỗi Domain Service tự sở hữu logic sinh mã và endpoint preview của riêng mình. FE gọi thẳng endpoint preview của Domain Service để lấy mã gợi ý, sau đó **có thể truyền hoặc không truyền** mã đó vào request nghiệp vụ. BE nghiệp vụ xử lý cả hai trường hợp.

### Luồng chuẩn

```
FE                       Domain Service (VD: KetoanHKDApi)
 │                                │
 ├── Mở form tạo mới              │
 ├──→ GET /api/{domain}/v1/auto-code/preview?type=X ──→
 ├──← nextCode = "DMH-202604-0001" (gợi ý, không tăng counter)
 │                                │
 ├── Hiển thị mã gợi ý cho user (có thể chỉnh sửa)                │
 │                                │
 ├── [TH1] Submit có truyền mã                                     │
 ├──→ POST body: { orderNumber: "DMH-202604-0001", ... } ──────────→
 │                                                     .CreateAsync()
 │                                 if (!string.IsNullOrEmpty(request.OrderNumber))
 │                                   → dùng request.OrderNumber (check duplicate, retry ≤10)
 │                                 else
 │                                   → GenerateNextCodeAsync() (atomic, retry ≤10)
 │                                 → InsertOneAsync(doc)
 ├──← Response với orderNumber = "DMH-202604-0001" ←────────┤
 │                                                            │
 ├── [TH2] Submit KHÔNG truyền mã                            │
 ├──→ POST body: { ... } (không có orderNumber) ──────────→  │
 │                                   → GenerateNextCodeAsync() sinh mã tự động
 ├──← Response với orderNumber = "DMH-202604-0002" ←────────┤
```

### Quy tắc xử lý mã trong BE nghiệp vụ

- **Field mã trong Request DTO là optional** (`string?` hoặc `string` với default `""`)
- **Nếu FE truyền mã**: dùng mã đó, kiểm tra trùng lặp trong collection, nếu trùng retry sinh mã mới tối đa 10 lần
- **Nếu FE không truyền**: gọi `GenerateNextCodeAsync(domainId, CatalogCodeType.X, isCodeExists)` — atomic, tự retry
- BE phải inject `AutoCodeConfigService` (từ `Infrastructure/Services/` — bản sao trong từng service)

> ⚠️ **Mỗi Domain Service tự sở hữu bản sao `AutoCodeConfigService` trong `Infrastructure/` của mình.**

---

## Phía FE — Quy tắc bắt buộc

### 1. Luồng preview (hiển thị gợi ý)

Khi FE mở form tạo mới một entity có sinh mã:

```
GET /api/{domain}/v1/auto-code/preview?type={CatalogCodeType}
```

> ⚠️ Endpoint preview do **từng Domain Service tự cung cấp** (KHÔNG còn tập trung ở BaseIndexApi).

**Tham số `{type}`** là giá trị int của `CatalogCodeType` (xem bảng tra cứu cuối file).

> ⚠️ **`/preview` chỉ đọc — KHÔNG tăng counter.** FE có thể gọi nhiều lần mà không ảnh hưởng đến bộ đếm.

**Response:**
```json
{
  "success": true,
  "data": {
    "catalogCodeType": 0,
    "catalogName": "Nhân viên",
    "nextCode": "NV005"
  }
}
```

**Quy tắc FE:**
- Hiển thị `nextCode` vào input mã để user thấy và có thể chỉnh sửa
- **CÓ THỂ** truyền mã vào body khi submit (hoặc để trống để BE tự sinh)
- Nếu API trả `AUTO_CODE_CONFIG_NOT_FOUND` → ẩn preview, cho phép nhập mã thủ công
- Nếu API trả `AUTO_CODE_CONFIG_INACTIVE` → hiển thị cảnh báo "Sinh mã tự động đang tắt"

### 2. Luồng lưu entity

FE submit form, **field mã là optional**. Nếu truyền → BE dùng mã đó; nếu không → BE tự sinh.

```json
// TH1: FE truyền mã (lấy từ preview hoặc user nhập tay)
{ "orderNumber": "DMH-202604-0001", "supplierId": "...", ... }

// TH2: FE không truyền mã → BE tự sinh
{ "supplierId": "...", ... }

// Response — luôn có mã trong response dù FE có truyền hay không
{
  "success": true,
  "data": { "id": "...", "orderNumber": "DMH-202604-0001", ... }
}
```

---

## Phía BE — Tích hợp vào Service

### Bước 1 — Inject AutoCodeConfigService

```csharp
public class PurchaseOrderService
{
    private readonly IPurchaseOrderRepository _repo;
    private readonly AutoCodeConfigService _autoCodeService;
    private readonly ILogger<PurchaseOrderService> _logger;

    public PurchaseOrderService(
        IPurchaseOrderRepository repo,
        AutoCodeConfigService autoCodeService,
        ILogger<PurchaseOrderService> logger)
    {
        _repo = repo;
        _autoCodeService = autoCodeService;
        _logger = logger;
    }
}
```

> `AutoCodeConfigService` nằm ở `Infrastructure/Services/AutoCodeConfigService.cs` — bản sao trong từng Domain Service. **Hỏi user trước khi tạo service mới.**

### Bước 2 — Pattern hybrid: FE truyền hoặc không truyền mã

```csharp
public async Task<ApiResponse<PurchaseOrderResponse>> CreateAsync(
    string domainId, CreatePurchaseOrderRequest req, string createdBy)
{
    try
    {
        string orderNumber;

        if (!string.IsNullOrWhiteSpace(req.OrderNumber))
        {
            // TH1: FE đã truyền mã — dùng mã đó, kiểm tra trùng lặp, retry ≤10 lần nếu trùng
            var codeResult = await _autoCodeService.GenerateNextCodeAsync(
                domainId, CatalogCodeType.PurchaseOrder,
                isCodeExists: code => _repo.IsCodeExistsAsync(domainId, code));
            // Nếu mã FE truyền không trùng → dùng luôn; nếu trùng → lấy mã mới từ GenerateNextCodeAsync
            // Thực tế: nếu FE truyền mã hợp lệ không trùng thì dùng req.OrderNumber.Trim() trực tiếp
            orderNumber = req.OrderNumber.Trim();
            if (await _repo.IsCodeExistsAsync(domainId, orderNumber))
            {
                // Mã trùng → auto-gen mã mới
                var retryResult = await _autoCodeService.GenerateNextCodeAsync(
                    domainId, CatalogCodeType.PurchaseOrder,
                    isCodeExists: code => _repo.IsCodeExistsAsync(domainId, code));
                if (!retryResult.Success) return ApiResponse<PurchaseOrderResponse>.ErrorResponse(retryResult.ErrorCode);
                orderNumber = retryResult.Data!;
            }
        }
        else
        {
            // TH2: FE không truyền mã → auto-gen hoàn toàn (atomic, retry ≤10)
            var codeResult = await _autoCodeService.GenerateNextCodeAsync(
                domainId, CatalogCodeType.PurchaseOrder,
                isCodeExists: code => _repo.IsCodeExistsAsync(domainId, code));
            if (!codeResult.Success) return ApiResponse<PurchaseOrderResponse>.ErrorResponse(codeResult.ErrorCode);
            orderNumber = codeResult.Data!;
        }

        var doc = new PurchaseOrderDocument
        {
            DomainId = domainId,
            OrderNumber = orderNumber,
            // ...
        };

        await _repo.CreateAsync(doc, createdBy);
        _logger.LogInformation("[PurchaseOrderService] Create: domainId={DomainId}, orderNumber={OrderNumber}", domainId, orderNumber);
        return ApiResponse<PurchaseOrderResponse>.SuccessResponse(MapToResponse(doc));
    }
    catch (Exception ex)
    {
        _logger.LogError(ex, "[PurchaseOrderService] Create lỗi: domainId={DomainId}", domainId);
        return ApiResponse<PurchaseOrderResponse>.ErrorResponse(MessageCodes.SystemError);
    }
}
```

### Bước 3 — Quy tắc xử lý lỗi sinh mã

| Tình huống | ErrorCode trả về | Hành động |
|-----------|-----------------|-----------|
| Chưa tạo cấu hình sinh mã cho loại này | `AUTO_CODE_CONFIG_NOT_FOUND` | Trả lỗi ngay, không lưu entity |
| Cấu hình đang bị tắt (`isActive=false`) | `AUTO_CODE_CONFIG_INACTIVE` | Trả lỗi ngay, không lưu entity |
| Đã thử 10 lần vẫn trùng | `AUTO_CODE_EXHAUSTED` | Trả lỗi ngay, không lưu entity |
| Lỗi hệ thống | `SYSTEM_ERROR` | Trả lỗi ngay, không lưu entity |

> ⚠️ **KHÔNG bắt lỗi riêng cho sinh mã rồi fallback sang logic khác** — phải hỏi user trước.

---

## Checklist tích hợp vào entity mới

- [ ] Xác định `CatalogCodeType` tương ứng từ bảng tra cứu bên dưới
- [ ] Thêm `CatalogCodeType` enum value mới vào `Share/Enums/CatalogCodeEnums.cs` (nếu chưa có)
- [ ] Thêm entry tương ứng vào `_catalogTypeMap` và `_catalogNameMap` trong `AutoCodeConfigService`
- [ ] Field mã trong Request DTO là **optional** (`string?` hoặc `string` với default `""`)
- [ ] Inject `AutoCodeConfigService` vào constructor của EntityService
- [ ] Implement pattern hybrid: nếu FE truyền mã → check duplicate + fallback; nếu không → auto-gen
- [ ] Thêm method `IsCodeExistsAsync(domainId, code)` vào Repository
- [ ] Kiểm tra `codeResult.Success` trước khi tiếp tục — nếu false thì return lỗi ngay
- [ ] **Không expose** endpoint generate ra Controller (chỉ gọi nội bộ trong Service)
- [ ] Đăng ký `AutoCodeConfigService` trong DI (nếu project chưa có)

---

## Quản lý cấu hình (Admin)

Trước khi entity có thể sinh mã, Admin phải tạo cấu hình qua:

```
POST /api/admin/v1/auto-code-configs
Body: {
  "catalogCodeType": 0,       // Employee
  "prefix": "NV",             // Chỉ chữ cái A-Z, tối đa 10 ký tự
  "paddingLength": 3          // 2–8. Sẽ tạo: NV001, NV002, ...
}
```

> ⚠️ Quản lý cấu hình sinh mã qua **AdminApi** (không còn dùng BaseIndexApi).

Admin cũng có thể:
- **Tắt sinh mã**: `PUT /admin/v1/auto-code-configs/{id}` với `isActive: false`
- **Reset counter**: `PATCH /admin/v1/auto-code-configs/{id}/set-counter` với `newCounter: 100` → mã tiếp theo là NV101 *(chỉ Owner)*

---

## Bảng tra cứu CatalogCodeType (52 loại)

| Giá trị | Tên | Nhóm | Entity thường dùng |
|---------|-----|------|--------------------|
| **Nhân sự** |
| 0 | Employee | Nhân sự | Nhân viên |
| 30 | Position | Nhân sự | Chức vụ |
| 31 | ContractType | Nhân sự | Loại hợp đồng lao động |
| 32 | WorkShift | Nhân sự | Ca làm việc |
| 33 | WorkGroup | Nhân sự | Tổ / Nhóm lao động |
| 34 | EmployeeLevel | Nhân sự | Cấp bậc nhân viên |
| 35 | LeaveType | Nhân sự | Loại nghỉ phép |
| 36 | Skill | Nhân sự | Kỹ năng |
| 37 | SkillGroup | Nhân sự | Nhóm kỹ năng |
| **Đối tác** |
| 1 | Customer | Đối tác | Khách hàng |
| 2 | Supplier | Đối tác | Nhà cung cấp |
| 14 | CustomerGroup | Đối tác | Nhóm khách hàng |
| 15 | SupplierGroup | Đối tác | Nhóm nhà cung cấp |
| **Hàng hóa & Dịch vụ** |
| 3 | Product | Hàng hóa | Hàng hóa |
| 11 | Service | Hàng hóa | Dịch vụ |
| 12 | RawMaterial | Hàng hóa | Nguyên vật liệu |
| 13 | FinishedProduct | Hàng hóa | Thành phẩm |
| 16 | ProductCategory | Hàng hóa | Danh mục sản phẩm |
| 17 | Unit | Hàng hóa | Đơn vị tính |
| 18 | PriceList | Hàng hóa | Bảng giá |
| 19 | ProductAttribute | Hàng hóa | Thuộc tính sản phẩm |
| 20 | MenuGroup | Hàng hóa | Nhóm menu |
| 21 | Menu | Hàng hóa | Thực đơn |
| 22 | Combo | Hàng hóa | Combo |
| **Tổ chức** |
| 4 | Department | Tổ chức | Phòng ban |
| 5 | Branch | Tổ chức | Chi nhánh |
| 6 | Store | Tổ chức | Cửa hàng / Điểm bán |
| 9 | Warehouse | Tổ chức | Kho hàng |
| **Tài chính** |
| 23 | AccountSystem | Tài chính | Hệ thống tài khoản kế toán |
| 24 | Currency | Tài chính | Tiền tệ |
| 25 | VatTax | Tài chính | Thuế VAT |
| 26 | PaymentMethod | Tài chính | Phương thức thanh toán |
| 27 | BankAccount | Tài chính | Tài khoản ngân hàng |
| 28 | AllowanceType | Tài chính | Loại phụ cấp |
| 29 | CostCenter | Tài chính | Trung tâm chi phí |
| **Tài sản** |
| 8 | FixedAsset | Tài sản | Tài sản cố định |
| 10 | ToolsEquipment | Tài sản | Công cụ dụng cụ (CCDC) |
| 38 | FixedAssetType | Tài sản | Loại TSCĐ |
| 39 | OfficeAssetType | Tài sản | Loại tài sản văn phòng |
| 40 | AssetOrigin | Tài sản | Nguồn gốc tài sản |
| **Dự án** |
| 7 | Project | Dự án | Dự án |
| 41 | WorkItem | Dự án | Hạng mục công việc |
| 42 | EconomicContractType | Dự án | Loại hợp đồng kinh tế |
| 43 | PaymentTerm | Dự án | Điều khoản thanh toán |
| **Vận hành** |
| 44 | SaleArea | Vận hành | Khu bán |
| 45 | SaleChannel | Vận hành | Kênh bán hàng |
| 46 | CancelReason | Vận hành | Lý do hủy |
| 47 | VoucherTemplate | Vận hành | Mẫu phiếu |
| 48 | TransactionType | Vận hành | Loại giao dịch |
| **Khuyến mãi** |
| 49 | PromotionType | Khuyến mãi | Loại khuyến mãi |
| 50 | VoucherType | Khuyến mãi | Loại voucher |
| 51 | MemberRank | Khuyến mãi | Hạng thành viên |
| **Kế toán HKD — Phiếu kế toán** |
| 52 | CashReceiptVoucher | Kế toán HKD | Phiếu thu tiền mặt |
| 53 | CashPaymentVoucher | Kế toán HKD | Phiếu chi tiền mặt |
| 54 | BankReceiptVoucher | Kế toán HKD | Phiếu thu tiền gửi |
| 55 | BankPaymentVoucher | Kế toán HKD | Phiếu chi tiền gửi |
| 56 | BankInternalTransfer | Kế toán HKD | Chuyển tiền nội bộ ngân hàng |

---

## Lỗi phổ biến cần tránh

| Lỗi | Hậu quả | Cách đúng |
|-----|---------|-----------|
| Bắt buộc FE phải truyền mã | FE bị phụ thuộc vào BE nghiệp vụ để lấy mã | Field mã là optional, BE tự gen nếu FE không truyền |
| Không check duplicate khi FE truyền mã | Lưu trùng mã trong collection | Check `IsCodeExistsAsync` trước khi dùng mã FE truyền |
| BE expose endpoint `generate` ra Controller | Mã bị "burn" mà không gắn vào entity nào | `GenerateNextCodeAsync` chỉ gọi nội bộ trong Service |
| Không kiểm tra `codeResult.Success` trước khi lưu | Entity được lưu với `Code = null` | Luôn check Success, return lỗi ngay nếu false |
| Tự sinh mã theo logic riêng thay vì dùng service | Trùng mã giữa các domain hoặc concurrent | Luôn dùng `GenerateNextCodeAsync` của `AutoCodeConfigService` |
| Thêm `CatalogCodeType` enum mới nhưng không thêm vào `_catalogTypeMap` | `KeyNotFoundException` lúc runtime | Thêm đồng thời cả 2 map trong `AutoCodeConfigService` |
