---
name: nghiep-vu-dong-bo-data-hẹ-thong
description: Nghiệp vụ đồng bộ danh mục 1 chiều từ Hệ thống (BaseIndexApi) về DB TaiSanApi cho TaiSanApp - nguồn dữ liệu (syncStatus), giữ nguyên id, quy tắc dữ liệu đồng bộ chỉ xem, dữ liệu tự tạo được Thêm/Sửa/Xóa, xử lý khi Hệ thống xóa, ràng buộc khi xóa, checklist cho từng trang. Dùng khi: làm/sửa nút "Đồng bộ từ hệ thống" ở bất kỳ trang danh mục nào (Cơ cấu tổ chức, Thành viên, Chức vụ, Kho...), thiết kế Thêm/Sửa/Xóa cho danh mục có dữ liệu đồng bộ, hiển thị cột "Nguồn dữ liệu".
---

# Nghiệp vụ đồng bộ dữ liệu từ Hệ thống (TaiSanApp)

> Quy tắc chung cho MỌI trang danh mục TaiSanApp có nút "Đồng bộ từ hệ thống". Trang đầu tiên áp dụng: **Cơ cấu tổ chức** (phòng ban).
> Nguồn chuẩn: tài liệu `src/modules/TaiSanApp/docs/Nang-cap/nc-dong-bo-co-cau-to-chuc-2026-10-13.md` và `ADR-TS008` (`Sasuco-be/sasuco-taisan/.github/ADR/TS008-dong-bo-danh-muc-baseindex-ve-db-taisanapi.md`).
> Trạng thái: đã áp dụng cho Cơ cấu tổ chức và Vị trí công việc (13/10/2026) — xem mục "Trạng thái từng trang" cuối file.
> Bài học khi code: truy vấn `BsonDocument` thô phải khớp `domainId` cả dạng chuỗi lẫn ObjectId (DB lưu ObjectId); bản ghi cũ trùng mã nhưng khác nghĩa với Hệ thống thì ĐỔI MÃ bản cũ (id giữ nguyên, tham chiếu không đổi) chứ không ánh xạ lại; dữ liệu thử nghiệm UI cần Vite riêng (cổng 3000/3100 có thể là bản khác).

## 1. Thuật ngữ

| Từ | Nghĩa |
|----|-------|
| **Hệ thống** | BaseIndexApi (nguồn danh mục dùng chung). TaiSanApp/TaiSanApi chỉ GET qua REST |
| **DB TaiSanApi** | DB riêng của TaiSanApi. FE TaiSanApp CHỈ thao tác dữ liệu ở đây |
| **Bản ghi đồng bộ** | Bản ghi được kéo từ Hệ thống về (`syncStatus` = Synced) |
| **Bản ghi tự tạo** | Bản ghi do TaiSanApp tạo (`syncStatus` = Local) |

## 2. Nguyên tắc bất biến

1. **FE không bao giờ gọi BaseIndexApi.** FE gọi TaiSanApi; TaiSanApi gọi Hệ thống (ADR-TS008). Mọi hiển thị và thao tác chỉ truy xuất DB TaiSanApi.
2. **Đồng bộ 1 chiều** Hệ thống -> TaiSanApi, chỉ khi người dùng bấm nút, không chạy ngầm. Không đọc trực tiếp DB của Hệ thống.
3. **Giữ nguyên id.** `_id` bản ghi ở TaiSanApi = id bên Hệ thống (ghi nguyên văn), kể cả thông tin gốc phải giống hệt.
   - Nếu danh mục không giữ được `_id` nguồn (vd nhân viên) thì dùng cột `sourceId` + thứ tự đối soát đã có ở `EmployeeSyncService` (`sourceId` -> `_id` -> `code`).
4. **Kéo đủ nguồn trước khi ghi.** Lỗi nguồn thì không ghi gì, không ghi dở dang.
5. **Không đụng lớp mở rộng.** Field do TaiSanApp tự quản (vd `taisan_exten_departments`) không bị sync ghi đè; khóa theo id nguồn nên được giữ.
6. **Cấm tự đồng bộ chính mình:** host `ExternalApis:BaseIndexApi` trùng host đang phục vụ request thì từ chối (`BaseIndexSyncSourceIsSelf`). Cấu hình chỉ ghi **host**, không ghi path. Dev: `https://baseindex.vtax.id.vn`.
7. **Sync không bao giờ tự xóa** bản ghi của TaiSanApi.

