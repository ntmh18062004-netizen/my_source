---
name: cdn-upload
description: 'Quy tắc tích hợp upload file CDN qua BaseIndexApi trong SASUCO. Dùng khi: upload ảnh/video/tài liệu đính kèm, lấy url + fileId từ MediaApiService, truyền cả url lẫn fileId vào payload API nghiệp vụ. BẮT BUỘC dừng và báo lỗ hổng thiết kế nếu API nghiệp vụ chỉ nhận url mà không có trường fileId tương ứng.'
---

# CDN Upload — Quy Tắc Tích Hợp Bắt Buộc

## Khi Nào Dùng Skill Này

- Upload ảnh/video/tài liệu đính kèm từ form/dialog
- Tạo mới hoặc cập nhật entity có trường file đính kèm (attachments, attachFiles, v.v.)
- Review API spec: kiểm tra xem API có nhận đủ cả `url` và `fileId` không

---

## Nguyên Tắc Cốt Lõi

> **⚠️ BẮT BUỘC:** Sau khi upload lên CDN, response trả về BẢO GỒM cả `url` lẫn `fileId`.
> API nghiệp vụ PHẢI nhận đủ 2 thông tin này. Nếu thiếu `fileId` → LỖ HỔNG THIẾT KẾ, phải dừng và báo cáo.

---

## MediaApiService — Sau Upload Có Gì

```typescript
import { MediaApiService } from '@/modules/BaseIndexApp/features/media/services/media-api.service'

// Upload 1 file
const res = await MediaApiService.upload(file, appType)
// res.data: MediaUploadResult
// {
//   fileId: "abc-123",      ← ID tracking trong hệ thống CDN
//   url:    "https://...",  ← URL công khai để hiển thị / lưu trữ
//   fileName: "...",
//   contentType: "...",
//   sizeBytes: 1234,
// }

// Upload nhiều file
const res = await MediaApiService.uploadBatch(files, appType)
// res.data: MediaUploadResult[]  ← mảng, đúng thứ tự với files đầu vào
```

### appType theo Portal

| Portal dùng | appType |
|-------------|---------|
| Business / Invoice | `'invoice'` |
| Admin | `'admin'` |
| Partner | `'partner'` |
| KiemThuApp | `'kiemthu'` (dùng local MediaApiService — tự hardcode appType) |
| KetoanHKD | `'ketoan'` |
| SSO | `'sso'` |
| BaseIndex | `'baseindex'` (mặc định khi không truyền appType) |

> **KiemThuApp** dùng local service tại `@/modules/KiemThuApp/shared/services/api/media-api.service` — service này đã tự hardcode `appType=kiemthu`, KHÔNG truyền thêm tham số.

---

## Định Dạng File Hỗ Trợ (v1.1)

| Nhóm | Định dạng | Giới hạn |
|------|------------|----------|
| Ảnh | jpeg, png, gif, webp, bmp | 10 MB/file |
| Tài liệu | pdf, xls, xlsx, doc, docx, csv | 10 MB/file |

> Upload batch: tối đa **10 file** mỗi request.

---

## Quy Trình Chuẩn (BẮT BUỘC)

```
User chọn file → preview local (KHÔNG upload ngay)
    ↓
User bấm Submit → validate form pass
    ↓
MediaApiService.uploadBatch(files) → res.data[]
    ↓
res.success === false? → ValidationErrorDialog, DỪNG
    ↓
Extract URLs:   fileUrls  = res.data.map(r => r.url)
Extract IDs:    fileIds   = res.data.map(r => r.fileId).filter(Boolean)
    ↓
Gọi API nghiệp vụ với CẢ HAI: { ..., attachUrls: fileUrls, attachFileIds: fileIds }
```

---

## Template Code — Upload Nhiều File

```typescript
const handleSubmit = async () => {
  if (!validateAll()) return
  setSaving(true)
  try {
    let attachmentUrls: string[] | undefined
    let attachmentFileIds: string[] | undefined

    if (pendingFiles.length > 0) {
      const uploadRes = await MediaApiService.uploadBatch(pendingFiles)
      if (!uploadRes.success || !uploadRes.data) {
        setServerError(uploadRes)
        return
      }
      attachmentUrls = uploadRes.data.map(r => r.url)
      // fileId có thể undefined với file cũ → filter an toàn
      attachmentFileIds = uploadRes.data
        .map(r => r.fileId)
        .filter((id): id is string => !!id)
    }

    const result = await FeatureApiService.create({
      ...formPayload,
      // Truyền url — để hiển thị
      ...(attachmentUrls && { attachmentUrls }),
      // Truyền fileId — để hệ thống CDN tracking và quản lý quyền
      ...(attachmentFileIds?.length && { attachmentFileIds }),
    })

    if (result.success) {
      toast.success('Tạo thành công')
      onClose()
      onRefresh()
    } else {
      setServerError(result)
    }
  } catch {
    toast.error('Không thể kết nối đến máy chủ')
  } finally {
    setSaving(false)
  }
}
```

