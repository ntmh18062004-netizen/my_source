---
name: chia-viec
description: "Chia một đợt việc lớn (nhiều việc, một tài liệu nc_, một bộ màn hình/báo cáo, một danh sách lỗi...) thành NHIỀU PHIÊN Claude Code ngắn, cân bằng, tối ưu token: việc dài/tốn thời gian thì TÁCH thành nhiều phiên, việc nhanh thì GỘP chung một phiên, mỗi phiên khép kín (có mục tiêu, tiêu chí xong, bàn giao, prompt khởi động). Skill CHỈ lập kế hoạch chia việc, KHÔNG thực hiện việc. Dùng khi: user nói 'chia việc', 'chia phiên', 'tách việc ra nhiều phiên', 'việc này dài quá', 'gộp việc nhanh lại', 'lên kế hoạch nhiều phiên cho tối ưu token', hoặc đưa một danh sách việc lớn và muốn làm dần qua nhiều phiên."
---

# Chia việc thành nhiều phiên — ngắn, đều, tiết kiệm token

> **Skill này chỉ lập kế hoạch.** Đầu ra là một bản kế hoạch chia phiên + prompt khởi động cho
> từng phiên. Không code, không sửa file nghiệp vụ, không chạy test trong lúc chia việc.
> Kế hoạch xong → **dừng, chờ user duyệt** rồi mới bắt đầu phiên 1 (đúng thói quen "nêu kế
> hoạch trước, duyệt rồi mới làm" của dự án).

## 1. Nhu cầu của user (nguồn gốc skill)

User có những đợt việc lớn gồm nhiều phần, và muốn xử lý chúng qua **nhiều phiên làm việc**
thay vì nhồi vào một phiên dài. Yêu cầu cốt lõi:

1. **Phần việc nào dài, tốn thời gian → tách ra** thành nhiều phần nhỏ, mỗi phần là một
   phiên (hoặc nhiều phiên) riêng.
2. **Phần việc nào nhanh → gộp vào nhau** trong cùng một phiên, để không tốn một phiên (và
   một lần nạp ngữ cảnh) cho việc chỉ mất vài phút.
3. **Chia đều** khối lượng giữa các phiên: không có phiên nặng gấp ba phiên khác.
4. **Mỗi phiên không quá lâu** — đủ ngắn để không phải `/compact`, không bị trôi ngữ cảnh,
   không "bò" sang kiến trúc/pattern lạ do context phình.
5. **Tối ưu token** — mỗi phiên chỉ nạp đúng skill/file cần cho phần việc của nó, bàn giao
   giữa các phiên bằng **file ngắn** chứ không bằng việc kéo dài hội thoại.

Nói gọn: biến "một núi việc" thành "một dãy phiên vừa sức, đều nhau, mỗi phiên tự đứng được".

## 2. Khi nào dùng / không dùng

**Dùng khi:** có ≥ 2 việc và tổng khối lượng không chắc vừa một phiên; một việc rõ ràng quá
lớn (nhiều màn hình, fullstack FE+BE+test, cả bộ báo cáo, cả tài liệu `nc_`); user muốn
"làm dần từng phiên".

**Không dùng khi:** một việc nhỏ, một file, làm xong trong vài bước → làm thẳng trong phiên
hiện tại. Cũng không dùng để *thực hiện* việc — xong kế hoạch phải dừng.

## 3. Đầu vào cần có

Đọc từ chính tin nhắn của user, hoặc file user trỏ tới (tài liệu `nc_`, danh sách lỗi,
`PROGRESS.md`, bảng phạm vi...). Cần biết:

- **Danh sách việc** (hoặc nguồn để suy ra danh sách) và **kết quả mong muốn** của từng việc.
- **Phạm vi code** mỗi việc chạm vào (FE / BE / test / tài liệu; feature nào).
- **Ràng buộc**: phụ thuộc giữa các việc, việc chờ bên ngoài (BE chưa xong, user duyệt...).

Thiếu thông tin quyết định (ví dụ không rõ "xong" nghĩa là gì) → hỏi user **một lần, gọn**.
Thiếu thông tin phụ → tự chọn mặc định hợp lý, ghi rõ giả định trong kế hoạch.

## 4. Cỡ việc và ngân sách một phiên

Phân loại **từng việc** trước khi chia. Các ngưỡng dưới đây là **mặc định** — user có quyền
chỉnh (ví dụ "mỗi phiên tối đa 45 phút"); khi user nêu số khác thì dùng số của user.

| Cỡ | Dấu hiệu | Điểm |
|----|----------|------|
| **S** — nhanh | Sửa ≤ 3 file, không cần chạy e2e/BE, kiểm bằng lint/tsc hoặc xem tay | 1 |
| **M** — vừa | 1 màn hình/1 dialog, hoặc 1 endpoint + nối FE, có test đơn vị | 3 |
| **L** — dài | Fullstack FE+BE, hoặc cần e2e/Playwright, hoặc nhiều dialog/màn liên quan | 6 |
| **XL** — rất dài | Nhiều màn hình, hoặc nhiều lớp (tài liệu → code → review), hoặc có bước chờ lâu | > 8 → **bắt buộc tách** |

**Ngân sách một phiên ≈ 8 điểm** (khoảng 30–60 phút làm việc liên tục), kèm các trần cứng:

- Tối đa **1 mục tiêu chính** — các việc còn lại trong phiên phải cùng ngữ cảnh với nó.
- Tối đa **~15 file chạm** và **3–4 skill phải nạp**. Vượt → tách.
- Phiên **không được cần `/compact`** giữa chừng. Nếu ước lượng sẽ cần → phiên đó quá to.
- Một việc **L** chiếm gần trọn phiên; chỉ ghép thêm việc **S** cùng ngữ cảnh.

## 5. Quy trình chia (6 bước, làm tuần tự)

### B1 — Kiểm kê
Liệt kê từng việc thành dòng riêng: mã (V01, V02...), mô tả một câu, lớp chạm (FE/BE/test/doc),
feature/thư mục chính, phụ thuộc. Việc nào mô tả mơ hồ → làm rõ hoặc ghi giả định.

### B2 — Ước lượng
Gán cỡ S/M/L/XL và điểm cho từng việc theo bảng ở mục 4. Đánh dấu thêm:
- 🟡 **Có chờ đợi** (chờ BE, chờ user duyệt, build/test chạy lâu).
- 🔗 **Có phụ thuộc** (phải xong việc khác trước).
- 🧩 **Ngữ cảnh chung** với việc nào (cùng feature / cùng thư mục / cùng skill).

### B3 — Tách việc dài
Việc **XL** (và **L** chiếm hơn một phiên) cắt theo **ranh giới tự nhiên**, ưu tiên theo thứ tự:

1. **Lớp**: BE → FE nối API → test/e2e → tài liệu/API doc/commit.
2. **Giai đoạn** (nếu đã có, ví dụ GĐ1 tài liệu / GĐ2 code / GĐ3 review+commit).
3. **Màn hình / dialog / tab** độc lập.
4. **Nhóm file** không chồng lên nhau.

Mỗi mảnh sau khi tách phải **khép kín**: có đầu vào rõ, có *tiêu chí xong kiểm chứng được*
(lint/tsc sạch, test đạt, trang mở được...), và **không để lại working tree ở trạng thái vỡ**
(không bỏ dở giữa lúc import đã đổi mà file chưa đổi). Không cắt ở giữa một thay đổi mà chỉ
có hai nửa mới chạy được.

### B4 — Gộp việc nhanh
Gom các việc **S** (và M rất nhỏ) theo **ngữ cảnh chung**, không gom theo "cho đủ số":

- Cùng feature/thư mục → cùng một lần đọc code.
- Cùng skill phải nạp → nạp một lần dùng cho cả nhóm.
- Cùng kiểu kiểm chứng → chạy lint/tsc/test **một lượt cuối phiên** thay vì sau từng việc.

Không gom hai việc cần bộ skill khác hẳn nhau (ví dụ sửa dialog UI + viết endpoint BE) chỉ
vì cả hai nhỏ. Việc 🟡 có chờ đợi nên đặt cuối phiên, hoặc đứng riêng, để thời gian chờ không
chặn việc khác.

### B5 — Xếp phiên cho đều
1. Đặt các mảnh vào phiên theo **thứ tự phụ thuộc** (việc chặn đứng trước).
2. Cân điểm: mỗi phiên quanh 8 điểm, **chênh lệch giữa các phiên không quá ~30%**; nếu lệch,
   dịch việc S sang phiên nhẹ hoặc tách thêm mảnh L.
3. Ưu tiên đặt *việc rủi ro / chưa chắc* ở **phiên đầu** để lộ vấn đề sớm; việc mang tính
   dọn dẹp (tài liệu, PROGRESS, commit) dồn vào **phiên cuối** hoặc phần cuối từng phiên.
4. Chốt: mỗi phiên có tên ngắn, mục tiêu một câu, tổng điểm.

### B6 — Ghi kế hoạch và prompt khởi động
Ghi file kế hoạch (mục 6), rồi tóm tắt cho user trong chat bằng **một bảng ngắn** (phiên →
việc → điểm → ghi chú). **Dừng, chờ user duyệt/chỉnh.** Chỉ sau khi user duyệt mới coi kế
hoạch là chốt.

## 6. Đầu ra

**Vị trí file kế hoạch:** `{docs của module}/chia-viec/{ten-dot-viec-kebab-case}/KE-HOACH.md`
— với TaiSanApp là `src/modules/TaiSanApp/docs/chia-viec/{ten-dot-viec}/`; module khác dùng
thư mục `docs` của module đó; không có thì `docs/chia-viec/{ten-dot-viec}/` ở gốc repo đang
làm. Một đợt việc = một thư mục = **một file** `KE-HOACH.md` (không đẻ file riêng cho từng
phiên, tránh phình tài liệu).

**Cấu trúc `KE-HOACH.md`:**

1. **Mục tiêu đợt việc** + giả định + ngưỡng đã dùng (nếu khác mặc định).
2. **Bảng kiểm kê**: Mã việc | Mô tả | Lớp | Cỡ/điểm | Phụ thuộc | Ghi chú (🟡/🔗).
3. **Bảng phiên**: Phiên | Mục tiêu | Việc (mã) | Tổng điểm | Trạng thái (`Chưa làm` / `Đang làm` / `Xong`).
4. **Chi tiết từng phiên** (mỗi phiên một mục, đủ các dòng bên dưới).
5. **Rủi ro & việc chờ ngoài** (chờ BE, chờ user, môi trường...).

**Mỗi mục "Chi tiết phiên" gồm:**

- **Mục tiêu** (một câu) và **tiêu chí xong** (kiểm chứng được).
- **Việc làm** (các mã V..) theo thứ tự thực hiện.
- **Chạm vào**: thư mục/file chính (để phiên sau không phải đi tìm lại).
- **Nạp skill**: chỉ các skill thật sự cần (ghi tên), kèm "không nạp" nếu dễ nạp nhầm.
- **Đầu vào từ phiên trước**: file/thông tin cần có (trỏ đường dẫn, không dán nội dung).
- **Kiểm chứng**: lệnh cụ thể (lint, tsc, test, e2e) và chạy **một lượt** ở cuối phiên.
- **Bàn giao**: cần ghi gì vào `KE-HOACH.md` / `PROGRESS.md` / memory khi xong.
- **Prompt khởi động** (khối trích dẫn, user copy dán để mở phiên mới).

**Mẫu prompt khởi động** (ngắn — trỏ file, không dán lại nội dung):

> Làm **Phiên 3 — {tên}** của đợt `{ten-dot-viec}`. Đọc mục "Phiên 3" trong
> `{đường-dẫn}/KE-HOACH.md` và chỉ làm đúng phần đó. Nạp skill: {a}, {b}. Xong thì chạy
> kiểm chứng ghi trong mục, cập nhật trạng thái phiên 3 thành `Xong` trong `KE-HOACH.md`,
> rồi báo cáo ngắn. KHÔNG làm sang phiên 4.

## 7. Quy tắc tối ưu token (áp dụng cho cả kế hoạch lẫn khi chạy từng phiên)

- **Một phiên = một mục tiêu**; không kéo dài hội thoại để "tiện làm luôn". Đủ phiên rồi thì
  dừng, mở phiên mới bằng prompt khởi động.
- **Bàn giao bằng file, không bằng ngữ cảnh**: kết quả trung gian, danh sách file, quyết định
  ghi vào `KE-HOACH.md` (hoặc `PROGRESS.md`); phiên sau đọc đúng mục của nó, **không đọc cả
  file nếu không cần**.
- **Nạp skill theo nhu cầu của phiên**, mỗi file một lần; không nạp "phòng hờ".
- **Không dùng subagent chạy song song** cho phần việc của một phiên (theo quyết định tối ưu
  token 2026-09-18 — xem `orchestrate-agents`). Chạy tuần tự trong phiên chính.
- **Đọc có mục tiêu**: biết đường dẫn thì `Read` đúng đoạn; cần tìm thì `Grep` có `glob`/`path`
  hẹp, không quét cả repo.
- **Gom kiểm chứng**: lint/tsc/test chạy một lượt cuối phiên, không chạy sau từng sửa nhỏ
  (trừ khi việc đó có rủi ro vỡ build thật).
- **Không chạy e2e/Playwright nặng** trong phiên mà mục tiêu không cần; đặt e2e vào phiên riêng.

## 8. Quy tắc khi thực hiện từng phiên (sau khi kế hoạch đã duyệt)

- Chỉ làm **đúng phần của phiên**; thấy việc của phiên khác → ghi vào mục "Rủi ro/ghi chú",
  không làm.
- **Vượt ngân sách giữa chừng** (việc lớn hơn ước lượng): dừng ở ranh giới khép kín gần nhất,
  ghi phần còn lại thành **phiên mới** (cắt lại kế hoạch), báo user — không cố làm cho xong
  bằng cách để context phình.
- Cuối phiên: cập nhật trạng thái trong `KE-HOACH.md`; nếu việc thuộc TaiSanApp thì cập nhật
  `docs/coding-plan/PROGRESS.md` theo CLAUDE.md của module.
- **Commit chỉ khi user yêu cầu.** Working tree thường lẫn thay đổi của phiên khác → chỉ
  stage phần của mình, không `git add -A`.
- Tuân thủ các luật sẵn có của dự án (CLAUDE.md, checklist feature, không `eslint --fix` file
  cũ...) — skill này không thay đổi chúng.

## 9. Điều không làm

- ❌ Thực hiện việc trong lúc đang chia (kể cả việc "chỉ mất 2 phút").
- ❌ Gộp việc chỉ để đủ điểm khi khác ngữ cảnh/khác skill; hoặc tách vụn một việc nhỏ thành
  nhiều phiên.
- ❌ Cắt mảnh ở chỗ để working tree vỡ build giữa hai phiên.
- ❌ Đẻ nhiều file kế hoạch cho một đợt việc; mỗi phiên một file riêng.
- ❌ Dán nguyên nội dung tài liệu dài vào prompt khởi động (chỉ trỏ đường dẫn + tên mục).
- ❌ Tự chốt kế hoạch — luôn chờ user duyệt.

## 10. Checklist tự kiểm trước khi đưa kế hoạch cho user

- [ ] Mọi việc trong danh sách đều nằm ở **đúng một** phiên (không sót, không trùng).
- [ ] Không phiên nào vượt ~8 điểm hoặc cần `/compact`; chênh lệch giữa các phiên ≤ ~30%.
- [ ] Mỗi phiên có **mục tiêu một câu + tiêu chí xong kiểm chứng được**.
- [ ] Thứ tự phiên tôn trọng phụ thuộc; việc có chờ đợi không chặn việc khác.
- [ ] Việc nhanh đã gộp theo ngữ cảnh chung; việc dài đã tách ở ranh giới khép kín.
- [ ] Mỗi phiên có danh sách skill cần nạp và prompt khởi động trỏ file (không dán nội dung).
- [ ] Giả định và ngưỡng khác mặc định đã ghi rõ ở đầu `KE-HOACH.md`.
- [ ] Đã dừng, chờ user duyệt — chưa bắt đầu phiên 1.
