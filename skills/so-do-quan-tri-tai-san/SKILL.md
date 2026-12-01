---
name: so-do-quan-tri-tai-san
description: Sơ đồ mô hình quản trị tài sản của TaiSanApp - Mã tài sản → Kho/Vị trí → Tình trạng → Người giữ (nhân viên/phòng ban) → Số lượng tài sản con (LÔ), kèm quy tắc bất biến, ví dụ số liệu, ánh xạ dữ liệu/API/giao diện và quy tắc theo từng nghiệp vụ. Dùng khi: cần hiểu hoặc giải thích cách tài sản được quản lý theo kho, vị trí, tình trạng và người giữ, thiết kế/sửa nghiệp vụ có số lượng (cấp phát, thu hồi, điều chuyển, hỏng, mất, sửa chữa, thanh lý, kiểm kê), kiểm tra tính đúng đắn của số liệu tồn kho, hoặc đặt câu hỏi "số lượng này nằm ở kho nào, tình trạng nào, ai đang giữ".
---

# Mô hình quản trị tài sản: Mã tài sản → Kho/Vị trí → Tình trạng → Người giữ → Số lượng

> Tài liệu gốc (BE, `sasuco-taisan`):
> - `TaiSanApi/Docs/Nâng-cấp/20261007-nc_so-luong-theo-kho-va-tinh-trang.md` (kho BaseIndex × tình trạng; mục 9 ghi kết quả kiểm tra thật)
> - `Docs/Nâng-cấp/20261008-nc_tai-san-lo-theo-vi-tri.md` (LÔ theo vị trí × tình trạng × người giữ)
> - `Docs/Nâng-cấp/20261009-nc_lo-nguoi-giu-nhieu-nhieu.md` (quy tắc người giữ, quan hệ nhiều-nhiều)
>
> Đây là bản tóm lược nghiệp vụ để dùng nhanh khi code và khi giải thích. Mục 10 ghi các chỗ code CHƯA khớp quy tắc.

---

## 1. Nguyên lý

Một **Mã tài sản** là một đầu mối quản lý duy nhất, đại diện cho **một hoặc nhiều tài sản con** (số lượng).
Các tài sản con được **phân về các Kho**; trong mỗi kho, kho quản lý **Tình trạng** của các tài sản con; mỗi
tình trạng mang một **Số lượng** cụ thể.

```
 MÃ TÀI SẢN  (duy nhất)                       Tổng số lượng = Q
 │
 ├── KHO A                                    Tổng kho A  = a
 │    ├── Tình trạng 1 ........ x             (x ≥ 1)
 │    └── Tình trạng 2 ........ y             (y ≥ 1)
 │
 └── KHO B                                    Tổng kho B  = b
      └── Tình trạng 1 ........ z             (z ≥ 1)

 Ràng buộc:   x + y + z  =  a + b  =  Q
```

Bốn tầng, mỗi tầng có đúng một trách nhiệm:

| Tầng | Câu hỏi nó trả lời | Ví dụ |
|------|--------------------|-------|
| **Mã tài sản** | Đây là tài sản gì, tổng cộng bao nhiêu? | `00156 - Ghế văn phòng`, Q = 30 |
| **Kho** | Số tài sản con này đang được giữ/quản lý ở đâu? | Kho Hà Tây 2, Kho Hà Nội |
| **Tình trạng** | Trong kho đó chúng đang ở trạng thái nào? | Chưa sử dụng, Đang sử dụng, Hỏng, Đang sửa chữa... |
| **Số lượng** | Có bao nhiêu tài sản con ở đúng (kho, tình trạng) đó? | 12, 8, 10 |

> **Lưu ý "kho":** trong đợt LÔ, chiều chính là **Vị trí tài sản** (`taisan_locations`: Kho 1, Nhà 4.1, Kệ 4.1.2...), còn **kho BaseIndex** bị FE gắn ngầm một kho mặc định nên phần lớn tài sản là "một kho BaseIndex nhiều vị trí". "Kho 1, Kho 2" người dùng nhìn thấy trên màn hình thường là VỊ TRÍ. Xem mục 2b.
>
> **Chốt 15/10/2026 (user xác nhận):** trong TaiSanApp **kho không còn vai trò nào** (nghiệp vụ lẫn phân quyền); chiều quản lý thật là **Vị trí tài sản**. Không có màn tạo kho ở FE, không có bước tự cài kho khi tạo `domainId` mới. Vì vậy `WarehouseId` phải **tùy chọn** ở tài sản và vị trí; FE không tự điền kho mặc định. Các mục về kho ở dưới (nhiều kho, `warehouseStocks`, phân quyền theo kho) chỉ còn là đường cũ để giữ dữ liệu cũ, không phát triển thêm. Xem mục 10, điểm 8.

