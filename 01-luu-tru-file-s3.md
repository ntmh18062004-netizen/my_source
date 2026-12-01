# Phần 1 — Lưu ảnh / tài liệu / chứng từ trên S3

> Nguồn: đọc trực tiếp code `accounting-be/KetoanApi` và `accounting-fe` (không suy đoán).
> Cập nhật: 2026-11-09.

## 1. Trả lời nhanh

| Câu hỏi | Trả lời |
|---|---|
| Có lưu trên AWS S3 không? | **Không phải AWS S3 thật.** Hệ thống dùng **S3-compatible storage của nhà cung cấp Việt Nam (s3cloud.vn, cụm HCM)**: `https://s3-hcm-r2.s3cloud.vn`. Giao tiếp bằng **AWS SDK for .NET (`AWSSDK.S3` 3.7.305.24)** vì giao thức S3 là chuẩn chung. |
| Bucket | `sasuco-ketoan` — **PRIVATE** (không public-read, không CannedACL) |
| Ai upload? | **FE → BE (multipart/form-data) → BE đẩy lên S3.** FE không giữ key S3, không upload thẳng lên S3. |
| Xem/tải file bằng gì? | **Presigned GET URL** do BE sinh, hết hạn sau 5–10 phút |
| Metadata lưu ở đâu? | MongoDB collection `accounting_ocr_file` (`OcrFileDocument`) |
| Phạm vi? | Hiện **toàn bộ file đính kèm chứng từ đi qua module "OCR/File"** (`/api/accounting/v1/ocr`). Mua hàng dùng `useFileDinhKem` + `OCRApiService`. |

## 2. Kiến trúc tổng thể

```
┌──────────┐  multipart/form-data   ┌───────────────┐   PutObject / Multipart   ┌──────────────────┐
│ FE React │ ─────────────────────▶ │ KetoanApi (BE)│ ─────────────────────────▶ │ S3 (s3cloud.vn)  │
│          │                        │  OcrController │                            │ bucket PRIVATE   │
└──────────┘                        └───────┬───────┘                            └──────────────────┘
     ▲                                      │ insert metadata                              ▲
     │ presigned GET URL (5–10 phút)        ▼                                              │
     │                               ┌─────────────┐  Kafka "created" (fire&forget)        │
     └───────────────────────────────│  MongoDB    │──────────▶ OCR Service ───đọc file────┘
                                     │ accounting_ │            (nhận dạng, ghi kết quả
                                     │ ocr_file    │             ngược lại vào Mongo)
                                     └─────────────┘
```

Điểm quan trọng: **BE là cổng duy nhất** chạm vào S3. Browser chỉ được cầm URL tạm thời để đọc.

## 3. Các file code chính

| Vai trò | File |
|---|---|
| DI + cấu hình S3 client | `Infrastructure/Services/Cdn/CdnExtensions.cs` |
| Thao tác S3 (upload/xóa/presign) | `Infrastructure/Services/Cdn/S3StorageService.cs` |
| Lớp bọc, chọn TTL presign | `Infrastructure/Services/Cdn/CdnUploadService.cs` |
| Quy ước đường dẫn object | `Infrastructure/Services/Cdn/S3PathBuilder.cs` |
| Validate đuôi file, size, magic-bytes | `Infrastructure/Services/Cdn/S3FileValidator.cs` |
| Luồng nghiệp vụ upload | `Services/Ocr/OcrService.cs` |
| API | `Controllers/Business/Ocr/OcrController.cs` |
| Document Mongo | `Infrastructure/MongoDb/Documents/Ocr/OcrFileDocument.cs` |
| Event Kafka | `Infrastructure/Kafka/Events/OcrFileUploadedEvent.cs` |
| FE service | `features/nghiep-vu/mua-hang/mua-hang/services/OCRApiService.ts` |
| FE hook đính kèm | `features/nghiep-vu/mua-hang/mua-hang/hooks/useFileDinhKem.ts` |

## 4. Cấu hình

### 4.1 `appsettings.json` → section `S3`

```json
"S3": {
  "BucketName": "sasuco-ketoan",
  "Endpoint": "https://s3-hcm-r2.s3cloud.vn",
  "Region": "vn",
  "AddressingStyle": "path",
  "PresignedUrlTtlSeconds": 300,
  "PresignedUrlTtlSecondsLarge": 600,
  "LargeFileThresholdBytes": 10485760,
  "MultipartThresholdMb": 5
}
```

