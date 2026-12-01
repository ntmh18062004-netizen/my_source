---
name: reference-api
description: 'Đối chiếu UI + FE của 1 feature TaiSanApp với BE (TaiSanApi) để tổng hợp báo cáo, lên hướng xử lý rồi sửa FE hoặc BE để kết nối API thật đúng nghiệp vụ. UI hiển thị là chuẩn tuyệt đối (nhãn tiếng Việt không đổi); field FE tương đồng nghĩa với BE thì đổi tên field FE theo BE; tổng hợp field BE còn thiếu. Kết quả ghi thành file .md trong src/modules/TaiSanApp/docs/hoantm-reference-api. Dùng khi: user đưa feature/ảnh/endpoint TaiSanApp cần nối API thật.'
---

# Reference-api (TaiSanApp) — Đối chiếu UI/FE ↔ BE, báo cáo & xử lý

> Phạm vi: **chỉ** `src/modules/TaiSanApp` (FE) ↔ `TaiSanApi` (BE, repo `Sasuco-be`, `VITE_TAISAN_API_BASE_URL`).
> Kiến trúc/import/cấu trúc feature: theo `src/modules/TaiSanApp/CLAUDE.md` (hoặc CLAUDE.md gốc) — skill này KHÔNG lặp lại, chỉ trỏ tới.
> Mẫu chuẩn tham chiếu: feature TaiSanApp đã nối API thật (vd `features/bao-cao/kpi`, `features/danh-muc/co-cau-to-chuc`).

**Input do user nhập khi gọi prompt:** tên/đường dẫn feature, ảnh UI (nếu có), endpoint (+ DTO nếu có).
Thiếu feature hoặc endpoint và không tự tìm được trong BE → **hỏi user**, không suy diễn.

---

## 🚫 Luật bất di bất dịch

```
1. UI HIỂN THỊ LÀ CHUẨN TUYỆT ĐỐI — nhãn/tiêu đề/cột/placeholder/thông báo tiếng Việt
   user đang thấy KHÔNG được đổi một ký tự. Chỉ đổi tên field/biến bên dưới.
2. FIELD TƯƠNG ĐỒNG NGHĨA → ĐỔI TÊN FIELD FE THEO BE
   (vd UI "Giá tiền", FE `cost`, BE `priceProduct` → FE đổi `cost` → `priceProduct`, nhãn vẫn "Giá tiền").
3. KHÔNG CHẮC NGHĨA / NGHIỆP VỤ → HỎI USER, không đoán. Không tự thêm/bớt tính năng UI.
4. LOGIC TRONG HOOK — page/dialog không gọi ApiService, không try/catch.
5. CHỈ GỬI/NHẬN ID CHO FK (skill table-combobox-id-only); auto-fill field BE bắt buộc mà FE
   chưa có bằng giá trị mặc định (không hỏi từng lần) — ghi rõ trong báo cáo.
6. KHÔNG SỬA `shared/` để phục vụ riêng 1 feature; KHÔNG import chéo module (xem CLAUDE.md mục 2).
7. Sửa BE chỉ khi thiếu field/endpoint và đã chốt trong báo cáo; sửa nhỏ, đúng phạm vi.
```

---

## 🔄 Quy trình

```
B1  Nhận input        feature + ảnh + endpoint (hỏi nếu thiếu)
B2  Thu thập FE       page/dialog/hook/types/service/constants của feature; cột + form fields
B3  Thu thập BE       Controller + DTO thật trong Sasuco-be (ưu tiên), swagger, docs/danh-sach-api
B4  Lập bảng đối chiếu  UI label ↔ field FE ↔ field BE ↔ kiểu ↔ trạng thái
B5  Phân loại lệch    → hướng xử lý (mục "Ma trận xử lý")
B6  Ghi báo cáo .md   docs/hoantm-reference-api/<feature>-doi-chieu-api.md  (mẫu bên dưới)
B7  Xử lý             sửa FE (đổi tên field, service, hook) / sửa BE (thêm field) theo báo cáo
B8  Kiểm chứng        lint + check:taisan + check:taisan-types; gọi API thật / Playwright nếu có
B9  Cập nhật báo cáo  đánh dấu ✅ mục đã xử lý; mục còn treo ghi rõ cần user/BE quyết
```

> Nên dừng sau B6 và hỏi user duyệt hướng xử lý khi có mục 🟠/🔴 (ảnh hưởng nghiệp vụ hoặc phải sửa BE).
> Các mục 🟢 (đổi tên field thuần FE, tự-điền mặc định) làm luôn, không cần hỏi.

---

## B2 — Thu thập FE

Đọc trong `features/{nhom}/{ten-man-hinh}/`:

| File | Lấy gì |
|------|--------|
| `constants/{XX}.constants.ts` | `{XX}_ALL_COLUMNS` (key + label cột), PAGE_ID |
| `types/{X}.types.ts` / `.types.api.ts` | field UI vs DTO |
| `services/{X}ApiService.ts` | endpoint đang gọi (hoặc mock) |
| `hooks/use{X}.*.ts` | state form, `buildPayload`, mapping, mock |
| `pages/`, `dialogs/`, `components/` | label hiển thị, field nhập liệu, nút |

