# Rule 00 - Cấu trúc chuẩn 1 skill

## Cấu trúc thư mục bắt buộc

```
.claude/skills/{ten-skill}/
├── SKILL.md              ← tối giản, chỉ điều hướng (xem 01-skill-md-toi-gian.rule.md)
├── rules/                 ← chi tiết từng bước/phase, nạp theo nhu cầu (xem 02-tach-rules-con.rule.md)
│   ├── 00-....rule.md
│   ├── 01-....rule.md
│   └── ...
└── scripts/               ← BẮT BUỘC nếu skill quy định quy tắc trên code (xem 03-viet-check-script.rule.md)
    ├── check-skill-{ten-skill}.mjs   ← script CHÍNH, chỉ orchestrate (CLI, thu thập file, in output/tổng kết) — KHÔNG chứa logic kiểm tra
    ├── libs/                          ← BẮT BUỘC khi có ≥ 2 vấn đề/nhóm kiểm tra khác nhau — mỗi lib chỉ lo 1 vấn đề, tránh file chính phình to
    │   ├── 001-{ten-van-de}.mjs
    │   ├── 002-{ten-van-de}.mjs
    │   └── ...
    ├── README.md                     ← cách dùng từng script
    └── (config phụ nếu cần, VD *.config.mjs)
```

> **1 file/1 vấn đề kiểm tra**: khi script chính phải nhận diện nhiều loại file (VD Document/Repository/Migration...) hoặc nhiều nhóm quy tắc độc lập, KHÔNG viết dồn hết vào 1 file `check-skill-*.mjs` dài hàng trăm dòng. Tách mỗi vấn đề thành 1 file `libs/NNN-{ten-van-de}.mjs` (số 3 chữ số, tăng dần không nhất thiết liền mạch theo thứ tự áp dụng), export 1 hàm `check(filePath, code)` trả về mảng issue theo đúng format chuẩn ở `03-viet-check-script.rule.md`. Script chính chỉ `import` các lib, gọi tuần tự, gộp kết quả — xem chi tiết mẫu khung ở `03-viet-check-script.rule.md`.

## Quy tắc đặt tên (tránh lỗi đã từng gặp khi convert)

| # | Quy tắc | Lý do |
|---|--------|-------|
| 1 | `name` trong frontmatter **PHẢI khớp chính xác tên thư mục** chứa `SKILL.md` | Đã từng có bug tên lệch thư mục (`skill-kiem-soat-http-request-log`) và tên trùng giữa 2 skill khác thư mục (`build-docker-optimize-generate-image`) — Claude Code map skill theo thư mục, lệch tên gây khó tra cứu/trùng lặp |
| 2 | Trước khi tạo skill mới, kiểm tra `.claude/skills/README.md` xem đã có skill nào tên tương tự / trigger keyword chồng lấn chưa | Tránh 2 skill cùng trigger cho 1 tình huống, agent chọn nhầm |
| 3 | File rule con đặt tên `NN-slug-tieng-viet-khong-dau.rule.md` (số 2 chữ số, tăng dần theo thứ tự nạp) | Nhất quán với `ppt-nc-toan-trinh`, `verify-import-data`, `verify-posting-data`, `validate-posting` — dễ tra thứ tự nạp |
| 4 | Script kiểm tra tuân thủ đặt tên `check-skill-{ten-skill}.mjs` | Nhất quán với `create-backend-api/scripts/check-skill-create-backend-api.mjs`, `quy-tac-call-http-internal/scripts/check-skill-call-http-internal.mjs` |
| 5 | `description` trong frontmatter PHẢI có cụm `Dùng khi: ...` liệt kê trigger keyword cụ thể | Claude Code tự chọn skill dựa trên description — thiếu trigger rõ → skill không được tự nhận diện, hoặc bị skill khác giành trigger |

## Khi nào BẮT BUỘC có `scripts/`, khi nào không cần

| Loại skill | Có `scripts/`? |
|---|---|
| Skill quy định **quy tắc bắt buộc trên code** (Controller/Service/DTO/Component phải tuân thủ pattern nào đó) | ✅ **BẮT BUỘC** — xem `03-viet-check-script.rule.md` |
| Skill thuần **quy trình vận hành** (điều phối, tạo tài liệu, git flow, đối chiếu số liệu qua MCP có sẵn) | Không bắt buộc — nhưng nếu quy trình có bước "kiểm tra file X đủ chưa" lặp lại nhiều lần, vẫn nên có script hỗ trợ (VD `env-check.mjs` của `orchestrate-agents`) |
| Skill build/deploy (Docker, dotnet build) | Không cần `check-skill-*.mjs` (không kiểm tra tuân thủ code) — nhưng vẫn có thể có `scripts/` chứa script **vận hành** (`.ps1` build/deploy, VD `build-docker/scripts/*.ps1`, `build-dotnet/scripts/build-dotnet-safe.ps1`) — loại này KHÔNG theo chuẩn output ở `03-viet-check-script.rule.md` (chuẩn đó chỉ áp dụng cho script *detector* kiểm tra tuân thủ) |

> Nguyên tắc quyết định: nếu việc kiểm tra tuân thủ đòi hỏi **đọc lại nhiều file/nhiều dòng code lặp lại giữa các lượt dùng skill** → PHẢI có script (xem lý do ở `03-viet-check-script.rule.md`). Nếu chỉ là 1-2 lần đọc file cụ thể đã biết trước → agent tự đọc trực tiếp, không cần script.