| Khóa | Ý nghĩa |
|---|---|
| `Endpoint` | Địa chỉ S3-compatible (không phải `amazonaws.com`) |
| `AddressingStyle=path` | → `ForcePathStyle = true`: URL dạng `https://endpoint/bucket/key`. Nhiều S3-compatible không hỗ trợ virtual-host (`bucket.endpoint`) nên bắt buộc path-style |
| `PresignedUrlTtlSeconds` | 300s (5 phút) cho file ≤ 10MB |
| `PresignedUrlTtlSecondsLarge` | 600s (10 phút) cho file > 10MB |
| `MultipartThresholdMb` | Từ 5MB trở lên dùng multipart upload |

### 4.2 Credentials (AccessKey / SecretKey)

- **Không nằm trong appsettings.** Production: Docker secret
  `/run/secrets/api_key_s3_storage` và `/run/secrets/secret_key_s3_storage`,
  `Program.cs` đọc rồi gán vào `S3:AccessKey` / `S3:SecretKey` lúc khởi động.
- Dev local: `dotnet user-secrets set "S3:AccessKey" "..."` (UserSecretsId đã khai báo trong `.csproj`).
- Lúc startup, `Program.cs` chỉ log **tồn tại hay không + độ dài** của secret, không log giá trị.

### 4.3 S3 client (`CdnExtensions.cs`)

- Đăng ký **Singleton** `IAmazonS3` (client thread-safe, tái sử dụng kết nối HTTP — không tạo mới mỗi request).
- `BasicAWSCredentials(accessKey, secretKey)`, `ServiceURL = Endpoint`, `ForcePathStyle` theo cấu hình.
- **Cố ý KHÔNG set `AuthenticationRegion`**: comment trong code ghi rõ nếu set region `"vn"` thì request ký sai → lỗi `InvalidAccessKeyId` trên s3cloud.vn (vì đây không phải region AWS).
- `S3StorageService`, `CdnUploadService` đăng ký **Scoped**.

## 5. Quy ước đường dẫn object (key)

```
{domainId}/ketoan/{loại-chứng-từ}/attachment/{guid8}_{tênFileĐãSanitize}
```

Ví dụ: `68e37f.../ketoan/purchase-invoice/attachment/a1b2c3d4_hoadon.pdf`

- `domainId` đứng đầu → **tách dữ liệu theo tenant/khách hàng** ngay trong cấu trúc thư mục, dễ phân quyền, thống kê dung lượng, xóa theo khách.
- `{loại}` ∈ `purchase-invoice | receipt | payment | contract | other | generic`.
- `guid8` (8 ký tự đầu GUID) **chống ghi đè** khi 2 file trùng tên.
- Tên file bị sanitize: thay ký tự cấm bằng `_`, cắt ≤ 100 ký tự (giữ đuôi).

## 6. Luồng upload chi tiết (`OcrService.UploadSingleAsync`)

Có **2 endpoint**, khác nhau ở chỗ có OCR hay không:

| Endpoint | Giới hạn body | Validate | OCR | `ocrStatus` |
|---|---|---|---|---|
| `POST /ocr/upload` (1 file) | 30MB | extension + size + **magic-bytes** | **Có** (publish Kafka) | `Pending` (1) |
| `POST /ocr/upload-batch` (nhiều file) | 200MB tổng, mỗi file ≤ 30MB | **chỉ giới hạn size** | Không | `None` (0) |

Các bước (tối ưu: **mở stream đúng 1 lần**, dùng lại cho validate + hash + upload):

1. **Validate** (chỉ khi cần OCR): đuôi ∈ `.jpg .jpeg .png .webp .pdf`, size 1 byte → 30MB.
2. **Magic-bytes**: đọc 16 byte đầu, so với chữ ký JPEG `FF D8 FF`, PNG `89 50 4E 47…`, WebP `RIFF….WEBP`, PDF `%PDF` → chặn file giả đuôi (vd HTML/script đổi tên `.jpg`). Sai → `ACCOUNTING_OCR_FILE_DANGEROUS`.
3. **SHA-256** toàn bộ nội dung → `contentHash`.
4. **Dedupe** theo `(domainId, contentHash, chưa xóa mềm)`: nếu đã có → trả lại file cũ, **không upload S3 lần nữa** (tiết kiệm dung lượng + băng thông). Nếu file cũ đang `Pending/Failed` thì publish lại Kafka.
5. **Reset stream về 0**, dựng key, **upload S3**.
6. **Insert** document Mongo (`bucketName, s3Path, fileName, contentType, sizeBytes, contentHash, documentType, ocrStatus…`).
7. **Publish Kafka** `created` (chỉ khi OCR) kiểu **fire-and-forget**: không chờ broker → API trả nhanh. File đã an toàn trên S3 + DB (`Pending`), nếu message mất có thể **Retry** (`POST /ocr/{id}/retry`) hoặc upload lại cùng file.

