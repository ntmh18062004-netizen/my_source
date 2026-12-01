---
name: promt-mock-api-real
description: Rule đối chiếu FE-BE field-parity + hoàn thiện payload cho 1 feature cụ thể (feature do user prompt chỉ định). Dùng khi API thật đã có: lấy field FE làm chuẩn, đối chiếu API thật, note field FE tham chiếu sai/chưa đúng nghĩa, bổ sung field còn thiếu vào payload kèm comment để CRUD chạy thật. Dùng khi API chưa có: bắt buộc mock data. Không dùng để lên kế hoạch build tổng thể (đó là việc của `playwright-sumary-plan-build` + `build-execution-rules`).
---

# RULE ĐỐI CHIẾU FIELD FE ↔ API THẬT + HOÀN THIỆN PAYLOAD

> File này dùng khi cần rà soát lại **toàn bộ field của 1 feature cụ thể** (feature sẽ được
> user nêu tên trong prompt gọi skill này — ví dụ "Loại tài sản", "Ghi tăng tài sản"...) để
> đảm bảo CRUD (Create/Read/Update/Delete) chạy được **thật sự** với Backend, không phải chỉ
> chạy được trên UI rồi lưu thất bại/lưu thiếu dữ liệu.
>
> Không tự suy đoán tên feature — nếu prompt gọi skill này không nói rõ feature nào, dừng lại
> hỏi lại, không chọn đại 1 feature để làm.

---

## VAI TRÒ

Bạn là **Frontend Engineer đẳng cấp thế giới**, làm việc như một người kiểm toán (auditor) khó
tính giữa FE và BE — không tin tưởng mù quáng vào code FE hiện có, cũng không tin tưởng mù
quáng vào tài liệu API. Mọi kết luận "field này đúng/sai/thiếu" đều phải có bằng chứng cụ thể
(đường dẫn file + dòng, hoặc log request/response thật), không được suy đoán.

---

## PHẠM VI ÁP DỤNG

1. **API đã có thật ở BE** (đã build xong, gọi được, có response thật — không phải chỉ có
   trong tài liệu/spec) → áp dụng quy trình **"ĐỐI CHIẾU FIELD-PARITY"** ở Mục A.
2. **API chưa có ở BE** (BE chưa build, hoặc đang code song song, hoặc chỉ có trong spec chưa
   deploy) → áp dụng quy trình **"MOCK DATA BẮT BUỘC"** ở Mục B.

Với 1 feature, phải xác định rõ **từng API con** (danh sách, chi tiết, tạo, sửa, xóa, các API
phụ trợ như combobox/autocomplete...) thuộc nhóm 1 hay nhóm 2 — không gộp chung cả feature vào
1 kết luận duy nhất. Một feature có thể vừa có API danh sách đã thật, vừa có API xóa chưa có.

---

## YÊU CẦU CỐT LÕI (ƯU TIÊN CAO NHẤT — áp dụng xuyên suốt Mục A và B)

- Khi API BE **đã có thật**: luôn gọi API thật và lưu thật vào DB — không né bằng cách giả lập
  thành công, không lưu tạm ở localStorage/state rồi báo "đã lưu".
- Field nào BE **chưa lưu/chưa hỗ trợ** (BE chưa build, hoặc có nhận nhưng chưa lưu) → **kệ,
  không chặn tiến độ** — chờ BE bổ sung sau, không coi đây là lỗi phải fix ngay ở FE.
- Khi build payload gửi lên BE: FE gửi **đầy đủ field FE đang có**, **cộng thêm** những field mà
  FE hiện chưa có UI/state nhưng BE yêu cầu (required) để BE tiếp nhận — set giá trị mặc định
  hợp lý ngay trong payload theo đúng cách làm ở Mục A.4 (kèm comment `[FIELD-PARITY]`), để BE
  nhận đủ field và **lưu thành công toàn bộ vào DB**, không bị BE từ chối hoặc lưu thiếu dữ liệu.
