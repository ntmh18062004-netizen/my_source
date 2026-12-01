---
name: tao-hdsd-hub-doc
description: |
  Tạo và submit bài Hướng dẫn sử dụng (HDSD) cho người dùng cuối lên hub-doc, có ảnh chụp
  từ app thật. Dùng khi: viết HDSD, làm tài liệu hướng dẫn sử dụng, hướng dẫn người dùng
  cuối, tài liệu hub-doc, bổ sung ảnh cho HDSD, làm bộ tài liệu HDSD kế toán.

  KHÁC với skill submit-api-doc (chỉ dành cho tài liệu endpoint API kỹ thuật).

  Cách gọi:
    /tao-hdsd-hub-doc <id bài trong registry>     (vd: /tao-hdsd-hub-doc 9)
    /tao-hdsd-hub-doc <feature>                   (vd: /tao-hdsd-hub-doc danh-muc/kho)

  Args:
    <id> hoặc <feature> : bài cần viết, tra trong hdsd-registry.json
---

# Tạo bài HDSD trên hub-doc

> Bộ công cụ: `.github/skills/tao-hdsd-hub-doc/` — `scripts/`, `recipes/`, `hdsd-registry.json`

## 1. Nguyên tắc bắt buộc

| # | Nguyên tắc | Lý do |
|---|---|---|
| 1 | **Không viết HDSD chỉ bằng cách đọc code** | Bản HDSD đầu tiên (VTHH, 08/09/2026) sai 4 chỗ vì suy đoán: nhãn nút, trường bắt buộc, nhãn menu, vị trí trường trong form |
| 2 | **Mọi nhãn phải lấy nguyên văn từ metadata hoặc ảnh** | Người dùng tìm nút theo đúng chữ trên màn hình |
| 3 | **Được TẠO dữ liệu minh họa, theo đúng 6 điều kiện ở mục 1b** (owner cho phép 08/09/2026) | Không có chứng từ thật thì không minh họa được nghiệp vụ. Nhưng đây vẫn là môi trường dùng chung |
| 4 | **Không đọc trực tiếp file `.tsx` của màn hình** | File page/drawer thường 20k–35k token. Dùng `extract-page-meta.mjs` (~1k token) |
| 5 | **Chỉ mở ảnh khi thật cần mô tả bố cục** | Mỗi ảnh tốn token vision. Ưu tiên `assertText`/`readValue` trong recipe để kiểm chứng tự động |
| 6 | Submit lần đầu luôn **Draft** | Chờ owner duyệt mới chuyển Published |
| 7 | Phát hiện bug khi khảo sát → **báo, không tự sửa** | Theo quy tắc nền tảng |

## 1b. Quy tắc ghi dữ liệu trên Development

Owner cho phép tạo dữ liệu minh họa trên **đơn vị demo hiện tại** của Development (08/09/2026).
Sáu điều kiện bắt buộc — vi phạm là làm hỏng dữ liệu người khác đang dùng:

1. **Chỉ TẠO MỚI.** Tuyệt đối không sửa, không xóa, không ghi sổ/bỏ ghi sổ **bản ghi có sẵn** —
   kể cả khi nó trông giống dữ liệu rác.
2. **Đánh dấu nhận biết.** Mọi bản ghi tạo ra phải có tiền tố `HDSD-` ở mã hoặc diễn giải
   (VD diễn giải "HDSD- Thu tiền khách hàng minh họa"), để phân biệt với dữ liệu thật.
3. **Khai báo ở cấp recipe**: `"allowWrite": true` kèm `"writeNote": "<tạo bản ghi gì>"`.
   Không khai thì `capture.mjs` từ chối chạy.
4. **Cấm tuyệt đối, `allowWrite` cũng không mở được**: nút Seed dữ liệu, Chuyển tài khoản hạch toán,
   và **mọi thao tác Lưu trên màn hình cấu hình** (`thiet-lap/*`) — những thứ đổi hành vi cả đơn vị.
5. **Dọn dẹp khi có thể.** Chứng từ chưa ghi sổ thì xóa lại sau khi chụp xong. Đã ghi sổ thì **để lại**
   (bỏ ghi sổ rủi ro hơn) và liệt kê trong báo cáo để owner biết.
6. **Ghi lại trong báo cáo**: đã tạo bản ghi nào, còn tồn lại bản ghi nào.

## 2. Quy trình 7 bước

### Bước 1 — Xác định bài trong registry
Đọc `.github/skills/tao-hdsd-hub-doc/hdsd-registry.json`, lấy dòng theo `id` hoặc `features`.
Ghi nhận: `title`, `slugBase`, `group`, `features`. Nếu bài chưa có `docCode` → sinh mới:
`ddMMyyyy` + STT 2 chữ số (kiểm tra trùng bằng `doc-article-list` với `projectCode: KETOAN`).

### Bước 2 — Trích metadata màn hình (KHÔNG đọc file .tsx)
```bash
node .github/skills/tao-hdsd-hub-doc/scripts/extract-page-meta.mjs \
  --feature <feature> --out <scratchpad>/meta.json
```
Đọc `meta.json` để lấy: `route`, `pageTitle`, `buttons` (nhãn nút thật), `iconButtons`,
`requiredFields`, `formFields`, `sections` (khối thu gọn), `gridColumns`, `excelImport`, `messages`.

> Metadata là nguồn cho **chữ**; ảnh là nguồn cho **bố cục và luồng**. Cả hai đều bắt buộc.

> ⚠️ **`features` trong registry là ĐƯỜNG DẪN THƯ MỤC, không phải route.** Ví dụ feature
> `nghiep-vu/ban-hang/don-dat-hang` có route là `#/ketoan/ban-hang/don-dat-hang` (không có
> `nghiep-vu/`). **Luôn lấy route từ trường `route` trong metadata JSON**, đừng ghép tay từ
> `features` — làm vậy `probe-routes.mjs` sẽ báo CHUA_DEPLOY giả cho cả nhóm.

