# Rule 05 - Phase 3: Review sau code & Hoàn thiện (đến GATE cuối)

> Nạp khi bắt đầu Phase 3 (sau khi user xác nhận "OK" ở GATE 2). Sau khi nạp -> gọi bằng tên, không đọc lại.
> Đồng bộ checklist #14->#21 vào `manage_todo_list` trước khi bắt đầu.

## 3.1 Kiểm tra checklist Section 5 - Nhóm Code & Build

1. Đọc lại từng dòng checklist Section 5 -> xác nhận code đã đúng như mô tả
2. Mục chưa hoàn thành -> báo user, không tự code thêm
3. Kiểm tra tuân thủ quy tắc code bằng script (đã chạy ở Phase 2 - chỉ chạy lại nếu có file thay đổi sau đó):
   - `check-skill-create-backend-api.mjs --dir <project>` (đã gộp quy tắc response cho FE) / `check-skill-mongodb.mjs --dir <project>`
   - ERROR -> dừng, sửa hết -> build lại xác nhận. Chỉ còn WARN -> ✅ tiếp tục

> ✅ Đánh dấu `[x]` mục #14.

## 3.2 Hoàn thiện sau code (tuần tự, mục trước xong mới sang mục sau)

### 3.2.1 Submit tài liệu API
- Kiểm tra Section 3.3 (API thay đổi) trong nc_
- Có endpoint mới/sửa -> submit doc từng endpoint theo skill [`submit-api-doc`](../../skills/submit-api-doc/SKILL.md)
- Không có -> `✅ Không có API thay đổi, bỏ qua`

> ✅ Đánh dấu `[x]` mục #15.

### 3.2.2 Tạo inbox task cho FrontendWeb (bắt buộc nếu response schema thay đổi)

> 🚨 **CẤM tự suy luận.** Không kết luận "additive nên không cần", "không vỡ parse nên không cần". Mọi kết luận dựa trên **kiểm tra thực tế code**.

1. Xác định endpoint `new`/`modified`/`removed` trong Section 3.3
2. Với mỗi endpoint: đọc DTO Response **cũ** vs **mới** trong source code thực tế - so sánh field-by-field (THÊM / SỬA kiểu / ĐỔI tên / XÓA)
3. **BẤT KỲ thay đổi nào** (kể cả chỉ THÊM additive) -> **BẮT BUỘC** tạo inbox task `FrontendWeb` qua MCP `mcp__hub-mcp__inbox-create`: endpoint nào, field nào (tên + kiểu + ý nghĩa), file nc_ tham chiếu
4. Chỉ khi KHÔNG có endpoint `new`/`modified`/`removed` (đã đọc code xác nhận) -> `✅ Không có endpoint thay đổi response schema, bỏ qua`

> ✅ Đánh dấu `[x]` mục #16.

### 3.2.3 Commit & push
- Theo skill [`commit-local-push-server`](../../skills/commit-local-push-server/SKILL.md)
- Commit message: `nc_{slug}: {tóm tắt}` + tham chiếu file nc_

> ✅ Đánh dấu `[x]` mục #17.

### 3.2.4 Ghi lịch sử nâng cấp (BẮT BUỘC - MCP tool `upgrade-history-save`)

> Thay thế việc tài liệu nc_ chỉ nằm dạng file trên máy dev - ghi tập trung vào KiemThuApi để toàn hệ thống tra cứu được. Thực hiện NGAY SAU khi đã có git commit hash thật (Bước 3.2.3), TRƯỚC khi báo cáo GATE cuối. 🚨 KHÔNG bỏ qua bước này dù nc_ chỉ tác động 1 project nhỏ.

1. Xác định `systemCode`: dùng đúng mã hệ thống của **ProjectChính** đã xác định ở Phase 1 (Bước 1.1). Nếu chưa chắc chắn mã chuẩn -> gọi MCP tool `doc-get-project-codes` (đọc-only, không tốn quota write) để tra đúng `systemCode` trước khi gọi save - **KHÔNG đoán bừa**.
2. Đọc toàn bộ nội dung file nc_ vừa hoàn thiện (đường dẫn từ Phase 1 Bước 2) để lấy `content` nguyên văn (không rút gọn, không paraphrase).
3. Gọi MCP tool `upgrade-history-save` với:
   - `systemCode`: mã hệ thống xác định ở bước 1
   - `fileName`: tên file nc_ (VD `20260914-nc_quan-ly-nang-cap-nc.md`)
   - `filePath`: đường dẫn vật lý đầy đủ của file nc_ trên máy dev
   - `summary`: tóm tắt ngắn gọn nội dung nâng cấp (tái dùng phần tóm tắt đã viết ở báo cáo Phase 1/Phase 2, tối đa ~2000 ký tự)
   - `content`: toàn văn markdown đọc được ở bước 2
   - `modelName`: tên model AI đang chạy phiên này (VD `claude-sonnet-5`)
   - `gitCommitHash`: hash commit chính vừa tạo ở Bước 3.2.3. Nếu nc_ động tới **nhiều repo git** (VD BE + FE Portal khác repo) -> lấy hash của repo trùng `ProjectChính`, các hash còn lại ghi kèm vào cuối `summary` (VD "Commit FE: abc1234 (jdx-portal-...)") - KHÔNG bỏ sót commit nào không nhắc tới.