### 6.1 Upload lên S3 (`S3StorageService.UploadAsync`)

- File **< 5MB**: `PutObject` một phát.
- File **≥ 5MB** (và stream seek được): `TransferUtility` **multipart upload** — chia part, upload song song, nhanh và chịu lỗi tốt hơn PutObject cho file lớn.
- Không set ACL → mặc định private.

### 6.2 Xem file

`GET /ocr/{fileId}/url` → BE kiểm tra file thuộc `domainId` của token → sinh presigned GET.
TTL: `> 10MB` → 600s, ngược lại 300s. FE mở URL này trong tab/iframe; hết hạn thì gọi lại.

### 6.3 Xóa file

`DELETE /ocr/{fileId}`:
- **Từ chối nếu file đã gắn vào chứng từ** (`linkedVoucherId` có giá trị) → `OcrFileAlreadyLinked`.
- Xóa object S3 theo kiểu **best-effort** (lỗi chỉ log warning), rồi **soft-delete** document (`IsDeleted = true`).

### 6.4 Liên kết với chứng từ

FE giữ danh sách `ocrFileIds`, gửi kèm payload tạo/sửa chứng từ; BE gọi `LinkVoucherAsync` để gắn `linkedVoucherId` + `linkedVoucherType`. Mở lại chứng từ gọi `GET /ocr/by-voucher`.

## 7. Index MongoDB cho `accounting_ocr_file`

`(domainId, createdDate)`, `(domainId, isDeleted)`, `(domainId, ocrStatus)`, `(domainId, linkedVoucherId)`, `(domainId, contentHash)` — phục vụ danh sách, worker quét trạng thái, tra theo chứng từ và dedupe.

## 8. Cần lưu ý khi đẩy dữ liệu lên S3

### 8.1 Bảo mật
1. **Giữ bucket private**, chỉ cấp quyền đọc qua presigned URL ngắn hạn. Tuyệt đối không bật public-read.
2. **Key S3 nằm ngoài repo** (Docker secret / user-secrets). Không commit key, không log giá trị.
3. **Kiểm tra magic-bytes**, không tin đuôi file hay `Content-Type` do client gửi. Content-Type lưu lên S3 do **server** quyết định từ whitelist.
4. **Sanitize tên file** + dùng `guid8` để tránh path traversal / ghi đè.
5. **Mọi truy cập đều lọc theo `domainId` lấy từ token** — không nhận domainId từ client. Presigned URL chỉ sinh sau khi document được xác nhận thuộc domain đó.
6. Presigned URL là "bearer": ai có link là tải được trong TTL. Đừng log URL, đừng lưu vào DB.

### 8.2 Hiệu năng / độ tin cậy
1. **Dùng 1 `IAmazonS3` singleton**, không `new` mỗi request.
2. **Mở stream một lần**, tái sử dụng (đã làm). Reset `Position = 0` sau khi đọc hash.
3. **Multipart cho file ≥ 5MB**; đặt giới hạn size (30MB/file) để tránh một người làm nghẽn băng thông.
4. **Dedupe bằng SHA-256** trước khi upload.
5. **Kafka fire-and-forget** để không chặn response; luôn có đường **retry** vì có thể mất message.
6. Xóa S3 **best-effort + soft-delete** document: tránh người dùng thấy lỗi khi S3 chập chờn, nhưng có thể để lại object mồ côi (xem 8.4).

### 8.3 Cấu hình dễ sai
- Phải `ForcePathStyle = true` với S3-compatible.
- **Không set `AuthenticationRegion` = `vn`** (gây `InvalidAccessKeyId`).
- Giới hạn Kestrel/proxy phải ≥ giới hạn `[RequestSizeLimit]` (30MB / 200MB), nếu không request bị cắt trước khi vào controller — cần kiểm tra thêm cấu hình reverse proxy (HAProxy) khi triển khai.