## 3. Cột nguồn dữ liệu `syncStatus`

Mọi danh mục có đồng bộ thêm cột (lưu ở DB TaiSanApi, trả qua DTO, hiển thị trên UI):

| Giá trị | Tên | Nhãn UI | Ai quản |
|---------|-----|---------|---------|
| 0 | `Local` | **Tạo tại Tài Sản** (không viết "TaiSanApp") | Tài Sản |
| 1 | `Synced` | **Được đồng bộ** | Hệ thống |
| 2 | `SourceRemoved` | Đã xóa ở Hệ thống | TaiSanApp (không còn tham chiếu bên Hệ thống) |

- Kèm `syncedAt` (lần sync gần nhất ghi bản ghi; null với `Local`).
- Bản ghi cũ thiếu field `syncStatus` đọc ra `0` (Local) -> không cần migrate hàng loạt.
- Tên cột `syncStatus` KHÔNG nhầm với `status` (hoạt động/ngừng hoạt động).
- UI: thêm cột "Nguồn dữ liệu" (badge) vào `{XX}_ALL_COLUMNS` / `CELL_VALUE` / `getCellClass` để Excel và ẩn/hiện cột tự đúng.

## 4. Quy tắc theo loại dòng dữ liệu

| Loại | Sửa | Xóa |
|------|-----|-----|
| **Synced** | **KHÔNG sửa gì** (field gốc lẫn lớp mở rộng): chỉ xem chi tiết | Không (FE không hiện icon Xóa) |
| **SourceRemoved** | Được | Được, nếu không bị ràng buộc nghiệp vụ TaiSanApp |
| **Local** | Được | Được, nếu không bị ràng buộc nghiệp vụ TaiSanApp |

**Xóa chỉ thành công khi đồng thời:**
1. Dòng đó không còn tham chiếu bên Hệ thống (`SourceRemoved`) hoặc do TaiSanApp tự thêm (`Local`).
2. Không bị ràng buộc nghiệp vụ TaiSanApp: không còn bản ghi nghiệp vụ nào trỏ tới (vd phòng ban: tài sản, biên bản, vật tư, nhân viên, phòng ban con). Còn ràng buộc -> từ chối và nêu rõ nơi đang dùng. Xóa mềm (`isDeleted = true`).

BE là nơi ép quy tắc (mã lỗi dạng `{Entity}SyncedReadOnly`, nội dung tiếng Việt), không chỉ ẩn nút ở FE. Với `Synced`, PUT bị từ chối khi **field gốc khác giá trị hiện tại HOẶC có gửi bất kỳ field lớp mở rộng nào (khác null)**; gửi lại đúng field gốc, không kèm lớp mở rộng thì thành công và không ghi.

> Lưu ý: chức năng khai báo qua endpoint riêng (vd "Phân cấp quản lý tài sản" đặt cờ đơn vị quản lý) không bị luật PUT này chặn; muốn khóa với bản ghi `Synced` phải quyết riêng.

## 5. Quy tắc khi đồng bộ (mỗi bản ghi nguồn)

| Tình huống | Xử lý |
|-----------|-------|
| Id nguồn không phải ObjectId | Failed |
| Chưa có ở TaiSanApi | Insert (`_id` = id nguồn, `Synced`, `syncedAt`) |
| Đã có, giống hệt và đã `Synced` | Unchanged (không ghi) |
| Đã có (Synced / SourceRemoved / Local trùng `_id`), khác | `$set` các field gốc + `Synced` + `syncedAt` (Hệ thống thắng) |
| `code` trùng bản ghi khác (kể cả `Local`) | Failed kèm lý do, **không ghi đè** |
| Bản ghi `Local` | Không đụng, không coi là "mất" |