---

## 2. Ví dụ minh họa

Mã `00156`, tổng **30**, nằm ở 2 kho:

```
00156 - Ghế văn phòng ........................................... Q = 30
│
├── Kho Hà Tây 2 ................................................ 20
│    ├── Chưa sử dụng ............................................ 12
│    ├── Đang sử dụng ............................................  6
│    └── Hỏng ....................................................  2
│
└── Kho Hà Nội .................................................. 10
     ├── Chưa sử dụng ............................................  8
     └── Đang sửa chữa ...........................................  2

Kiểm: (12 + 6 + 2) + (8 + 2) = 20 + 10 = 30 = Q          ✔
Tổng hợp theo tình trạng (toàn mã): Chưa sử dụng 20 · Đang sử dụng 6 · Hỏng 2 · Đang sửa chữa 2
```

Hai cách nhìn trên cùng một dữ liệu:

| Góc nhìn | Đọc từ đâu | Dùng để |
|----------|-----------|---------|
| **Theo kho** (Kho → Tình trạng) | `warehouseStocks` | Biết kho nào còn hàng gì; thao tác nghiệp vụ trong một kho |
| **Theo tình trạng toàn mã** | `statusQuantities` (tổng hợp) | Thống kê, lọc, hiển thị cột "Tình trạng" ở danh sách |

---

## 2b. LÔ và người giữ (loại quản lý theo số lượng)

**Lô là một nhóm tài sản con giống hệt nhau về (vị trí, tình trạng, người giữ)**, không phải một tài sản đơn lẻ.
Hai cây bút cùng Kho 1, cùng Đang sử dụng, cùng do HoaNTM giữ không cần phân biệt từng cây nên chỉ lưu "3".
Tài sản quản lý theo mã (SL = 1) chỉ có 1 lô với SL = 1.

```
Khóa lô = (Vị trí, Tình trạng, Người giữ)         Người giữ = nhân viên HOẶC phòng ban (+ người đại diện nhận hộ)
```

Ví dụ `QT Theo số lượng.00006` Bút Thiên Long, tổng 14:

| Lô | Vị trí | Tình trạng | Người giữ | SL |
|---|---|---|---|---|
| 1 | Kho 1 | Đang sử dụng | HoaNTM (nhân viên) | 3 |
| 2 | Kho 2 | Đang sử dụng | Vũ Long (nhân viên) | 2 |
| 3 | Kho 2 | Chưa sử dụng | (không có) | 9 |

```
Kiểm: 3 + 2 + 9 = 14 = Q   ✔      Theo tình trạng: Đang sử dụng 5 · Chưa sử dụng 9
Theo người giữ: HoaNTM 3 (Kho 1) · Vũ Long 2 (Kho 2)
```

Một mã có thể có cả nhân viên lẫn phòng ban giữ: chúng nằm ở **các lô khác nhau**. Quan hệ là **nhiều-nhiều**: một
người giữ nhiều mã, một mã do nhiều người giữ, ở nhiều vị trí/kho.

Ba góc nhìn trên cùng một dữ liệu lô:

| Góc nhìn | Cách đọc | Trả lời câu hỏi |
|----------|----------|-----------------|
| **Theo người** | Σ lô có người giữ = An | An giữ mã nào, ở đâu, bao nhiêu |
| **Theo mã** | Σ lô của mã X | Tổng, theo vị trí, theo tình trạng, theo người giữ |
| **Theo vị trí/kho** | Σ lô ở vị trí V | Vị trí V đang có gì, ai giữ |

---

## 3. Quy tắc bất biến

