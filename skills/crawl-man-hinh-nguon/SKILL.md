---
name: crawl-man-hinh-nguon
description: "Crawl chi tiết 1 màn hình của hệ thống nguồn bằng Playwright đủ 3 lớp (lưới danh sách + form thêm/sửa + popup dòng con) kèm bắt network API để lấy ĐỦ field, đặc biệt field ID tham chiếu (many2one) và field danh sách (one2many); sau đó sinh bộ tài liệu chuẩn (kiến trúc, kế hoạch code, thiết kế CSDL + endpoint) và cập nhật ngược bảng kế hoạch. Dùng khi: crawl màn hình hệ thống nguồn, lấy field từ MISA/Odoo, clone màn hình tham khảo, quét field form chi tiết, rà field còn thiếu so với hệ thống nguồn, sinh tài liệu thiết kế từ màn hình tham chiếu. Đây là Phase 2 — dừng ở tài liệu thiết kế, KHÔNG code."
---

# Crawl màn hình hệ thống nguồn & sinh tài liệu thiết kế

> Phase 2 của quy trình 2 phase. Input là 1 (hoặc 1 lô) dòng trong bảng kế hoạch do
> [`khao-sat-he-thong-nguon`](../khao-sat-he-thong-nguon/SKILL.md) lập ra.
> Output là bộ tài liệu thiết kế + bảng kế hoạch được cập nhật ngược.
>
> **Skill này DỪNG Ở TÀI LIỆU.** Không viết code nghiệp vụ, không build, không test API.

---

## 🎯 Nguyên tắc cốt lõi: crawl thiếu lớp nào, sót field lớp đó

Đây là bài học trả giá bằng 3 lần "tưởng xong nhưng vẫn thiếu field" trên cùng một dự án:

| Chỉ crawl tới | Hậu quả thật đã xảy ra |
|---|---|
| Lưới danh sách | Sót `Nguồn gốc`, `Quy cách`, `Ngày thêm` — field **chỉ có trong form**, không hiển thị thành cột |
| Lưới + form | Sót cấu trúc **từng dòng** của bảng con (bảng rỗng không lộ field cho tới khi bấm "Thêm dòng") |
| Đọc DOM, bỏ network | Không biết field nào là **ID tham chiếu**, field nào là **danh sách** → thiết kế sai mô hình dữ liệu |

Và bài học đắt nhất: một khối "Khai báo số tồn ban đầu" tưởng là field phụ, hóa ra chứng minh hệ thống
nguồn quản lý tồn kho **đa vị trí** — sai lệch mô hình dữ liệu ở tầng gốc, không phải chuyện thiếu 1 cột.
**Field lạ thường là dấu hiệu của mô hình dữ liệu khác, không phải chi tiết nhỏ.**

---

## 📋 Checklist tiến trình (đánh dấu `[x]` theo thời gian thực)

| # | Bước | Trạng thái |
|---|------|------------|
| 1 | Pre-flight: đủ input + session còn hạn | ⬜ |
| 2 | Bước 1: Chạy script crawl 3 lớp | ⬜ |
| 3 | Bước 2: **Đọc `doi-chieu.md` + XEM TẤT CẢ ẢNH** | ⬜ |
| 4 | Bước 3: Phân loại field + phát hiện gap thiết kế | ⬜ |
| 5 | Bước 4: 🚦 GATE — gap sâu thì DỪNG HỎI, gap nông thì tự quyết | ⬜ |
| 6 | Bước 5: Sinh bộ tài liệu (kiến trúc / kế hoạch code / CSDL + endpoint + DTO) — đạt gate "đủ để code BE" | ⬜ |
| 7 | Bước 6: Cập nhật ngược bảng kế hoạch Phase 1 | ⬜ |
| 8 | Bước 7: Báo cáo kết quả | ⬜ |

> Đầu phiên đồng bộ checklist vào todo list. Còn ⬜ → phiên CHƯA HOÀN THÀNH.