Bản ghi `Synced` **vắng ở nguồn**: đặt `SourceRemoved` + `status = 0` (ngừng hoạt động), không xóa vì nghiệp vụ còn tham chiếu. Bản ghi đã `SourceRemoved` mà vẫn vắng: không đụng, không đếm lại. Hệ thống tạo lại đúng id: về `Synced` và ghi đè theo Hệ thống (kể cả bản đã sửa cục bộ hoặc đã xóa mềm - hiếm gặp).

**Đếm `notInSource`:** = số bản ghi `SourceRemoved` SAU lần sync. Phải loại các bản ghi `SourceRemoved` mà nguồn vừa tạo lại (có trong nguồn, sắp về `Synced`): `alreadyRemoved = existing.Count(... SourceRemoved && !sourceIds.Contains(x.Id))`. Đếm trước khi áp dụng thay đổi sẽ báo thừa 1 (đã sửa ở `PositionSyncService.cs:124`; **`DepartmentSyncService.cs:128` còn đếm kiểu cũ**, cần sửa khi quay lại phòng ban).

**Nguồn trả danh sách rỗng:** bỏ qua bước đánh dấu `SourceRemoved` (tránh đánh dấu hàng loạt khi nguồn lỗi bất thường) và ghi 1 lỗi cảnh báo vào `errors`.

Ghi theo lô 500, unordered; thao tác lỗi tính vào `failed` kèm lý do, thao tác khác vẫn ghi. Lỗi tối đa 50 mục trong response.

## 6. API và response chuẩn

- Endpoint: `POST /api/base/v1/{danh-muc}/sync-from-base-index`, `[JwtAuthorize]`, không body, chuyển tiếp Bearer của người bấm.
- Response: `{ created, updated, unchanged, notInSource, failed, errors: [{ code, reason }] }` (camelCase; `notInSource` = số bản ghi đang ở `SourceRemoved` sau lần sync, xem cách đếm ở mục 5).
- Dùng chung: `IBaseIndexSourceClient` (`BaseIndexSourceClient`), `SyncCounterDto`, `SyncErrorDto`, `SyncBulkWriter`. KHÔNG viết lại logic gọi nguồn / ghi lô cho từng danh mục.
- Logic sync mỗi danh mục tách thành `{Entity}SyncService` để nút riêng và sync Thành viên dùng chung (Thành viên kéo phòng ban -> chức vụ -> nhân viên, theo thứ tự phụ thuộc).

## 7. Mẫu FE cho mỗi trang

- `{X}ApiService.syncFromBaseIndex()` (POST qua `apiCall`, xóa cache danh sách sau sync). Mẫu: `ThanhVienApiService.syncFromBaseIndex`.
- Hook `use{X}.page.sync.ts`: cờ `syncing` chặn bấm đúp; toast success / warning (có lỗi, nêu bản ghi lỗi đầu tiên) / error; `refresh()` khi xong. Mẫu: `useThanhVienSync`.
- Nút "Đồng bộ từ hệ thống": disabled + "Đang đồng bộ..." khi chạy; giữ `data-qa` hiện có (`btn-sync-amis`).
- **QUY TẮC HIỂN THỊ NÚT TRÊN TỪNG DÒNG (bắt buộc, FE phải ẩn nút, không chỉ để BE chặn):**
  - Dòng `Synced` ("Được đồng bộ"): **chỉ có icon "Xem chi tiết"** (mở dialog chỉ xem). KHÔNG có icon Sửa, KHÔNG có icon Xóa, không sửa được gì.
  - Dòng `Local` ("Tạo tại Tài Sản") và `SourceRemoved` ("Đã xóa ở Hệ thống"): có icon **Sửa + Xóa**.
  - Xóa hàng loạt: chỉ hiện khi KHÔNG có dòng `Synced` nào trong các dòng đang chọn.
  - Mẫu chuẩn: `co-cau-to-chuc/components/comCoCauToChuc.page.Table.tsx` (cột ghost action, `item.syncStatus === 1 ? Xem chi tiết : Sửa + Xóa`) và `vi-tri-cong-viec/pages/ViTriCongViecPage.tsx`.