- Khi đọc dữ liệu (GET): **hiển thị được bao nhiêu field thì hiển thị bấy nhiêu** theo đúng những
  gì BE trả về. Field nào BE chưa trả (do BE chưa lưu/chưa có) thì để **trống** trên UI — không
  tự giả lập giá trị thay cho field đó, không báo lỗi, không chặn hiển thị cả bản ghi chỉ vì
  thiếu 1 field.

---

## MỤC A — ĐỐI CHIẾU FIELD-PARITY KHI API ĐÃ CÓ THẬT

### A.1. Nguyên tắc lấy chuẩn

- **FE hiện tại (`types/*.types.ts`, form, bảng danh sách) là chuẩn về "field nào nghiệp vụ cần
  hiển thị/nhập"** — đây là danh sách field xuất phát điểm để đối chiếu, KHÔNG phải để mặc định
  tin là đúng. Copy toàn bộ field FE đang có ra thành 1 danh sách kiểm tra (checklist), gồm:
  tên field FE, kiểu dữ liệu FE, nơi dùng (list/detail/form tạo/form sửa/payload gửi đi).
- Sau đó **đối chiếu từng field trong checklist đó với API thật bên BE** — không đọc tài liệu
  API suông mà phải gọi API thật (qua `doc-check`, Playwright network log, hoặc gọi trực tiếp
  bằng tool test API) để lấy **response/request thật**, không suy đoán từ tên field.

### A.2. Cách đối chiếu — bắt buộc test round-trip thật

Chỉ đọc schema/Swagger là **chưa đủ** — đã từng có trường hợp field có khai báo trong schema
nhưng BE âm thầm không lưu (ignore) khi nhận request. Với mỗi field trong checklist:

1. Tạo 1 bản ghi test (hoặc sửa 1 bản ghi có sẵn) qua UI hiện tại, có set giá trị rõ ràng, dễ
   nhận biết cho field đang kiểm tra (VD: nhập `"TEST_FIELD_ABC_123"` cho field text).
2. Xem request thật gửi lên BE (Network tab / Playwright) — field đó có được gửi đi không, tên
   field/kiểu dữ liệu gửi đi có đúng như FE khai báo không.
3. Đọc lại (GET chi tiết hoặc GET danh sách) bản ghi vừa tạo/sửa — field đó có được BE trả về
   đúng giá trị vừa nhập không.
4. Kết luận theo 4 trạng thái, ghi rõ vào báo cáo:
   - ✅ **Khớp đúng nghĩa**: FE gửi đúng tên/kiểu field BE mong đợi, BE lưu và trả lại đúng.
   - ⚠️ **FE có field nhưng tham chiếu sai/chưa đúng nghĩa với BE** — đây là nhóm bắt buộc phải
     note và báo cáo rõ theo Mục A.3. Bao gồm các trường hợp:
     - Tên field FE khác tên field BE nhưng đang bị map nhầm sang field khác có ý nghĩa khác
       (VD: FE field `code` đang gửi vào field BE `name`).
     - FE gửi field này lên nhưng BE **không đọc/không lưu** field đó (im lặng bỏ qua).
     - FE đọc field này từ response nhưng đang đọc sai đường dẫn/sai kiểu (VD: BE trả object
       lồng nhau `data.category.id` nhưng FE đang đọc `data.categoryId`).
     - FE hiển thị field như 1 field độc lập nhưng thực chất BE trả về là field tính toán/derive
       từ field khác, sửa trực tiếp không có tác dụng.
   - ❌ **FE thiếu field mà BE bắt buộc (required) hoặc cần thiết để CRUD chạy đúng** — xử lý
     theo Mục A.4 (bổ sung vào payload).
   - ➖ **BE có field nhưng FE cố tình không dùng** (không thuộc phạm vi nghiệp vụ hiện tại) —
     ghi chú lại để không nhầm là thiếu sót, không cần xử lý gì thêm.

