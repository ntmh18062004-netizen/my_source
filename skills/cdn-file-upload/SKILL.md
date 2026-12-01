---
name: cdn-file-upload
description: "Tích hợp upload file CDN vào endpoint nghiệp vụ theo luồng 2 bước (FE upload → BE LinkAsync). Dùng khi: endpoint có file đính kèm, tích hợp CdnTrackingService, gọi LinkAsync, upload ảnh, upload chứng từ, upload tài liệu."
---

# CDN Upload — Quy tắc tích hợp file đính kèm

## Khi nào dùng
- Endpoint **tạo mới hoặc cập nhật** bản ghi nghiệp vụ có kèm file đính kèm (ảnh, chứng từ, tài liệu...)
- Cần gọi `CdnTrackingService.LinkAsync` trong Service
- Cần biết `appType` để FE upload đúng bucket

---

## Luồng 2 bước bắt buộc

**Bước 1 — FE upload file trước** (gọi AdminApi/CDN endpoint):
```
POST /api/admin/v1/media/upload?appType={appType}
→ Response: { fileId, url, fileName, contentType, sizeBytes }
```
FE nhận `fileId` và `url`, truyền vào body của request tạo/cập nhật bản ghi.
Phía BE, DTO request phải có trường:  public List<string>? AttachmentFileIds { get; set; } để nhận `fileId` từ FE sau khi upload lên CDN service.

**Bước 2 — BE gọi `LinkAsync` sau khi lưu bản ghi thành công**:
```csharp
await _cdnTracking.LinkAsync(
    fileId:         request.FileId,
    domainId:       domainId,
    collectionName: "ten_collection",   // tên collection MongoDB chứa bản ghi
    recordId:       savedDoc.Id,        // Id của bản ghi vừa tạo/cập nhật
    functionGroup:  "invoice",          // nhóm chức năng (VD: invoice, kiemthu, ketoan)
    function:       "create_invoice",   // tên hành động cụ thể
    updatedBy:      GetUsername(),
    updatedById:    GetUserId()
);
```

---

## Bảng appType theo project

| Project | appType |
|---------|---------|
| InvoiceApi — Business | `invoice` |
| InvoiceApi — Admin | `admin` |
| InvoiceApi — Partner | `partner` |
| KiemThuApi | `kiemthu` |
| AdminApi | `admin` |
| KetoanHKDApi | `ketoan` |
| SsoApi | `sso` |
| ~~BaseIndexApi~~ | `baseindex` | ⛔ DEPRECATED |

---

## Quy tắc bắt buộc

- `LinkAsync` chỉ gọi **sau khi** lưu bản ghi thành công — không gọi trước.
- `LinkAsync` **thất bại không được làm rollback** bản ghi chính — log warning và tiếp tục.
- `CdnTrackingService` được inject trực tiếp vào **Service** (không inject vào Controller).
- Nếu bản ghi có nhiều file: gọi `LinkAsync` tuần tự hoặc song song cho từng `fileId`.
- Nếu `fileId` null/empty (FE không upload file): **bỏ qua**, không gọi `LinkAsync`.

---

## Ví dụ đầy đủ trong Service

```csharp
public async Task<ApiResponse<MyDto>> CreateMyRecordAsync(CreateMyRequest request, string domainId, string createdBy, string createdById)
{
    try
    {
        // 1. Lưu bản ghi trước
        var doc = new MyDocument
        {
            DomainId = domainId,
            Name     = request.Name,
            ImageUrl = request.ImageUrl,  // URL từ FE (đã có sau khi upload)
        };
        await _repo.CreateAsync(doc, createdBy);

        // 2. Gắn file vào bản ghi (nếu có fileId)
        if (!string.IsNullOrEmpty(request.FileId))
        {
            var linked = await _cdnTracking.LinkAsync(request.FileId, domainId, "my_collection", doc.Id, "invoice", "create_my_record", createdBy, createdById);
            if (!linked) _logger.LogWarning("LinkAsync failed: fileId={fileId}, recordId={recordId}", request.FileId, doc.Id);
        }

        _logger.LogInformation("CreateMyRecordAsync success: domainId={domainId}, id={id}", domainId, doc.Id);
        return ApiResponse<MyDto>.SuccessResponse(doc.ToDto());
    }
    catch (Exception ex)
    {
        _logger.LogError(ex, "CreateMyRecordAsync error: domainId={domainId}", domainId);
        return ApiResponse<MyDto>.ErrorResponse(MessageResources.Get(MessageCodes.SystemError));
    }
}
```

---

## Inject CdnTrackingService vào Service

```csharp
private readonly CdnTrackingService _cdnTracking;

public MyService(MyRepository repo, CdnTrackingService cdnTracking, ILogger<MyService> logger)
{
    _repo        = repo;
    _cdnTracking = cdnTracking;
    _logger      = logger;
}
```

> **Lưu ý DI:** `CdnTrackingService` đã được đăng ký Scoped qua `builder.Services.AddCdnTracking(configuration)` trong Program.cs.
> Nếu project chưa có lệnh này → thêm vào Program.cs trước khi sử dụng.

---

## DTO Request — field cần có

```csharp
public class CreateMyRequest
{
    // ... các field nghiệp vụ ...

    /// <summary>FileId nhận được từ response của AdminApi /api/admin/v1/media/upload</summary>
    public string? FileId { get; set; }

    /// <summary>URL file nhận được từ response upload — lưu vào field của bản ghi</summary>
    public string? ImageUrl { get; set; }
}
```

---

## Xóa bản ghi — cần DeleteAsync (tùy chọn)

Nếu endpoint **xóa** bản ghi nghiệp vụ cũng cần xóa file đính kèm:

```csharp
if (!string.IsNullOrEmpty(doc.FileId))
    await _cdnTracking.DeleteAsync(doc.FileId, domainId, deletedBy, deletedById);
```
