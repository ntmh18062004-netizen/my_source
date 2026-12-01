---
name: tao-nhanh-fix-bugs
description: Tìm nguyên nhân một lỗi, sửa ngay trong thư mục/nhánh đang đứng của session này, rồi stash CHỈ phần sửa của session này và đưa sang một nhánh riêng tách từ development-tuan để user tạo PR. Dùng khi user nói "lý do là gì, fix và stash tạo nhánh riêng", "fix bug rồi tạo nhánh để tôi tạo PR", "tách bản fix ra nhánh khác". Không đụng nhánh, file dở dang hay thư mục làm việc của session khác. Không tự push, không tự tạo PR.
---

# Tạo nhánh fix bug riêng để user tạo PR

Quy trình: **tìm lý do → sửa + test ngay tại chỗ → stash phần sửa → đưa sang nhánh riêng từ `development-tuan` → bàn giao**.

## Nguyên tắc cốt lõi (đọc trước)

- Thư mục làm việc **dùng chung với các session khác** (mỗi session một nhánh/việc dở dang riêng). Phần sửa của session này là **duy nhất** thứ được mang sang nhánh mới.
- **Sửa code ngay trên nhánh đang đứng.** Không `checkout`/`switch` sang nhánh khác trước khi sửa.
- **HEAD và file của thư mục làm việc chính không được bị session này đổi** ngoài việc cất phần sửa của chính nó. Cấm `git checkout`/`git switch` trong thư mục chính. Nhánh mới được tạo và commit trong **worktree tạm** (Bước 3).
- Mọi thay đổi không phải của session này (file modified/untracked đã có sẵn, file staged của người khác) **để nguyên**, không stash, không commit, không đụng.
- Nhánh gốc luôn là **`origin/development-tuan`**, không phải nhánh đang đứng.

## Bước 0. Làm rõ đầu vào và ghi nhận hiện trạng

1. Cần biết lỗi nào (log, ảnh, màn hình, bước tái hiện). Thiếu thì **hỏi**, không đoán.
2. Chạy và **ghi nhớ** (để sau này đối chiếu): `git branch --show-current`, `git status --short`, `git stash list`.
   Danh sách file dở dang **có trước khi mình sửa** = của session khác, không được động vào.
3. Repo con (vd TaiSanApp là repo độc lập trong `src/modules/TaiSanApp`) → chạy git **trong đúng repo chứa file sửa**.

## Bước 1. Tìm lý do (chưa sửa)

1. Tái hiện hoặc đọc log/code để xác định **nguyên nhân gốc**, không chỉ triệu chứng.
2. Báo user bằng tiếng Việt, ngắn gọn:
   - **Lý do**: file:dòng, cơ chế gây lỗi.
   - **Hướng sửa** và phạm vi ảnh hưởng.
3. Lỗi nằm ngoài phạm vi (BE, shared dùng chung nhiều feature) → nêu rõ và hỏi trước khi sửa.

## Bước 2. Sửa và test ngay tại chỗ

- Sửa trực tiếp trong thư mục chính, trên nhánh đang đứng. Chỉ sửa đúng phạm vi lỗi, không refactor thêm, không `eslint --fix` file cũ.
- Tuân thủ skill liên quan của màn hình (quy-tac-code, tao-ui-dialog...). TaiSanApp: theo `CLAUDE.md` của module.
- **Test trước khi stash**, vì lúc này bản sửa đang nằm trong cây làm việc:
  - Lint file đã sửa; TaiSanApp thêm `npm run check:taisan-types`. Báo trung thực nếu có lỗi (nhiễu CRLF/prettier có sẵn thì nói rõ là có sẵn).
  - Test runtime (nếu cần) bằng **dev server riêng** của mình ở **cổng trống khác** (vd `VITE_DEV_SERVER_PORT=3200 npx vite --mode devlocal --port 3200 --strictPort`), **không** dùng server cổng 3000/3100 có sẵn: có thể của session khác, hoặc đang chạy từ thư mục khác nên không phản ánh code vừa sửa. Xong thì tắt đúng server mình bật.
  - Muốn đối chứng "có/không có bản sửa": đo lúc chưa sửa trước, rồi đo sau khi sửa. **Không** áp patch tạm / gỡ patch bằng `git apply -R` trong thư mục chính.
