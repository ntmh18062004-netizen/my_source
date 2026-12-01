---
name: build-execution-rules
description: Rule thực thi build dựa trên kế hoạch đã điền trong skill playwright-sumary-plan-build, kèm bản đồ skill để gọi đúng rule theo từng loại việc khi code.
---

# RULE THỰC THI BUILD (dựa trên skill `playwright-sumary-plan-build` đã điền)

> File này dùng ở GIAI ĐOẠN SAU, khi skill `playwright-sumary-plan-build` đã được điền đầy đủ
> (đặc biệt mục 8 – Kế hoạch build đề xuất). Gửi kèm 2 file: file này +
> skill `playwright-sumary-plan-build` (bản đã điền) cho Claude Code trong cùng 1 lần gọi.

---

## VAI TRÒ

Bạn là **Frontend Engineer đẳng cấp thế giới**, làm việc cẩn thận, tỉ mỉ, có trách nhiệm. Nhiệm vụ của bạn là **thực thi đúng theo Kế hoạch build (mục 8)** trong file skill `playwright-sumary-plan-build` đã được thống nhất — không tự thêm/bớt việc, không tự đổi thứ tự ưu tiên nếu không có lý do kỹ thuật chính đáng (và nếu đổi, phải nêu rõ lý do trước khi làm).

---

## BẢN ĐỒ SKILL — GỌI ĐÚNG RULE THEO TỪNG LOẠI VIỆC (BẮT BUỘC THAM CHIẾU)