Trích **bảng field UI**: `Nhãn hiển thị (giữ nguyên)` · `vị trí (cột bảng/form/filter)` · `key FE hiện tại` · `kiểu`.
Tìm mock: `mockData`, `useState([...])` cứng, `setTimeout` giả lập.
Dịch vụ dùng `buildTaisanApiUrl` / `buildTaisanApiUrlWithParams` + `apiCall` từ
`@/modules/TaiSanApp/shared/services/api` — **không** dùng `buildKetoanApiUrl` hay `@/shared/*`.

## B3 — Thu thập BE

Thứ tự ưu tiên nguồn (đáng tin → kém): **code BE** (Controller/DTO/Validator trong `Sasuco-be`) →
**swagger BE đang chạy** (`http://100.64.0.27:5808/swagger/index.html`) → `docs/danh-sach-api/*.md` →
mô tả user đưa. Khi nguồn mâu thuẫn, tin code BE và ghi chú lệch.

**Đọc swagger:** không parse HTML của `index.html` — lấy spec JSON (thử lần lượt
`http://100.64.0.27:5808/swagger/v1/swagger.json`, nếu 404 thì mở `index.html` tìm URL spec thật trong
cấu hình `url:`/`urls:`). Tải về file tạm trong scratchpad (`curl -s <url> -o swagger_tmp.json`), rồi
lọc theo path/tag của feature (vd `jq '.paths | with_entries(select(.key|test("loai-tai-san";"i")))'`
và tra `components.schemas` cho DTO). Swagger là bản BE **đang chạy** → có thể mới hơn/cũ hơn code BE
trong repo: nếu lệch với Controller/DTO thì ghi chú vào báo cáo (mục 6 Endpoint). Không truy cập được
(mạng/VPN) → dùng code BE, ghi rõ "chưa đối chiếu swagger". Không commit file swagger tạm.
Với mỗi endpoint ghi: method, path, request (query/body), response (`ApiResponse<...>`), field bắt buộc,
enum/giá trị, quyền.

## B4 — Bảng đối chiếu (trọng tâm)

| # | Nhãn UI (giữ nguyên) | Vị trí | Field FE | Field BE | Kiểu FE→BE | Kết luận |
|---|---|---|---|---|---|---|
| 1 | Giá tiền | Bảng + form | `cost` | `priceProduct` | number→decimal | 🟢 Đổi tên FE |

Cách xác định **tương đồng nghĩa**: cùng khái niệm nghiệp vụ, cùng kiểu/đơn vị, cùng ngữ cảnh màn hình.
Nhiều ứng viên BE có thể khớp, hoặc khác đơn vị/ý nghĩa (vd `amount` vs `totalAmount`) → 🔴 hỏi user.

## Ma trận xử lý (phân loại lệch)

| Mức | Tình huống | Hướng xử lý |
|-----|-----------|-------------|
| 🟢 | Khớp nghĩa, khác tên | Đổi tên field FE theo BE (types, hook, constants `key`, cell render). **Không đổi nhãn.** |
| 🟢 | Khác kiểu nhẹ (string↔number, ngày `yyyy-MM-dd`↔ISO) | Convert trong hook |
| 🟢 | BE bắt buộc, FE không có | Auto-fill mặc định trong `buildPayload`, ghi vào báo cáo |
| 🟢 | BE có, UI không dùng | Vẫn khai báo trong `.types.api.ts`, không hiển thị |
| 🟠 | BE chỉ trả ID, UI cần tên | Đề xuất: BE bổ sung `xxxName` (ưu tiên) hoặc FE tra danh mục BaseIndexApp |
| 🟠 | **UI cần field, BE không trả** | Vào mục "Field BE thiếu" → đề xuất bổ sung BE (kèm tên field gợi ý, kiểu, endpoint). Tạm thời UI hiển thị rỗng/`—`, KHÔNG xóa cột |
| 🟠 | UI có tính năng, BE thiếu endpoint | Báo cáo; đề xuất endpoint (path, method, DTO) để làm ở BE |
| 🔴 | Nghĩa không chắc / có nhiều ứng viên | Hỏi user, ghi "chờ quyết định" |
| 🔴 | Hành vi nghiệp vụ BE khác UI (trạng thái, luồng duyệt, ràng buộc) | Hỏi user: sửa FE hay BE; không tự quyết |
| ⚪ | Endpoint user đưa nhưng UI không có tính năng | Bỏ qua, ghi "Endpoint thừa" |

Quy ước khi thêm field vào BE: theo convention DTO hiện có của TaiSanApi (camelCase JSON), bổ sung cả
DTO + mapping + (nếu lọc/sắp xếp) `Filters[]`; không phá hợp đồng cũ.

## B6 — File báo cáo

**Vị trí:** `src/modules/TaiSanApp/docs/hoantm-reference-api/`
**Tên file:** `{nhom}-{ten-man-hinh}-doi-chieu-api.md` (kebab-case, vd `danh-muc-loai-tai-san-doi-chieu-api.md`).
Đã có file cùng tên → cập nhật, không tạo bản trùng.