- **Thông báo khi BE từ chối Xóa (22/10/2026): TOAST ngắn gọn, KHÔNG dùng hộp thoại "Không thể xóa".** BE ghép message rất dài (số lượng + mã mẫu từng nơi đang dùng); FE rút gọn bằng `shortenInUseMessage` / `toastDeleteRejected` / `toastBulkDeleteRejected` (`shared/utils/ReferenceMessageUtils.ts`): chỉ nêu tối đa 3 loại nơi đang dùng ("... đang được sử dụng ở: vật tư, phiếu nhập/xuất vật tư, linh kiện, ..."); xóa hàng loạt gom 1 toast "K/N ... không xóa được. {tên đầu}: {lý do}". Áp dụng cho 5 màn: Thành viên, Cơ cấu tổ chức, Vị trí công việc, Vị trí, Loại tài sản. Màn mới có Xóa phải dùng các hàm này.
- Thêm / Sửa / Xóa chưa nối BE: bấm Sửa/Xóa chỉ `toast.info('Tính năng đang phát triển')`, KHÔNG gọi BE. BE đã xây sẵn quy tắc mục 4.
- **Dialog với bản ghi `Synced` là chế độ chỉ xem:** tiêu đề "Chi tiết ...", MỌI ô khóa (kể cả field lớp mở rộng), footer chỉ nút Đóng (`TsDialogFooter isView`), có ghi chú "đồng bộ từ Hệ thống, chỉ xem, không thể sửa". Double-click dòng `Synced` cũng chỉ mở chi tiết. Bản ghi `Local`/`SourceRemoved` mở dialog Sửa bình thường.
- Field FE = BE, không đổi tên (`created`, `updated`, `unchanged`, `notInSource`, `failed`, `errors[].code`, `errors[].reason`, `syncStatus`, `syncedAt`).

## 8. Checklist khi áp dụng cho một trang mới

- [ ] Xác định danh mục có đồng bộ được không (có endpoint list/all ở Hệ thống; id là ObjectId)
- [ ] Xác định field gốc (phản chiếu) và lớp mở rộng (TaiSanApp tự quản) của danh mục
- [ ] Thêm `syncStatus`, `syncedAt` vào document + DTO + mapper; tên mã lỗi `{Entity}SyncedReadOnly`
- [ ] Viết `{Entity}SyncService` dùng `SyncBulkWriter`; endpoint `sync-from-base-index`; đăng ký DI
- [ ] Khóa Update (field gốc + lớp mở rộng) / UpdateStatus / Delete với `Synced` theo mục 4; Create gán `Local`
- [ ] Liệt kê collection tham chiếu danh mục để làm bộ kiểm tra khi xóa (và để dọn dữ liệu cũ)
- [ ] Dữ liệu cũ có id lệch Hệ thống: kiểm tra tham chiếu (chỉ đọc), báo số liệu chờ duyệt, sao lưu, rồi mới dọn/ánh xạ lại. KHÔNG tự chạy
- [ ] FE: service, hook, nút, cột "Nguồn dữ liệu", toast "Tính năng đang phát triển" cho Thêm/Sửa/Xóa
- [ ] FE: dòng `Synced` CHỈ có icon "Xem chi tiết" (không Sửa/Xóa); dòng `Local`/`SourceRemoved` có Sửa + Xóa; Xóa hàng loạt ẩn khi có dòng `Synced` được chọn; nhãn `Local` = "Tạo tại Tài Sản" (kiểm bằng Playwright: hover dòng Synced không có `btn_sua_*`/`btn_xoa_*`)
- [ ] Test thật với Hệ thống: lần 1 thêm; lần 2 unchanged; sửa ở nguồn -> updated; xóa ở nguồn -> `SourceRemoved`; trùng mã với `Local` -> Failed; sync Thành viên không hồi quy
- [ ] Các case cần sửa dữ liệu nguồn (xóa/tạo lại ở nguồn, trùng mã `Local`, nguồn rỗng, sync Thành viên) KHÔNG test trên Hệ thống/DB thật: dùng **DB thử riêng + nguồn giả** (xem mục 9, "Cách test an toàn"). Đủ 5 case: `SourceRemoved` -> `notInSource = 1` rồi tạo lại -> `Synced` và `notInSource = 0`; trùng mã `Local` -> Failed không ghi đè; nguồn rỗng -> không đánh dấu hàng loạt; xóa bản ghi đang có nhân viên tham chiếu -> 409 `{Entity}InUse`; sync Thành viên lần 1 created / lần 2 unchanged
- [ ] Bộ kiểm tra tham chiếu khi xóa: test với tham chiếu từ ÍT NHẤT 1 collection lưu `domainId` dạng ObjectId (vd `taisan_allocation_norms`) chứ không chỉ nhân viên
- [ ] Kiểm tra `GET .../all` của Hệ thống có trả bản ghi `status = 0` không (nếu không, bản ghi ngừng hoạt động ở nguồn sẽ rơi vào `SourceRemoved`)
- [ ] Cập nhật ADR-TS008, PROGRESS.md, submit API doc