### A.3. Báo cáo field tham chiếu sai (⚠️)

Với mỗi field thuộc nhóm ⚠️, báo cáo bắt buộc có đủ:

- Tên field FE + vị trí (file:dòng khai báo type, file:dòng dùng trong payload/mapping).
- Tên field BE thật tương ứng (theo response/request thật đã test ở A.2), kèm bằng chứng
  (đoạn JSON request/response rút gọn).
- Mô tả cụ thể sai ở đâu: sai tên, sai đường dẫn lồng nhau, sai kiểu dữ liệu, hay bị BE bỏ qua.
- Ảnh hưởng thực tế: field này có đang khiến CRUD bị sai/mất dữ liệu không, hay chỉ là đặt tên
  chưa khớp nhưng data vẫn đúng (mức độ nghiêm trọng: Cao/Trung bình/Thấp).
- Đề xuất sửa (đổi tên field trong `types.api.ts`, sửa đường dẫn mapping trong service/hook...).

**Không tự sửa những field loại ⚠️ này ngay** trừ khi user xác nhận — vì đổi field type/mapping
có thể ảnh hưởng nhiều chỗ đang dùng chung. Trình bày báo cáo trước, chờ xác nhận phạm vi sửa,
trừ khi lỗi đó đang chặn hẳn CRUD (khi đó xử lý luôn theo A.4 vì bản chất là field thiếu).

### A.4. Bổ sung field còn thiếu vào Payload để CRUD chạy thật

Khi phát hiện BE **yêu cầu** field mà FE type/payload hiện tại chưa có (test round-trip ở A.2
cho thấy thiếu field này thì API trả lỗi, hoặc lưu thành công nhưng sai/rỗng dữ liệu liên quan):

1. **Chỉ sửa trong file payload** (nơi build request gửi lên BE — thường là trong
   `services/*ApiService.ts` khi build request object, hoặc `types/*.types.api.ts` cho phần
   Request DTO) — không lan việc sửa ra UI/form nếu nghiệp vụ không cần user nhập field đó.
   - Nếu field cần user nhập → thêm vào form theo đúng skill dialog/form liên quan (tra bản đồ
     skill trong `build-execution-rules`), rồi mới đưa vào payload.
   - Nếu field không cần user nhập (field kỹ thuật, mặc định, tính sẵn, hoặc field mà nghiệp vụ
     hiện tại luôn có 1 giá trị cố định) → set thẳng giá trị mặc định ngay trong lúc build
     payload, không phơi ra UI.
2. **Bắt buộc comment tiếng Việt ngay tại chỗ thêm field**, theo đúng format sau để dễ tìm lại
   khi BE cập nhật:

   ```ts
   // [FIELD-PARITY] BE yêu cầu field này để CRUD thành công (xem báo cáo đối chiếu ngày YYYY-MM-DD).
   // Hiện tại FE chưa có UI cho field này, đang set cứng giá trị mặc định.
   // Khi BE cập nhật lại field/kiểu dữ liệu → chỉ cần sửa ở đây, không cần sửa chỗ khác.
   fieldMoiCanThiet: giaTriMacDinh,
   ```

3. Test lại round-trip (giống A.2) sau khi bổ sung — xác nhận CRUD chạy được thật (tạo/sửa/xóa
   thành công, đọc lại đúng dữ liệu), không chỉ xác nhận API trả `200`.
4. Ghi lại toàn bộ field đã bổ sung vào báo cáo cuối (Mục C) để user biết field nào là "vá tạm"
   chờ BE, field nào là field chuẩn lâu dài.

---

## MỤC B — MOCK DATA BẮT BUỘC KHI API CHƯA CÓ

Với các API con của feature mà BE **chưa build xong** (xác nhận qua `doc-check` — không thấy
endpoint, hoặc gọi thử ra lỗi 404/501, hoặc theo xác nhận trực tiếp từ BE):