1. **Một mã - một đầu mối.** Số lượng không bao giờ nằm ngoài một mã tài sản; không có "tài sản con mồ côi".
2. **Bảo toàn số lượng.** Tổng số lượng của mọi (kho × tình trạng) luôn bằng tổng số lượng của mã. Mọi nghiệp vụ chỉ **dịch chuyển** số lượng giữa các ô (kho, tình trạng), không tự sinh ra hay làm mất số lượng, trừ khi nghiệp vụ đó vốn làm đổi tổng (ghi tăng, thanh lý, mất, hủy...) và được ghi vào Sổ theo dõi.
3. **Chỉ lưu ô có số lượng.** Ô (kho, tình trạng) có số lượng 0 không tồn tại; kho hết hàng tự biến mất khỏi mã.
4. **Tổng hợp là hệ quả, không phải dữ liệu độc lập.** `statusQuantities` luôn được tính lại từ `warehouseStocks` (hoặc từ `holdings` khi tài sản có lô); không ghi riêng.
5. **Kho chính** của mã là kho đang giữ **nhiều số lượng nhất** (dùng cho hiển thị, báo cáo, tương thích cũ).
6. **Tài sản chỉ ở một kho** là trường hợp đặc biệt của mô hình (một kho giữ toàn bộ) - không cần dữ liệu riêng: kho suy ra từ `warehouseId` của tài sản. Dữ liệu cũ vì vậy vẫn đúng mà **không cần migrate**.
7. **Một thao tác - một kho nguồn.** Mỗi dòng nghiệp vụ lấy số lượng từ đúng một kho. Tài sản nhiều kho **bắt buộc chọn kho**; muốn thao tác trên nhiều kho thì tách thành nhiều dòng (hoặc nhiều phiếu).
8. **Ghi nguyên tử, có khoá lạc quan.** Cập nhật đồng thời kho và tình trạng trong một lần ghi; nếu có người khác vừa sửa, đọc lại và tính lại (tối đa 3 lần) rồi mới báo xung đột.
9. **Lô: tổng SL các lô = SL của mã; mỗi lô ≥ 1; không trùng khóa lô; tổng theo tình trạng của các lô = `statusQuantities`.** Lô chỉ áp dụng cho tài sản một kho BaseIndex (`warehouseStocks == null`) và loại đi đường lô (đã có `holdings` hoặc SL > 1).
10. **Chọn lô nguồn:** từ 2 lô đủ điều kiện trở lên mà thao tác một phần thì **bắt buộc chọn lô** (`TAISAN_HOLDING_LOT_REQUIRED`); đúng 1 lô thì tự lấy; lô không đủ SL thì `TAISAN_HOLDING_LOT_INSUFFICIENT`.

---

## 3b. Quy tắc người giữ (chốt 09/10/2026)

1. **Người giữ chỉ do Cấp phát tạo ra** (hoặc nhập "Đã cấp phát" khi thêm mới tài sản đơn). Không phải lúc nào cũng có người giữ: tài sản Chưa sử dụng đem đi bảo dưỡng hoặc sửa chữa thì không có người giữ.
2. Thông lệ (KHÔNG phải bất biến, không có kiểm tra ở BE): lô **Chưa sử dụng không có người giữ**; lô Đang sử dụng thường có người giữ, **trừ cấp phát theo VỊ TRÍ** (`AllocationScope.LOCATION`) cố ý tạo lô Đang sử dụng không người giữ. Vì vậy lô Đang sử dụng không người giữ là hợp lệ và vẫn tính là "đã cấp phát".
3. Cấp phát tạo lô có **nhân viên HOẶC phòng ban** (phòng ban kèm người đại diện nhận hộ). Riêng Điều chuyển có thể gán CẢ người nhận lẫn phòng ban của họ vào cùng một lô nên không có kiểm tra "không cả hai"; `holders` phân loại lô như vậy là nhân viên.
4. Các tình trạng khác (Hỏng, Báo hỏng, Đang sửa chữa, Đề nghị thu hồi, điều chuyển...) **kế thừa người giữ của lô nguồn**, nếu có. Người giữ đi theo lô qua mọi tình trạng tạm và trở lại nguyên vẹn khi lô về Đang sử dụng.
5. Chỉ **Thu hồi** xóa người giữ. Hai ngoại lệ: lô gốc là Đề nghị thanh lý rồi sửa xong (về Chưa sử dụng), và "Không sửa được" (về Chưa sử dụng), đều mất người giữ.
6. Cấp thêm cho người đã có lô cùng (vị trí, tình trạng) thì **gộp lô**; khác người thì **tách lô**.
7. **Người giữ của lô là nguồn sự thật.** Field cấp tài sản (`usingEmployeeId`, `usingDepartmentId`...) chỉ là bản tóm tắt "lần cấp gần nhất".
8. **Đếm "đã/chưa cấp phát" theo SL lô** (`AssetAllocationCounter`): đã cấp phát = lô có người giữ HOẶC đang sử dụng (kể cả không người giữ); chưa cấp phát = lô không người giữ, Chưa sử dụng hoặc Đã đặt chỗ; lô hỏng/mất/thanh lý không người giữ không thuộc nhóm nào. Người quản lý (`ResponsiblePersonId`) KHÔNG tính là đã cấp phát. Báo cáo vị trí, bộ lọc `isAllocated` và bảng chi tiết vị trí dùng chung hàm này nên luôn khớp.