## 9. Khác biệt cần nhớ

- Lỗi `*_SYNCED_READONLY` trả HTTP 409 (`ApiResponseHttpMapper` khớp hậu tố). Nhóm `api/base/v1/*` KHÔNG đăng ký FluentValidation nên service tự kiểm đầu vào (kiểm tra trên dữ liệu nguồn thật trước khi đặt luật, vd chức vụ có `level = 0`).
- PUT lên bản ghi `Synced` mà không đổi field gốc và không gửi lớp mở rộng thì trả thành công và KHÔNG ghi lại (chuẩn hóa "" thành null sẽ làm lệch nguồn, lần sync sau báo `updated` oan).
- Bài học kiểm thử: truy vấn `BsonDocument` thô phải khớp `domainId` cả chuỗi lẫn ObjectId; chạy BE bản mới ở cổng tạm phải dùng `ASPNETCORE_ENVIRONMENT=Development` (nếu dùng `DevLocal` sẽ mất `ValidIssuers` và mọi token bị 401); BE tạm có tác vụ nền (nhắc bảo trì) chạy trên cùng DB nên chỉ bật ngắn rồi tắt.

**Cách test an toàn (DB thử riêng + nguồn giả)** — đã dùng để test `SourceRemoved`, trùng mã, nguồn rỗng, sync Thành viên mà không đụng dữ liệu thật:
1. Build BE ra thư mục tạm (`dotnet build -p:UseAppHost=false -o <tmp>`), vì tiến trình dev đang chạy khóa `bin/`.
2. `Program.cs` trên Windows nạp `appsettings.DevLocal.json` SAU CÙNG nên biến môi trường và tham số dòng lệnh KHÔNG đổi được DB/nguồn. Phải sửa **bản sao** `appsettings.DevLocal.json` trong thư mục build tạm: `MongoDbSettings:DatabaseName` -> tên DB thử (vd `Sasuco-Taisan-gd3test`), `ExternalApis:BaseIndexApi` -> nguồn giả (vd `http://localhost:5900`). Không sửa file trong repo; chạy với `ASPNETCORE_ENVIRONMENT=Development`.
3. **Bắt buộc xác nhận trước khi test:** log khởi động phải có `Resolved MongoDB from MongoDbContext: <tên DB thử>`, và `GET` danh mục phải trả `total = 0`. Nếu vẫn ra DB thật thì tắt ngay, không chạy sync.
4. Nguồn giả: server Node nhỏ trả `ApiResponse` + `PagingInfo` cho `/api/base/v1/positions`, `/departments/all`, `/employees`, có endpoint `POST /__set` đổi dữ liệu giữa các bước.
5. Dọn: dừng BE/nguồn giả, xóa file token tạm; DB thử còn lại trên máy chủ Mongo dev phải báo người quản trị xóa (không tự xóa).
6. Test giao diện: Vite riêng cổng khác với `VITE_TAISAN_API_BASE_URL` trỏ BE thử; đường dẫn đúng là `/#/tai-san/danh-muc/{pageId}` (KHÔNG lặp `tai-san/tai-san`); đăng nhập bằng cách đặt `localStorage` `vtn_access_token`, `vtn_token_expires_at` và `vtn_user_permissions` (`{isOwner:true,menus:[]}` nếu token có `HasOwnerPermission = True`), thiếu key quyền thì bị đẩy về dashboard. Kịch bản tạo 1 dòng `Local` qua API để so sánh với các dòng `Synced`, xong xóa mềm.