---

## Input

Từ `$ARGUMENTS` hoặc từ bảng kế hoạch Phase 1:
- **Tên màn hình** + **URL danh sách** (bắt buộc)
- **Cách mở form**: text nút thêm, hoặc URL trang form
- **File session** `auth.json`
- **Đường dẫn bảng kế hoạch** để cập nhật ngược

Thiếu URL hoặc session → dừng hỏi. Không tự đoán route.

---

## Bước 1 — Chạy script crawl 3 lớp

Chạy với **cwd là thư mục có cài Playwright** (trong Sasuco: `Sasuco-web`).

```bash
node <skill>/scripts/crawl-man-hinh.mjs \
  --url "https://he-thong-nguon.vn/danh-sach-x" \
  --auth exports/khao-sat-x/auth.json \
  --out exports/khao-sat-x/man-hinh/<slug-màn-hình> \
  --nut-them "Thêm vật tư" \
  --nut-them-dong "Thêm dòng,Thêm nội dung"
```

| Tham số | Bắt buộc | Mô tả |
|---|---|---|
| `--url` | Có | URL màn danh sách |
| `--auth` | Có | File session |
| `--out` | Có | Thư mục kết quả riêng cho màn hình này |
| `--nut-them` | Nên | Text chính xác nút mở form. Bỏ trống → script tự dò (`Thêm`, `Thêm mới`, `Tạo mới`, `Add`) |
| `--url-form` | | Dùng thay `--nut-them` khi form là trang riêng |
| `--nut-them-dong` | Nên | Text nút thêm dòng trong bảng con, cách nhau bằng dấu phẩy |
| `--tabs` | | Các tab trên màn danh sách cần quét, cách nhau bằng dấu phẩy |
| `--tabs-form` | | Các tab **bên trong form thêm/sửa** cần quét (vd "Thiết lập nâng cao"), khác `--tabs`. Field mỗi tab tự gộp vào báo cáo chính |
| `--nut-cot-an` | | Nút hiện cột ẩn (mặc định `Thiết lập`) |
| `--loc-api` | | Regex lọc URL API muốn ghi log (mặc định: mọi JSON cùng origin) |
| `--cho` | | ms chờ SPA render (mặc định 6000, tăng nếu hệ thống chậm) |
| `--headed` | | Hiện trình duyệt để debug khi script không mở được form |

**Output:** `doi-chieu.md` (đọc trước), `ket-qua.json`, `network.json`, `anh/*.png`.

**Script không mở được form?** Chạy lại với `--headed` để nhìn, thường do: text nút khác dự đoán,
nút nằm trong dropdown, hoặc cần chọn 1 dòng trước. Sửa tham số rồi chạy lại — đừng bỏ qua lớp 2.

---

## Bước 2 — Đọc báo cáo đối chiếu VÀ xem ảnh

1. Đọc `doi-chieu.md`. Chú ý nhất **mục 3 — "Chỉ có trên form, không có trên lưới"**: đây đúng là
   nhóm field từng bị sót trong quá khứ.
2. **Mở tất cả ảnh trong `anh/` và nhìn bằng mắt.** Không phải bước cho có:
   - Bố cục khối lồng nhau, bảng rỗng, field disabled, nhóm field theo section — DOM heuristic
     luôn sót, ảnh thì không.
   - Nhiều phát hiện quan trọng nhất trong quá khứ đến từ việc *nhìn ảnh*, không phải đọc JSON.
3. Nếu `doi-chieu.md` mục 5 có bảng con nhưng mục 6 rỗng → **chạy lại** với `--nut-them-dong` đúng text.

---

## Bước 3 — Phân loại field & phát hiện gap thiết kế

Với mỗi field trong mục 7 của `doi-chieu.md` (schema từ API — **nguồn đáng tin nhất về tên field**):