### Bước 3 — Viết recipe và chụp ảnh
Sao chép recipe gần nhất trong `recipes/`, sửa `route`, `readyTestId`, các bước.
Thêm `assertText` / `assertMissing` / `readValue` cho mọi điều bạn định KHẲNG ĐỊNH trong bài
(mã tự sinh, trường bắt buộc, trường không tồn tại…).

**Chọn recipe gốc theo loại màn hình:**

| Recipe gốc | Dùng cho | Đặc điểm |
|---|---|---|
| `danh-muc-don-vi-tinh.json` | **Khuôn chuẩn cho danh mục phẳng** (Đơn vị tính, Loại tiền, Loại chứng từ, Ngân hàng…) | Form 2–4 trường, có tích chọn + phân trang |
| `danh-muc-kho.json` | Danh mục phẳng có thêm trường tài khoản | Như trên, không tích chọn/phân trang |
| `danh-muc-doi-tuong-tap-hop-chi-phi.json` | Danh mục phẳng có phân trang + Thiết lập bảng + Xuất Excel | |
| `danh-muc-khoan-muc-chi-phi.json` | **Khuôn tốt nhất cho danh mục cây** — đã có sẵn bước mở panel chọn cha | Nút Mở rộng/Thu gọn + ô chọn cha |
| `danh-muc-loai-tscd.json` | Danh mục cây **có thêm ô chọn tài khoản** | 2 panel combobox trong cùng form |
| `danh-muc-loai-ccdc.json` | Danh mục cây đơn giản | |
| `danh-muc-loai-hang-hoa.json` | Danh mục cây, danh sách không phân trang | |
| `danh-muc-hang-hoa.json` | Danh mục phức tạp (VTHH) | Có bước chọn tính chất + nhiều khối thu gọn |
| `danh-muc-khach-hang.json` | **Lưới nhiều cột + form nhiều tab** — Khách hàng, NCC, Nhân viên, Hệ thống tài khoản và **toàn bộ màn hình chứng từ ở giai đoạn 3** | Xem 6 điểm khác biệt ngay dưới |
| `thiet-lap-tuy-chon-chung.json` | **Màn hình cấu hình** (không lưới, không nút Thêm) — Tùy chọn chung, Tùy chọn riêng, các trang thiết lập | Xem 6 điểm khác biệt ở mục 3b |
| `danh-muc-tai-khoan.json` | **Lưới cây nhiều cột, KHÔNG có bộ lọc / thiết lập bảng / tích chọn** — Hệ thống tài khoản, Cơ cấu tổ chức | Form Sheet một trang, nhiều ô tích "theo dõi chi tiết theo" |
| `danh-muc-nhan-vien.json` | Lưới nhiều cột + form nhiều tab **nhưng không có Bộ lọc** | Có ô tích làm hiện thêm trường (Là khách hàng / Là nhà cung cấp) |
| `danh-muc-thue-nhom-nganh-nghe.json` | Lưới cây, không nhập/xuất Excel | Panel chọn nhóm cha |
| `danh-muc-tai-khoan-ket-chuyen.json` | Lưới nhiều cột + **Dialog form có ô chọn tài khoản dạng bảng** | Đã có sẵn bước mở panel `TableSearchCombobox` bằng click + ArrowDown |
| `danh-muc-tai-khoan-ngam-dinh.json` | **Form Sheet chứa bảng con nhiều dòng** (TK Nợ / TK Có) | Khuôn gần nhất với lưới nhập liệu của giai đoạn 3 |
| `danh-muc-tien-te.json` | Danh mục phẳng + **Thiết lập bảng** + 2 ô chọn tài khoản trong Sheet | Có bước chụp panel Thiết lập bảng |

**Khuôn "lưới nhiều cột + form nhiều tab"** khác khuôn danh mục đơn giản ở 6 bước:

| # | Điểm khác | Lý do |
|---|---|---|
| 1 | `"viewport": {1920,1080}` ngay từ đầu, `settleMs: 3000` | Lưới nhiều cột, tải chậm hơn |
| 2 | Chỉ `assertText` các cột đang hiển thị (`visible: true` trong `*_ALL_COLUMNS`) | Cột ẩn chỉ xuất hiện sau khi bật ở Thiết lập bảng |
| 3 | Thêm bước **Bộ lọc**: `click @btn_bo_loc` → shot → `clickIfVisible @btn_dong_bo_loc` | `btn_bo_loc` / `btn_dong_bo_loc` / `btn_ap_dung_bo_loc` dùng chung toàn app |
| 4 | **Chuyển tab bằng text**: `{ "click": "<Nhãn tab>", "wait": 1200, "shot": … }` | `DmTabTrigger` không có `data-qa`; TabsList đứng trước TabsContent nên `getByText().first()` trúng trigger. Mỗi tab 1 ảnh + 2–3 assert nhãn trường |
| 5 | **Thứ tự bắt buộc**: mở panel combobox trước → click một ô thường để đóng panel → mới chuyển tab / bấm Hủy | Panel che cả nút Hủy lẫn TabsList |
| 6 | Bước **Thiết lập bảng** đặt **cuối cùng**, chỉ chụp không đóng | Chưa xác định được `data-qa` nút đóng panel này |

> Trước khi chọn khuôn "phân cấp", kiểm tra trong feature có hook dạng `use*.tree.ts` hoặc trường
> chọn cha trong `formFields` — đừng suy đoán từ tên danh mục.

**Viewport:** mặc định 1440×900. Màn hình danh sách **nhiều cột** (Khách hàng, Nhân viên, Hệ thống
tài khoản, các chứng từ) bị cắt cột bên phải → khai `"viewport": { "width": 1920, "height": 1080 }`
trong recipe.

**Mỗi bài một thư mục ảnh riêng** (`shots-<id bài>/`). `--prefix` chỉ để tách ảnh giữa các màn hình
trong **cùng một bài** — nếu dùng lại thư mục của bài trước, `upload-cdn.mjs --dir` sẽ upload nhầm ảnh cũ.