- Phòng ban/chức vụ giữ `_id` nguồn; nhân viên dùng `sourceId` (đối soát `sourceId` -> `_id` -> `code`).
- Mã tự sinh của bản ghi `Local` nên có tiền tố riêng để không trùng mã Hệ thống về sau (đề xuất, làm cùng nhiệm vụ Thêm).
- Cấu hình: `appsettings.json` để trống `ExternalApis:BaseIndexApi` (chưa cấu hình thì nút trả `BaseIndexSyncSourceNotConfigured`); môi trường dev đã có giá trị.

## 10. Trạng thái từng trang

| Trang | Trạng thái |
|-------|-----------|
| Cơ cấu tổ chức (phòng ban) | Đã code + test thật 13/10/2026 (inbox BE `6acdec014c63d2e13ac15365`, FE `6acdec014c63d2e13ac15367`): BE `DepartmentSyncService` + `POST departments/sync-from-base-index` + `DepartmentReferenceChecker` (quét 17 nơi tham chiếu) + khóa Synced (cả lớp mở rộng); FE nút sync, cột "Nguồn dữ liệu", dòng Synced chỉ Xem chi tiết (dialog chỉ xem), dòng Local/SourceRemoved Sửa + Xóa, Xóa hàng loạt ẩn khi chọn dòng Synced, nhãn "Tạo tại Tài Sản". Sync thật: 4 phòng ban Hệ thống khớp id + 7 field. Đã siết lại 13/10/2026 theo mục 4/7 |
| Thành viên (phòng ban, chức vụ, nhân viên) | Đã có sync (ADR-TS008); phần phòng ban nay gọi `DepartmentSyncService` dùng chung (đã build, chưa test lại nút sync Thành viên). **Xóa nhân viên (22/10/2026):** code FE + BE xong, test đơn vị BE 8 ca + e2e UI thật đạt (5 ca, 1 ca giả lập Synced) — xem mục 11 |
| Vị trí công việc (chức vụ, `/api/base/v1/positions`) | Đã code + test thật 13/10/2026: BE `PositionSyncService` (dùng chung với sync Thành viên) + `POST positions/sync-from-base-index` + `POST/PUT/PATCH status/DELETE` có khóa `Synced` + `PositionReferenceChecker` (quét `taisan_employees.positionId`, `taisan_allocation_norms.positionId`, khớp `domainId` cả hai dạng); FE nút sync, cột "Nguồn dữ liệu", dòng `Synced` chỉ Xem chi tiết, dòng `Local`/`SourceRemoved` Sửa + Xóa (chỉ toast), Xóa hàng loạt ẩn khi chọn dòng `Synced`, nhãn "Tạo tại Tài Sản". Chức vụ không có lớp mở rộng nên cả 6 field là field gốc. Test: API 14 + giao diện 12 trên dữ liệu thật; `SourceRemoved`, trùng mã, nguồn rỗng, xóa có nhân viên, sync Thành viên trên DB thử + nguồn giả (đạt hết). Tài liệu `nc-dong-bo-vi-tri-cong-viec-2026-10-13.md`; báo cáo `docs/Hoantm-tong-hop-bao-cao-test/vi-tri-cong-viec/` và `docs/bao-cao-khi-fix-bugs/vi-tri-cong-viec/`; inbox BE `6acdf3054c63d2e13ac153c7`, FE `6acdf3054c63d2e13ac153c9`. Lưu ý: nhóm `api/base/v1/*` không có validator đăng ký nên kiểm đầu vào trong `PositionService` (`level` 0..4 vì nguồn có `level = 0`). Còn tồn đọng: 404 `/api/notifications/check-login-events` (TaiSanApi chưa có endpoint), DB thử `Sasuco-Taisan-gd3test` cần xóa |
| Các danh mục khác | Chưa làm |