---

## Template Code — Upload 1 File

```typescript
let coverImageUrl: string | undefined
let coverImageFileId: string | undefined

if (pendingCoverImage) {
  const uploadRes = await MediaApiService.upload(pendingCoverImage, 'invoice')
  if (!uploadRes.success || !uploadRes.data) {
    setServerError(uploadRes)
    return
  }
  coverImageUrl = uploadRes.data.url
  coverImageFileId = uploadRes.data.fileId
}

await FeatureApiService.create({
  ...formPayload,
  coverImageUrl,
  coverImageFileId,
})
```

---

## Quy Tắc Đặt Tên Field — Convention

| Trường chứa URL | Trường chứa FileId tương ứng |
|-----------------|------------------------------|
| `attachmentUrls: string[]` | `attachmentFileIds: string[]` |
| `fixAttachmentUrls: string[]` | `fixAttachmentFileIds: string[]` |
| `attachFiles: string[]` | `attachFileIds: string[]` |
| `imageUrl: string` | `imageFileId: string` |
| `coverUrl: string` | `coverFileId: string` |

> Pattern nhất quán: tên field URL + suffix `Id` → tên field FileId tương ứng.

---

## ⛔ Lỗ Hổng Thiết Kế — Khi Nào Dừng và Báo Cáo

### Dấu hiệu lỗ hổng

API nghiệp vụ chỉ có trường URL mà **không có** trường FileId tương ứng. Ví dụ:

```typescript
// ❌ THIẾU — chỉ có url, không có fileId
interface CreateSomethingRequest {
  attachFiles: string[]   // chỉ URL
  // ← THIẾU attachFileIds: string[]
}

// ❌ THIẾU — singlefile cũng phải có cả 2
interface UploadRequest {
  imageUrl: string        // chỉ URL
  // ← THIẾU imageFileId: string
}
```

### Hành động bắt buộc khi phát hiện

1. **DỪNG** — không implement code upload
2. **Tạo Dev Discussion** với Backend (dùng MCP tool `mcp_create_dev_question` hoặc thông báo trực tiếp)
3. **Nội dung báo cáo bắt buộc:**

```
Phát hiện lỗ hổng thiết kế CDN upload tại API: [tên endpoint]

Vấn đề:
- Endpoint [POST/PUT /api/xxx] chỉ nhận `attachFiles: string[]` (URL)
- Thiếu field `attachFileIds: string[]` (FileId từ CDN)

Tác động:
- Hệ thống CDN không thể tracking file theo entity
- Không thể thu hồi quyền / xóa file khi entity bị xóa
- Vi phạm quy trình upload 2 bước đã thống nhất

Yêu cầu Backend:
- Bổ sung field `attachFileIds: string[]` vào request DTO
- Bổ sung field `attachFileIds: string[]` vào response DTO (trả về để FE xác nhận)
```

---

## ⛔ Điều Cấm

| ❌ Cấm | ✅ Đúng |
|--------|--------|
| Chỉ lấy `url`, bỏ qua `fileId` | Luôn extract cả `url` lẫn `fileId` |
| Implement khi API thiếu `fileId` field | Dừng, báo lỗ hổng thiết kế BE |
| Upload trong `onChange` (ngay khi chọn file) | Upload trong `handleSubmit` sau validate |
| `fetch()` trực tiếp để upload | Dùng `MediaApiService` |
| Dùng `toast.error()` cho lỗi upload | Dùng `ValidationErrorDialog` |

---

## Checklist Trước Khi Code

- [ ] API nghiệp vụ có trường FileId tương ứng với URL field? → Nếu không → **DỪNG, báo cáo**
- [ ] Dùng `MediaApiService.uploadBatch()` (không phải `fetch()`)
- [ ] Extract đủ cả `url` và `fileId` từ response
- [ ] `filter((id): id is string => !!id)` khi extract fileId (phòng undefined)
- [ ] Truyền cả 2 field vào API nghiệp vụ
- [ ] Xử lý `uploadRes.success === false` → `ValidationErrorDialog`, DỪNG

---

## Checklist Sau Khi Code

- [ ] TypeScript không có `any` trong upload flow
- [ ] Không tự gọi `fetch()` hay `XMLHttpRequest`
- [ ] `pendingFiles` được reset sau submit thành công
- [ ] Loading state bao phủ cả bước upload lẫn bước gọi API nghiệp vụ
