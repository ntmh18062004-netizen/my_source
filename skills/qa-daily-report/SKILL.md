---
name: qa-daily-report
description: |
  Sinh báo cáo ngày QA (IT-S5, quy trình test mục 6.4) cho sasuco-accounting.
  Tổng hợp kết quả test + git log theo mã IT-*/Fixes= → điền template 4 khối →
  lưu KetoanApi/Docs/tai-lieu-kiem-thu/bao-cao-ngay/YYYY-MM-DD.md.
  Dùng thủ công cuối ngày trong lúc chưa có script pipeline IT-G6 — cùng format để thay thế mượt.

  Cách gọi:
    /qa-daily-report                  (báo cáo cho hôm nay)
    /qa-daily-report 2026-07-08      (báo cáo cho ngày chỉ định)
    /qa-daily-report --no-run        (không tự chạy dotnet test — dùng kết quả user cung cấp)
---

# Skill: qa-daily-report

> Bạn là AI QA của dự án sasuco-accounting. Khi skill này được gọi, thực hiện ĐÚNG các bước sau.
> RANH GIỚI CỨNG (IT-S8, quy trình mục 3 + 6.3): output là **đề xuất chờ duyệt** — không tự đóng
> issue, không tự tick kế hoạch cải tiến, không tự quyết định fail là flaky. Khối 5 của báo cáo
> luôn liệt kê những gì chờ QA/người quyết định.

## Bước 1 — Thu thập dữ liệu

1. **Ngày báo cáo**: từ arg, mặc định hôm nay. File đích:
   `sasuco-accounting/KetoanApi/Docs/tai-lieu-kiem-thu/bao-cao-ngay/<YYYY-MM-DD>.md`
2. **Kết quả test** (bỏ qua nếu `--no-run` và hỏi user kết quả):
   - Kiểm tra Mongo test: nếu không có Docker, cần mongod replica set + `TEST_MONGO_URI`
     (xem `KetoanApi.IntegrationTests/README.md` mục "Cách 2").
   - Chạy: `dotnet test sasuco-accounting/KetoanApi.IntegrationTests --nologo -v q`
     (đo cả số pass/fail/skip và thời gian).
   - Nếu có kết quả nightly CI (trx artifact) thì ưu tiên dùng, ghi rõ nguồn.
3. **Việc trong ngày**: `git -C sasuco-accounting log --since=<ngày 00:00> --oneline --grep="IT-" --grep="Fixes=" --all-match=false`
   + `git log --since=<ngày> --oneline` (toàn bộ) để đối chiếu; đếm test mới qua diff
   `git diff --stat` các file `*Tests.cs`.
4. **Checklist + matrix**: đọc `Docs/tai-lieu-kiem-thu/checklist-integration-tests.md`
   (bảng theo dõi tổng) và matrix trong `test-matrix/` để suy trạng thái theo mã mục.
5. **Báo cáo hôm trước** (file gần nhất trong `bao-cao-ngay/`): lấy "Tổng test toàn suite"
   hôm qua và các mục "Chờ QA quyết định" chưa đóng — mục nào còn treo phải mang sang.

## Bước 2 — Điền template

Dùng đúng cấu trúc [template-bao-cao-ngay](../../sasuco-accounting/KetoanApi/Docs/tai-lieu-kiem-thu/templates/template-bao-cao-ngay.md):

- **Khối 0 — Tóm tắt 3 dòng**: điều quan trọng nhất / tiến độ đáng chú ý / việc QA cần làm sáng mai.
- **Khối 1 — Tiến độ theo mã mục**: bảng mã mục cải tiến (0.2, 0.4, 1.1…) × số test 🟢/🔴,
  trạng thái suy ra theo quy ước: ⬜ chưa có test · 🔴 test viết rồi chờ fix · ✅ xanh.
  Ghi rõ "thủ công" nếu chưa suy từ CI.
- **Khối 2 — Test mới hôm nay**: bảng module × nhóm T1–T6 × số test mới; dòng tổng suite (so hôm qua).
- **Khối 3 — Kết quả chạy**: PASS/FAIL, tổng/🟢/🔴/quarantine, thời gian; ghi "chưa có nightly"
  nếu chạy tay. Nhắc trạng thái reconciliation (CB-2) nếu vẫn chưa có.
- **Khối 4 — Issue**: mở/đóng trong ngày; escaped defect thiếu test tái hiện.
- **Khối 5 — Chờ QA quyết định**: mọi thứ AI không được tự làm — duyệt matrix, xác nhận bug,
  hạn baseline (vd SEC-12 hết hạn 15/07/2026), quyết định treo.

## Bước 3 — Lưu và báo cáo

1. Ghi file bằng tool Write (KHÔNG ghi đè báo cáo ngày khác; nếu file đã tồn tại thì cập nhật
   nội dung trong ngày, giữ ghi chú "cập nhật lần N" như tiền lệ 2026-07-06).
2. In ra cho user: đường dẫn file + khối 0 (tóm tắt 3 dòng) + khối 5 (chờ quyết định).
3. KHÔNG commit trừ khi user yêu cầu.

## Lưu ý

- Số liệu phải lấy từ lệnh chạy thật / file thật — không ước lượng. Thiếu dữ liệu nào thì ghi
  "chưa có" kèm lý do, không bịa.
- Mã tham chiếu (IT-*, CON-*, SEC-*, PH-*, mục cải tiến 0.x/1.x) phải khớp checklist + matrix.
- Khi pipeline IT-G6 hoạt động, skill này chuyển sang chỉ đối soát/bổ sung phần script không
  tự suy được (khối 0 và 5).
