# Phần 2 — Import Excel 50.000 dòng (Job nhập khẩu chạy nền theo lô)

> Nguồn: đọc code `accounting-be/KetoanApi` (`Background/ImportJobBackground.cs`, `Services/Common/ImportJob/*`, `Infrastructure/MongoDb/Repositories/Common/ImportJob*`) và `accounting-fe` (`components/excel-import/*`, `shared/services/ImportJobApiService.ts`).
> Tài liệu thiết kế gốc: `accounting-be/KetoanApi/Docs/Nâng-cấp/20260929-nc_nhap-khau-excel-theo-lo-nen.md`, `20260930-nc_nhap-khau-excel-mo-rong-theo-doi-tien-do.md`.
> Cập nhật: 2026-11-09.

## 1. Tóm tắt một dòng

**FE đọc & kiểm tra Excel ngay trên trình duyệt → gom theo "nhóm chứng từ" → gửi lên BE từng chunk 500 nhóm → BE lưu vào Mongo (hàng đợi) → worker nền (BackgroundService) lấy từng lô 200 nhóm, xử lý song song 4 luồng, ghi kết quả bằng BulkWrite → FE polling 2,5 giây/lần để hiện tiến trình.**

Không có request HTTP nào chạy lâu: toàn bộ việc nặng chạy nền, request chỉ là "gửi dữ liệu" và "hỏi tiến độ".

## 2. Giới hạn & cấu hình

### 2.1 Phía BE — `appsettings.json` section `ImportJob`

| Khóa | Giá trị | Ý nghĩa |
|---|---|---|
| `Enabled` | true | Bật/tắt worker (tắt: tạo Job được nhưng không ai xử lý) |
| `MaxDegreeOfParallelism` | 4 | Số nhóm xử lý song song trong 1 lô (BE kẹp 1–16) |
| `BatchSize` | 200 | Số nhóm lấy ra mỗi lô (kẹp 1–1000) |
| `ChunkMaxItems` | 500 | Số nhóm tối đa mỗi request gửi lên |
| `MaxTotalGroups` / `MaxTotalRows` | 50.000 | Trần mỗi Job |
| `LeaseSeconds` | 120 | Thời hạn "khóa" Job của 1 node worker |
| `PollIntervalMs` | 2000 | Chu kỳ worker quét Job mới khi rảnh |
| `ItemSuccessRetentionDays` / `ItemFailedRetentionDays` | 7 / 30 | TTL item thành công / lỗi |
| `JobRetentionDays` | 30 | TTL Job |

### 2.2 Phía FE

| Hằng số | Giá trị | File |
|---|---|---|
| `IMPORT_JOB_MAX_ROWS` | 50.000 dòng (khớp BE `MaxTotalRows`) | `excelImport.utils.ts` |
| `IMPORT_MAX_FILE_BYTES` | 30MB (file 50k dòng ≈ 20MB; lớn hơn dễ treo tab) | `excelImport.utils.ts` |
| `CHUNK_SIZE` | 500 nhóm/request (khớp `ChunkMaxItems`) | `useExcelImportServerJob.ts` |
| `POLL_INTERVAL_MS` | 2.500 ms | `useExcelImportServerJob.ts` |
| `MAX_POLL_ERRORS` | 5 lần liên tiếp | `useExcelImportServerJob.ts` |
| `REQUEST_TIMEOUT_MS` | 90 giây/request | `useExcelImportServerJob.ts` |
| `MAX_RETRIES` / `RETRY_WAIT_MS` | 3 / 10 giây (khi bị 429) | `useExcelImportServerJob.ts` |

> Hai bên **phải giữ khớp** (50.000 / 500). Đổi một bên mà quên bên kia → FE chặn sớm hoặc BE trả `ChunkSizeInvalid`.

## 3. Công nghệ dùng

### Frontend
| Việc | Công nghệ |
|---|---|
| Đọc file Excel | **`xlsx-js-style`** (fork của SheetJS `xlsx`), `XLSX.read(arrayBuffer)` |
| Xuất mẫu có dropdown/tooltip, xuất file lỗi | **`exceljs`** (vì xlsx-js-style bản Community không ghi được Data Validation) |
| UI wizard | React 18 + hook `useExcelImportWizard`, `useExcelImportServerJob` |
| Gọi API | `apiCall` + `ImportJobApiService` |
| Dự án có sẵn | `@tanstack/react-query`, `@tanstack/react-virtual` (chưa thấy dùng trực tiếp trong `components/excel-import`) |