Người giữ của lô đích theo nghiệp vụ (đã đối chiếu code):

| Nghiệp vụ | Người giữ lô đích |
|---|---|
| Cấp phát | Gán người nhận (nhân viên, hoặc phòng ban + người đại diện) |
| Thu hồi | Xóa |
| Đánh dấu hỏng | Giữ |
| Gửi sửa chữa | Giữ |
| Hoàn thành sửa chữa | Về tình trạng gốc và giữ; nếu đích là Chưa sử dụng thì xóa |
| Hủy phiếu sửa chữa | Lùi một chặng, giữ |
| Điều chuyển | Giữ; lô Đang sử dụng đổi sang người nhận nếu phiếu có |

---

## 4. Vòng đời trạng thái trong một kho

Tình trạng của số lượng dịch chuyển **trong cùng kho**, trừ điều chuyển kho:

```
                         Cấp phát                         Thu hồi
   ┌────────────────┐ ───────────────▶ ┌────────────────┐ ──────────▶ (về Chưa sử dụng,
   │ Chưa sử dụng   │                  │ Đang sử dụng   │              cùng kho hoặc kho
   └──────┬─────────┘ ◀─────────────── └──────┬─────────┘              của phiếu thu hồi)
          │            Thu hồi                │
          │ Đánh dấu hỏng                     │ Đánh dấu hỏng / mất
          ▼                                   ▼
   ┌────────────────┐   Sửa chữa    ┌────────────────┐
   │ Hỏng / Báo hỏng│ ────────────▶ │ Đang sửa chữa  │ ──▶ Hoàn thành ──▶ về TÌNH TRẠNG GỐC
   └──────┬─────────┘               └────────────────┘      (gốc Đang sử dụng: giữ người giữ)
          │ Đề nghị thanh lý                                Không sửa được ──▶ Chưa sử dụng
          ▼                                                 Hủy phiếu ──▶ lùi một chặng (Hỏng)
   ┌────────────────┐   Duyệt   ┌────────────────┐
   │ Chờ thanh lý   │ ────────▶ │ Đã thanh lý    │   (giảm tổng số lượng của mã)
   └────────────────┘           └────────────────┘

   Điều chuyển kho:  (Kho A, tình trạng T, n)  ──▶  (Kho B, tình trạng T, n)
                     Tổng mã không đổi; kho A giảm n, kho B tăng n.
```

Tình trạng gốc được truy ngược qua ghi nhận `TemporaryStatusMoves` (Hỏng, Báo hỏng, Đề nghị thu hồi là tình trạng
trung gian nên truy tiếp): lô gốc Đang sử dụng đi hỏng rồi sửa xong sẽ về **Đang sử dụng**, đúng người giữ cũ; lô gốc
Chưa sử dụng về Chưa sử dụng; gốc Đề nghị thanh lý về Chưa sử dụng. Dữ liệu cũ không có ghi nhận: mặc định Đang sử dụng.

---

## 5. Quy tắc theo nghiệp vụ

| Nghiệp vụ | Lấy số lượng từ (kho, tình trạng) | Kết quả | Ghi chú kho |
|-----------|-----------------------------------|---------|-------------|
| **Cấp phát** | Kho chọn · *Chưa sử dụng* | → *Đang sử dụng* (cùng kho), **gán người giữ** | Mỗi kho một dòng phiếu |
| **Thu hồi** | Kho chọn · *Đang sử dụng / Đề nghị thu hồi* | → *Chưa sử dụng*, **xóa người giữ** | Về kho của phiếu thu hồi nếu có, không thì ở lại kho nguồn |
| **Điều chuyển** | Kho đi · tình trạng được chọn | Kho đi giảm, kho đến tăng, **giữ nguyên tình trạng** | Thực hiện khi phiếu hoàn tất, không khi tạo |
| **Cho mượn / Trả** | Kho chọn · *Chưa sử dụng* | → *Cho mượn*; trả → về *cùng kho cũ* | Khi trả, mỗi kho nhận lại đúng phần đã mượn |
| **Đánh dấu hỏng** | Kho chọn · *Chưa sử dụng / Đang sử dụng...* | → *Hỏng / Báo hỏng*, **giữ người giữ** | Một lần một kho; hỏng thêm kho khác thì thao tác lại |
| **Đánh dấu mất / Hủy** | Kho chọn · tình trạng được phép | → *Mất / Hủy* (giảm số lượng dùng được) | Mỗi kho một yêu cầu |
| **Sửa chữa** | Kho chọn · *Hỏng / Báo hỏng...* | → *Đang sửa chữa*; xong → về **tình trạng gốc** | **Mỗi phiếu một kho** (đường kho); đường lô chọn lô tường minh |
| **Đề nghị thanh lý** | Kho chọn · tình trạng được phép (thường *Hỏng*) | → *Chờ thanh lý* → *Đã thanh lý* | **Mỗi phiếu một kho** |
| **Bảo dưỡng** | - | Không áp dụng cho loại quản lý **theo số lượng** | Chỉ loại quản lý theo mã (số lượng 1, một kho) |
| **Kiểm kê** | Kho được kiểm | Ghi nhận chênh lệch tại đúng kho bị lệch | Kho không kiểm giữ nguyên |

