---
name: bao-cao-khi-fix-bugs
description: Xử lý danh sách lỗi (bug) user nêu trong prompt theo quy trình kiểm tra TỪNG BƯỚC — xong bước hiện tại mới sang bước kế — rồi tổng hợp báo cáo .docx ngắn gọn, chuyên nghiệp, lưu vào thư mục riêng của feature trong docs/bao-cao-khi-fix-bugs. Dùng khi: user liệt kê lỗi cần kiểm tra/sửa và muốn có báo cáo; "fix bug rồi báo cáo", "kiểm tra từng lỗi", "xuất báo cáo fix bug ra docx".
---

# Báo cáo khi fix bugs (docx)

Mục tiêu: nhận danh sách lỗi từ user → kiểm tra/sửa **tuần tự từng bước** → tổng hợp thành **một file .docx** đặt đúng thư mục feature.

<nguyen_tac>
1. **Đọc kỹ trước, làm sau.** Đọc toàn bộ prompt lỗi của user, tách thành từng lỗi riêng (đánh mã `B1, B2, …`). Chưa rõ lỗi nào (màn hình? thao tác? kết quả mong đợi?) → tự tra code/log trước; chỉ hỏi user khi thật sự bị chặn.
2. **Tuần tự có cổng chặn.** Mỗi lỗi đi qua các bước ở mục 2. **Hoàn thành & xác minh bước hiện tại mới được sang bước kế.** Không làm gộp, không nhảy cóc, không làm song song các lỗi phụ thuộc nhau.
3. **Chỉ ghi sự kiện đã kiểm chứng** (đã chạy, có bằng chứng). Không suy đoán, không khen, không kể quá trình. Không chạy được / bị chặn → ghi "Chưa xác minh" kèm lý do, không tính là đã fix.
4. **Phạm vi tối thiểu.** Chỉ sửa đúng nguyên nhân gốc của lỗi được nêu; không refactor, không "tiện tay" sửa thứ khác. Tuân CLAUDE.md của TaiSanApp (alias `@/modules/TaiSanApp/...`, không `eslint --fix` file cũ, FE-BE field policy…).
5. **Kiểm tra ngược (tự xác thực).** Trước khi kết luận "đã fix": chạy lại đúng kịch bản lỗi + 1 kịch bản lân cận để chắc không gây lỗi mới.
</nguyen_tac>

## 1. Nơi lưu — bắt buộc

```
C:\Users\jdx-dev05\Source\Sasuco-web\src\modules\TaiSanApp\docs\bao-cao-khi-fix-bugs\{ten-feature}\Bao-cao-fix-bug-{Ten-feature}.docx
```

- `{ten-feature}`: kebab-case, không dấu, **đúng tên feature vừa fix** (vd `tinh-trang-tai-san`, `bien-dong-tai-san`, `cap-phat-thu-hoi`). Lấy theo tên thư mục feature trong `features/` khi có thể.
- Fix nhiều feature trong một lượt → **mỗi feature một thư mục + một file docx riêng**, chỉ chứa lỗi của feature đó.
- Chưa có thư mục thì **tạo mới**. Đã có file cùng tên thì thêm hậu tố ngày `-YYYYMMDD` để giữ lịch sử, không ghi đè.
- Script sinh docx và file tạm đặt ở scratchpad, **không** để trong repo.

## 2. Quy trình từng bước (cho MỖI lỗi)

| Bước | Việc phải làm | Điều kiện để sang bước kế |
|---|---|---|
| **1. Hiểu lỗi** | Ghi lại: màn hình/route/pageId, thao tác, kết quả thực tế, kết quả mong đợi | Mô tả lỗi 1–2 câu, không còn điểm mờ |
| **2. Tái hiện** | Tái hiện trên môi trường thật (Playwright headless / gọi API / đọc log); thu console + network khi cần (skill `find-bug-by-logs`) | Có bằng chứng tái hiện (log/ảnh/response). Không tái hiện được → ghi rõ, dừng lỗi này |
| **3. Xác định nguyên nhân gốc** | Truy từ triệu chứng → code (FE hay BE; file:dòng). Đối chiếu KetoanApp/skill liên quan | Nêu được 1 nguyên nhân gốc, có dẫn chứng |
| **4. Sửa** | Sửa tối thiểu đúng chỗ. Lỗi do BE → không tự sửa BE nếu user chưa yêu cầu; ghi vào kiến nghị / gửi inbox theo skill `inbox-to-be` khi user đồng ý | Code đã sửa, biên dịch được |
| **5. Kiểm tra lại** | Chạy lại kịch bản ở bước 2 + 1 kịch bản lân cận; `npm run lint`, `npm run check:taisan`, `npm run check:taisan-types` cho file đã đụng | Kịch bản hết lỗi và 3 lệnh không phát sinh lỗi mới |
| **6. Ghi nhận** | Ghi ngay kết quả lỗi này (trạng thái, file đã sửa, bằng chứng) | Mới bắt đầu lỗi kế tiếp |