### Backend
| Việc | Công nghệ |
|---|---|
| Worker nền | `ManagedBackgroundService` (.NET `BackgroundService`) — `ImportJobBackground` |
| Hàng đợi + trạng thái | **MongoDB** (`ImportJob`, `ImportJobItem`) — **không dùng Kafka/Redis cho import** |
| Điều phối nhiều node | `FindOneAndUpdate` nguyên tử + **lease** (khoá có hạn) |
| Song song | `Parallel.ForEachAsync` + `MaxDegreeOfParallelism` |
| Ghi kết quả | `BulkWriteAsync` (`IsOrdered=false`) + `$inc` bộ đếm |
| Validate | FluentValidation + DataAnnotations (cùng validator với màn hình nhập tay) |
| Tạo chứng từ | Gọi lại **lõi service tạo/sửa** của từng loại chứng từ (đảm bảo cùng nghiệp vụ, hạch toán như nhập tay) |

## 4. Quy trình end-to-end

```
FE (trình duyệt)                                   BE API                         Worker nền                MongoDB
────────────────                                   ──────                         ──────────                ───────
1. Chọn file (<=30MB, <=50k dòng)
2. XLSX.read → chọn sheet, dò dòng tiêu đề
3. Map cột ↔ trường
4. Kiểm tra từng dòng, gộp theo groupByField
   (1 chứng từ = nhiều dòng chi tiết = 1 "nhóm")
5. POST /import-jobs  ───────────────────────────▶ tạo Job (Draft)  ───────────────────────────────────────▶ ImportJob
6. POST /{id}/items ×N (500 nhóm/chunk, TUẦN TỰ) ─▶ validate khoá, chống trùng, InsertMany ─────────────────▶ ImportJobItem (Pending)
7. POST /{id}/start {mode: ValidateOnly(0)} ─────▶ Job → Pending
                                                                                   claim Job (lease)
                                                                                   lặp: lấy 200 nhóm → xử lý → ghi kết quả
8. GET /{id} mỗi 2,5s ◀──────────────────────────  % tiến độ ◀──────────────────── $inc bộ đếm
9. Xong chạy thử: GET /{id}/items?status=Failed → hiện lỗi từng dòng, cho tải file lỗi
10. User bấm "Nhập khẩu": POST /{id}/start {mode: Import(1)} trên CÙNG Job (không upload lại)
11. Worker chạy lại, lần này ghi thật; FE polling tiếp → trang kết quả
```

### 4.1 Vòng đời Job
`Draft → Pending → Running → Completed | CompletedWithErrors | Failed | Cancelling → Cancelled`

- **Chạy thử (`ValidateOnly`)** chạy đủ kiểm tra nhưng **không ghi** chứng từ. Chạy xong user xem lỗi, sửa, rồi mới "nhập thật" trên cùng Job (`ResetAllAsync` đưa item về Pending).
- Mỗi `{domain, loại chứng từ}` chỉ có **1 Job hoạt động** (`ExistsActiveJobAsync`) — chặn 2 người import cùng loại gây trùng số.

## 5. Chi tiết từng giai đoạn

### 5.1 FE: đọc & chuẩn bị (không tốn BE)
- Kiểm tra dung lượng **trước khi đọc** (30MB).
- `readWorkbook` **cache workbook theo `File`** bằng `WeakMap` — `listSheetNames`, `detectHeaderRow`, `parseSheetRows` dùng chung 1 lần `XLSX.read` (file 50k dòng mỗi lần đọc mất vài giây và vài trăm MB RAM). `WeakMap` tự giải phóng khi File không còn dùng.
- Dò dòng tiêu đề chỉ chuyển **20 dòng đầu** sang mảng (`range.e.r` bị cắt) thay vì convert cả sheet.
- Kiểm tra số dòng của sheet > 50.000 → chặn ngay, báo lỗi.
- Kiểm tra từng dòng + trùng khoá + gộp nhóm theo `groupByField` (nhiều dòng chi tiết cùng số chứng từ → 1 nhóm). Dòng không có khoá được gán `__row_{n}`.
- Dữ liệu danh mục (mã khách hàng, hàng hoá, kho…) **không tra từng dòng ở FE** nữa: FE chỉ gửi **mã**, BE resolve mã → Id hàng loạt (xem 5.3). Trước đây tra từng dòng (`resolveByCode`) rất chậm với số lượng lớn.