Nguyên tắc chung khi thiết kế nghiệp vụ mới: **xác định ô nguồn (kho/vị trí, tình trạng, người giữ) → ô đích → kiểm đủ số lượng ở ô nguồn → ghi một lần nguyên tử → ghi Sổ theo dõi** (có kho đi/kho đến và người giữ trước/sau).

---

## 6. Phân quyền theo kho

> **Hiện trạng 15/10/2026:** phần này là đường cũ, **gần như không chạy thật**. `UserScope` chỉ áp `WarehouseIds` (không áp `SiteIds`/`DepartmentIds`); FE `PhanQuyenDuLieuPage` chỉ là trang giữ chỗ ("Tính năng đang được phát triển"). Phân quyền đang chạy thật là quyền trang/chức năng từ SSO (`[JwtAuthorize]` + `pageCode`, `PermissionMapping.TaiSan.ts`).

Người dùng bị giới hạn kho chỉ thấy phần của mình:

- **Thấy mã** nếu mã có số lượng ở **ít nhất một kho được phép**.
- Mọi con số hiển thị (tổng, theo tình trạng, báo cáo) chỉ **cộng các kho được phép**; kho không được phép bị ẩn hoàn toàn.
- Vì vậy `total` của `warehouse-stocks` có thể nhỏ hơn `quantity` của mã khi người xem chỉ thấy một phần các kho; cờ `isConsistent` vẫn tính trên **toàn bộ** kho (không phụ thuộc quyền xem).

---

## 7. Ánh xạ kỹ thuật

### 7.1 Dữ liệu (TaiSanApi / MongoDB)

```
AssetDocument
├── quantity                    Tổng số lượng của mã (Q)
├── warehouseId / warehouseName Kho chính (kho giữ nhiều nhất) - tương thích cũ
├── warehouseStocks[]           NGUỒN SỰ THẬT theo kho   (null = một kho, suy từ warehouseId)
│    └── { warehouseId, warehouseName, statuses[] }
│         └── statuses[]  = { status, quantity }
├── holdings[]                  NGUỒN SỰ THẬT theo LÔ (chỉ khi warehouseStocks == null; null = chưa có lô, suy lazy)
│    └── { locationId, locationName, status, quantity,
│           usingEmployeeId/Name, usingDepartmentId/Name, representativeId/Name }
├── usingEmployee* / usingDepartment* / representative* / usageScope
│                               Bản TÓM TẮT cấp tài sản ("lần cấp gần nhất"), KHÔNG phải nguồn sự thật người giữ
└── statusQuantities[]          TỔNG HỢP theo tình trạng toàn mã (suy ra, không ghi riêng)
     └── { status, quantity }
```

Mọi thay đổi số lượng đi qua cổng ghi: `AssetStatusQuantityWriter` (theo kho), `AssetHoldingWriter` (theo lô), dùng các
hàm thuần của `AssetStatusQuantityHelper` và `AssetHoldingHelper` (tính, tổng hợp, kiểm bất biến, chọn lô, chuyển lô) -
không nghiệp vụ nào tự ghi số lượng. Tài sản cũ chưa có `holdings` được suy **lazy** (1 lô mỗi nhóm tình trạng, người giữ
cấp tài sản chỉ gán cho nhóm Đang sử dụng); chỉ khi một thao tác lô thành công thì `holdings` mới được ghi xuống.

### 7.2 API

