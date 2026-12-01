# Mẫu bộ tài liệu sinh ra sau khi crawl 1 màn hình

Ba tài liệu dưới đây là output chuẩn của Phase 2. Đặt trong thư mục tài liệu của project đích,
theo cấu trúc thư mục project đó đang dùng (đừng tự tạo cây thư mục mới).

---

## Tài liệu 0 — Kiến trúc (phần liên quan tới màn hình này)

Mục đích: người đọc biết màn hình này **thuộc về đâu** trong hệ thống trước khi đọc thiết kế chi tiết.
**Không chép lại** tài liệu kiến trúc gốc — chỉ ghi phần liên quan + trỏ link.

```markdown
## <Tên màn hình> — vị trí trong kiến trúc

- **Phân hệ / service sở hữu:** <tên service>
- **Ranh giới dữ liệu:** dữ liệu nào service này được GHI, dữ liệu nào chỉ được ĐỌC từ service khác
  (kèm cách đọc: REST client / message / đọc trực tiếp)
- **Phụ thuộc danh mục:** các danh mục màn hình này tham chiếu tới, danh mục nào đã có / chưa có
- **Tài liệu kiến trúc gốc:** <link>

> Nếu màn hình đụng tới dữ liệu do service khác sở hữu → nêu rõ ở đây, vì đó là ràng buộc
> quyết định thiết kế chứ không phải chi tiết kỹ thuật.
```

---

## Tài liệu 1 — Kế hoạch code

Mục đích: người code biết **làm gì, theo thứ tự nào**, và biết **cái gì cố tình chưa làm**.

```markdown
# Kế hoạch code: <Tên màn hình>

**Nguồn tham chiếu:** <url màn hình nguồn>
**Ngày crawl:** <dd/mm/yyyy>
**Kết quả crawl:** `<đường dẫn thư mục out>` (đọc `doi-chieu.md`)

## 1. Đối chiếu field

| # | Field hệ thống nguồn | Field-key API nguồn | Kiểu | Thiết kế phía ta | Trạng thái |
|---|---|---|---|---|---|
| 1 | Mã vật tư | `MaterialCode` | chuỗi | `SupplyCode` | ✅ |
| 2 | Nguồn gốc | `MaterialRootID` | many2one (tự tham chiếu) | `OriginSupplyId` + `OriginSupplyName` | ✅ |
| 3 | Khai báo số tồn ban đầu | `MaterialOpenings` | one2many | collection riêng `<...>` | ⚠️ gap sâu |

Ký hiệu: ✅ đã thiết kế · ⚠️ cần quyết định · ❌ chưa làm được (ghi lý do)

## 2. Quyết định thiết kế (kèm LÝ DO)

### <Quyết định 1>
- **Chọn:** ...
- **Lý do:** ...
- **Đánh đổi đã chấp nhận:** ...
- **Phương án đã cân nhắc nhưng loại:** ... vì ...

> Bắt buộc ghi lý do. Người đọc sau vài tháng không có ngữ cảnh sẽ "sửa lại cho đúng"
> và phá vỡ ràng buộc đã cân nhắc.

## 3. Việc cần làm theo tầng

| Tầng | Việc | Ghi chú |
|---|---|---|
| Document | ... | |
| Repository | ... | |
| DTO Request/Response | ... | |
| Validator | ... | |
| Service | ... | |
| Controller | ... | |

## 4. Chưa làm được / cố tình chưa làm

| Nội dung | Lý do | Cần ai quyết |
|---|---|---|
| Tập giá trị enum "Xác định bảo dưỡng" | Không crawl được option list | FE hoặc chủ dự án |

## 5. Ảnh hưởng tới phần đã có
- Collection/endpoint nào bị đổi? Có phá vỡ tương thích ngược không?
- FE cần cập nhật gì?
```

---

## Tài liệu 2 — Thiết kế CSDL + endpoint