### many2one — field ID tham chiếu
Dấu hiệu: `XxxID` đi kèm `XxxName`/`XxxCode`.

Thiết kế tương ứng: lưu **cả Id và Name snapshot**. Lý do: Name dùng để hiển thị mà không phải join
lại, và giữ đúng giá trị tại thời điểm ghi nhận kể cả khi bản ghi gốc đổi tên sau này.

Phải trả lời: ID này trỏ tới **danh mục nào** đang có, hay là danh mục **chưa tồn tại**? Nếu chưa tồn
tại → đó là hạng mục công việc mới, ghi rõ vào kế hoạch code, đừng lặng lẽ bỏ qua.

### one2many — field danh sách
Dấu hiệu: giá trị là mảng, hoặc tên số nhiều + giá trị null, hoặc thấy bảng con trên form.

Phải quyết định: **nested list trong Document** hay **collection riêng**?
- Nested: số dòng ít, luôn đọc/ghi cùng bản ghi cha, không cần truy vấn độc lập.
- Collection riêng: cần truy vấn/tổng hợp độc lập, số dòng lớn, hoặc có nghiệp vụ riêng trên từng dòng.

⚠️ Nếu form **có** bảng con mà API bản ghi trắng **không có** field list tương ứng → hệ thống nguồn
lưu khối đó ở nơi khác. Đây là tín hiệu mạnh của quyết định thiết kế cần cân nhắc kỹ (xem GATE).

### Enum / dropdown
Script ghi lại tên enum bắt được (mục 8). **Đừng cố click-scrape danh sách option bằng DOM** —
cách này đã thất bại nhiều lần trên UI phức tạp (popup portal, option render ảo, bị che khuất),
tốn rất nhiều thời gian mà không ra kết quả.

Thứ tự ưu tiên để lấy tập giá trị enum:
1. Tìm trong `network.json`: API danh mục/option thường được gọi khi mở dropdown.
2. Tìm tên enum trong cấu hình cột (mục 8) rồi tra API tương ứng.
3. Không lấy được → **thiết kế field dạng chuỗi tự do**, ghi rõ trong tài liệu là "chưa xác nhận đủ
   tập giá trị", và nêu là câu hỏi cho FE/chủ dự án. Ép vào enum khi chưa biết đủ giá trị rủi ro
   hơn nhiều so với để chuỗi rồi siết sau.

### Cột chỉ có trên lưới (mục 4)
Thường là field **tính runtime** (Thành tiền, Tổng, số lượng theo trạng thái). Mặc định **không lưu
vào Document** — tính ở tầng Service khi map Response, để tránh lệch dữ liệu khi thành phần đổi.
Ghi rõ lựa chọn này trong tài liệu thiết kế.

### Validation cho từng field (bắt buộc — nguồn cho DTO Request)
Đây là bước hay bị bỏ qua nhất, nhưng thiếu nó thì tài liệu **chưa đủ để code BE** — người code sẽ
phải tự đoán field nào bắt buộc, kiểu gì, dài tối đa bao nhiêu.

Với mỗi field sẽ vào Request DTO, xác định 2 việc bằng **bằng chứng cụ thể**, không suy đoán:

1. **Bắt buộc hay không** — đọc cột "Bắt buộc" ở mục 2b của `doi-chieu.md` (script tự phát hiện dấu
   `*` cạnh nhãn). Nếu mục 2b rỗng (DOM không khớp cấu trúc form-group của hệ thống này — đã gặp
   thật với vài hệ thống) → **mở ảnh `03-form.png` xem bằng mắt** dấu `*` đỏ, đừng bỏ trống.
2. **Kiểu dữ liệu + ràng buộc** — ưu tiên mẫu giá trị thật ở mục 7 của `doi-chieu.md` (script đã suy
   `typeof` + in mẫu giá trị cho mọi field vô hướng). Kiểu input/maxlength ở mục 2b là nguồn phụ khi
   API không lộ field đó. Giờ/ngày dạng chuỗi (`"08:00"`) → ghi rõ format, đừng chỉ ghi "string".