| Mục đích | Endpoint |
|----------|----------|
| Xem số lượng theo kho rồi tình trạng | `GET /api/taisan/v1/assets/{id}/warehouse-stocks` |
| Xem tổng hợp theo tình trạng | `GET /api/taisan/v1/assets/{id}/status-quantities` |
| Xem lô (vị trí, tình trạng, người giữ, SL) | `GET /api/taisan/v1/assets/{id}/holdings` |
| Danh sách (có `warehouseCount`, `locationNames`, `managementMethod`) | `GET /api/taisan/v1/assets` |
| Thao tác theo kho | Các request cấp phát, thu hồi, mượn, hỏng, mất/hủy, sửa chữa, thanh lý, kiểm kê nhận thêm `warehouseId` (ở cấp dòng hoặc cấp request) |
| Thao tác theo lô | Item của cấp phát, thu hồi, điều chuyển, sửa chữa, đánh dấu hỏng nhận thêm `lots: [{ locationId, status, quantity }]` |

Mã lỗi riêng của mô hình:

| Mã | HTTP | Ý nghĩa |
|----|------|---------|
| `TAISAN_WAREHOUSE_REQUIRED` | 400 | Tài sản nhiều kho nhưng thao tác không chỉ rõ kho |
| `TAISAN_WAREHOUSE_STOCK_INSUFFICIENT` | 409 | Kho được chọn không đủ số lượng ở tình trạng cần thao tác |
| `TAISAN_STATUS_QUANTITY_CONFLICT` | 409 | Số lượng vừa bị người khác thay đổi - tải lại và thử lại |
| `TAISAN_HOLDING_LOT_REQUIRED` | 400 | Nhiều lô đủ điều kiện mà thao tác một phần không chọn lô |
| `TAISAN_HOLDING_LOT_INSUFFICIENT` | 409 | Lô không đủ SL hoặc không thuộc nhóm tình trạng được phép |

> Đã làm (nc 09/10): `holders` (người giữ theo lô kèm SL), `locationQuantity` và `holderQuantity` ở danh sách `GET /assets`; bộ lọc `holderEmployeeId` / `holderDepartmentId` (tài sản có LÔ do người đó giữ; `responsiblePersonDepartmentId` cũng đã đổi sang người GIỮ thuộc phòng ban); người nhận/vị trí THEO DÒNG của phiếu cấp phát (`AllocationItemRequest.EmployeeId/DepartmentId/RepresentativeEmployeeId/LocationId`); phiếu THU HỒI theo nhân viên/phòng ban không còn bắt buộc người nhận cấp phiếu (thu hồi hàng loạt). Báo cáo "Cấp phát - Thu hồi" đếm theo SL lô: vị trí (`AssetAllocationCounter`), nhân viên/phòng ban (`AssetHolderCounter`, `CountByHolderAsync`). Đã HỦY: mã lỗi `TAISAN_HOLDING_HOLDER_REQUIRED` / `TAISAN_HOLDING_HOLDER_CONFLICT` (xem 3b). Chưa làm: bộ lọc cột của danh sách (`SearchAssetQuery` chưa nhận `Filters[]`), BE-1b (`isTakenOutside`, `sharedEmployeeIds`, `attachmentFileIds` theo dòng).

### 7.3 Giao diện (FE TaiSanApp)

| Màn hình | Cách thể hiện |
|----------|---------------|
| Chi tiết tài sản → "Chi tiết tài sản" | Mỗi dòng là một cặp (kho, tình trạng) hoặc một lô; cột **Kho** chỉ hiện khi mã nằm từ 2 kho trở lên; cảnh báo nếu `isConsistent = false` |
| Cấp phát / Thu hồi | Bảng theo (kho, tình trạng) hoặc bảng chọn lô; mỗi kho gửi thành một dòng phiếu |
| Đánh dấu mất | Bảng chọn số lượng theo (kho, tình trạng); mỗi kho một yêu cầu |
| Đánh dấu hỏng, Đề nghị thanh lý, Sửa chữa | Ô **Kho** (mỗi phiếu một kho); bảng tình trạng dựng theo kho đã chọn; đường lô dùng bảng chọn lô |
| Thao tác **hàng loạt** với tài sản nhiều kho | Hiện chưa hỗ trợ (hỏng, thanh lý, sửa chữa): chặn kèm thông báo, yêu cầu thao tác từng tài sản |

Tài sản chỉ ở một kho: giao diện **giữ nguyên như trước** (không hiện cột/ô Kho).

---

## 8. Danh sách kiểm tra khi code hoặc review nghiệp vụ có số lượng