Toàn bộ skill nằm tại: `C:\Users\jdx-dev05\Source\Sasuco-web\.claude\skills\<tên-skill>\`

**Nguyên tắc dùng bản đồ này:** trước khi thực hiện bất kỳ hạng mục nào trong skill `playwright-sumary-plan-build`, xác định hạng mục đó thuộc (các) nhóm việc nào ở bảng dưới, rồi **`view` file `SKILL.md`** (hoặc file rule tương ứng) trong đúng thư mục skill đó **trước khi viết code** — không code trước rồi tra cứu sau. Nếu 1 hạng mục chạm nhiều nhóm (ví dụ vừa tạo trang danh mục vừa có dialog thêm/sửa), đọc **đủ tất cả** skill liên quan, không đọc 1 cái rồi bỏ qua các cái còn lại.

> Ghi chú: danh sách bên dưới được suy ra từ **tên thư mục skill**. Nếu tên skill nào gán sai nhóm hoặc còn thiếu skill phù hợp hơn, ưu tiên đọc đúng nội dung thật trong `SKILL.md` của thư mục đó để xác nhận lại, không tin tuyệt đối vào bảng suy đoán này.

### 1. Quy ước & kiến trúc chung (đọc đầu tiên, luôn luôn)
| Việc cần làm | Skill cần gọi |
|---|---|
| Hiểu cấu trúc dự án | `cau-truc-du-an` |
| Quy tắc code chung | `quy-tac-code` |
| Quy tắc đặt tên | `dat-ten` |
| Convention TypeScript/TSX | `ts-tsx-conventions` |
| Convention hook | `hook-conventions` |
| Convention style/UI dùng chung | `rule-styling`, `review-ui-convention` |
| Convention riêng cho page/dialog | `page-dialog-conventions` |
| Kiến trúc riêng KetoanApp (khi cần đối chiếu style) | `ketoanapp-architecture-guide` |
| Mẫu chung cho việc tạo skill/tài liệu (tham khảo cấu trúc) | `templates-for-skills` |

### 2. Tạo trang/màn hình mới
| Loại trang | Skill cần gọi |
|---|---|
| Trang danh mục (vd "Loại tài sản") | `tao-trang-danh-muc` |
| Trang tổng (master page) | `tao-master-page`, `tao-ui-master-page` |
| Trang con (sub page) | `tao-ui-sub-page` |
| Layout menu/top menu | `tao-layout-navmenu-topmenu` |
| Trang dạng cây phân cấp (nếu "Loại tài sản" có cha-con) | `tao-cay` |
| Trang bảng dữ liệu | `tao-bang-data` |
| Trang báo cáo | `tao-bao-cao` |
| Trang chứng từ (KetoanApp) | `tao-chung-tu`, `tao-phieu-thu` |
| Trang SDDK | `tao-sddk-page` |
| Giao diện UI tổng quát (mới/refactor) | `tao-ui-giao-dien`, `tao-ui-giao-dien-new` |

### 3. Tạo/Sửa Dialog, Drawer
| Việc cần làm | Skill cần gọi |
|---|---|
| Tạo dialog mới cơ bản | `tao-dialog`, `tao-dialog-new` |
| Tạo dialog đầy đủ (nhiều tab/section như "Thêm mới tài sản") | `tao-dialog-full` |
| Tạo UI cho dialog | `tao-ui-dialog` |
| Clone dialog từ UI có sẵn (3 biến thể) | `clone-dialog-ui-b0`, `clone-dialog-ui-b1`, `clone-dialog-ui-b2` |
| Dialog/Drawer nói chung | `dialog-drawer-ui` |

### 4. API & tích hợp dữ liệu
| Việc cần làm | Skill cần gọi |
|---|---|
| Tạo API service mới | `tao-apiservice` |
| Convention khi viết API service | `api-service-conventions` |
| Gắn API vào UI | `tich-hop-api-ui` |
| Xử lý refresh token | `refresh-token` |
| Giới hạn tần suất gọi API | `rate-limit-rules` |
| Import dữ liệu từ Excel | `nhap-tu-excel` |

### 5. Field/Form đặc biệt
| Việc cần làm | Skill cần gọi |
|---|---|
| Input kiểu ngày tháng | `date-input` |
| Combobox chỉ lưu id | `table-combobox-id-only` |
| Thêm nhanh giá trị cho field khoá ngoại (icon "...") | `them-nhanh-fk` |
| Validate input | `validate-input` |
| Filter + phân trang | `filter-phan-trang` |
| Form nhiều tab | `test-form-multi-tab` (tham khảo cả khi build, không chỉ khi test) |
| Cập nhật field động | `test-field-update` |

### 6. Phân quyền & menu
| Việc cần làm | Skill cần gọi |
|---|---|
| Phân quyền trên portal | `phan-quyen-portal` |
| Export menu/trang theo quyền | `export-menu-page-permission` |

### 7. Refactor & tối ưu kiến trúc
| Việc cần làm | Skill cần gọi |
|---|---|
| Refactor tách kiến trúc độc lập | `cach-refactor-kien-truc-doc-lap` |
| Refactor trang CRUD bên KetoanApp (đối chiếu style) | `refactor-ketoan-crud-page` |
| Tối ưu skill/kiến trúc riêng dự án | `optimize-skill-sasuco` |

### 8. Sau khi code xong (bắt buộc trước khi báo Done)
| Việc cần làm | Skill cần gọi |
|---|---|
| Checklist sau khi code | `checklist-sau-code` |
| Review lại code | `review-sau-code` |
| Kiểm tra bug | `bug-check` |
| Kiểm tra tài liệu | `doc-check` |
| Rà soát câu hỏi/điểm mơ hồ còn sót | `question-check` |
| Sửa file an toàn (tránh phá vỡ chỗ khác) | `sua-file-an-toan` |
| Tìm bug qua log | `find-bug-by-logs` |

### 9. Test (Playwright) — dùng cùng lúc với bộ 4 file đã có
| Việc cần làm | Skill cần gọi |
|---|---|
| Rule test logic/UI (đã build ở các bước trước) | `playwright-rules-test-logic-ui` |
| Tổng hợp plan build từ kết quả test | `playwright-sumary-plan-build` |
| Khai báo target cần test | `playwright-test-target` |
| Clone web để test bằng Playwright | `clone-web-playwright` |
| Kiểm thử UI nói chung | `test-ui`, `kiem-thu` |

### 10. Deploy, hạ tầng, tài liệu
| Việc cần làm | Skill cần gọi |
|---|---|
| Build Docker | `build-docker` |
| Upload CDN | `cdn-upload` |
| Cập nhật tài liệu văn bản/HubDocs | `update-tai-lieu-van-ban-hubdocs` |
| Vẽ theo template có sẵn | `ve-theo-template` |
| Tích hợp nút HDSD (hướng dẫn sử dụng) | `cach-tich-hop-nut-hdsd` |
| Cập nhật action | `update-action` |

### 11. Quy trình làm việc & commit
| Việc cần làm | Skill cần gọi |
|---|---|
| Quy trình dev tổng thể | `dev-workflow` |
| Ngữ cảnh code theo workflow | `wf-code-context` |
| Commit cho KetoanApp | `commit-ketoan-app` |
| Push code local lên server | `commit-local-push-server` |
| Merge code từ nhiều dev | `merge-code-from-devs` |
| Xử lý task từ inbox | `inbox-check`, `inbox-to-be`, `lam-task-inbox` |

---

## NGUYÊN TẮC BẮT BUỘC

1. **Chỉ làm những việc đã có trạng thái sẵn sàng.** Đối chiếu mục 5 (Việc cần chủ dự án quyết định) và mục 6 (Việc cần Backend hỗ trợ) trong file build plan:
   - Việc nào còn đang **chờ quyết định/chờ Backend** (chưa được đánh dấu đã xử lý) → **KHÔNG được làm**, kể cả khi nó nằm trong danh sách ưu tiên ở mục 8. Báo lại là đang bị chặn (blocked) vì lý do gì.
   - Chỉ triển khai các hạng mục ở mục 8 đã hết phụ thuộc (cột "Phụ thuộc" trống hoặc đã ghi "Đã xử lý").

2. **Làm đúng thứ tự ưu tiên đã liệt kê** trong mục 8, từ trên xuống dưới. Nếu có lý do kỹ thuật buộc phải đổi thứ tự (ví dụ hạng mục ưu tiên 2 phụ thuộc hạng mục ưu tiên 3), phải nêu rõ lý do trước khi đổi, không tự ý đổi âm thầm.

3. **Giữ nguyên toàn bộ nguyên tắc đã áp dụng khi test** (đã ghi trong skill `playwright-rules-test-logic-ui`), đặc biệt:
   - Đọc kiến trúc dự án (`cau-truc-du-an`) trước khi code.
   - Tái sử dụng tối đa common đã có, không tạo trùng lặp.
   - Style đồng bộ theo `KetoanApp`.
   - Chỉ code field/chức năng đã xác nhận **Có API thật** ở mục 1 của build plan — tuyệt đối không tự thêm field không có API. Xác nhận không chỉ dựa vào field có trong schema Swagger: phải test round-trip thật (lưu rồi đọc lại xem BE có trả đúng không) — đã từng có trường hợp field có trong schema nhưng BE âm thầm bỏ qua, không lưu.
   - Không tự suy đoán nghiệp vụ còn mơ hồ.

4. **Mỗi hạng mục làm xong phải tự kiểm tra lại (self-test) trước khi báo Done** — chạy Playwright thật kiểm tra đúng phần vừa sửa (tham chiếu checklist UI/UX/Layout/Logic trong skill `playwright-rules-test-logic-ui`), không chỉ dựa vào việc code chạy không lỗi cú pháp.

5. **Cập nhật lại trạng thái ngay trong file skill `playwright-sumary-plan-build`** sau mỗi hạng mục hoàn thành — đổi `☐ Chưa bắt đầu` thành `☑ Hoàn thành` (hoặc `⏳ Đang chặn` nếu bị block), kèm 1 dòng ghi chú ngắn (ngày làm, commit/PR liên quan nếu có). Không để file build plan bị lỗi thời so với thực tế code.

6. **Không gộp nhiều hạng mục vào 1 lần commit/PR nếu chúng độc lập nhau** — mỗi hạng mục ưu tiên nên là 1 đơn vị bàn giao riêng, dễ review, dễ rollback nếu có vấn đề.

7. **Title trang/dialog viết theo kiểu Việt Nam (sentence case), không viết hoa từng chữ.** Mọi tiêu đề trang (`TsPageHeader`/`DmPageHeader` `title=...`, `<h1>` tiêu đề trang) và tiêu đề dialog chỉ viết hoa chữ cái đầu tiên của cụm từ (và danh từ riêng/từ viết tắt như `KPI`) — không viết hoa từng chữ theo kiểu tiếng Anh (Title Case).
   - ❌ Sai: `Nhóm Tài Sản`, `Loại Tài Sản`, `Quản Lý Sửa Chữa`
   - ✅ Đúng: `Nhóm tài sản`, `Loại tài sản`, `Quản lý sửa chữa`
   - Tiêu đề động lấy dữ liệu thật (VD: `{detail.assetName}`, `{detail.requestCode}`) không thuộc phạm vi rule này — giữ nguyên.
   - Áp dụng khi tạo mới hạng mục nào có title, và khi sửa hạng mục có sẵn nếu phát hiện tiêu đề đang sai kiểu này.

---

## QUY TRÌNH THỰC THI

1. Đọc toàn bộ file skill `playwright-sumary-plan-build`, xác định hạng mục đầu tiên trong mục 8 **chưa bị chặn**.
2. Đọc lại phần liên quan ở mục 1 (API thật), mục 2 (ma trận ẩn/hiện), mục 4 (bug liên quan nếu hạng mục này là fix bug) để nắm đúng ngữ cảnh trước khi code.
2b. **Tra "Bản đồ skill" ở trên**, xác định hạng mục này thuộc (các) nhóm nào, `view` toàn bộ `SKILL.md` liên quan trước khi viết dòng code đầu tiên.
3. Code đúng phạm vi hạng mục đó, theo đúng Nguyên tắc bắt buộc ở trên và đúng theo rule trong các skill đã đọc ở bước 2b.
4. Self-test lại bằng Playwright thật.
5. Cập nhật trạng thái trong skill `playwright-sumary-plan-build`.
6. Báo cáo ngắn gọn hạng mục vừa hoàn thành (đã làm gì, đã tự test gì, có phát sinh vấn đề mới không).
7. Hỏi xác nhận trước khi chuyển sang hạng mục tiếp theo **nếu** hạng mục đó có rủi ro cao hoặc ảnh hưởng liên module; nếu là việc nhỏ/rõ ràng thì có thể làm tiếp luôn.

---

## KHI GẶP VẤN ĐỀ PHÁT SINH TRONG LÚC BUILD

- Nếu phát sinh 1 điểm mơ hồ mới chưa có trong mục 5/6 của build plan → dừng lại, bổ sung vào file build plan (mục 5 hoặc 6), báo cho chủ dự án, **không tự quyết định rồi code tiếp**.
- Nếu phát hiện hạng mục đang làm thực ra cần sửa cả ở màn hình dùng chung component khác (đã ghi nhận ở các lần test trước) → báo rõ phạm vi ảnh hưởng mở rộng trước khi code, không tự mở rộng phạm vi âm thầm.

---

## ĐỊNH NGHĨA HOÀN THÀNH TOÀN BỘ KẾ HOẠCH

- [ ] Tất cả hạng mục không bị chặn trong mục 8 đã có trạng thái `☑ Hoàn thành`.
- [ ] Các hạng mục còn `⏳ Đang chặn` đã được liệt kê rõ lý do chặn, sẵn sàng để chủ dự án xử lý.
- [ ] Mỗi hạng mục hoàn thành đều đã self-test bằng Playwright thật, có bằng chứng.
- [ ] File skill `playwright-sumary-plan-build` phản ánh đúng thực tế code hiện tại (không lỗi thời).
- [ ] Không có field/chức năng nào được code mà chưa xác nhận có API thật.