Không tìm được bằng chứng nào cho 1 field cụ thể → ghi "cần xác nhận" trong tài liệu, đừng đoán liều
rồi ghi như thể đã chắc chắn.

---

## Bước 4 — 🚦 GATE: gap nông tự quyết, gap sâu dừng hỏi

| Loại gap | Ví dụ thật | Xử lý |
|---|---|---|
| **Nông** — thêm field độc lập, không đổi mô hình | Thiếu `Quy cách`, `Điều kiện bảo hành`, `Người mua` | Tự quyết, ghi thẳng vào tài liệu |
| **Sâu** — đổi mô hình dữ liệu / quan hệ / ảnh hưởng nhiều collection | Tồn kho đa vị trí (1 SKU ↔ N vị trí); cấu hình lặp lịch nhúng trên bản ghi thay vì bảng kế hoạch riêng | 🔴 **DỪNG, trình bày 2–3 phương án kèm đánh đổi, chờ quyết định** |

Dấu hiệu nhận biết gap sâu:
- Một field/bảng con hàm ý quan hệ **1-nhiều** ở chỗ thiết kế hiện tại đang là **1-1**.
- Khối chức năng nhúng trong bản ghi mà hệ thống đích đang tách thành nghiệp vụ riêng (hoặc ngược lại).
- Sửa nó kéo theo ≥ 2 Document/collection khác.

Khi dừng hỏi: nêu **tác động** và **đánh đổi**, đừng chỉ hỏi "làm A hay B". Kèm phương án khuyến nghị.

---

## Bước 5 — Sinh bộ tài liệu

Ba loại tài liệu, cấu trúc đầy đủ xem [`references/mau-tai-lieu.md`](./references/mau-tai-lieu.md):

| # | Tài liệu | Nội dung cốt lõi |
|---|---|---|
| 0 | **Kiến trúc** | Màn hình này thuộc phân hệ/tầng nào, ranh giới sở hữu dữ liệu, service nào được ghi. Chỉ ghi phần liên quan + **trỏ tới** tài liệu kiến trúc gốc, không chép lại |
| 1 | **Kế hoạch code** | Bảng đối chiếu field nguồn ↔ thiết kế, quyết định thiết kế + **lý do**, việc cần làm theo từng tầng, phần chưa làm được và vì sao |
| 2 | **Thiết kế CSDL + endpoint + DTO** | Document/collection + field (kiểu, nullable, index), quan hệ many2one/one2many, danh sách endpoint REST kèm nút chức năng tương ứng, **và DTO Request/Response kèm Type + Bắt buộc + Validation cho từng field** — phần này là điều kiện để tài liệu đủ để code BE ngay, không dừng ở thiết kế CSDL |

**Quy tắc viết:**
- Mỗi quyết định thiết kế phải kèm **lý do**, không chỉ kết luận. Người đọc sau 3 tháng cần hiểu
  *tại sao*, nếu không họ sẽ "sửa lại cho đúng" và phá vỡ ràng buộc mà bạn đã cân nhắc.
- Ghi rõ những gì **chưa xác nhận được** và cần hỏi ai. Tài liệu im lặng về chỗ chưa chắc là tài liệu
  gây hiểu nhầm — chính xác là cách một màn hình từng bị báo "khớp 100%" trong khi còn thiếu field.
- Endpoint phải phủ **mọi nút chức năng** thấy ở mục 9 của `doi-chieu.md`, không chỉ CRUD.
- Mỗi field trong DTO Request phải có **Type** và **Bắt buộc** — không được để trống hoặc bỏ qua cột
  này. Xem cách suy 2 giá trị đó ở mục "Validation cho từng field" (Bước 3).

