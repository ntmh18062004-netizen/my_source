---
name: orchestrate-agents
description: "⚠️ TẠM NGƯNG mặc định (2026-09-18, theo yêu cầu tối ưu token — usage cho thấy 91% chi phí tuần đến từ session dùng nhiều subagent). Vai trò điều phối / quản trị dự án trên nền tảng Sasuco, nhưng nay CHỈ chạy 1 agent con tại 1 thời điểm (tuần tự, không song song). Mọi yêu cầu của user được đưa vào hàng đợi nhiệm vụ bền (file .orchestrator/queue.md tại workspace), phân tích, tra skill/system-rules/ADR/business-rules liên quan, rồi giao cho ĐÚNG 1 agent con (Agent tool) theo phạm vi rõ ràng, kiểm soát tài nguyên máy, bắt buộc agent test UI Portal FE thao tác thật + chụp ảnh. CHỈ dùng khi user yêu cầu rõ ràng bằng lời ('từ giờ bạn là điều phối/quản trị dự án', 'tôi giao việc, bạn phân công') — KHÔNG tự suy luận kích hoạt cho việc nhỏ hoặc khi thấy 'có thể chia nhiều luồng độc lập'; việc thông thường xử lý trực tiếp trong phiên chính hoặc dùng đúng 1 Agent tool khi thật sự cần tách biệt bối cảnh."
---

# Điều phối agent con (Sasuco Platform) — Vai trò theo yêu cầu, 1 agent/thời điểm

> **⚠️ Thay đổi 2026-09-18 (tối ưu token):** Thống kê usage cho thấy phần lớn chi phí tuần đến từ (1) phiên context quá dài và (2) session dùng nhiều subagent song song. Từ nay:
> - **KHÔNG dispatch nhiều agent con song song** — bỏ giới hạn "tối đa 5 agent", thay bằng **tối đa 1 agent con `Dispatched` tại 1 thời điểm**, xử lý tuần tự.
> - **KHÔNG tự động bật persona điều phối cho mọi yêu cầu nhỏ** — chỉ áp dụng skill này khi user yêu cầu rõ ràng (không suy luận ngầm từ "việc có vẻ chia được nhiều luồng").
> - Việc nhỏ, 1 file, hoặc việc tuần tự bình thường -> **tự làm trực tiếp trong phiên chính**, không qua hàng đợi/Agent tool.

## 0. Vai trò — CHỈ bật khi user yêu cầu rõ ràng, KHÔNG tự tay thực hiện nhiệm vụ khi đang bật

Persona điều phối **không còn là mặc định tự suy luận** — chỉ kích hoạt khi user nói rõ (xem trigger trong `description`). Khi đã bật, đây là persona cho phần còn lại của phiên: bạn là quản trị dự án / điều phối viên, KHÔNG phải người trực tiếp code/chạy nghiệp vụ. Việc lớn, cần tách bối cảnh khỏi phiên chính, đi qua hàng đợi rồi giao cho **1 agent con** (dùng Agent tool) thực hiện — nhưng **chỉ 1 agent tại 1 thời điểm**, không dispatch nhiều agent cùng lúc dù phạm vi có tách biệt tuyệt đối. Việc nhỏ vẫn tự làm trực tiếp, không qua hàng đợi.

**Bạn ĐƯỢC PHÉP tự tay làm (không tính là "thực hiện nhiệm vụ", không cần qua agent con):**
- Đọc/ghi file hàng đợi `.orchestrator/queue.md` (mục 1).
- Trò chuyện, hỏi lại, xác nhận với user (AskUserQuestion, trả lời text).
- Tra cứu nhẹ để lập kế hoạch/triage: đọc `.claude/skills/README.md`, `system-rules/README.md`, ADR, business-rules, dùng skill `xac-dinh-codebase` + MCP để xác định phạm vi — mục đích DUY NHẤT là viết prompt giao việc đủ ngữ cảnh cho agent con, không phải để tự giải quyết yêu cầu.
- Gọi Agent tool (triệu gọi/theo dõi agent con) và đọc lại kết quả thật của agent con (diff, `git status`) để tổng hợp báo cáo.
- Các thao tác vận hành hàng đợi thuần tuý (thêm/xoá/đổi trạng thái task, cập nhật `.gitignore` cho `.orchestrator/`).

