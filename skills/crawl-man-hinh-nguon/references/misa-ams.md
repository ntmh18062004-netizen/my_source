# Phụ lục: MISA AMIS AMS (phân hệ Tài sản)

Đặc thù đã học được khi crawl thật hệ thống này. Đọc trước khi crawl để khỏi mò lại.

---

## 1. Thông tin chung

| Mục | Giá trị |
|---|---|
| Base URL | `https://amisapp.misa.vn/ams` |
| Kiểu app | SPA (Vue), điều hướng bằng JS — menu **không có** thẻ `<a href>` |
| Tài liệu 42 màn đã quét | `Sasuco-web/src/modules/TaiSanApp/docs/misa-reference/README.md` |
| Session mẫu | `Sasuco-web/exports/clone-results/ams-asset/auth.json` |

Chạy script với cwd = `Sasuco-web` (nơi có `node_modules/@playwright/test`).

---

## 2. Quy ước API — nơi lấy field đáng tin nhất

| Endpoint | Ý nghĩa |
|---|---|
| `GET /api/business/<Entity>/new` | **Bản ghi trắng — quan trọng nhất.** Trả về object đủ mọi field (giá trị null), kể cả field không hiển thị trên form. Script tự dò endpoint này. |
| `POST /api/business/<Entity>/list` | Dữ liệu lưới (2 lần gọi: đếm tổng + lấy trang) |
| `GET /api/business/LayoutTemplate/apply/<TênLưới>` | Cấu hình cột — chứa **cả cột đang ẩn** (`visible:false`) và **tên enum** (`"enum":"MaterialNormType"`) |

`LayoutTemplate` là cách nhanh nhất để lấy cột ẩn mà không cần click nút "Thiết lập".

### Quy ước đặt tên field

| Mẫu | Ý nghĩa | Ví dụ |
|---|---|---|
| `<X>ID` + `<X>Name` + `<X>Code` | Tham chiếu many2one | `MaterialTypeID` / `MaterialTypeName` / `MaterialTypeCode` |
| `<X>s` (số nhiều), giá trị null/mảng | Danh sách one2many | `MaterialOpenings` (= khối "Khai báo số tồn ban đầu") |
| `<X>RootID` | Tham chiếu **tới chính bảng đó** (tự tham chiếu) | `MaterialRootID` = "Nguồn gốc" của vật tư |
| `RefDate` | Ngày chứng từ do người dùng nhập | ≠ ngày tạo bản ghi của hệ thống |
| `Inactive` | Trạng thái, **0 = đang dùng** (ngược với `IsActive`) | |
| `ExecuteEmployeeID` | Người thực hiện nghiệp vụ | ≠ người đang sử dụng tài sản |
| `Specification` | "Quy cách" | |
| `WarrantyTime` + `WarrantyUnit` | Thời hạn bảo hành dạng số + đơn vị | ≠ `WarrantyExpiredDate` |
| `ManagementUnitID` | Đơn vị quản lý (phòng ban) | |
| `AccountObjectID` | Đối tượng (nhà cung cấp/khách hàng) | |
| `CCYID` / `CCYCode` | Loại tiền | Thường bỏ qua nếu hệ thống đích 1 loại tiền |

---

## 3. Text nút (truyền vào `--nut-them`)

Text nút **khác nhau theo nghiệp vụ**, không đồng nhất "Thêm mới":

| Màn hình | Nút thêm |
|---|---|
| Danh sách vật tư (`/material-asset`) | `Thêm vật tư` |
| Danh sách linh kiện (`/component-asset-list`) | `Thêm linh kiện` |

Nút thêm dòng trong bảng con (`--nut-them-dong`): `Thêm dòng`, `Thêm nội dung bảo dưỡng`.
Nút hiện cột ẩn: `Thiết lập`.

---

## 4. Các bẫy đã gặp thật

**Form bị đóng ngay sau khi mở.** Hàm dọn popup có bấm `Escape`; gọi nó *sau* khi mở form sẽ đóng
luôn form, ảnh chụp ra màn danh sách trống trơn. Script đã xử lý: chỉ dọn popup **trước** khi mở form.

**Popup con render portal ra ngoài form.** Hộp thoại "Thiết lập quy định bảo dưỡng" không nằm trong
cây DOM của form cha → đọc field trong container form sẽ ra rỗng. Script đã xử lý: lớp 3 diff nhãn
trên **toàn trang** trước/sau khi click.

**Bảng con rỗng không lộ cấu trúc.** "Khai báo số tồn ban đầu" và "Quy định bảo dưỡng" khi chưa có
dòng nào thì chỉ thấy header. Phải bấm nút thêm dòng mới biết mỗi dòng gồm field gì, kiểu gì.

**Không click-scrape được danh sách option của dropdown.** Đã thử nhiều cách (click theo label,
theo container, quét mọi trigger) — đều ra rỗng hoặc timeout vì option render ảo/bị che. Đừng tốn
thời gian vào việc này: tìm trong `network.json` hoặc để field dạng chuỗi và ghi rõ là chưa xác nhận.

**Màn hình có thể bị sót khỏi menu quét.** "Kiểm kê linh kiện" (`/audit-component-asset-list`) từng
không có trong lần quét đầu, chỉ phát hiện ra khi rà lại — luôn đối chiếu ảnh menu bằng mắt.

**Trang "Thêm linh kiện" là trang riêng, không phải modal** — dù nút nằm trên màn danh sách. Đừng giả
định mọi form đều là modal.

---

## 5. Khác biệt mô hình dữ liệu đã phát hiện

Ghi lại để lần sau nghi ngờ sớm hơn:

| Màn hình | Phát hiện | Hệ quả |
|---|---|---|
| Danh sách vật tư | Khối "Khai báo số tồn ban đầu" cho nhập nhiều dòng theo **vị trí** | MISA quản lý tồn kho **đa vị trí** (1 SKU tồn ở N vị trí), không phải 1 SKU = 1 vị trí |
| Danh sách linh kiện | Khối "Quy định bảo dưỡng" nhúng ngay trên bản ghi linh kiện | Lịch bảo dưỡng linh kiện **tự sinh từ quy tắc**, khác tài sản dùng kế hoạch bảo dưỡng tạo thủ công |
| Danh sách linh kiện | Mỗi bản ghi có serial/bảo hành/người dùng riêng | Mô hình "đơn vị linh kiện" (1 bản ghi = 1 đơn vị vật lý), **không phải** tồn kho SKU |

Cả 3 phát hiện trên đều đến từ **form + network**, không có cái nào thấy được từ lưới danh sách.