## 11. Xóa nhân viên (màn Thành viên) — thiết kế đã duyệt 22/10/2026

> **Cơ cấu tổ chức + Vị trí công việc (22/10/2026) — XONG FE, test thật đạt:** nc `docs/Nang-cap/nc-xoa-co-cau-to-chuc-vi-tri-cong-viec-2026-10-22.md` (APPROVED). BE không đổi (`DELETE departments/{id}`, `DELETE positions/{id}` + checker đã có). FE: `{X}ApiService.remove`, hook `use{X}.page.delete.ts` theo mẫu Thành viên (Cơ cấu tổ chức xóa hàng loạt TUẦN TỰ, con trước cha; hộp thoại xóa nằm trong `comCoCauToChuc.page.Dialogs.tsx`, Vị trí công việc có `comViTriCongViec.page.DeleteDialogs.tsx`). e2e `co-cau-to-chuc-xoa.spec.ts` + `vi-tri-cong-viec-xoa.spec.ts` 10/10 đạt trên BE dev thật (gồm phòng ban `Synced` thật: UI không Xóa/Sửa, BE 409). Chức vụ `Synced` dev không có nên UI kiểm bằng giả lập. Inbox BE `6ad9c9e1b4095e3d140a8ede` (chỉ xác nhận), FE `6ad9c9e1b4095e3d140a8ee0` còn mở. Chưa commit. Bài học e2e: dòng con của cây có cột "Thuộc" chứa tên cha nên chọn dòng theo `link_ma_<id>`, không theo chữ.

> **Đã code 22/10/2026** (inbox FE `6ad99ba5b4095e3d140a8c5e`, BE `6ad99ba5b4095e3d140a8c5c`):
> - BE: `EmployeeReferenceChecker` (`Services/MasterData/HumanResource`), gọi trong `EmployeeService.DeleteEmployeeAsync` SAU `SupplyReferenceChecker` và `AssetReferenceChecker` (hai checker này đã phủ sẵn vật tư, tài sản, điều chuyển, mất, hủy, đề nghị thanh lý, thanh lý, kiểm kê vật tư/linh kiện, linh kiện — checker mới KHÔNG quét lại). Quét thêm: phiếu cấp phát/thu hồi, yêu cầu tài sản, phiếu sửa chữa, kế hoạch bảo trì, 4 loại lịch kiểm kê (`members.employeeId`), yêu cầu phê duyệt (chỉ chưa kết thúc), cấu hình quy trình duyệt đang bật, `managerId` của vị trí/phòng ban/kho. Chạy song song, đếm tối đa 100/nơi. Test đơn vị: `TaiSanApi.IntegrationTests/Modules/MasterData/EmployeeReferenceCheckerTests.cs` (dựng bộ lọc, không cần Mongo).
> - Cố ý KHÔNG quét: `AssetLoan` (`borrowerId` là khách hàng, không phải nhân viên), `receiverId` của yêu cầu tài sản (phụ thuộc `receiverScope`), `startedBy/completedBy/cancelledBy/checkedBy/countedBy` (có thể là userId), dòng kiểm kê chi tiết (snapshot người giữ, đã phủ qua tài sản).
> - FE: `ThanhVienApiService.remove`, `useThanhVien.page.delete.ts` (xóa 1 dòng + hàng loạt từng dòng), `comThanhVien.page.DeleteDialogs.tsx`; Xóa hàng loạt ẩn khi chọn dòng `Synced`.
> - Đã test thật 22/10/2026 trên UI + BE dev mới (cổng 5808, Mongo dev, dữ liệu E2E tự tạo và tự dọn): `e2e/taisanapp/specs/danh-muc/thanh-vien-xoa.spec.ts` — xóa 1 dòng sạch, bị chặn do là người quản lý vị trí (hộp thoại nêu "vị trí (người quản lý)") rồi gỡ tham chiếu xóa được, xóa hàng loạt 1/3 bị chặn báo đúng tên; chặn đúng khi là người quản lý kho / phòng ban / vị trí và khi là thành viên lịch kiểm kê chưa kết thúc (đường dẫn lồng `members.employeeId`). 9 ca đạt, 1 ca bỏ qua. Dòng `Synced` chỉ kiểm bằng GIẢ LẬP response danh sách: bấm đồng bộ (22/10) không ghi gì vì nguồn không trả nhân viên nào (phòng ban 879 không đổi, nhân viên 0), nên dev KHÔNG thể có nhân viên `Synced` thật; BE chặn `Synced` (409) chưa chạy thật.
> - Chưa kiểm trên Mongo thật: các nơi tham chiếu còn lại (cấp phát, yêu cầu tài sản, sửa chữa, bảo trì, đếm/kiểm kê số lượng/chi tiết, phê duyệt, cấu hình quy trình duyệt) — dựng dữ liệu cần tài sản/quy trình phức tạp hoặc đổi luồng duyệt dùng chung; mới có test dựng bộ lọc. Cũng chưa kiểm ca "phiếu đã kết thúc thì KHÔNG chặn".
> - Chưa làm: `PROGRESS.md`, API doc, đóng inbox, commit.
> - Lưu ý môi trường dev: DB có sẵn ~1025 phòng ban mã `E2E-...` (dữ liệu e2e của các phiên khác, kể cả phía nguồn đồng bộ) — spec không dựa vào "phòng ban không phải E2E".
> - Lưu ý: các nơi có sẵn (`SupplyReferenceChecker`) chặn xóa BẤT KỂ trạng thái phiếu, nên quy tắc "phiếu đã kết thúc không chặn" chỉ đúng cho các nơi checker mới quét; muốn đồng nhất phải sửa `SupplyReferenceChecker` (ngoài phạm vi lần này).