- Ghi lại **danh sách file mình đã sửa** (chỉ các file này mới đi tiếp).

## Bước 3. Stash phần sửa rồi đưa sang nhánh riêng

1. **Nhánh gốc**: `git fetch origin development-tuan`, rồi `git rev-parse --verify origin/development-tuan`.
   - Không có → **dừng và hỏi user** dùng nhánh nào. Không tự thay bằng `development` hay `dev-tuan`.
2. **Cất đúng phần sửa của mình**: `git stash push -m "fix-<ten-loi>" -- <file 1> <file 2> ...`
   - Chỉ liệt kê file của mình. Cấm `git stash` trần, `-a`, `-u`.
   - File của mình đã staged thì đi theo stash; file staged của người khác không được nằm trong danh sách.
   - Chạy `git status --short` ngay sau đó: chỉ các file của mình biến mất, mọi thứ còn lại **giống hệt Bước 0**.
3. **Tạo nhánh trong worktree tạm** (không đổi HEAD thư mục chính):
   ```bash
   WT="<scratchpad>/wt-<ten-loi>"
   git worktree add -b fix/<mo-ta-ngan-kebab-case> "$WT" origin/development-tuan
   git stash show -p stash@{0} | git -C "$WT" apply      # lấy lại đúng phần sửa
   ```
   - Tên nhánh ví dụ: `fix/ts-bao-hong-loi-luu-dialog`. Đã tồn tại → đổi tên hoặc hỏi user.
   - Đặt worktree trong scratchpad của phiên. Chỉ `git -C "$WT" ...` mới được thao tác trong đó.
   - `apply` lỗi/xung đột → báo user, giữ nguyên stash, không ép.
4. **Kiểm tra** `git -C "$WT" diff --stat`: chỉ có file của mình.
5. **Commit trong worktree** (khi user cho phép, hoặc đã dặn "commit luôn"): message tiếng Việt, mô tả lỗi + cách sửa; kết thúc bằng dòng Co-Authored-By theo attribution của phiên.
   - Chạy `git -C "$WT" branch --unset-upstream` nếu nhánh vô tình trỏ upstream `origin/development-tuan`, để lúc push không đẩy nhầm.
6. **Dọn worktree tạm**: `git worktree remove "$WT"` (nhánh và commit vẫn giữ). Lệnh này chỉ xóa worktree vừa tạo; nếu bị hệ thống chặn thì **để nguyên và báo user**, không tìm đường khác.
7. **Đối chiếu cuối**: `git branch --show-current` và `git status --short` phải **giống Bước 0** (trừ việc phần sửa của mình đã được cất vào stash).

> Stash được **giữ lại** làm bản sao lưu (không `stash drop`). Báo user để họ tự xóa khi hết cần.

## Bước 4. Bàn giao

Báo user bằng tiếng Việt:
- Tên nhánh mới, nhánh gốc (`origin/development-tuan`), mã commit.
- File đã đổi + tóm tắt lý do lỗi và cách sửa (dùng làm mô tả PR).
- Cách đã kiểm chứng (lint/type-check/runtime) và kết quả thật, kể cả phần chưa kiểm chứng được.
- Stash còn lại và nhánh thư mục chính đang đứng (không đổi).
- Lệnh để user tự chạy, **không cần checkout**: `git push -u origin <ten-nhanh>` rồi tạo PR vào `development-tuan`.

## Cấm

- Không `git checkout`/`git switch` trong thư mục làm việc chính; không đổi HEAD của nó.
- Không `git push`, không tạo PR, không merge: user tự làm.
- Không `git reset --hard`, `checkout --`, `stash drop`, `clean -f`, `--force`.
- Không áp patch tạm rồi gỡ trong thư mục chính để "test đối chứng".
- Không stash/commit/sửa file dở dang không phải của session này; không `stash -u/-a`.
- Không xóa hay ghi đè stash/nhánh có sẵn. Không dùng `rm` để dọn: dùng `git worktree remove`, hoặc để nguyên và báo user.
- Không chạy/tắt dev server không phải do mình bật.
- Không `--no-verify`.