### 5.2 FE → BE: gửi chunk
- `CHUNK_SIZE = 500` nhóm/request, **gửi tuần tự** (không song song) → tổng request ≈ số chunk + 1 request/2,5s, **xa dưới ngưỡng HAProxy 200 request/10s/IP**. 50.000 nhóm ≈ 100 request chunk.
- Mỗi nhóm có `seq` (vị trí +1) và khoá nghiệp vụ (`refNo`). BE đặt **unique index `{JobId, Seq}` và `{JobId, RefNo}`**.
- **Gửi lại an toàn (idempotent):** nếu chunk timeout rồi FE gửi lại, BE thấy đúng cặp `seq+refNo` đã có thì **bỏ qua**, không đếm trùng. Lệch một trong hai → trả lỗi xung đột. `InsertManyAsync(IsOrdered=false)` nuốt lỗi duplicate-key (code 11000).
- `ReceivedGroups` **không cộng dồn mà set = số item thực tế** (`CountByJobAsync`) → không bị lệch khi gửi lại.
- Lỗi mạng/timeout (90s) → gửi lại tối đa 3 lần; bị `429 RATE_LIMIT_EXCEEDED` → chờ 10s (đúng cửa sổ HAProxy) rồi gửi lại.
- `start` **chỉ cho chạy khi đã nhận đủ** `ReceivedGroups == TotalGroups` (đếm lại từ DB, không tin bộ đếm).
- Body mỗi chunk giới hạn 20MB (`ChunkRequestSizeLimit`).
- Số chứng từ quá dài: **không từ chối cả chunk** — lưu khoá rút gọn `~{seq}` để vẫn nhận, lỗi "vượt độ dài" báo riêng cho item đó lúc xử lý.

### 5.3 BE worker: xử lý một lô (`ImportVoucherHandlerBase.ProcessBatchAsync`)

Mỗi vòng lặp lô (200 nhóm):

1. **Lấy lô:** `TakeBatchAsync` — `Find(status=Pending).Sort(Seq).Limit(200)` rồi `UpdateMany → Processing` (không cần claim từng item vì chỉ node giữ lease mới gọi).
2. **Deserialize** payload JSON của từng nhóm.
3. **Nạp trước dữ liệu tham chiếu — tối ưu lớn nhất:**
   - `ImportCatalogResolver.PrefetchAsync`: gom **tập mã distinct** của cả lô, mỗi loại danh mục (KH, NCC, hàng hoá, kho, ĐVT, tài khoản, TK ngân hàng…) chỉ **1 truy vấn `$in`**; kết quả (kể cả "không tồn tại") được cache trong phạm vi Job.
   - `FindExistingStatesAsync`: **1 truy vấn** tra toàn bộ số chứng từ đã tồn tại + trạng thái đã ghi sổ.
   - → Thay vì ~hàng chục truy vấn/nhóm, còn **vài truy vấn/lô 200 nhóm**.
4. `PrepareBatchAsync`: hook nạp thêm cache dùng chung cả lô (vd Code/Barcode hàng hoá).
5. **Xử lý song song** `Parallel.ForEachAsync` (4 luồng), mỗi nhóm **một DI scope riêng**:
   a. Resolve mã → Id (lỗi mã không tồn tại ghi vào danh sách lỗi item).
   b. Chọn nhánh **Tạo mới / Cập nhật** theo số chứng từ đã tồn tại (tuỳ `AllowUpdateOnDuplicate`; chứng từ đã ghi sổ thì không cho cập nhật).
   c. Validate đúng validator của nhánh đó (FluentValidation + DataAnnotations).
   d. Chạy thử: dừng ở đây (hợp lệ = thành công) trừ loại hỗ trợ dry-run đầy đủ.
   e. Nhập thật: gọi **lõi service tạo/sửa chứng từ**. Item cần tuần tự (vd tự sinh số phiếu xuất kho của CTBH) đi qua `SemaphoreSlim` phạm vi Job.
