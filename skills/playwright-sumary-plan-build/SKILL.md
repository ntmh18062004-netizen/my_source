---
name: playwright-sumary-plan-build
description: Template tổng hợp kết quả sau khi chạy skill playwright-rules-test-logic-ui + playwright-test-target, dùng làm căn cứ duy nhất để lên kế hoạch build/sửa tiếp theo, sau đó gọi skill build-execution-rules để thực thi.
---

# TEST SUMMARY & BUILD PLAN — [Tên màn hình]

> File này để Claude Code (hoặc người tổng hợp) điền lại **sau khi** chạy xong skill
> `playwright-rules-test-logic-ui` + `playwright-test-target`. Dùng làm căn cứ duy nhất
> để lên kế hoạch build/sửa tiếp theo — không lẫn với 2 skill rules/target ở trên.

**Ngày test:** `[dd/mm/yyyy]`
**Màn hình:** `[tên]`
**Đường dẫn code:** `[đường dẫn]`
**Người/agent thực hiện:** `[Claude Code / tên]`
**Đã lưu kết quả khám phá MISA vào `docs/misa-reference/structure/<key>.json`?** `☐ Có  ☐ Không (giải thích lý do)`

> Nếu màn hình có nhiều tab/nhiều khu vực gấp-mở: thêm cột đầu tiên **"Tab/Khu vực"** vào mọi
> bảng bên dưới và điền riêng từng dòng theo từng tab/khu vực đã test — KHÔNG gộp chung 1 dòng
> đại diện cho tất cả, vì cột/action/logic có thể khác nhau hoàn toàn giữa các tab.

---

## 1. Bảng đối chiếu field/chức năng tham khảo vs Swagger thật

| Field/Chức năng (theo trang tham khảo) | Có API thật? | Endpoint / service (nếu có) | Ghi chú |
|---|---|---|---|
| | ☐ Có ở chính API màn này &nbsp;☐ Có qua join service khác &nbsp;☐ Không có (dùng mock) &nbsp;☐ Cần hỏi lại | | |
| | ☐ Có ở chính API màn này &nbsp;☐ Có qua join service khác &nbsp;☐ Không có (dùng mock) &nbsp;☐ Cần hỏi lại | | |

## 1b. Field/nút THỪA so với MISA tham khảo

> Field/nút màn nội bộ đang có mà MISA không có — liệt kê đủ, không bỏ sót vì "đã có sẵn từ trước".

| Field/Chức năng thừa | Vì sao đang có (lịch sử) | Đề xuất | Quyết định chủ dự án |
|---|---|---|---|
| | | ☐ Gỡ bỏ &nbsp;☐ Giữ lại (nêu lý do hợp lệ) | |

---

## 2. Bảng ma trận ẩn/hiện đã khám phá được

| Control gây thay đổi | Giá trị/thao tác | Xuất hiện thêm | Bị ẩn/disable | Ghi chú logic |
|---|---|---|---|---|
| | | | | |

---

## 3. Bảng đối chiếu icon thao tác khi hover dòng dữ liệu

> Đối chiếu với bảng "Bộ icon thao tác kỳ vọng" đã điền sẵn trong `playwright-test-target`
> TRƯỚC khi test. Bỏ trống + ghi "Màn hình chỉ xem, không có icon nào" nếu không áp dụng.

| Icon | Điều kiện hiện | Khớp kỳ vọng đã khai báo? | Rời chuột icon có ẩn lại đúng? | Bằng chứng |
|---|---|---|---|---|
| | | ☐ Đúng &nbsp;☐ Thiếu &nbsp;☐ Thừa &nbsp;☐ Sai điều kiện | ☐ Có &nbsp;☐ Không | |

---

## 4. Danh sách đã test PASS

| Khu vực (UI/UX/Layout/Logic) | Nội dung đã test | Bằng chứng |
|---|---|---|
| | | *(ảnh/response API/dòng code)* |

---

## 5. Bug phát hiện

| # | Mô tả hiện tượng | Root cause | Mức độ (Critical/Major/Minor) | Bước tái hiện | Bằng chứng |
|---|---|---|---|---|---|
| 1 | | | | | |

---

## 6. Việc cần chủ dự án quyết định trước khi làm tiếp

- [ ] `[điểm mơ hồ nghiệp vụ 1]`
- [ ] `[điểm mơ hồ nghiệp vụ 2]`

---

## 7. Việc cần Backend hỗ trợ

- [ ] `[API còn thiếu / API trả sai dữ liệu / field bị BE bỏ qua khi lưu]`

---

## 8. Đề xuất bổ sung `data-testid`

| Phần tử | testid đề xuất | Lý do |
|---|---|---|
| | | |

---

## 9. KẾ HOẠCH BUILD ĐỀ XUẤT (dựa trên mục 1–8 ở trên)

> Chỉ điền sau khi đã hoàn tất mục 1–8. Sắp xếp theo thứ tự ưu tiên thực hiện.

| Ưu tiên | Việc cần làm | Phụ thuộc | Trạng thái |
|---|---|---|---|
| 1 | | *(vd: chờ xác nhận mục 6 / chờ Backend mục 7)* | ☐ Chưa bắt đầu |
| 2 | | | ☐ Chưa bắt đầu |
| 3 | | | ☐ Chưa bắt đầu |

**Ghi chú tổng kết:** `[nhận xét ngắn gọn: màn hình đã sẵn sàng build đến đâu, rủi ro lớn nhất là gì, nên bắt đầu từ đâu]`

---

## BƯỚC TIẾP THEO (không phải nội dung template — là câu lệnh gọi khi mục 1–9 đã điền xong)

> Thực thi kế hoạch build trong file này theo đúng skill `build-execution-rules`.
> Bắt đầu từ hạng mục ưu tiên 1 chưa bị chặn, làm từng hạng mục một, tự test lại
> rồi cập nhật trạng thái vào bảng mục 8 trước khi báo hoàn thành.