```markdown
# Thiết kế: <Tên Document>

## 1. Collection

**Tên collection:** `<prefix>_<tên>`
**Nghiệp vụ:** <1–2 câu>

| Field | Kiểu | Null? | Index | Mô tả | Nguồn (field-key hệ thống nguồn) |
|---|---|---|---|---|---|
| `Id` | ObjectId | không | PK | | |
| `DomainId` | ObjectId | không | ✓ | phân vùng theo khách hàng | |
| ... | | | | | |

**Quy ước bắt buộc:**
- Field ID tham chiếu luôn đi kèm field Name snapshot (hiển thị không cần join, giữ đúng giá trị
  tại thời điểm ghi nhận).
- Field tính được từ field khác (thành tiền, tổng) **không lưu** — tính ở tầng Service khi map
  Response, tránh lệch khi thành phần thay đổi.
- Enum lưu dạng số nguyên; nếu chưa xác nhận đủ tập giá trị thì lưu chuỗi và ghi rõ là tạm.

## 2. Quan hệ

| Quan hệ | Kiểu | Đích | Cách lưu |
|---|---|---|---|
| ... | many2one | `<collection>` | `<Field>Id` + `<Field>Name` |
| ... | one2many | `<collection con>` | nested list / collection riêng — **nêu lý do chọn** |

## 3. Nested class (nếu có)

| Field | Kiểu | Mô tả |
|---|---|---|

## 4. Endpoint

| Method | Route | Chức năng | Nút tương ứng trên hệ thống nguồn |
|---|---|---|---|
| GET | `/<resource>` | danh sách + phân trang + lọc | lưới danh sách |
| GET | `/<resource>/{id}` | chi tiết (kèm bảng con) | mở bản ghi |
| POST | `/<resource>` | tạo mới | nút "Thêm ..." |
| PUT | `/<resource>/{id}` | cập nhật | nút "Sửa" |
| DELETE | `/<resource>/{id}` | xoá mềm | nút "Xoá" |
| PATCH | `/<resource>/{id}/<hành-động>` | nghiệp vụ riêng | nút "<...>" |

> Cột cuối bắt buộc điền: phải phủ **mọi nút chức năng** ghi ở mục 9 của `doi-chieu.md`,
> không chỉ CRUD. Nút không có endpoint tương ứng → ghi rõ là chưa làm, đừng để trống.

## 5. DTO Request/Response

> Đây là phần **bắt buộc** để tài liệu đủ điều kiện code BE ngay — thiếu phần này, người code còn phải
> tự tra lại `doi-chieu.md`/ảnh để quyết kiểu + validation, tức tài liệu chưa xong việc của nó.
> Nguồn dữ liệu: mục 2b (kiểu nhập, bắt buộc, maxlength) và mục 7 (kiểu + mẫu giá trị từ API thật)
> của `doi-chieu.md`. KHÔNG suy diễn khi không có căn cứ — ghi "cần xác nhận" thay vì đoán.

### `<TenEntity>CreateRequest` — POST `/<resource>`
| Field | Type | Bắt buộc | Validation | Mô tả | Nguồn suy luận |
|---|---|---|---|---|---|
| `name` | string | * | maxlength 200 | Tên ca | mục 2b: dấu `*`, `input maxlength=200` |
| `startTime` | string ("HH:mm") | * | regex `^([01]\d\|2[0-3]):[0-5]\d$` | Giờ bắt đầu ca | mục 7: mẫu `"08:00"` |
| `organizationUnitIds` | string[] (ObjectId) | | rỗng = áp dụng tất cả | Đơn vị áp dụng | mục 7: `OrganizationUnitNames` (one2many) |

> Field bắt buộc lấy từ cột "Bắt buộc" mục 2b (`⭐ có`). Nếu mục 2b rỗng (DOM không khớp) → xác nhận
> bằng ảnh `03-form.png` (dấu `*` đỏ cạnh nhãn), KHÔNG được để trống cột này.

### `<TenEntity>ListItemResponse` — trong GET `/<resource>`
| Field | Type | Mô tả |
|---|---|---|
| `id` | string | Id |
| `code` | string | Mã ca |
| `name` | string | Tên ca |

### `<TenEntity>DetailResponse` — trong GET `/<resource>/{id}`
*(bao gồm `ListItemResponse` + field bổ sung, và các bảng con one2many nếu có)*

## 6. Câu hỏi còn treo
- [ ] ...
```

---

## Nguyên tắc chung cho cả 3 tài liệu

1. **Ghi rõ chỗ chưa chắc chắn.** Tài liệu im lặng về phần chưa xác nhận sẽ bị đọc thành "đã xong" —
   đúng cách mà một màn hình từng được báo "khớp 100%" trong khi vẫn thiếu field.
2. **Mỗi quyết định kèm lý do**, không chỉ kết luận.
3. **Dùng đúng thuật ngữ tiếng Việt của hệ thống nguồn** cho tên nghiệp vụ, để đối chiếu lại dễ.
4. **Trỏ link tới kết quả crawl thô** (`doi-chieu.md`, ảnh) để người đọc kiểm chứng được, không phải
   tin vào diễn giải của agent.
5. **Bài kiểm tra "đủ để code BE":** trước khi coi Tài liệu 2 là xong, tự hỏi — một BE dev đọc riêng
   file này (không mở lại `doi-chieu.md`/ảnh) có viết được Controller + Service + Validator ngay
   không? Nếu có field nào còn thiếu Type hoặc Bắt buộc ở mục 5 (DTO), câu trả lời là CHƯA — quay lại
   bổ sung, đừng để BE dev phải hỏi lại điều tài liệu lẽ ra phải trả lời.