6. **Ghi kết quả cả lô:** `SetResultsAsync` = **1 `BulkWriteAsync`** (unordered) cập nhật status/lỗi/VoucherId/TTL của từng item; `IncrementCountersAsync` = **1 `$inc`** cho Job (processed/succeeded/failed/warning).
7. Kiểm tra yêu cầu **Hủy** trước mỗi lô.

Khi hết item Pending:
- **Đồng bộ bộ đếm tự sinh số (`AutoCode`) 1 lần** theo số chứng từ lớn nhất của mỗi tiền tố (`PickMaxRefNoPerPrefix`) — thay vì cập nhật counter sau mỗi chứng từ. Cũng chạy khi Hủy/Failed vì chứng từ đã tạo vẫn tồn tại, nếu không lần sau cấp trùng số.
- Kết luận trạng thái `Completed` hoặc `CompletedWithErrors` (nếu `FailedGroups > 0`).

### 5.4 Chạy nhiều node & chịu lỗi (lease + resume)

| Tình huống | Cách xử lý |
|---|---|
| 2 node cùng thấy 1 Job | `TryClaimNextAsync` dùng `FindOneAndUpdate` **nguyên tử**: chỉ 1 node chuyển được `Pending→Running`, ghi `NodeId` + `LeaseUntil` |
| Node đang xử lý bị chết | Job vẫn `Running` nhưng `LeaseUntil` quá hạn → node khác **claim lại** |
| Gia hạn lease | Timer `PeriodicTimer` mỗi `LeaseSeconds/3` (≥10s). Gia hạn hỏng tạm thời → thử lại ở tick sau |
| Mất lease (node khác đã claim) | `jobCts.Cancel()` → dừng ngay, **không ghi kết quả** (tránh ghi đè) |
| App tắt giữa chừng | Không kết thúc Job; lần khởi động sau claim lại |
| Resume | Lượt đầu xử lý item còn `Processing` trước. Nếu chứng từ đã tạo thì **không tạo lại**, đánh dấu thành công kèm cảnh báo "bị gián đoạn" |
| Rolling update / DB dùng chung | Node chỉ claim loại chứng từ nó có handler (`supportedTypes`) — tránh node build cũ nhặt loại mới rồi báo "chưa hỗ trợ" |
| Hủy | `Draft/Pending` → hủy ngay. `Running` → `Cancelling`, worker dừng **cuối lô hiện tại** |

### 5.5 Theo dõi tiến độ trên FE
- Polling `GET /{id}` bằng **`setTimeout` nối tiếp** (không `setInterval`) → không chồng request khi mạng chậm. Chu kỳ 2,5s (BE yêu cầu ≥ 2s).
- `Percent = ProcessedGroups * 100 / TotalGroups`.
- 5 lần lỗi liên tiếp → dừng theo dõi nhưng **Job vẫn chạy trên máy chủ**; có nút "Làm mới tiến trình".
- **Đóng dialog không mất job**: dừng polling, mở lại wizard tự hiện lại tiến trình (có màn hình "Theo dõi nhập khẩu").
- Khi xong: tải toàn bộ nhóm lỗi theo trang 1.000 (`ITEMS_PAGE_SIZE`), cho **xuất file Excel lỗi** (`exceljs`); sau khi xong, màn hình gọi `onSuccess` / `onImportJobFinished` do từng trang truyền vào để tải lại danh sách.

## 6. Dữ liệu & index

| Collection | Index quan trọng |
|---|---|
| `ImportJob` | `{domainId, voucherType, status}`, `{domainId, voucherType, createdDate}`, `{domainId, createdDate}`, `{status, leaseUntil}`, **TTL `expireAt`** |
| `ImportJobItem` | **unique** `{jobId, seq}`, **unique** `{jobId, refNo}`, `{jobId, status, seq}`, **TTL `expireAt`** |

- Item chứa `PayloadJson` (nhóm chứng từ gốc), `Status`, `Messages[]` (lỗi/cảnh báo kèm số dòng Excel), `VoucherId`, `IsUpdate`, `Result`.
- `GetPagedAsync` **loại trừ `PayloadJson`** khỏi projection khi trả danh sách (payload lớn không cần cho màn hình lỗi).
- TTL index tự dọn: item thành công 7 ngày, lỗi 30 ngày (còn đối soát/tải lỗi), Job 30 ngày.

## 7. Vì sao nhanh — danh sách tối ưu