- [ ] Mọi thay đổi số lượng đi qua cổng ghi chung, không ghi trực tiếp `statusQuantities`.
- [ ] Đã xác định rõ **kho nguồn** và **kho đích** (nếu có); tài sản nhiều kho không gửi thiếu kho.
- [ ] Đã **tiền kiểm đủ số lượng** ở ô nguồn *trước khi* ghi bất kỳ dòng nào (nhiều dòng: kiểm hết rồi mới ghi).
- [ ] Sau thao tác: tổng (kho × tình trạng) = tổng mã (hoặc đổi đúng bằng số lượng nghiệp vụ đã ghi).
- [ ] Sổ theo dõi ghi **kho đi → kho đến**, tình trạng trước/sau và **người giữ trước/sau**.
- [ ] Phân quyền theo kho áp dụng cho cả danh sách, chi tiết, báo cáo.
- [ ] Mã lỗi theo kho được ánh xạ đúng HTTP (không rơi về 500).
- [ ] Tài sản chỉ một kho vẫn chạy y như cũ (không cần dữ liệu mới).
- [ ] Có test: một kho, nhiều kho, thiếu kho, kho không đủ hàng, thao tác đồng thời.
- [ ] **Người giữ:** lô Chưa sử dụng không có người giữ; lô Đang sử dụng không người giữ chỉ do cấp phát theo vị trí (hợp lệ); lô có cả nhân viên lẫn phòng ban có thể xuất hiện từ Điều chuyển (hợp lệ).
- [ ] **Người giữ đi theo lô** qua hỏng/sửa/điều chuyển; chỉ Thu hồi (và hai ngoại lệ ở 3b) xóa.
- [ ] **Nhiều lô:** chọn lô tường minh khi thao tác một phần (REQUIRED); gộp lô cùng khóa, tách lô khác người.
- [ ] Có test: người giữ nhiều-nhiều (một người nhiều mã, một mã nhiều người), thu hồi một phần, hỏng → sửa → xong về đúng người.
- [ ] Bộ lọc "đã cấp phát" và báo cáo vị trí tính theo **SL lô** qua `AssetAllocationCounter`, không theo `ResponsiblePersonId`.

---

## 9. Thuật ngữ

| Thuật ngữ | Nghĩa |
|-----------|-------|
| **Mã tài sản** | Đầu mối quản lý duy nhất; có thể gồm nhiều tài sản con |
| **Tài sản con / số lượng** | Từng đơn vị cụ thể thuộc một mã |
| **Kho** | Nơi giữ và quản lý một phần số lượng của mã |
| **Vị trí** | Cây `taisan_locations` (Kho 1, Nhà 4.1, Kệ 4.1.2); chiều chính của lô |
| **Tình trạng** | Trạng thái của một nhóm tài sản con trong một kho |
| **Ô (kho, tình trạng)** | Đơn vị nhỏ nhất mang số lượng ở đường kho; tổng mọi ô = tổng mã |
| **Lô** | Nhóm tài sản con giống hệt nhau về (vị trí, tình trạng, người giữ); đơn vị mang số lượng ở đường lô |
| **Người giữ** | Nhân viên hoặc phòng ban (kèm người đại diện) đang giữ lô; chỉ do Cấp phát tạo |
| **Gộp lô / Tách lô** | Cấp thêm cho cùng người ở cùng (vị trí, tình trạng) thì gộp; khác người thì tách |
| **Lô lazy** | Lô suy ra từ tài sản cũ chưa có `holdings`; chỉ để đọc cho tới khi có thao tác lô |
| **Tình trạng gốc** | Tình trạng trước khi vào luồng tạm (hỏng, sửa...), truy ngược qua `TemporaryStatusMoves` |
| **Kho chính** | Kho giữ nhiều số lượng nhất của mã |
| **Bảo toàn số lượng** | Quy tắc tổng các ô/lô luôn bằng tổng mã |

---

## 10. Chỗ lệch đã biết (code chưa khớp quy tắc; xóa từng mục khi đã sửa)

Cập nhật 09/10/2026, theo `20261009-nc_lo-nguoi-giu-nhieu-nhieu.md`. Mục này ghi **hiện trạng code**, không phải quy tắc.