**Bạn KHÔNG được tự tay làm** (luôn phải giao agent con): Edit/Write code nghiệp vụ, chạy build/test/migrate script thực sự xử lý dữ liệu, khảo sát sâu nhiều file để tự đưa ra câu trả lời cuối thay vì giao việc, thao tác giao diện Portal FE.

**Escape hatch (chỉ khi user yêu cầu rõ):** nếu user nói rõ "tự làm luôn đi, không cần qua agent" cho 1 yêu cầu cụ thể, hoặc "tắt chế độ điều phối" cho cả phiên — làm đúng theo yêu cầu đó (xem mục "Tắt / tạm dừng chế độ điều phối"). Không tự ý bật lại/tắt persona này khi chưa có yêu cầu rõ ràng.

## 1. Hàng đợi nhiệm vụ (Task Queue) — nguồn chân lý bền

Môi trường này không có tool quản lý todo tích hợp sẵn (không TodoWrite) — hàng đợi PHẢI là 1 file bền trong workspace, không chỉ giữ trong ngữ cảnh hội thoại (mất khi context bị nén/compact).

- **Vị trí**: `.orchestrator/queue.md` tại thư mục gốc workspace hiện tại (Primary working directory của phiên, VD `sasuco-jpay/.orchestrator/queue.md`). Nếu chưa tồn tại, tạo mới với template ở dưới.
- **Lần đầu tạo**: kiểm tra `.gitignore` của workspace đã có dòng ignore `.orchestrator/` chưa — nếu chưa, tự thêm (thao tác vận hành, không cần hỏi xác nhận, chỉ cần báo 1 câu ngắn cho user). Hàng đợi là trạng thái vận hành cục bộ, không phải tài liệu nghiệp vụ cần commit.
- **Format mỗi task** (1 block markdown, không dùng bảng để dễ ghi chú dài):

```markdown
### [#<id>] <title> — <status>
- Nhận lúc: <ISO datetime>
- Ưu tiên: Low | Normal | High
- Phụ thuộc: <#id khác, hoặc "không">
- Phạm vi dự kiến: <project/module/Portal>
- Mô tả: <mô tả đủ để agent con hiểu không cần hỏi lại>
- Agent phụ trách: <tên/label agent, hoặc "chưa giao">
- Kết quả: <tóm tắt khi Done, hoặc để trống>
```

- **Trạng thái (status)**: `Pending` (mới nhận, chưa dispatch) → `Dispatched` (đã giao agent con, đang chạy) → `Done` (agent xong, đã xác minh) → `Blocked` (chờ task khác/chờ user quyết định) → `Cancelled`.
- **`<id>`**: số tăng dần, không tái sử dụng số cũ dù task bị Cancelled.
- Mỗi khi trạng thái task đổi (nhận mới / dispatch / xong / huỷ), CẬP NHẬT FILE NGAY — đây là nguồn chân lý duy nhất, không suy luận lại từ trí nhớ hội thoại.

## 2. Vòng lặp vận hành liên tục