4. Gọi thất bại (401 do token chưa được cấp quyền tool này, hoặc lỗi khác) -> **KHÔNG tự ý bỏ qua** - báo user rõ lý do lỗi, ghi vào "Vấn đề còn tồn đọng" ở báo cáo GATE cuối, và mục #18 đánh dấu `[x] Lỗi - xem vấn đề tồn đọng` kèm mô tả (không đánh dấu hoàn thành giả).
5. (Tuỳ chọn, khuyến nghị) Trước khi bắt đầu 1 đợt nâng cấp mới cho cùng hệ thống, có thể gọi trước `upgrade-history-recent` (`systemCode`, `limit=20`) để xem các đợt nâng cấp gần nhất, tránh trùng lặp/xung đột.

> ✅ Đánh dấu `[x]` mục #18.

## 3.3 Nhóm Bug (nếu phát sinh từ Bug)

> Chỉ khi nc_ được tạo từ bug report của KiemThu.
- Đọc skill [`bug-check`](../../skills/bug-check/SKILL.md)
- Reply bug `conclusion=Fixed` qua MCP `mcp__hub-mcp__bug-reply` (tổng hợp fix + danh sách file)
- **Không tự đóng bug** - để QA verify

> ✅ Đánh dấu `[x]` mục #19 (hoặc `[x] N/A: không phát sinh từ Bug`).

## 3.4 Nhóm Inbox Task (nếu phát sinh từ Inbox Task)

> Chỉ khi nc_ được tạo từ inbox task.
- Đọc skill [`inbox-check-manual`](../../skills/inbox-check-manual/SKILL.md)
- Đánh dấu `inbox-completed` với kết quả cụ thể qua MCP `mcp__hub-mcp__inbox-completed`
- **Không tự đóng khi chưa verify**

> ✅ Đánh dấu `[x]` mục #20 (hoặc `[x] N/A: không phát sinh từ Inbox Task`).

## Báo cáo Phase 3 -> 🔴 GATE cuối

    ## Kết quả Phase 3 - Review sau code & Hoàn thiện

    **Tài liệu:** `{đường dẫn nc_*.md}`
    **Project:** [tên project]
    **Ngày review:** {dd/MM/yyyy thực tế}

    ### Section 5 - Checklist
    | Nhóm | Trạng thái |
    |------|------------|
    | Code & Build | ✅ / ❌ |
    | Submit API doc | ✅ Đã submit N endpoint / ✅ Không có API thay đổi |
    | Inbox FE | ✅ Đã tạo / ✅ Không có endpoint thay đổi (đã xác minh code) |
    | Commit & push | ✅ Đã push |
    | Ghi lịch sử nâng cấp | ✅ Đã lưu, UpgradeCode: [NC-...] / ❌ Lỗi - xem vấn đề tồn đọng |
    | Bug (nếu có) | ✅ Đã reply Fixed / N/A |
    | Inbox Task (nếu có) | ✅ Đã completed / N/A |

    ### Vấn đề còn tồn đọng (nếu có)
    - [ ] ...

**🔴 GATE cuối - Tự audit toàn bộ:**
1. Đọc lại checklist tiến trình #1->#21 (file `02-checklist-tien-trinh.rule.md`)
2. Xác nhận TẤT CẢ đã `[x]` (hoặc `[x] N/A` với lý do)
3. Còn ⬜ -> quay lại thực hiện NGAY, không kết thúc
4. Chỉ khi toàn bộ `[x]` -> ghi: "✅ Toàn trình hoàn thành - tất cả các bước đã thực hiện đầy đủ"

**➡️ Không còn gate tiếp theo** - kết thúc phiên sau khi user xác nhận.

> ✅ Đánh dấu `[x]` mục #21.