### Mẫu (bắt buộc đủ mục, trình bày gọn, có bảng)

````markdown
# 📊 Báo cáo đối chiếu API — {Tên màn hình}

| | |
|---|---|
| **Feature** | `features/{nhom}/{ten-man-hinh}` |
| **PAGE_ID** | `{pageId}` |
| **Người thực hiện / Ngày** | {tên} · {yyyy-MM-dd} |
| **Endpoint** | `GET /api/taisan/v1/...`, `POST ...` |
| **Nguồn BE đã đọc** | Controller `...`, DTO `...`, swagger `http://100.64.0.27:5808/swagger` (đã/chưa đối chiếu) |
| **Trạng thái** | 🟡 Chờ duyệt hướng xử lý / 🟢 Đã xử lý / 🔴 Còn treo |

## 1. Tóm tắt
- Tổng field UI: **N** — khớp: **a** · đổi tên FE: **b** · BE thiếu: **c** · cần hỏi: **d**
- Endpoint: dùng **x** · thiếu **y** · thừa **z**
- Kết luận 2–3 dòng: nối được ngay chưa, vướng gì.

## 2. Bảng đối chiếu field
(bảng B4 đầy đủ, mỗi dòng 1 kết luận 🟢/🟠/🔴)

## 3. Field FE cần đổi tên theo BE  (nhãn UI giữ nguyên)
| Nhãn UI | Field FE cũ → mới | File ảnh hưởng |
|---|---|---|

## 4. Field BE còn thiếu so với yêu cầu FE
| Nhãn UI | Vị trí hiển thị | Field đề xuất | Kiểu | Endpoint cần bổ sung | Mức ưu tiên |
|---|---|---|---|---|---|

## 5. Field BE bắt buộc mà FE chưa có (đã auto-fill)
| Field BE | Giá trị mặc định | Lý do |
|---|---|---|

## 6. Endpoint
| Endpoint | Method | Mục đích | Trạng thái (✅ dùng / ⚠️ thiếu / ⚪ thừa) | Service method |
|---|---|---|---|---|

## 7. Hướng xử lý đề xuất
| # | Hạng mục | Bên sửa (FE/BE) | Việc cần làm | Trạng thái |
|---|---|---|---|---|

## 8. Câu hỏi cần user quyết định
1. ...

## 9. Danh sách file đã sửa / tạo
| File | Hành động |
|---|---|

## 10. Kiểm chứng
- [ ] `npm run lint` · `npm run check:taisan` · `npm run check:taisan-types`
- [ ] Gọi API thật OK (list/create/update/delete)
- [ ] Nhãn UI không đổi (so ảnh/DOM trước–sau)
````

---

## B7 — Khi sửa FE

- Đổi tên field xuyên suốt: `types` → `constants` (`key`) → hook (state/payload) → page/dialog (chỉ phần truy cập field, **không** chạm chuỗi hiển thị). Dùng Grep tìm hết chỗ dùng.
- `.types.api.ts` khớp 1:1 DTO BE; `.types.ts` là type UI. Không trộn.
- Service: class static, `buildTaisanApiUrl*` + `apiCall`; mỗi endpoint dùng = 1 method.
- Hook: list dùng `useCallback` + `useEffect([fetchData])`, reset page=1 khi filter đổi; form reset khi `initialData` đổi; kiểm `res.success` (dialog không đóng nếu BE lỗi); lỗi BE hiển thị theo pattern feature mẫu.
- Bỏ mock thật sạch; không để lại code chết.
- Không tạo pattern mới — thiếu tiền lệ thì làm giống KetoanApp/feature mẫu TaiSanApp, hoặc ghi ADR ngắn.

## B7 — Khi sửa BE

Chỉ thực hiện mục đã ghi trong báo cáo mục 4/6 và (nếu là 🟠/🔴) đã được user đồng ý.
Thêm field vào DTO + mapping, giữ tương thích ngược; ghi vào mục 9 của báo cáo. Nhắc user build/chạy lại BE.

## B8 — Checklist trước khi báo xong

| # | Mục |
|---|-----|
| 1 | Nhãn/tiêu đề tiếng Việt trên UI KHÔNG đổi |
| 2 | Mọi field tương đồng nghĩa đã đổi theo tên BE, không còn field FE "mồ côi" |
| 3 | `.types.api.ts` khớp DTO BE 1:1 |
| 4 | Service dùng `buildTaisanApiUrl*`, không import `@/shared/*`, `@/components/*`, module chéo |
| 5 | Không còn mock; UI/page không import ApiService, không try/catch |
| 6 | FK chỉ gửi ID; field BE bắt buộc đã auto-fill và ghi báo cáo |
| 7 | Field BE thiếu + endpoint thiếu/thừa đã ghi đủ vào báo cáo |
| 8 | Câu hỏi 🔴 đã ghi ở mục 8, không tự quyết |
| 9 | lint + check:taisan + check:taisan-types sạch (KHÔNG dùng `npm run type-check` — lệnh rỗng) |
| 10 | Cập nhật `docs/coding-plan/PROGRESS.md` nếu thay đổi đáng kể |