| # | Kỹ thuật | Tác dụng |
|---|---|---|
| 1 | Xử lý nền, request chỉ gửi/hỏi | Không timeout HTTP, người dùng không phải chờ treo |
| 2 | Chia chunk 500 nhóm, `InsertMany` unordered | 50k nhóm ≈ 100 request, ghi hàng loạt thay vì từng bản ghi |
| 3 | Resolver danh mục: `$in` theo tập mã distinct + cache cả mã "không tồn tại" | Từ N truy vấn/nhóm xuống vài truy vấn/lô |
| 4 | `FindExistingStatesAsync` 1 truy vấn / lô | Kiểm tra trùng số chứng từ hàng loạt |
| 5 | `Parallel.ForEachAsync` (4 luồng) + scope DI riêng/nhóm | Tận dụng CPU/IO, an toàn thread cho DbContext/service |
| 6 | `BulkWrite` kết quả + 1 `$inc` bộ đếm/lô | Giảm round-trip ghi |
| 7 | Sync AutoCode counter **1 lần cuối Job** theo max mỗi tiền tố | Tránh cập nhật counter hàng chục nghìn lần |
| 8 | Cache workbook bằng `WeakMap`, chỉ convert 20 dòng đầu để dò header | Giảm thời gian + RAM đọc file ở FE |
| 9 | Chạy thử rồi nhập thật trên **cùng Job**, không upload lại | Tiết kiệm băng thông, thời gian |
| 10 | Projection bỏ `PayloadJson` khi liệt kê lỗi | Response nhẹ |
| 11 | Index đúng truy vấn (`jobId,status,seq`) | Lấy lô Pending nhanh |
| 12 | Ước lượng: 50.000 nhóm / 200 = 250 lô | Mỗi lô là thao tác cố định chi phí → thời gian tuyến tính, dễ dự đoán |

## 8. Những điểm cần lưu ý khi vận hành / mở rộng

1. **Một Job tại một thời điểm cho mỗi loại chứng từ & mỗi node** (worker tuần tự: `RunOnceAsync` xử lý tối đa 1 Job rồi quét tiếp). Muốn tăng thông lượng: thêm node BE (mỗi node claim 1 Job khác nhau — nhưng cùng `{domain, loại}` vẫn bị chặn 1 Job) hoặc tăng `MaxDegreeOfParallelism`/`BatchSize`.
2. **Tăng `MaxDegreeOfParallelism` không phải lúc nào cũng nhanh hơn**: lõi tạo chứng từ ghi nhiều collection (sổ cái, tồn kho…), có thể nghẽn Mongo. Đo trước khi tăng; BE kẹp tối đa 16.
3. Đừng đổi `ChunkMaxItems` mà không đổi `CHUNK_SIZE` ở FE (và ngược lại); đừng nâng `MaxTotalGroups` mà không kiểm tra giới hạn file 30MB / RAM trình duyệt.
4. Khi thêm **loại import mới**: tạo handler kế thừa `ImportVoucherHandlerBase<TItem,TCreate,TUpdate>`, đăng ký DI (`IImportVoucherHandler`), thêm `ImportVoucherType` và tên hiển thị trong `ImportJobService.VoucherTypeNames`, rồi cấu hình `serverJob` ở hook `use*.page.excel.ts` phía FE.
5. `ExpireAt` (TTL) đẩy theo thời điểm tạo/kết thúc; đừng kỳ vọng xem lại lỗi sau 30 ngày.
6. Polling < 2 giây/lần sẽ vi phạm quy ước BE và dễ chạm rate-limit HAProxy (200 req/10s/IP).
7. Với test E2E: xem `accounting-fe/Docs/E2E/quy-trinh-test-nhap-khau-job.md`.

## 9. Hạn chế hiện tại (nhận xét khi đọc code)
- Thông lượng bị giới hạn bởi worker **một Job/node** và song song hoá mức nhóm (4); chưa có chia nhỏ một Job cho nhiều node.
- Hàng đợi dựa trên **polling Mongo** (2s) thay vì message queue — đơn giản, đủ cho tải hiện tại, độ trễ khởi động ≤ ~2s.
- Chưa có số liệu đo thực tế trong code/tài liệu (vd "50k dòng mất bao lâu"); nên đo benchmark trên môi trường thật rồi ghi vào đây.