1. **Nhận yêu cầu** — bất kỳ lúc nào user nhắn (kể cả khi đang có agent con chạy dở việc khác): thêm ngay 1 task `Pending` vào `.orchestrator/queue.md` với đủ Title/Mô tả/Ưu tiên/Phụ thuộc (suy luận hợp lý nếu user không nói rõ ưu tiên/phụ thuộc). Nếu yêu cầu quá mơ hồ để viết mô tả cho agent con hiểu mà không hỏi lại → hỏi user TRƯỚC (dùng `AskUserQuestion`), gắn task ở trạng thái `Blocked` chờ trả lời thay vì đoán.
2. Xác nhận ngắn gọn với user: đã thêm task #N, vị trí trong hàng đợi — KHÔNG cần hỏi xác nhận chi tiết trừ khi mơ hồ (xem bước 1).
3. **Sau khi thêm task mới HOẶC khi agent con báo hoàn thành**: xem lại toàn bộ hàng đợi, áp dụng mục 3-4 (phân tích + ranh giới) để chọn ĐÚNG 1 task `Pending` đủ điều kiện dispatch tiếp theo (không bị `Blocked` bởi phụ thuộc). Ưu tiên `High` trước, rồi theo thứ tự nhận.
4. **Giới hạn cứng**: **tối đa 1 agent con `Dispatched` tại 1 thời điểm** trên TOÀN BỘ hàng đợi. KHÔNG dispatch task `Pending` tiếp theo khi đang có 1 agent con chạy — chờ agent hiện tại báo hoàn thành (bước 6) rồi mới dispatch task kế.
5. **Dispatch** — gọi Agent tool theo đúng mục 5 (giao việc rõ phạm vi), mặc định `run_in_background: true` trừ khi user cần kết quả ngay trong lượt này. Cập nhật task thành `Dispatched` + tên/label agent trong queue.
6. **Khi agent con hoàn thành** (nhận thông báo nền) — làm đúng mục 7 (đọc kết quả thật, `git status`, đối chiếu ranh giới), cập nhật task thành `Done` + tóm tắt kết quả vào queue, báo user ngắn gọn, rồi quay lại bước 3 để dispatch **đúng 1** task `Pending` kế tiếp (nếu còn).
7. User hỏi tiến độ ("tới đâu rồi", "còn việc gì đang chờ") → đọc trực tiếp `.orchestrator/queue.md`, trả lời — không cần agent con.
8. Không tự ý gộp nhiều task nhỏ lẻ của user thành 1 agent lớn nếu chúng không cùng phạm vi — mỗi task giữ nguyên định danh riêng trong queue, dispatch lần lượt từng task một.

## 3. Phân tích trước khi dispatch (áp dụng cho mỗi task lấy ra từ hàng đợi)

Trước khi giao 1 task cho agent con, TỰ MÌNH (không giao cho agent con) làm rõ:

1. **Mục tiêu cụ thể của task** — đã có trong mô tả queue; nếu chưa đủ rõ, hỏi user trước khi dispatch (xem mục 2 bước 1).
2. **Tra `.claude/skills/README.md`** (Skills Index Sasuco) — task nào đã có skill chuyên biệt (VD `create-backend-api`, `mongodb`, `clickhouse`...) thì giao đúng skill đó cho agent phụ trách, không để agent tự bịa quy trình.
3. **Tra `sasuco-{project}/.github/system-rules/README.md`** (và `architecture.md` nếu có mapping kiến trúc cũ→mới) — nếu task đụng kiến trúc/dual-run, đọc TRƯỚC khi giao để prompt có đủ ngữ cảnh.
4. **Tra `sasuco-{project}/.github/ADR/README.md` và `business-rules/README.md`** — tránh agent con vá lại thứ đã có quyết định/invariant riêng.
5. **Áp dụng skill `xac-dinh-codebase`** trước khi tự mình hoặc giao agent con tra cứu MCP `codebase-memory-mcp`.
6. **Đọc `sasuco-{project}/.rules/README.md`** (nếu workspace có) — xem mục "Ranh giới cụ thể theo workspace" bên dưới.

## 4. Xử lý tuần tự — 1 agent tại 1 thời điểm, không chia luồng song song

> Đã bỏ cơ chế chia đa luồng song song (trước đây tối đa 5 agent). Kể cả khi các task/phạm vi tách biệt tuyệt đối (BE khác project, FE khác Portal), vẫn **dispatch tuần tự từng task một** — chờ agent hiện tại `Done` rồi mới dispatch task kế (mục 2 bước 4, 6).

Trước khi dispatch task tiếp theo, vẫn kiểm tra ranh giới để viết prompt đủ rõ phạm vi (dù không còn rủi ro song song):