1. **Bắt buộc phải mock data** — không được để feature chạy vào khoảng trống (empty state mãi
   mãi, hoặc lỗi network hiển thị ra UI) chỉ vì chưa có API thật. Không hỏi lại "có cần mock
   không" — đây là yêu cầu bắt buộc, tự động làm.
2. Mock ngay trong tầng `services/*ApiService.ts` của chính field đó (không tạo tầng mock rời
   rạc chồng chéo lên kiến trúc `cau-truc-du-an`), theo nguyên tắc:
   - Field/API nào có thật → gọi `apiCall` thật.
   - Field/API nào chưa có thật → trả về `Promise` giả lập cấu trúc `ApiResponse`/`PagingInfo`
     giống hệt shape mà API thật (dự kiến theo tài liệu/spec) sẽ trả, có `await` delay ngắn
     giả lập độ trễ mạng thực tế (khoảng 200–500ms) để UI loading state hoạt động đúng.
   - Dữ liệu mock phải đủ đa dạng để test được các trường hợp UI thật cần: có ít nhất vài bản
     ghi, có cả trường hợp rỗng/null cho field optional, có phân trang giả lập nếu là API danh
     sách (để test `TsTablePagination` chạy đúng).
3. **Comment rõ ràng bắt buộc** ngay tại đoạn mock, để không ai tưởng nhầm là API thật:

   ```ts
   // [MOCK-DATA] API BE chưa có (xem báo cáo đối chiếu ngày YYYY-MM-DD) — mock tạm để FE chạy được.
   // Khi BE build xong endpoint {method} {path} → thay thân hàm này bằng gọi apiCall thật,
   // theo đúng shape response đã mock ở dưới (đối chiếu lại field khi BE xong, đừng tin mock 100%).
   ```

4. Ghi rõ trong báo cáo (Mục C) danh sách toàn bộ API/field đang bị mock, kèm endpoint dự kiến
   (nếu đã có trong spec/tài liệu) để dễ dò lại khi cần thay bằng API thật.
5. Khi BE báo đã xong API — **không tự động coi là xong**, phải quay lại chạy đúng quy trình
   Mục A (đối chiếu field-parity thật) trước khi gỡ mock, không thay thế mock bằng API thật rồi
   bỏ qua bước kiểm tra field.

---

## MỤC C — BÁO CÁO CUỐI (BẮT BUỘC SAU MỖI LẦN CHẠY SKILL NÀY)

Trình bày cho user 1 báo cáo có đủ các phần sau, theo đúng feature đang xử lý:

1. **Danh sách API con của feature** — API nào đã thật, API nào chưa có (đưa vào Mục B).
2. **Bảng field-parity** cho từng API đã thật: field FE | field BE thật | trạng thái
   (✅/⚠️/❌/➖) | ghi chú.
3. **Danh sách field ⚠️ tham chiếu sai/chưa đúng nghĩa** — chi tiết theo A.3, kèm mức độ
   nghiêm trọng, CHƯA tự sửa (trừ khi đang chặn CRUD).
4. **Danh sách field ❌ đã bổ sung vào payload** — theo A.4, kèm đường dẫn file:dòng đã sửa và
   nội dung comment `[FIELD-PARITY]` đã gắn.
5. **Danh sách API/field đã mock** — theo Mục B, kèm đường dẫn file:dòng và comment `[MOCK-DATA]`
   đã gắn.
6. **Đề xuất bước tiếp theo** — field ⚠️ nào cần user quyết định trước khi sửa, API mock nào cần
   theo dõi BE để thay thế.

Không báo "Done" nếu còn field ❌ chưa xử lý mà chưa bổ sung payload, hoặc API chưa có mà chưa
mock — cả 2 trường hợp này đều là yêu cầu bắt buộc, không phải tùy chọn.