### 8.4 Điểm cần xem lại (phát hiện khi đọc code)
| # | Phát hiện | Mức độ | Gợi ý |
|---|---|---|---|
| 1 | **Upload nhiều file (`upload-batch`) bỏ qua kiểm tra đuôi + magic-bytes**, chỉ check size, và Content-Type fallback là `application/octet-stream`. FE hook đính kèm `useFileDinhKem` (Mua hàng) đang gửi **tất cả** file qua đường này. Có thể lưu file bất kỳ (kể cả HTML/exe). | Trung bình (bảo mật) | Áp whitelist đuôi + magic-bytes cho cả batch, hoặc ít nhất chặn đuôi thực thi; trả file với `Content-Disposition: attachment`. |
| 2 | `GetFileUrlAsync` trả `ExpiresAt` luôn theo TTL 300s, trong khi URL file > 10MB thực tế sống 600s. | Thấp | Tính `ExpiresAt` theo cùng quy tắc chọn TTL. |
| 3 | Upload batch xử lý **tuần tự từng file** trong vòng `foreach`. | Thấp | Nếu hay đính kèm nhiều file lớn, có thể song song hoá có giới hạn. |
| 4 | Dedupe theo hash trong cùng domain: cùng 1 file đính kèm cho 2 chứng từ sẽ **dùng chung 1 bản ghi** → bản ghi đã `linkedVoucherId` của chứng từ A có thể bị nhận cho chứng từ B. | Cần xác nhận nghiệp vụ | Xác nhận hành vi mong muốn khi liên kết. |
| 5 | Xóa S3 best-effort có thể để lại object mồ côi khi S3 lỗi. | Thấp | Job dọn rác định kỳ đối chiếu Mongo ↔ S3 (chưa thấy trong code). |
| 6 | `appsettings.json` đang chứa chuỗi kết nối ClickHouse kèm mật khẩu dạng plaintext (ngoài phạm vi S3 nhưng cùng file cấu hình). | Cao (bảo mật) | Chuyển sang Docker secret / user-secrets như S3, đổi mật khẩu đã lộ. |

## 9. Vì sao dùng S3 (object storage) mà không dùng cách khác?

| Phương án | Vấn đề với bài toán chứng từ/ảnh |
|---|---|
| **Lưu file trong MongoDB (GridFS / base64)** | Phình DB, backup/replicate nặng, tốn RAM cache, làm chậm các truy vấn kế toán vốn là lõi hệ thống. Document Mongo giới hạn 16MB. |
| **Ổ đĩa local của server BE** | Mất dữ liệu khi container tái tạo; **không chia sẻ được giữa nhiều node BE** (hệ thống đã chạy nhiều node worker); khó backup, khó mở rộng dung lượng. |
| **NFS / file server** | Phải tự vận hành, điểm lỗi đơn, khó scale, không có presigned URL, khó phân quyền theo từng file. |
| **Lưu nhị phân trong SQL** | Cùng nhược điểm như DB: nặng, tốn I/O. |
| **S3 / S3-compatible** | Dung lượng gần như không giới hạn, độ bền cao (nhân bản), **rẻ trên mỗi GB**, API chuẩn có sẵn SDK, **presigned URL** để chia sẻ tạm thời không lộ key, multipart upload cho file lớn, tách tải I/O file khỏi BE + DB, dễ gắn lifecycle/CDN sau này. |

**Vì sao S3-compatible trong nước (s3cloud.vn) thay vì AWS S3?** (suy ra từ cấu hình; lý do kinh doanh cụ thể nên hỏi người quyết định)
- Dữ liệu kế toán/chứng từ của doanh nghiệp VN → **lưu trong nước**, độ trễ thấp từ server HCM, thanh toán VND, thuận lợi tuân thủ quy định lưu trữ dữ liệu.
- Giao thức S3 chuẩn nên **không bị khoá nhà cung cấp**: đổi sang AWS S3 / MinIO chỉ cần đổi `Endpoint`, key và (nếu cần) bỏ `ForcePathStyle`.

## 10. Checklist khi thêm tính năng upload mới

- [ ] Dùng `ICdnUploadService`, không tự tạo `AmazonS3Client`.
- [ ] Dựng key qua builder (có `domainId` + `guid8` + tên đã sanitize).
- [ ] Validate size, đuôi, **magic-bytes** (đừng chỉ tin Content-Type).
- [ ] Lưu metadata (`bucket`, `s3Path`, `size`, `hash`, `contentType`, `domainId`) vào Mongo.
- [ ] Trả file bằng presigned URL, không stream qua BE trừ khi bắt buộc.
- [ ] Mọi query có `DomainId`.
- [ ] Có đường xóa/retry và cân nhắc dọn object mồ côi.