**Mở ô chọn dạng bảng (`TableSearchCombobox`)** — ô chọn ngân hàng, nhóm cha, khách hàng, vật tư…:
nút chevron của component này không có `data-qa`, click vào ô chỉ focus chứ không bung panel.
Cách mở đã kiểm chứng (08/09/2026, màn hình TK ngân hàng):
```json
{ "click": "@sel_bank", "wait": 800 },
{ "press": "ArrowDown", "pressWait": 1200 },
{ "assertText": "Tên viết tắt", "shot": "panel-chon-ngan-hang" }
```
Không cần sửa code FE. Component này có mặt ở hầu hết màn hình chứng từ nên dùng lại pattern này.

> ⚠️ Sau khi chụp panel, **đừng dùng `press Escape` rồi `click @btn_huy`** — Escape đóng luôn cả
> form, khiến bước click sau đó timeout. Dùng thẳng `{ "clickIfVisible": "@btn_huy" }`.
>
> ⚠️ Panel đang mở **che nút Hủy và các ô khác**. Muốn mở panel thứ hai trong cùng một form, giữa
> hai lần phải click vào một ô thường (VD `{ "click": "@i_code" }`) để đóng panel trước — nếu không
> bước sau timeout 10–30s.

**Ba lỗi recipe hay gặp** (đã dính ở bài #11, tránh lặp lại):

| Lỗi | Cách tránh |
|---|---|
| `assertText` trả "KHÔNG THẤY" dù chữ có trên màn hình | Chữ nằm trong `placeholder` hoặc `title` (tooltip) thì `getByText` không thấy. Bỏ assert loại này, hoặc kiểm bằng ảnh |
| Recipe timeout 30s ở bước `hover @<pageId>-row` | Danh sách **trống** trên Development — chuyện thường gặp, không cá biệt. Dùng `{ "hoverIfVisible": "@<pageId>-row", "shot": "..." }`: nếu danh sách trống thì script tự bỏ qua cả hover lẫn ảnh, ghi vào `errors` để bạn biết mà mô tả mục 5 bằng nhãn lấy từ `shared/hooks/useRowActions.ts` |
| Recipe không dùng chung được giữa 2 màn hình cùng nhóm | `data-qa` của nút nhập Excel không thống nhất (`btn_nhap_excel` vs `btn_nhap_tu_excel`). Tra `buttons` trong metadata trước khi viết recipe |
| Bước `click` một nút có thật nhưng vẫn timeout | **Nút chỉ render khi danh sách có dữ liệu** (VD `btn_toggle_expand` của danh mục cây). Luôn dùng `clickIfVisible` cho nhóm nút này |
| `assertText` không thấy mục trong danh sách xổ xuống (Select) | Radix Select có `<option>` ẩn của bubble-select, `.first()` trúng phần tử ẩn. Kiểm bằng ảnh, đừng sửa recipe vô ích |
| Trong form Sheet, `press Escape` sau khi mở Select đóng luôn cả form | Đặt bước mở Select **cuối cùng** của form và coi Escape là bước "đóng form" |
| Bước mở menu "…" trên dòng không chạy | `data-qa` nút này **không thống nhất toàn app**: `btn_khac_*` (Nhân viên, Hệ thống tài khoản) vs `btn_chuc_nang_khac_*` (Cơ cấu tổ chức, Nhóm ngành nghề). Tra `data-qa-menu` trong page trước khi viết bước |
| `hoverIfVisible @<pageId>-row` chụp được dòng nhưng không có menu | Dòng đầu của lưới cây có thể là **dòng gốc chỉ có nút Sửa**. Chọn dòng con, hoặc chấp nhận và mô tả mục 5 theo `useRowActions.ts` |
| Bấm nút ngay sau khi chuyển tab thì timeout | Chuyển tab bằng `@tab_<id>` (chắc hơn click theo text) và **chờ ≥ 3500ms** trước khi thao tác trong tab mới |
| Nút cùng chức năng nhưng recipe chạy được ở tab này, timeout ở tab kia | `data-qa` **không thống nhất giữa các tab của cùng một màn hình** (đã gặp: `btn_them_moi` vs `btn_nhap_so_du`). Tra `data-qa` trong từng file tab |
| Panel chọn chiếm hết chiều rộng, che nút Hủy ở chân form | Đóng dialog bằng `@btn_dong_dialog`, hoặc đóng hẳn form rồi mở lại cho panel thứ hai — **đừng** click sang ô khác (sẽ timeout) |
| `assertText` các cột trong một khối không thấy gì | Khối collapsible **mặc định thu gọn** — phải `expand` trước rồi mới assert |
| Bước `click "<Nhãn mục>"` trong danh sách Radix Select timeout 10–30s, các bước sau **timeout dây chuyền** | Overlay của Select chặn click; `getByText().first()` lại trúng chữ trùng nằm dưới lưới. Chỉ chụp danh sách rồi `press Escape`, **đừng cố chọn một mục**. Trong Sheet, Escape đóng luôn form → đặt bước này cuối cùng, đóng form bằng `clickIfVisible @btn_huy` + `clickIfVisible @btn_dong_drawer` |
| Đặt hash tới route, không rơi về Dashboard nhưng **màn hình trắng / báo "Đã xảy ra lỗi"** | Trang **lỗi runtime**, không phải chưa deploy (đã gặp: 5 trang danh mục gọi `useEffect` mà quên import → `ReferenceError`). Phân biệt bằng cách probe không `readyTestId` rồi mở ảnh: Dashboard = chưa deploy, hộp "Đã xảy ra lỗi" = lỗi mã nguồn → **báo owner**, viết bài theo phần còn kiểm chứng được và ghi rõ tình trạng |
| Route có trang nhưng **không có mục nào trong `NavMenuKetoan.tsx`** | Màn hình chỉ vào được bằng URL. Không bịa đường dẫn menu — ghi rõ trong bài là chưa có trên menu |

**Quy tắc đối chiếu source ↔ bản deploy:** mọi nút/chức năng lấy từ metadata phải có một
`assertText` hoặc `click` trong recipe. Nếu KHÔNG THẤY trên môi trường thật → **loại khỏi bài**
và ghi note trong registry để bổ sung sau khi deploy. Đã gặp thật: chức năng "Chuyển tài khoản
hạch toán" có đủ trong mã nguồn nhưng chưa có trên bản đang chạy.

```bash
node .github/skills/tao-hdsd-hub-doc/scripts/capture.mjs \
  --recipe .github/skills/tao-hdsd-hub-doc/recipes/<file>.json --out <scratchpad>/shots
```
Đọc `shots/capture-log-<tên recipe>.json`: `values`, `checks`, `errors`.
**Có `errors` thì sửa recipe rồi chạy lại**, không viết bài dựa trên ảnh thiếu.

**Bài gộp N màn hình:** viết N recipe riêng rồi truyền **tất cả trong một lệnh**, ngăn bằng dấu phẩy —
chạy chung một phiên đăng nhập, prefix ảnh và log tự tách theo tên recipe:
```bash
node ... capture.mjs --recipe recipes/a.json,recipes/b.json,recipes/c.json --out ./shots-<id>
```
Đọc đủ cả N file `capture-log-<tên recipe>.json`. (Bài #15 gộp 6 danh mục → một lệnh, một lần login.)

### Bước 4 — Đưa ảnh lên CDN
```bash
node .github/skills/tao-hdsd-hub-doc/scripts/upload-cdn.mjs --dir <scratchpad>/shots --app-type ketoan
```
Lấy URL trong `cdn-urls.json`, hoặc chép thẳng markdown từ `cdn-markdown.txt`.

### Bước 5 — Viết bài theo template (mục 3 bên dưới)

### Bước 6 — Tự kiểm theo checklist (mục 4). Chưa đạt thì sửa, không submit.

### Bước 7 — Submit và cập nhật registry
Gọi MCP `doc-article-submit` với: `projectCode: KETOAN`, `docType: 1`, `status: Draft`,
`groupCode` theo registry, `slug = {docCode}-{slugBase}`.
Sau khi submit thành công, cập nhật dòng đó trong registry: `docCode`, `status: "draft"`.

## 3. Template bài

Khung 8 mục — giữ nguyên thứ tự để cả bộ tài liệu đồng nhất:

```markdown
# <Tiêu đề>

> Mức độ: 🟢 Nhẹ | 🟡 Trung bình | 🔴 Cần cẩn trọng
> Thời gian đọc: ~N phút
> Mục đích: sau khi đọc, người dùng làm được gì.

---

## 1. Tổng quan
Chức năng này để làm gì, dùng khi nào, đứng ở đâu trong quy trình kế toán.
**Đường dẫn:** menu **X** → nhóm **Y** → **Z**
![Màn hình danh sách](url)

## 2. Chuẩn bị trước khi làm
Danh mục/số liệu cần có trước, quyền cần có.

## 3. Các bước thực hiện
Chia theo **tình huống nghiệp vụ** (không theo nút bấm). Mỗi tình huống là một mục con,
đánh số bước 1-2-3, mỗi mục có ít nhất 1 ảnh.

## 4. <Phần mở rộng của nghiệp vụ này>
Các khối thu gọn / tab nâng cao, mỗi khối 1 đoạn + ảnh.

## 5. Sửa, xóa và các thao tác khác trên danh sách
Sửa · Nhân bản · Ngừng sử dụng · Xóa · tìm kiếm · lọc · xuất Excel.

## 6. Lỗi thường gặp
| Hiện tượng | Nguyên nhân | Cách xử lý |

## 7. Nếu vẫn chưa xử lý được
Liên hệ ai, gửi kèm thông tin gì.

## 8. Câu hỏi liên quan
Trỏ sang các bài HDSD khác.
```

**Giọng văn:** viết cho **người dùng cuối** (kế toán viên của doanh nghiệp), xưng hô trung tính,
không dùng giọng CSKH kiểu "giải thích cho khách…". Không dùng từ kỹ thuật (API, DTO, enum, payload).

### Biến thể: bài gộp nhiều màn hình

Với bài gộp 2–3 danh mục (VD #8, #11, #12, #13), điều chỉnh khung như sau:

| Mục | Cách viết khi gộp |
|---|---|
| 1. Tổng quan | Thêm một đoạn riêng **quan hệ giữa các danh mục trong bài** và với danh mục tiêu thụ chúng (VD: Nhóm VTHH + Đơn vị tính đều phải khai trước khi thêm Vật tư hàng hóa). Đây là giá trị chính của bài gộp |
| 3, 4 | Đổi thành **"Khai báo &lt;màn hình A&gt;"** và **"Khai báo &lt;màn hình B&gt;"**. Mỗi mục tự chứa đủ: giới thiệu danh sách → thêm từng bản ghi → nhập Excel |
| 5 | Viết **một lần cho cả hai**, kèm bảng **"Điểm khác nhau giữa hai màn hình"** (tích chọn, phân trang, nút icon, cách hiển thị trạng thái…) |
| 6 | Mỗi dòng lỗi phải ghi rõ **thuộc màn hình nào** ("ở form nhóm" / "ở form đơn vị tính") |

Số ảnh tối thiểu: **3 ảnh/màn hình** (danh sách · form · wizard Excel) + **1 ảnh nút thao tác trên
dòng cho mỗi màn hình**. Ảnh danh sách của màn hình đầu **được phép dùng lại** ở mục 1 Tổng quan —
không cần chụp thêm ảnh riêng cho mục 1.

Bảng **"Điểm khác nhau giữa các màn hình"** ở mục 5 — chọn trong các tiêu chí sau (bỏ tiêu chí nào
hai màn hình giống nhau): cột hiển thị trên lưới · trường bắt buộc · có mã hay không · có tích chọn
và xóa hàng loạt không · có phân trang không · các nút icon trên thanh công cụ · tên wizard nhập Excel ·
nhãn cột Excel so với nhãn trường · khóa chống trùng · cách hiển thị trạng thái.

## 4. Checklist tự kiểm trước khi submit

- [ ] Mọi tên nút trong bài khớp `buttons`/`iconButtons` của metadata (đúng từng chữ)
- [ ] Danh sách trường bắt buộc khớp `requiredFields` — không tự thêm trường "bắt buộc"
- [ ] Không nhắc tới trường/chức năng **không có** trong metadata lẫn ảnh
- [ ] Tên khối thu gọn khớp `sections`
- [ ] Đường dẫn menu khớp nhãn thật trong `NavMenuKetoan.tsx`
- [ ] Mỗi mục con của phần "Các bước thực hiện" có ít nhất 1 ảnh
- [ ] Mọi ảnh dùng URL CDN (mở được, không phải đường dẫn local)
- [ ] Mọi khẳng định về hành vi hệ thống đều có `assertText`/`readValue` trong capture-log hoặc ảnh chứng minh
- [ ] Bảng lỗi thường gặp trích message thật (từ `messages` của metadata hoặc ảnh)
- [ ] Giọng văn nhất quán người dùng cuối, không lẫn giọng CSKH
- [ ] `title` ≠ `summary`; summary 1-2 câu nêu đúng phạm vi bài
- [ ] `slug` = `{docCode}-{slugBase}`, `status: Draft`, `groupCode` đúng registry
- [ ] **Sau khi submit, đọc kết quả trả về**: `DocType` phải = 1, `Summary` đúng câu tóm tắt (không lẫn
      tham số khác), `Slug`/`GroupCode` đúng. Sai thì sửa và submit lại cùng slug (upsert, không tạo bài trùng)

## 3b. Biến thể: màn hình cấu hình

**Recipe** khác khuôn danh mục ở 6 điểm:

| # | Điểm khác | Lý do |
|---|---|---|
| 1 | `readyTestId` là nút thanh công cụ trang (VD `btn_lam_moi`), **không bao giờ** `btn_them_moi` | Trang cấu hình không có nút Thêm → timeout 25s ngay bước đầu |
| 2 | Nhóm Thiết lập: `route` để `#/ketoan/dashboard`, bước 1 `click @btn_thiet_lap` | Đặt hash thẳng tới `thiet-lap/*` rơi về Dashboard |
| 3 | `viewport` **cao** (1440×1300) thay vì rộng | Trang cấu hình dài theo chiều dọc; một ảnh lấy trọn mọi khối, khỏi cuộn |
| 4 | Assert theo cụm: tên khối + câu mô tả khối + nhãn trường + câu chú thích dưới công tắc | Chính các câu mô tả này là nguồn giải thích "tùy chọn để làm gì" |
| 5 | Mỗi ô chọn: `click @sel_* → shot → press Escape`. **Không click vào mục trong danh sách** | Không có dialog nên Escape chỉ đóng dropdown; click mục sẽ đổi state form |
| 6 | Không có bước Hủy / Bộ lọc / Thiết lập bảng / wizard Excel; **tuyệt đối không bước nào chạm `btn_luu`** | Lưu nhầm đổi hành vi hệ thống cho cả đơn vị |

**Template** giữ nguyên 8 mục và thứ tự, đổi nội hàm mục 3–5:

| Mục | Biến thể màn hình cấu hình |
|---|---|
| 1 | Tổng quan + **bảng phạm vi ảnh hưởng** (cả đơn vị / chỉ tài khoản đang đăng nhập) + ảnh toàn trang |
| 3 | **Mỗi khối cấu hình = 1 mục con**, mỗi mục con là bảng *tên tùy chọn · nghĩa · chọn thế nào*; mục con cuối là "Lưu thiết lập" |
| 4 | Màn hình cấu hình thứ hai của bài |
| 5 | **"Đổi tùy chọn khi đã phát sinh số liệu"** — khác biệt Làm mới vs Lưu, phạm vi ảnh hưởng, cảnh báo trước khi đổi |

Ràng buộc "mỗi mục con có ≥1 ảnh" vẫn đạt bằng cách **dùng lại ảnh toàn trang** cho các khối chỉ gồm
công tắc/ô nhập — không cần chụp thừa từng khối.

## 3c. Biến thể: màn hình chứng từ (giai đoạn 3)

**Các bước recipe dành riêng cho chứng từ** (đã kiểm chứng 08/09/2026 trên Phiếu thu):

| Bước | Dùng để | Ví dụ |
|---|---|---|
| `pickCombobox` | Chọn tài khoản / khách hàng / vật tư trong ô tra cứu — gộp click + gõ + chờ tải + Enter | `{ "pickCombobox": "@sel_tk_no_0", "keyword": "1111", "shot": "panel-tk-no" }` |
| `type` + `into` | Gõ chuỗi (nhanh hơn `press` từng phím) | `{ "type": "VT001", "into": "@i_tim_kiem" }` |
| `readText` | Đọc chữ hiển thị không phải `<input>`: Tổng tiền, thành tiền, TK Nợ/Có | `{ "readText": "@lbl_tong_tien", "as": "tongTien" }` |
| `countRows` + `expectRows` | Đếm dòng lưới; `expectRows` sai thì **dừng recipe** — chốt an toàn trước khi xóa | `{ "countRows": "@phieu-thu-row", "expectRows": 1 }` |
| `waitForRow` | Chờ dòng mới hiện sau khi bấm Thêm dòng | `{ "waitForRow": "@i_line_amount_1" }` |
| `dblclick` | Mở chứng từ từ danh sách như người dùng thật | `{ "dblclick": "@phieu-thu-row" }` |
| `shotClip` | Chụp riêng một vùng (bảng hạch toán) thay vì cả khung | `{ "shotClip": { "target": "css:[role='dialog']", "name": "form" } }` |
| `${biến}` | Dùng lại giá trị đọc được ở bước trước — **bắt buộc khi dọn dẹp** đúng bản ghi vừa tạo | `{ "fill": { "target": "@i_tim_kiem", "value": "${soChungTu}" } }` |
| `required: true` | Bước hỏng thì dừng recipe, không chạy tiếp sinh lỗi dây chuyền | `{ "click": "@btn_them_moi", "required": true }` |

**Bảy điểm khác khuôn danh mục:**

1. `viewport 1920×1080`, `settleMs 4000` — form chứng từ full-screen tải chậm.
2. Đổi loại chứng từ **phải** dùng `role:option:<nhãn đầy đủ>`; `getByText` trúng `<option>` ẩn → timeout.
3. Trước khi Lưu phải chắc **cả TK Nợ và TK Có** có giá trị, thiếu một ô là bị chặn.
4. Chứng từ **được ghi sổ ngay khi Lưu**. Muốn chụp đủ 3 trạng thái, theo chuỗi:
   `Lưu` → `@btn_bo_ghi_va_sua` → `@btn_luu` → (xem, chưa ghi sổ) → `@btn_ghi_so`.
5. Dọn dẹp: **xóa ngay trong dialog** của chứng từ vừa tạo, tuyệt đối không dựa vào "dòng đầu danh sách"
   (danh sách dùng chung với dữ liệu người khác). Bắt buộc `countRows` + lọc trước khi xóa.
6. Ảnh tối thiểu ~10/màn hình: danh sách · form trống · danh sách loại · form theo loại · panel chọn
   đối tượng · lưới nhiều dòng · form đã điền · sau khi lưu · chưa ghi sổ · đã ghi sổ · xác nhận xóa.
7. Mọi bước ghi dữ liệu phải theo mục 1b (`allowWrite` + tiền tố `HDSD-`).

**Khuôn chuẩn "vòng đời trọn vẹn + dọn sạch"** — mẫu `nghiep-vu-tien-gui-thu-tien-vong-doi.json`.
Cho đủ ảnh cả 3 trạng thái mà **không để lại bản ghi nào**:

```
Lưu → Bỏ ghi và sửa → Lưu → Ghi sổ → đóng dialog
  → lọc theo ${soChungTu} → countRows + expectRows:1
  → mở lại → Bỏ ghi và sửa → Xóa → expectRows:0
```

Dùng khuôn này cho mọi màn hình chứng từ. Bài #18 (tiền mặt) làm trước khi có khuôn nên còn để
lại 2 chứng từ đã ghi sổ; các nhóm sau áp dụng khuôn này đều dọn sạch 100%.

**Chín bẫy của màn hình chứng từ** (rút ra từ nhóm Mua hàng, mỗi cái từng làm hỏng một lần chạy):

| # | Bẫy | Cách tránh |
|---|---|---|
| 1 | Popup "Thông báo sinh trắc học" hiện lại trên trang nghiệp vụ, **chặn mọi click** | `capture.mjs` nay tự đóng sau mỗi lần đổi route; recipe vẫn nên có `{ "clickIfVisible": "role:button:Đã hiểu" }` ở bước 1 |
| 2 | **Hai `pickCombobox` liên tiếp** → panel cũ chưa đóng, cái sau chọn nhầm dòng đầu | Chèn `{ "click": "@<ô nhập thường>" }` giữa mỗi hai lần chọn |
| 3 | **"Thêm dòng" sao chép dòng cuối** | Bấm *Thêm dòng* **trước** khi chọn mã hàng cho dòng 1, nếu không dòng 2 mang mã trùng dòng 1 |
| 4 | Không biết mã hàng/mã kho thật để làm `keyword` | Chạy **recipe recon** trước: `{ "readText": "css:tbody" }` trên danh mục VTHH/NCC/tài khoản — 0 ảnh, ~1 phút |
| 5 | `data-qa` ô trên dòng **khác nhau giữa các màn hình** (`sel_line_item_` vs `sel_dvmh_item_` vs `sel_tk_kho_`…) | `grep` `data-qa={\`` và `dataQa={\`` trong thư mục feature trước khi viết recipe. **Đừng chép recipe cũ** |
| 6 | `data-qa` tab có **ba kiểu** (`tab_grid_<id>`, `tab_<id>`…), và tab hiện ra **phụ thuộc lựa chọn ở thanh đầu** | Tra trong feature; chụp form trống trước rồi mới viết bước |
| 7 | Trường phần thông tin chung **đổi theo tab đang mở** | Quy trình an toàn: chụp 1 ảnh form trống → mở xem → mới viết các bước điền |
| 8 | Assert toast không thấy dù bản ghi tạo thật | `wait` ≤ 2500 ngay sau click, và **không lấy toast làm bằng chứng duy nhất** — kèm `assertText "${soChungTu}"` trên danh sách |
| 9 | Ô TK trên dòng của chứng từ điều chỉnh **lọc theo Tài khoản ngầm định** → gõ số hiệu không ra kết quả | Dùng `pickCombobox` **không keyword** để lấy dòng đầu danh sách đã lọc |
| 10 | `data-qa` nút **thêm dòng** cũng không thống nhất: `btn_them_dong` vs `btn_add_line` | Grep trước, như bẫy #5 |
| 11 | **Sau khi Lưu, đừng ghi sổ/xóa ngay trong form** — nhiều màn hình mất nút vì `editingId` không được gán (response tạo mới không trả `id`) | Quy trình an toàn: `Lưu` → `@btn_dong_dialog` → lọc theo số chứng từ → `countRows` + `expectRows: 1` → mở menu dòng → `@btn_ghi_so_<id>` |
| 12 | Hộp thoại lỗi nghiệp vụ (`BUSINESS_RULE_VIOLATION`) **chặn mọi click sau đó** → timeout dây chuyền 6–9 bước | Sau mọi bước ghi sổ chèn `{ "clickIfVisible": "role:button:Đóng" }` |

| 13 | `pickCombobox` + Enter **không set được ô TK trên dòng** — Enter bị `useEnterAsTab` nuốt | Sau mỗi lần pick, `readValue` kiểm lại. Rỗng nghĩa là ô đó không set được bằng automation — và rất có thể **người dùng thật cũng vậy** → ghi vào mục bug, đừng cố thêm |
| 14 | `press Escape` trong form chứng từ full-screen **đóng luôn cả form** → timeout dây chuyền | Đặt bước mở panel tham chiếu/multi-source **cuối recipe**, mở form mới sau khi đã dọn dẹp |
| 15 | `role:button:<nhãn>` lỗi strict-mode khi nhãn trùng ở nhiều nơi (VD "Thiết lập") | Luôn tra `data-qa` trước, chỉ dùng `role:` khi chắc chắn nhãn là duy nhất |
| 16 | Nút **Hủy trong dialog dùng chung thường KHÔNG có `data-qa='btn_huy'`** → dialog kẹt lại, timeout dây chuyền mọi bước sau | Dùng `role:button:Hủy` cho nhóm dialog này |
| 17 | **Hộp thoại chọn kỳ/ngày render 2 bản trong DOM** → strict-mode timeout. Tệ hơn: thứ tự bản "thật" **không nhất quán giữa các màn hình** | Thêm `>> nth=N` vào selector và **thử cả `nth=0` lẫn `nth=1`** |
| 18 | Guard của script khớp nhầm nút vô hại (đã xảy ra với `btn_nhap_excel`, `btn_xoa_het_dong`) | Chạy `capture.mjs` một lượt "khô" để bắt lỗi guard trước khi chạy thật; báo ngay để sửa regex, **đừng lách bằng `allowWrite`** |
| 19 | Trong form full-screen, `press Escape` sau khi mở **Radix Select** đóng luôn form | Đặt mọi bước mở dropdown ở **cuối recipe**; muốn chụp nhiều dropdown thì tách recipe `-panel` riêng |

> **Mẹo đọc form nhiều khối nhanh:** bấm nút "Mở rộng tất cả" rồi `readText` một lần trên
> `css:[role=dialog]` — lấy trọn nội dung, nhanh và chính xác hơn `expand` từng khối (`expand`
> theo text hay hụt ở khối đầu vì nhãn trùng với tiêu đề vùng chứa).

> Dùng **`assertToast`** thay `assertText` cho thông báo nổi: toast tắt sau ~3s nên `assertText`
> thường bỏ lỡ. `assertToast` poll 200ms và ghi lại cả toast thực tế nhìn thấy được.
>
> **Recon bắt buộc trước mỗi nhóm chứng từ** (~2 phút, tiết kiệm 3–4 lần chạy hỏng): một recipe
> read-only mở form, pick 1 mã hàng, rồi `readValue` toàn bộ ô TK theo từng loại chứng từ. Biết
> trước loại nào tự điền đủ tài khoản, loại nào không — quyết định luôn tình huống nào chụp được.

**Template** giữ 8 mục, đổi nội hàm 3–6:

| Mục | Biến thể chứng từ |
|---|---|
| 1 | Tổng quan + bảng "các màn hình của nhóm dùng chung một kho dữ liệu" + vị trí trong quy trình kế toán |
| 2 | Danh mục và số dư phải có trước — **luôn có dòng "Tài khoản ngầm định"** (quyết định TK Nợ/Có tự điền) |
| 3 | **Chiều thứ nhất** (thu / nhập / mua): bố cục form → bảng "loại chứng từ ↔ dùng khi nào ↔ ô đối tượng đổi theo" → mỗi tình huống một mục con → **lưới nhiều dòng** |
| 4 | **Chiều thứ hai** (chi / xuất / bán): mở đầu bằng **bảng đối chiếu nhãn khác nhau** với mục 3, chỉ viết phần khác |
| 5 | Màn hình gộp + **vòng đời chứng từ**: ghi sổ ↔ bỏ ghi và sửa ↔ xóa, nhân bản, thao tác hàng loạt, tìm/lọc, nhập–xuất Excel |
| 6 | Lỗi thường gặp — nhóm chứng từ có sẵn 5 dòng dùng lại được: thiếu số chứng từ · thiếu TK trên dòng · hạch toán vào TK cha · trùng số chứng từ · không xóa được vì đã ghi sổ |

## 3d. Biến thể: màn hình báo cáo (giai đoạn 4)

Dạng "tham số → kết xuất → xem kết quả → in". **Không cần `allowWrite`** — báo cáo là read-only.

**Bước recipe dành riêng:**

| Bước | Dùng để |
|---|---|
| `goto` | Đổi màn hình **giữa recipe** — một bài nhiều báo cáo cùng khuôn thì khỏi tách N file |
| `download` | Bắt tệp kết xuất, ghi lại tên tệp — chứng minh xuất được mà **khỏi mở PDF** |
| `freshPage` | Mở tab mới giữ nguyên phiên — dùng khi recipe trước làm trang sập |

**Khuôn `bao-cao-<tên>.json`:**
1. `readyTestId` = nút trên thanh công cụ trang tham số (**không phải** `btn_them_moi`)
2. Chụp hộp thoại tham số → `readText css:[role=dialog]` lấy trọn nhãn tham số một lần
3. Bấm Đồng ý/Xem → `waitResponse` tới endpoint báo cáo → `shot` kết quả
4. `readText css:tbody` lấy tiêu đề cột thật (báo cáo hay có header nhiều tầng, nhìn ảnh khó)
5. Mở dropdown kết xuất → `shot` → dùng `download` để lấy tệp
6. **KHÔNG bấm In** — mở hộp thoại in của trình duyệt, Playwright treo

> ⚠️ **Recon trước cả giai đoạn:** đơn vị demo gần như không có số liệu đã ghi sổ. Probe toàn bộ
> route `bao-cao/*`, phân loại *có số liệu / rỗng / lỗi*, rồi mới quyết thứ tự bài — đừng làm tuần
> tự rồi phát hiện bảng rỗng giữa chừng.

**Bốn điều đã kiểm chứng, áp dụng luôn:**

| # | Điều | Ghi chú |
|---|---|---|
| 1 | `readyTestId` = **`btn_chon_tham_so`**, không phải `btn_xem_bao_cao` | Đa số báo cáo **tự chạy ngay** với tham số mặc định và drawer đóng sẵn; dùng nhầm là timeout dây chuyền |
| 2 | **Một recipe cho cả bài**, dùng `goto` giữa các báo cáo | Mẫu `bao-cao-mua-hang-cong-no.json`: 4 báo cáo · 12 ảnh · 1 lần đăng nhập · ~3 phút |
| 3 | Dùng `readText css:[role=dialog]` thay vì assert từng nhãn tham số | Bắt được cả nhãn mã nguồn có mà bản deploy không có. **Lưu ý**: panel *Thiết lập bảng* không phải `role=dialog` → phải `assertText` |
| 4 | Route trang báo cáo của phân hệ là **`/ketoan/<phân-hệ>/bao-cao`**, không phải `/ketoan/bao-cao-<phân-hệ>` | Sai route **không báo lỗi** — trang rơi sang màn hình khác mà recipe vẫn chụp bình thường. Luôn kèm `assertText` một nhãn chắc chắn có |

Đóng drawer bằng `clickIfVisible @btn_huy`; **không** `press Escape` trước đó (Escape đóng luôn Sheet).

## 4b. Những thứ KHÔNG chụp được và cách xử lý

Vì không được ghi dữ liệu trên môi trường Development, 4 nhóm nội dung sau không có ảnh chứng minh.
Quy tắc xử lý (áp dụng cho mọi bài, để cả bộ nhất quán):

| Nội dung | Cách làm |
|---|---|
| Thông báo lỗi khi thiếu trường bắt buộc | Được phép trích từ mã nguồn — đọc **hẹp** hàm validate + call-site. Trong báo cáo phải liệt kê vào mục "chưa kiểm chứng bằng ảnh", để owner xác nhận khi duyệt |
| Hành vi khi trùng mã | Như trên. Không mô tả chi tiết hộp thoại nếu chưa thấy tận mắt |
| Bước 2–3 của wizard nhập Excel | Mô tả ngắn theo component dùng chung **đã được kiểm chứng ở bài VTHH** (`0809202601`), không mô tả lại chi tiết |
| Xóa bản ghi đã phát sinh chứng từ có bị chặn không | **Không khẳng định** nếu chưa kiểm chứng. Viết "cân nhắc kỹ trước khi xóa" thay vì "hệ thống sẽ chặn" |

> ⚠️ Tuyệt đối không lách bằng cách thêm `allowWrite` vào recipe để bấm Lưu. Nếu cần chụp các luồng
> này, phải có **đơn vị/tenant sandbox riêng cho việc làm tài liệu** — quyết định của owner, chưa có.

## 5. Quy ước

| Mục | Quy ước |
|---|---|
| `projectCode` | `KETOAN` (mã dự án Kế toán trên hub-doc — không có mã "KTDV") |
| `docType` | `1` (Guide/UserGuide) |
| `docCode` | `ddMMyyyy` + STT 2 chữ số trong ngày, gán khi bắt đầu viết |
| `groupCode` | Theo phân hệ: `thiet-lap`, `danh-muc`, `so-du-dau-ky`, `thu-chi`, `mua-hang`, `ban-hang`, `hoa-don`, `kho`, `tai-san`, `nghiep-vu-khac`, `thue`, `bao-cao` |
| Ảnh | Bucket `sasuco-ketoan` qua `appType=ketoan` |
| Bài mẫu tham chiếu | `0809202601-huong-dan-nhap-danh-muc-vat-tu-hang-hoa` (KETOAN) và bộ 14 bài `cskh` của INVOICE |

## 6. Sự cố thường gặp khi chạy script

| Hiện tượng | Nguyên nhân | Xử lý |
|---|---|---|
| `capture.mjs` không thấy `btn_*` | Quên `setTestIdAttribute('data-qa')` khi tự viết script rời | Dùng `capture.mjs`, đã xử lý sẵn |
| Đang chạy thì văng về trang đăng nhập | Tái dùng `storageState` cũ | `capture.mjs` luôn đăng nhập mới — không sửa thành dùng storageState |
| Panel chọn tính chất không hiện | App nhớ lựa chọn gần nhất | Thêm khóa localStorage tương ứng vào `clearLocalStorage` của recipe |
| Bấm nhầm menu làm lạc trang | Click theo text trùng nhiều nơi | Ưu tiên `@data-qa`; đặt `assertText` ngay sau bước điều hướng |
| Ảnh chụp trùng nhau | Form không cuộn được, khối đang thu gọn | Dùng `expand` theo tên khối thay vì cuộn chuột |
| Upload CDN trả 401 | Thiếu/hết token | `upload-cdn.mjs` tự đăng nhập lại; kiểm tra `.env.e2e.local` |
| Đặt hash tới route nhưng **rơi về Dashboard** | Màn hình **chưa được deploy** lên Development (đã gặp với cả nhóm `thiet-lap/*`). Kiểm tra bằng `assertText` một nhãn chắc chắn có trên màn hình đó trước khi kết luận | Dừng lại, **báo cáo cho owner**, không tự dựng môi trường thay thế trừ khi được yêu cầu |
| Cần chụp màn hình chưa deploy | Phải chạy dev server local **nhưng phục vụ dưới origin thật** (SSO xác định doanh nghiệp theo tên miền — đăng nhập từ `localhost` bị chặn `DOMAIN_SUBDOMAIN_NOT_FOUND`) | Cách này cho ảnh **không phải bản đang chạy thật** → bài viết ra phải đánh dấu "chờ deploy mới Published" trong registry |