**🚦 Gate trước khi coi Bước 5 xong — "đủ để code BE" test:**
Tự hỏi: một BE dev đọc RIÊNG tài liệu 2 (không mở lại `doi-chieu.md`/ảnh) có viết được ngay
Document/Repository/DTO/Validator/Service/Controller không, hay còn phải quay lại hỏi field nào bắt
buộc, kiểu gì? Nếu còn — tài liệu CHƯA xong, quay lại bổ sung mục DTO trước khi sang Bước 6.

---

## Bước 6 — Cập nhật ngược bảng kế hoạch Phase 1

### 6a. Phát hiện màn hình MỚI chưa có trong kế hoạch

Xem mục 9 của `doi-chieu.md` (nút chức năng). Nút nào dẫn sang một **màn hình khác** chưa có trong
bảng kế hoạch → **thêm dòng mới** vào bảng, trạng thái `❌ Chưa crawl`.

Lý do bước này tồn tại: quét menu **không bắt được hết màn hình**. Đã kiểm chứng: có màn hình tồn
tại, có route riêng, nhưng hoàn toàn không nằm trong HTML sidebar — chỉ vào được từ bên trong màn
khác, nên vắng mặt khỏi tài liệu tham chiếu suốt nhiều tuần. Bảng kế hoạch là **tài liệu sống**.

### 6b. Cập nhật dòng của màn hình vừa làm

Mở bảng kế hoạch, với **đúng dòng của màn hình vừa làm**:
- Trạng thái → `✅✅ Đã sinh tài liệu thiết kế`
- Cột "Tài liệu" → link tới các file vừa tạo
- Cột "Ghi chú" → số field thực tế / gap đang treo chờ quyết định
- Cập nhật bảng tổng quan mục 0 (số đã crawl, đã có tài liệu)

**Khi chạy nhiều agent song song:** mỗi agent **chỉ sửa dòng của màn hình mình phụ trách** và ô tổng
hợp liên quan. Không ghi đè cả bảng, không sắp xếp lại dòng — nếu không, agent chạy sau sẽ xoá mất
kết quả của agent chạy trước.

---

## Bước 7 — Báo cáo

1. Màn hình đã crawl + số field tìm được theo lớp (lưới / form / bảng con)
2. Field **chỉ có trên form** (nhóm dễ sót nhất) — liệt kê rõ
3. Quan hệ many2one / one2many phát hiện được + quyết định thiết kế
4. Gap sâu đang treo chờ quyết định (nếu có)
5. Những gì chưa xác nhận được (tập giá trị enum, khối lưu ở API khác...)

---

## Chạy song song nhiều agent

Chia lô theo **nhóm menu**, mỗi agent 1 lô:
- Mỗi agent có thư mục `--out` riêng → không tranh chấp file kết quả.
- Mỗi agent chỉ sửa dòng của mình trong bảng kế hoạch (xem Bước 6).
- Agent gặp **gap sâu** thì dừng lô đó và báo lên, không tự quyết — quyết định mô hình dữ liệu phải
  nhất quán toàn hệ thống, không để mỗi agent quyết một kiểu.

Sau khi cả lô xong, **chọn ngẫu nhiên ≥15% số màn (tối thiểu 2)** để kiểm tra chéo độc lập: mở lại
`doi-chieu.md` và ảnh, đối chiếu với tài liệu đã sinh. Lý do: tự review công việc của chính mình có
điểm mù — quy tắc lấy mẫu ngẫu nhiên này ra đời sau khi 2 màn hình được tự đánh giá là "đã đủ field"
nhưng kiểm tra lại thì vẫn thiếu.

---

## Phụ lục theo hệ thống cụ thể

- MISA AMIS AMS: [`references/misa-ams.md`](./references/misa-ams.md) — quy ước route API, dạng
  field-key, text nút, các bẫy đã gặp. Đọc trước nếu hệ thống nguồn là MISA AMS.
- Mẫu tài liệu đầy đủ: [`references/mau-tai-lieu.md`](./references/mau-tai-lieu.md)