Màn Thành viên là danh sách **nhân viên** (`EmployeeService`); xóa chỉ áp dụng cho dòng nhân viên. Phòng ban/chức vụ có checker riêng và đã chặn xóa khi còn nhân viên giữ `departmentId`/`positionId`; xóa nhân viên không ảnh hưởng phòng ban/chức vụ.

**Hiện trạng BE:** `DeleteEmployeeAsync` đã chặn `Synced` (`EmployeeSyncedReadOnly`), kiểm `SupplyReferenceChecker` + `AssetReferenceChecker.CheckEmployeeAsync` (`usingEmployeeId`, `responsiblePersonId`, `representativeId`, cả trong `holdings`), rồi xóa mềm. Thiếu các nơi tham chiếu khác.

**Quy tắc chặn xóa (đã chốt):**
- CHẶN: tài sản đang giữ; phiếu/biên bản **chưa kết thúc** (cấp phát, điều chuyển, mượn/cho thuê, thanh lý/hủy/mất, sửa chữa, bảo trì, linh kiện, kiểm kê, phê duyệt/workflow); `managerId` của phòng ban, kho, vị trí.
- KHÔNG chặn: phiếu đã hoàn tất/đã hủy; sổ lịch sử (`AssetLedger*`, `SupplyLedgerRow`). Hệ quả chấp nhận: tên người trong phiếu cũ hiển thị trống.
- Loại khỏi phạm vi: field `userId` (KPI, 2FA, audit log, report filter) là id user, không phải id nhân viên.

**BE:** tạo `EmployeeReferenceChecker` theo mẫu `PositionReferenceChecker` (khớp `domainId` và id cả chuỗi lẫn ObjectId, loại `isDeleted`), gộp lại các checker vật tư/tài sản; chạy song song, đếm có giới hạn; lỗi `EmployeeInUse` (409) nêu từng nơi + số lượng. Trước khi code phải xác nhận kiểu field và trạng thái "chưa kết thúc" của từng loại phiếu; kiểm index các field tham chiếu.

**FE:** thêm `ThanhVienApiService.remove`, `handleDelete` gọi `DELETE /api/base/v1/employees/{id}` (hiện đang `toast.info`), hiện toast đúng nội dung BE khi 409; xóa hàng loạt xử lý từng dòng, dòng bị từ chối báo riêng; ẩn Xóa hàng loạt khi chọn dòng `Synced`.
