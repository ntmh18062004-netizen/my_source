---
name: bao-cao-test
description: Lập báo cáo kiểm thử dạng .docx chuyên nghiệp, ngắn gọn sau khi test một feature TaiSanApp, rồi lưu vào thư mục riêng của feature trong docs/Hoantm-tong-hop-bao-cao-test. Dùng khi: user yêu cầu test một feature/màn hình và muốn có báo cáo kết quả; "báo cáo test", "xuất báo cáo kiểm thử", "tổng hợp kết quả test ra docx".
---

# Báo cáo kiểm thử (docx)

Chạy **sau khi đã test xong** (Playwright / API / thủ công). Kết quả cuối cùng của mỗi đợt test là **một file .docx** đặt đúng thư mục feature.

## 1. Nơi lưu — bắt buộc

```
C:\Users\jdx-dev05\Source\Sasuco-web\src\modules\TaiSanApp\docs\Hoantm-tong-hop-bao-cao-test\{ten-feature}\Bao-cao-kiem-thu-{Ten-feature}.docx
```

- `{ten-feature}`: kebab-case, không dấu, theo đúng feature user yêu cầu test
  (vd `tinh-trang-tai-san`, `bien-dong-tai-san`, `sua-chua-bao-duong-tai-san`).
- Chưa có thư mục thì **tạo mới**; đã có thì ghi đè file cũ cùng tên (nếu test lại).
- Tên file: `Bao-cao-kiem-thu-{Ten-feature}.docx` — không dấu, nối bằng dấu gạch ngang.
- Không để file tạm trong repo; script sinh docx đặt ở scratchpad.

## 2. Nguyên tắc nội dung

- Tiếng Việt, văn phong báo cáo: **chuyên nghiệp, rõ ràng, ngắn gọn, không lan man**.
- Chỉ ghi **sự kiện đã kiểm chứng** (đã chạy, có kết quả). Không suy đoán, không khen, không kể quá trình.
- Ưu tiên bảng và gạch đầu dòng; mỗi ô/dòng một ý. Tổng độ dài mục tiêu **2–4 trang A4**.
- Số liệu phải khớp thực tế: tổng = đạt + lỗi + chưa test. Không làm tròn đẹp để che lỗi.
- Test không chạy được / bị chặn → ghi rõ "Chưa kiểm thử" kèm lý do, không tính là đạt.

## 3. Cấu trúc báo cáo (thứ tự cố định)

1. **Tiêu đề**: "BÁO CÁO KIỂM THỬ — {Tên màn hình}"; dưới là bảng thông tin: Module, Đường dẫn/pageId, Môi trường (FE/BE URL, nhánh, commit), Người thực hiện, Ngày kiểm thử.
2. **Tóm tắt kết quả** (≤ 5 dòng): kết luận chung (Đạt / Đạt có điều kiện / Không đạt), tổng số case, số đạt, số lỗi, số chưa test, tỷ lệ đạt.
3. **Phạm vi kiểm thử**: danh sách chức năng đã test (và phần ngoài phạm vi, nếu có).
4. **Kết quả chi tiết**: bảng `STT | Chức năng / Kịch bản | Kết quả mong đợi | Kết quả thực tế | Trạng thái (Đạt / Lỗi / Chưa test)`. Tô màu ô trạng thái: xanh = Đạt, đỏ = Lỗi, vàng = Chưa test.
5. **Danh sách lỗi**: bảng `Mã | Mức độ (Nghiêm trọng / Trung bình / Nhẹ) | Mô tả | Bước tái hiện | Nghi vấn nguyên nhân (FE/BE) | Trạng thái`. Không có lỗi thì ghi "Không phát hiện lỗi".
6. **Kiểm tra kỹ thuật** (nếu có chạy): `npm run lint`, `npm run check:taisan`, `npm run check:taisan-types` — mỗi lệnh một dòng, kết quả đạt/không. Nhớ `npm run type-check` là lệnh rỗng, không dùng làm bằng chứng.
7. **Kiến nghị / việc tiếp theo**: tối đa 5 gạch đầu dòng, mỗi dòng nêu người/bên xử lý (FE, BE, Tester).
8. (Tuỳ chọn) **Phụ lục ảnh chụp**: chỉ chèn ảnh của lỗi hoặc màn hình chốt, kèm chú thích 1 dòng.

## 4. Quy trình thực hiện

1. Xác định feature (tên, pageId, route) từ yêu cầu của user; mở `docs/Hoantm-tong-hop-bao-cao-test` để xem báo cáo cũ cùng loại làm mẫu định dạng.
2. Thực hiện test theo yêu cầu (skill `kiem-thu` / `playwright-rules-test-logic-ui` nếu là test UI). Ghi lại từng case + kết quả ngay khi chạy.
3. Tổng hợp số liệu và lỗi theo mục 3.
4. Load skill `anthropic-skills:docx`, sinh file .docx bằng script (docx-js) đặt ở scratchpad:
   - Khổ A4, lề 2 cm, font Times New Roman hoặc Arial 12 pt (đồng nhất với các báo cáo cũ).
   - Tiêu đề căn giữa, đậm; heading đánh số; bảng có viền, hàng tiêu đề tô nền xám nhạt, lặp lại tiêu đề khi qua trang.
   - Có số trang ở chân trang.
5. Tạo thư mục feature (nếu chưa có) rồi lưu file đúng đường dẫn mục 1.
6. Kiểm tra lại: mở/convert file để chắc không lỗi định dạng, số liệu khớp mục 2.
7. Trả lời user (tiếng Việt, ngắn): kết luận, số đạt/lỗi/chưa test, **đường dẫn file docx**. Không dán lại toàn bộ báo cáo vào chat.

## 5. Không làm

- Không commit/push file báo cáo trừ khi user yêu cầu.
- Không sửa code feature trong lúc lập báo cáo; lỗi phát hiện chỉ ghi vào báo cáo (muốn sửa → user yêu cầu riêng).
- Không đưa dữ liệu nhạy cảm (mật khẩu, token, URL nội bộ có credential) vào báo cáo hay ảnh chụp.
- Không tạo báo cáo ở nơi khác ngoài `Hoantm-tong-hop-bao-cao-test`.