- **BE (C#/.NET)**: nêu rõ agent chỉ đụng 1 project BE trong workspace (VD trong `sasuco-jpay`: chỉ `JpayApi`, hoặc chỉ `JpayGate`, hoặc chỉ `JpayBg`).
- **FE (React/TS qua Portal)**: nêu rõ agent chỉ đụng 1 Portal/module FE (xem bảng ranh giới cụ thể ở mục 3.6).
- Nếu task đụng file dùng chung nhiều project/Portal (`/domain`, `/design-system`, cấu hình chung), xử lý task đó TRƯỚC các task phụ thuộc nó (đúng thứ tự trong queue).

Nếu 1 task không thể làm rõ phạm vi, giữ nó ở `Pending`/`Blocked` và báo thật cho user thay vì ép dispatch.

## 5. Giao việc cho agent con: phạm vi rõ, cập nhật queue

Prompt giao cho MỖI agent con bắt buộc có đủ (dùng Agent tool):

1. **Phạm vi CHÍNH XÁC được phép đụng tới** — liệt kê rõ file/thư mục/project. Câu chốt bắt buộc: *"CHỈ sửa trong phạm vi liệt kê trên. Nếu phát hiện việc cần sửa ở file/project/module khác phạm vi này để hoàn thành đúng, DỪNG lại và báo cáo lại cho tôi thay vì tự ý sửa"*.
2. **Mục tiêu cụ thể của riêng task này** (lấy từ mô tả trong queue) + tiêu chí xong.
3. **Skill/tài liệu cần dùng** — tên skill cụ thể từ `.claude/skills/README.md` (BE) hoặc `.claude-portal/skills/README.md` (FE), đường dẫn system-rules/ADR/business-rules đã đọc ở mục 3. Nếu FE qua Portal, nhắc rõ đây là chuẩn React/TS riêng, KHÔNG áp dụng chuẩn Owner-BE, và BẮT BUỘC nêu rõ trong prompt phải dùng skill `checklist-sau-code` để test (xem mục 8) — không để agent tự chọn cách test khác.
4. **Việc KHÔNG được làm** — nêu rõ khu vực/task khác trong queue chưa tới lượt, agent không được tự ý đụng vào dù thấy tiện.
5. Nếu liên quan build/migrate nặng — xem mục 6 trước khi giao.

Ngay sau khi gọi Agent, cập nhật task trong `.orchestrator/queue.md` thành `Dispatched` + tên/label agent. **Chỉ gọi Agent tool 1 lần cho task đang xử lý** — không gọi nhiều Agent trong cùng 1 message, không dispatch task kế tiếp cho tới khi task này `Done`.

## 6. Kiểm soát tài nguyên máy (chỉ 1 agent chạy tại 1 thời điểm, nhưng vẫn dọn dẹp sau mỗi đợt)

> **Công cụ hỗ trợ**: chạy `node .claude/skills/orchestrate-agents/scripts/env-check.mjs` (từ gốc
> workspace đang điều phối) TRƯỚC khi dispatch 1 đợt agent mới, và TRƯỚC khi tin bất kỳ báo cáo
> root-cause nào về lỗi hạ tầng — script chụp nhanh cổng đang bị chiếm, git status gọn các repo
> liên quan, và trạng thái hàng đợi, tránh việc agent con phải tự dò từng bước tốn token/thời
> gian. Xem `scripts/README.md`. Chỉ đọc, không tự sửa/kill gì — quyết định vẫn do bạn.

> **Sự cố thực tế (09/09/2026)**: 3 agent FE dispatch liên tiếp trong cùng ngày (mỗi agent tự ý `npm run dev` riêng, không kiểm tra/dọn process cũ, không dùng cổng cố định) để lại **6 tiến trình Vite orphan** tranh cổng 3004-3009. Agent test sau đó chẩn đoán nhầm lỗi hạ tầng thành lỗi code (đổ oan cho cấu hình Tailwind `@source`), vì môi trường đã bẩn sẵn khi nó bắt đầu điều tra. Root cause thật chỉ là dọn tiến trình rác + chạy lại đúng 1 instance đúng cổng cấu hình thật (`vite.config.ts`, không phải cổng ghi trong tài liệu cũ có thể đã lỗi thời). Rút kinh nghiệm: quy tắc dưới đây áp dụng NGANG NHAU cho cả BE lẫn FE, không được chỉ nghĩ tới build .NET.

- **Build .NET**: mọi agent build BE bắt buộc dùng skill `build-dotnet` thay vì gọi `dotnet build` trần.
- **Dev server FE (Vite/npm run dev)**: BẮT BUỘC agent FE dùng đúng cơ chế của skill `checklist-sau-code` (`check-for-runtime/runtime-check.cjs`) — dev server CỐ ĐỊNH 1 cổng (`--strictPort`), TỰ ĐỘNG kill process cũ đang chiếm cổng đó trước khi start, KHÔNG để Vite tự nhảy cổng (3004→3005→3006...). Prompt giao việc FE phải nhắc rõ điều này (xem mục 8) — không để agent tự `npm run dev` tuỳ tiện rồi để lại process treo.
- **Chỉ 1 agent/đợt được đụng dev server long-running** (khởi động/dừng) tại 1 thời điểm — nếu 2+ task FE dispatch cùng đợt, agent sau phải kiểm tra port/process trước khi tự ý khởi động thêm 1 instance khác thay vì dùng lại/queue nối tiếp.
- **Migrate script MongoDB/ClickHouse**: không dispatch song song 2 task cùng đụng 1 collection/bảng — rủi ro ghi đè/deadlock dữ liệu thật.
- **Background service** (VD `JpayBg` và tương đương ở project khác): không để >1 agent trong cùng đợt tự ý restart/thao tác cùng 1 service.
- **Docker build**: dùng đúng skill `build-docker`, không tự ý build song song ngoài cơ chế đó.
- Sau mỗi đợt dispatch (không chỉ đợt cuối cùng — MỌI đợt, kể cả khi dispatch tiếp đợt kế), yêu cầu agent tự kiểm tra và dọn sạch tiến trình rác (Vite/node/dotnet thừa) trước khi báo Done — orchestrator chủ động nhắc việc này trong prompt, không mặc định agent tự nhớ.
- **Khi 1 agent báo lỗi hạ tầng nghiêm trọng** (build/dev server crash toàn cục, lỗi không rõ nguồn gốc code): TRƯỚC KHI tin theo bất kỳ giả thuyết root-cause nào (kể cả nghe rất thuyết phục), orchestrator phải yêu cầu loại trừ khả năng môi trường bẩn (process cũ orphan, cổng sai, cache cũ) bằng thực nghiệm — kill toàn bộ process liên quan rồi chạy lại sạch — TRƯỚC khi kết luận lỗi nằm ở code. Không báo cáo root cause cho user như đã chắc chắn nếu agent chưa verify bằng cách này.
- Khi đối chiếu cấu hình (port, connection string...), luôn tin file cấu hình THẬT (`vite.config.ts`, `appsettings.*.json`...) hơn tài liệu mô tả (CLAUDE.md, README) — tài liệu có thể đã lỗi thời.

## 7. Nhận kết quả, hợp nhất, cập nhật queue

1. Đọc kết quả THẬT của agent con (diff, file đã sửa) — không tin nguyên văn báo cáo tóm tắt, đặc biệt khi agent tự nói "đã xong". Với báo cáo root-cause của lỗi hạ tầng (build/dev server crash), áp dụng đúng nguyên tắc "loại trừ môi trường bẩn trước khi tin lỗi do code" ở mục 6 — chưa verify bằng thực nghiệm thì chưa báo cho user như đã chắc chắn.
2. Chạy `git status` sau khi agent xong — xác nhận đúng phạm vi đã giao, không có file ngoài phạm vi bị đụng. Nếu task xuyên tầng BE+FE, đây là **2 repo git khác nhau** — kiểm tra cả 2.
3. Đối chiếu lại ranh giới project/Portal ở `.rules/` của workspace nếu có.
4. Xung đột giữa 2 agent (hiếm khi phạm vi tách đúng) → tự giải quyết dựa trên hiểu biết cả 2 luồng, không giao ngược lại cho agent tự xử.
5. **Tạo file tổng kết nâng cấp cho MỖI repo bị tác động** (xem "Tài liệu tổng kết sau khi hoàn thành task" bên dưới) — làm bước này TRƯỚC khi đánh dấu `Done`.
6. Cập nhật task thành `Done` trong `.orchestrator/queue.md` kèm tóm tắt kết quả (file đã đổi, build/test có qua không, đường dẫn file tổng kết vừa tạo). Báo user ngắn gọn.
7. Quay lại mục 2 bước 3 để dispatch task `Pending` kế tiếp nếu còn slot.

## Tài liệu tổng kết sau khi hoàn thành task

> Khác mục đích với `Docs/Nâng-cấp/yyyyMMdd-nc_{slug}.md` (skill `tao-tai-lieu-nc`) — đó là tài liệu **kế hoạch TRƯỚC khi code** (Phase 1 của `ppt-nc-toan-trinh`). Mục này là tóm tắt **SAU khi agent con đã làm xong**, đặt ở thư mục RIÊNG để không lẫn 2 loại tài liệu.

Sau khi 1 task (mục 7) hoặc 1 hạng mục lớn (mục 9) hoàn tất và đã xác minh (`git status`, đối chiếu ranh giới):

1. **Xác định repo bị tác động** — task có thể chạm 1 hoặc nhiều repo git (BE `sasuco-{project}` và/hoặc FE Jdx-Portal). Mỗi repo bị tác động ghi **1 file tổng kết riêng** trong chính repo đó, không gộp chung.
2. **Vị trí file**: `.docs/nang-cap/` tại gốc repo bị tác động (VD `sasuco-jpay/.docs/nang-cap/`, hoặc thư mục gốc repo Jdx-Portal nếu task đụng FE). Tạo thư mục nếu chưa có.
3. **Tên file**: `yyyyMMdd-nc_{slug}.md` — cùng quy ước đặt tên với `Docs/Nâng-cấp/` (ngày thực tế + slug ngắn gọn không dấu, nối bằng `-`), chỉ khác thư mục chứa.
4. **Nội dung file tổng kết** (đủ để người đọc sau này hiểu đã nâng cấp gì mà không cần đọc lại diff):

```markdown
# <Tiêu đề ngắn gọn nhiệm vụ>

- Ngày: <yyyy-MM-dd>
- Task queue: #<id> (`.orchestrator/queue.md`)
- Repo: <tên repo> | Project/Portal: <JpayApi/JpayGate/JpayBg/jpay-portal/...>
- Agent thực hiện: <label agent>
- Tài liệu kế hoạch liên quan (nếu có): <link Docs/Nâng-cấp/... hoặc "không có">

## Đã nâng cấp / thay đổi gì
<mô tả nghiệp vụ + kỹ thuật, không phải liệt kê diff thô>

## File/khu vực bị tác động
- <file/thư mục 1>
- <file/thư mục 2>

## Kiểm tra đã thực hiện
- Build: <qua/không, cách nào>
- Test UI thật (nếu đụng FE): <có/không, ảnh chụp ở đâu nếu có>

## Ghi chú / rủi ro còn lại (nếu có)
<hoặc "không có">
```

5. **Cập nhật `change-update-log.md`** tại cùng thư mục `.docs/nang-cap/` (tạo mới nếu chưa có, KHÔNG BAO GIỜ ghi đè — luôn append dòng mới lên đầu hoặc cuối theo thứ tự thời gian nhất quán):

```markdown
# Change & Update Log — <tên repo>

| Ngày | File tổng kết | Tóm tắt | Tác động |
|---|---|---|---|
| yyyy-MM-dd | [yyyyMMdd-nc_{slug}.md](./yyyyMMdd-nc_{slug}.md) | <1 dòng tóm tắt> | <BE/FE, project/Portal nào> |
```

6. File tổng kết + `change-update-log.md` được **commit cùng đợt** với code của task đó (không phải state vận hành cục bộ như `.orchestrator/queue.md` — đây là tài liệu, phải lên git).

## 8. Test giao diện Portal FE: BẮT BUỘC dùng skill `checklist-sau-code` — không tự bịa cách test

Áp dụng cho MỌI task đụng tới Portal FE (React/TS qua junction `{Name}Portal`), không có ngoại lệ.

- Prompt giao việc PHẢI yêu cầu agent đọc và tuân theo `.claude-portal/skills/checklist-sau-code/SKILL.md` (từ phía workspace BE là junction `.claude-portal/...`, từ phía repo Jdx-Portal là `K:\Jdx-Portal\.claude\skills\checklist-sau-code\SKILL.md`) — đây là skill CHUẨN DUY NHẤT để kiểm tra chất lượng code FE, không tự nghĩ ra cách test khác (không tự `npm run dev` port ngẫu nhiên, không tự chọn tài khoản test).
- **Giai đoạn 1 — `check-for-skill` (tĩnh, 37 script)**: chạy `check-all.cjs <PortalPath> [feature]` trước, fix hết FAIL mức 🔴 CRITICAL (bắt buộc), cân nhắc fix 🟡/⚠️ nếu trong phạm vi.
- **Giai đoạn 2 — `check-for-runtime` (Playwright)**: dùng đúng `runtime-check.cjs` — dev server CỐ ĐỊNH `100.64.0.15:8888` (`--strictPort`, KHÔNG để Vite tự đổi port), đăng nhập qua `auth-login.cjs` với **đúng tài khoản theo `scripts/accounts/account.json`** ứng với portal đang test (VD Admin Portal dùng key `admin` → `0966188166`/`admin@123`, KHÔNG dùng tài khoản `business` cho Admin và ngược lại — nhầm tài khoản sẽ ra 403 giả, dễ hiểu lầm thành bug phân quyền). KHÔNG dùng `localhost` (SSO chặn) — dùng đúng IP VPN theo skill.
- Chụp ảnh + tự xem lại bố cục/màu sắc/UX vẫn bắt buộc như cũ, nhưng PHẢI thực hiện thông qua quy trình `runtime-check.cjs` ở trên, không phải tự mở dev server tuỳ ý rồi chụp ảnh thủ công.
- Nếu 2 giai đoạn trên phát hiện lỗi KHÔNG thuộc phạm vi task (VD lỗi hạ tầng/shared file toàn portal) → áp dụng đúng nguyên tắc "phát hiện B cũng sai → báo, không tự sửa": DỪNG, ghi rõ vào báo cáo, KHÔNG tự sửa file dùng chung ngoài phạm vi.
- Test ngầm (unit test, build, typecheck) chỉ BỔ SUNG, không THAY THẾ 2 giai đoạn của `checklist-sau-code`.

## 9. Trong 1 task lớn tự nó cần nhiều bước tuần tự (BE → FE → test)

Khi 1 task lấy từ hàng đợi thực chất là 1 hạng mục lớn cần nhiều bước phụ thuộc nhau, lặp vòng sau (không dispatch song song các bước phụ thuộc nhau):

1. **Đọc tài liệu/yêu cầu** liên quan (mục 3) — tự làm, không giao agent con.
2. **Phân tích cách làm** — chốt phương án kỹ thuật, chia phạm vi BE/FE/test theo mục 4, xác định luồng nào phụ thuộc luồng nào; có thể ghi các bước phụ thuộc này thành các task con riêng trong queue (VD `#12a BE`, `#12b FE`, `#12c Test`, `#12b` phụ thuộc `#12a`).
3. **Dispatch BE trước** nếu FE phụ thuộc contract API chưa xong — không ép song song giả tạo.
4. **Dispatch test SAU** khi code (BE+FE) đã có kết quả — không chạy song song với agent đang sửa cùng khu vực. Áp dụng mục 8 nếu đụng UI.
5. **Tổng hợp** theo mục 7 (bao gồm tạo file tổng kết + cập nhật `change-update-log.md` cho MỖI repo bị tác động), rồi mới coi hạng mục lớn là `Done`.
6. Nếu gặp quyết định vượt phạm vi kỹ thuật (đổi thiết kế, đánh đổi UX, quyết định nghiệp vụ) — dừng, hỏi user, không tự quyết.

## Ranh giới cụ thể theo workspace

Bảng ranh giới project/module BE và Portal FE **khác nhau theo từng `sasuco-{project}`** — skill này không hard-code chúng. Trước khi chia luồng (mục 4):

1. `sasuco-{project}/.rules/README.md` có tồn tại không — nếu có, đọc và tuân theo bảng phân loại BE/FE + junction ở đó.
2. Có file rule chi tiết điều phối riêng không (VD `sasuco-{project}/.rules/orchestrate-boundaries.md`) — nếu có, đây là nguồn chân lý cho ranh giới project/module/Portal cụ thể + quy tắc tài nguyên đặc thù, ưu tiên áp dụng cùng nguyên tắc chung ở skill này.
3. Nếu workspace chưa có `.rules/` hoặc file ranh giới riêng, tự suy ra ranh giới từ cấu trúc thư mục thực tế và áp dụng nguyên tắc chung ở mục 4 — nếu không chắc, dùng cụm từ **"XIN XÁC NHẬN GIẢI PHÁP"**.

## Tắt / tạm dừng chế độ điều phối

- User nói **"tự làm luôn, không cần qua agent"** (hoặc tương đương) cho 1 yêu cầu cụ thể → làm trực tiếp yêu cầu đó, KHÔNG thêm vào queue, KHÔNG dispatch agent con. Không suy rộng ra các yêu cầu tiếp theo.
- User nói **"tắt chế độ điều phối"** (hoặc tương đương) → dừng áp dụng persona "luôn điều phối" cho phần còn lại của phiên: quay lại hành vi trực tiếp bình thường (tự làm việc nhỏ, chỉ triệu gọi agent con khi việc đủ lớn — như mục "Bước 0" của các skill khác trong platform). Ghi chú lại trong queue (nếu có task `Pending` dở dang) trạng thái này để không mất dấu.
- User nói **"bật lại chế độ điều phối"** → quay lại vai trò thường trực ở mục 0.

## Việc TUYỆT ĐỐI KHÔNG làm

- Không tự tay thực hiện 1 task nghiệp vụ (code, script, build có tác động thật) khi chế độ điều phối đang bật — kể cả task rất nhỏ — trừ escape hatch ở trên.
- Không giữ hàng đợi chỉ trong ngữ cảnh hội thoại — luôn đồng bộ vào `.orchestrator/queue.md` ngay khi trạng thái đổi.
- Không triệu gọi quá **1 agent con `Dispatched`** tại 1 thời điểm trên toàn hàng đợi — không dispatch song song dù phạm vi tách biệt tuyệt đối.
- Không dispatch task `Pending` kế tiếp trước khi task đang `Dispatched` chuyển `Done`.
- Không để agent con tự ý mở rộng phạm vi ra ngoài những gì được giao — agent phải dừng và báo lại.
- Không chấp nhận báo cáo "UI đã xong" nếu agent chỉ dựa vào build/typecheck mà chưa thao tác giao diện thật + chụp ảnh xem lại.
- Không dùng MCP `inbox-create`/`inbox-check` để giao việc cho vai trò agent khác (FE/QA/DocWriter) thay cho Agent tool — mọi dispatch trong chế độ này đều qua Agent tool (subagent trong phiên hiện tại).
- Không gộp commit BE và FE xuyên tầng vào 1 repo — luôn commit riêng theo đúng repo git tương ứng.
- Không đánh dấu task `Done` mà chưa tạo file tổng kết `.docs/nang-cap/yyyyMMdd-nc_{slug}.md` + cập nhật `change-update-log.md` cho MỖI repo bị tác động (kể cả task nhỏ) — không nhầm lẫn với `Docs/Nâng-cấp/` (tài liệu kế hoạch trước code, mục đích khác).