Lưu ý:
- `npm run type-check` là lệnh rỗng — **không** dùng làm bằng chứng; dùng `check:taisan-types` hoặc `npx tsc --noEmit -p tsconfig.app.json`.
- Lỗi kẹt ở bước nào thì dừng đúng bước đó, ghi trạng thái "Chưa xác minh/Chưa fix" và lý do, rồi **mới** sang lỗi tiếp theo.
- Lỗi quan trọng/khó: cân nhắc nhiều hướng nguyên nhân, phản biện từng hướng trước khi chốt (không rập khuôn từng bước nhỏ).

## 3. Cấu trúc báo cáo (thứ tự cố định, tổng 2–3 trang A4)

1. **Tiêu đề**: "BÁO CÁO XỬ LÝ LỖI — {Tên feature}"; dưới là bảng thông tin: Module, Đường dẫn/pageId, Môi trường (FE/BE URL, nhánh, commit), Người thực hiện, Ngày thực hiện.
2. **Tóm tắt** (≤ 5 dòng): tổng số lỗi, đã fix, chưa fix/chưa xác minh; kết luận chung. Số liệu phải khớp: tổng = đã fix + chưa fix + chưa xác minh.
3. **Danh sách lỗi & kết quả xử lý**: bảng `Mã | Mô tả lỗi | Nguyên nhân gốc | Cách xử lý (file:dòng) | Kết quả kiểm tra lại | Trạng thái`. Tô màu ô trạng thái: xanh = Đã fix, đỏ = Chưa fix, vàng = Chưa xác minh.
4. **Kiểm tra kỹ thuật**: `npm run lint`, `npm run check:taisan`, `npm run check:taisan-types` — mỗi lệnh một dòng, đạt/không.
5. **Tồn đọng & kiến nghị**: tối đa 5 gạch đầu dòng, mỗi dòng nêu bên xử lý (FE, BE, Tester). Không có thì ghi "Không có".
6. (Tuỳ chọn) **Phụ lục ảnh**: chỉ ảnh trước/sau của lỗi quan trọng, kèm chú thích 1 dòng.

Văn phong: tiếng Việt, chuyên nghiệp, mỗi ô một ý, ưu tiên bảng và gạch đầu dòng, không lan man.

## 4. Quy trình thực hiện tổng thể

1. Đọc prompt → liệt kê lỗi `B1..Bn` và xác định feature của từng lỗi.
2. Với từng lỗi lần lượt: thực hiện bước 1→6 mục 2 (không bỏ bước, không đảo thứ tự).
3. Sau khi **tất cả** lỗi đã qua bước 6 (hoặc dừng có lý do) → tổng hợp số liệu theo mục 3.
4. Load skill `anthropic-skills:docx`, sinh .docx bằng script (docx-js) ở scratchpad:
   - A4, lề 2 cm, font Times New Roman hoặc Arial 12 pt.
   - Tiêu đề căn giữa, đậm; heading đánh số; bảng có viền, hàng tiêu đề nền xám nhạt, lặp tiêu đề khi qua trang; có số trang ở chân trang.
5. Tạo thư mục feature (nếu chưa có) rồi lưu đúng đường dẫn mục 1.
6. Kiểm tra file: mở/convert để chắc không lỗi định dạng; số liệu khớp mục 3.2.
7. Trả lời user (tiếng Việt, ngắn): số lỗi đã fix/chưa fix, **đường dẫn file docx**. Không dán lại toàn bộ báo cáo vào chat.

## 5. Không làm

- Không commit/push (code hay báo cáo) trừ khi user yêu cầu.
- Không đưa dữ liệu nhạy cảm (mật khẩu, token, URL có credential) vào báo cáo hay ảnh chụp.
- Không tạo báo cáo ngoài `docs/bao-cao-khi-fix-bugs`; không đặt tên thư mục theo thứ khác ngoài feature đã fix.
- Không báo "đã fix" khi chưa chạy lại kịch bản lỗi.
- Không sửa thứ ngoài các lỗi user đã nêu.