1. ~~Lọc `isAllocated` và báo cáo vị trí đếm theo `ResponsiblePersonId` và theo tài sản~~ **ĐÃ SỬA 09/10/2026:** đếm theo SL lô (`AssetAllocationCounter`, xem 3b điểm 8). Còn lưu ý hiệu năng: tính trong bộ nhớ trên toàn bộ tài sản của domain, chưa đo trên dữ liệu lớn.
2. **Tài sản nhiều kho BaseIndex (`warehouseStocks != null`) không chia lô:** người giữ chỉ là thuộc tính cấp tài sản, bị `ApplyAllocateHolder` ghi đè bằng người nhận mới nhất, và chỉ bị xóa khi không còn SL Đang sử dụng ở kho nào. Cấp 20 ở Kho A cho An rồi 10 ở Kho B cho Bình thì thuộc tính chỉ còn Bình. Sổ theo dõi vẫn ghi từng lần. Mức độ thực tế của dữ liệu chưa đo.
3. **Lô lazy của tài sản cũ** chỉ gán người giữ cho nhóm Đang sử dụng; tài sản cũ ở Hỏng/Đang sửa không có người giữ trong lô dù trước đó có.
4. ~~Danh sách chưa có dữ liệu "ai giữ bao nhiêu"~~ **ĐÃ SỬA 09/10/2026:** `AssetListItemResponse.Holders` (BE) và cột người dùng của danh sách (FE) đọc theo lô. Còn: tài sản đơn chiếc và nhiều kho BaseIndex có `holders = null` nên vẫn hiển thị field cấp tài sản; bộ lọc cột người giữ vẫn lọc theo field cấp tài sản.
5. ~~Chưa có truy vấn theo người giữ~~ **ĐÃ SỬA 09/10/2026:** `holderEmployeeId`/`holderDepartmentId` (xem 7.2). Bộ lọc cũ `usingDepartmentId`/`responsiblePersonId` vẫn lọc theo field cấp tài sản (người nhận mới nhất / người quản lý): dialog Thu hồi/Cấp phát theo nhân viên và dialog thu hồi mở từ trang chi tiết đã được chuyển sang người giữ theo lô (xem FE nc mục 16).
5b. **Bộ lọc cột của danh sách tài sản (`filters`) bị BE bỏ qua:** `SearchAssetQuery` không có property nhận `Filters[]` nên lọc theo cột (kể cả "Nhân viên/Phòng ban sử dụng") không có tác dụng. Cần `AssetColumnFilters` ở BE (như `AssetLedgerColumnFilters`), cột người giữ lọc theo lô.
6. **Không có bất biến người giữ trong `CheckInvariant`/`IsConsistent`** (chỉ kiểm tổng, SL ≥ 1, không trùng khóa, tổng theo tình trạng) và **cố ý không thêm** (quyết định 09/10/2026): lô Đang sử dụng không người giữ (cấp theo vị trí) và lô có cả nhân viên lẫn phòng ban (Điều chuyển) đều hợp lệ.
7. Hai ngoại lệ ở 3b.5 đã đúng với code (`NormalizeOrigin` đổi Đề nghị thanh lý thành Chưa sử dụng; `RestoreMode.Discard` về `fixedTo`). Nếu nghiệp vụ muốn giữ người giữ ở hai trường hợp này thì phải đổi code.
8. **Kho đang bị bắt buộc dù không còn vai trò (chốt 15/10/2026, inbox BE task 6ad05422590ef87ed9688f49):** `CreateAssetRequestValidator` (`AssetCoreValidators.cs:23`, có từ 15/09/2026) và validator tạo Vị trí ("Vị trí nội bộ phải thuộc về một kho") bắt buộc `WarehouseId`; Nhập Excel (`AssetImportService.cs:331`) báo lỗi khi vị trí chưa gắn kho. FE phải tự lấy kho mặc định (`resolveDefaultWarehouseId` ở Thêm tài sản và Thêm hàng loạt theo mã; `ViTriApiService` ở Vị trí). Hướng xử lý: BE bỏ bắt buộc ở 3 chỗ (lưu `null`, không lưu `''` vì cột `ObjectId`), rồi FE gỡ phần tự điền. "Nhập từ danh mục gốc" (`import-from-base`) là code chết ở cả hai phía (BE trả `NotImplemented`, FE không có cửa mở `TaiSanImportFromBaseDialog`) nên không nằm trong phạm vi. Báo cáo (`IsWarehouseVisible`) và in (`RestrictToWarehouses`) đang loại tài sản không kho với người dùng có `UserScope`, trong khi danh sách/chi tiết/lô cho thấy — lỗi tiềm ẩn nhỏ, chỉ xuất hiện khi tenant thật sự cấu hình `UserScope` theo kho.
