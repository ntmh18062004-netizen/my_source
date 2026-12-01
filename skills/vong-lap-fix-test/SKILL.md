---
name: vong-lap-fix-test
description: Vòng lặp code → test → fix cho một tính năng đã có tài liệu được duyệt. Code FE trước, BE sau, đúng tài liệu; tự test, thấy lỗi thì tự sửa rồi test lại, lặp đến khi không còn lỗi. Dùng khi: user yêu cầu "code FE trước rồi BE sau", "tự test, có bug thì fix tiếp đến khi hết lỗi", "làm theo tài liệu đã duyệt và tự chạy hết các bước".
---

# Vòng lặp Code → Test → Fix

## Yêu cầu gốc của user (nguyên văn, không được diễn giải lại)

> Code FE trước rồi code BE sau, tuân thủ đúng tài liệu đã được duyệt, sau đó tự test;
> nếu thấy bugs thì fix luôn rồi lại test rồi lại fix, đến khi nào test không còn lỗi thì thôi.

## Nguyên tắc bất biến

1. **ĐÚNG** — mọi dòng code bám tài liệu đã duyệt. Tài liệu không nói thì không tự thêm; thấy tài liệu thiếu/mâu thuẫn → ghi lại ở báo cáo cuối, KHÔNG tự sáng tạo.
2. **ĐỦ** — mọi mục trong tài liệu phải có code tương ứng và có test chứng minh. Không bỏ sót, không làm nửa chừng. **"Đủ" gồm cả các điểm lân cận cùng một quyết định** (mọi nút / lối vào / màn khác dẫn tới cùng hành vi, xem B0.2): việc thiếu thật phải làm NGAY trong cùng lượt, không dời sang "việc còn lại".
3. **CHÍNH XÁC** — kết luận "xong" chỉ dựa trên kết quả chạy thật (lint, type-check, build, e2e), không dựa vào suy đoán.
4. **TUẦN TỰ** — làm đúng thứ tự B0 → B8. Xong bước nào **tự động** sang bước kế, không hỏi lại, không nhảy cóc, không làm xen kẽ nhiều bước.
5. **Chỉ dừng khi**: (a) hoàn tất B8, hoặc (b) gặp chặn thật sự không tự giải quyết được (xem mục "Điều kiện dừng").
6. Tuân thủ `CLAUDE.md` của repo (alias import, 6 thư mục feature, đăng ký 5 chỗ, `data-qa`...) và các skill chuyên biệt liên quan; không tự tạo pattern mới.
7. **KHÔNG ĐỂ SÓT, BÁO CÁO PHÂN LOẠI** — mọi việc "chưa làm" thuộc đúng MỘT trong bốn loại (xem B0.2): **LÀM** (cùng quyết định, cùng tiêu chí với yêu cầu → làm luôn, không được nằm ở "chưa làm"), **PHẠM VI** (user không yêu cầu, thêm vào là tự đặt luật → báo riêng kèm lý do), **KHÔNG TỒN TẠI** (xác minh bằng code rồi mới khẳng định), **CHẶN** (điều kiện dừng thật). Chỉ loại CHẶN được ghi là "Việc còn lại". Trộn bốn loại vào một danh sách "Chưa làm" làm việc thiếu thật bị lẫn với lựa chọn phạm vi và trông như bỏ dở việc.

---

## B0 — Chuẩn bị & khóa phạm vi

- Xác định **tài liệu đã duyệt** (nc_*.md / tài liệu giải pháp) và đọc **toàn bộ**.
- Trích từ tài liệu thành **danh sách việc đánh số** (checklist): từng màn hình, field, rule nghiệp vụ, API, quyền, bảng DB. Đây là "hợp đồng" để đối chiếu ở B3 và B7.
- Xác định repo/thư mục: FE `Sasuco-web` (`src/modules/TaiSanApp`), BE `Sasuco-be`.
- Kiểm tra `git status` để biết phần thay đổi sẵn có của phiên khác (working tree thường lẫn) → sau này chỉ đụng/stage phần của mình.
- Ghi danh sách việc vào todo để theo dõi tiến độ.

### B0.2 — Quét điểm lân cận (LÀM TRƯỚC khi chốt checklist, bằng grep chứ không bằng trí nhớ)

Yêu cầu của user thường chỉ nêu MỘT lối vào ("khi Lưu thì hiện hộp…"). Phần mềm luôn có nhiều lối vào cùng một quyết định; bỏ sót chúng là nguồn "việc thiếu" lặp lại nhất.

1. Với mỗi hành vi / luật trong yêu cầu, liệt kê MỌI điểm dẫn tới cùng quyết định: nút Lưu, "Lưu và gửi duyệt", nút ở chân màn Xem (Gửi duyệt, Sửa, Hủy…), menu ▾ của dòng, hành động hàng loạt, form Thêm / Sửa / Nhân bản, màn khác dùng chung component, API gọi thẳng (BE có chặn / kiểm giống FE không). Tìm bằng grep `data-qa` / tên handler / tên service / route, không dựa trí nhớ.
2. Liệt kê spec / test đang mã hóa hành vi CŨ sẽ bị đổi (grep testid + thao tác) — đưa vào checklist dạng "sửa spec theo hành vi mới".
3. Gán mỗi điểm lân cận đúng một nhãn:
   - **LÀM** — cùng quyết định / cùng tiêu chí chấp nhận với yêu cầu (vd nút khác cũng gửi chính NCC đó đi duyệt). Đưa vào checklist, làm trong lượt này.
   - **PHẠM VI** — user không yêu cầu và thêm vào nghĩa là tự đặt luật nghiệp vụ (ngưỡng %, điều kiện mới). KHÔNG làm; báo riêng ở B8 kèm lý do.
   - **KHÔNG TỒN TẠI** — không có bước người dùng nào ở đó (vd bước do BE tự chạy). Chỉ khẳng định sau khi ĐỌC code xác minh; nêu bằng chứng (file / hàm).
   - **CHẶN** — cần quyền / môi trường / quyết định mà không tự có được (xem "Điều kiện dừng").
4. **Nguồn của yêu cầu:** nếu user nói "giống X" (MISA, màn khác…) mà hành vi không tìm thấy ở X sau 1–2 phép thử trực tiếp → HỎI NGAY có phải user tự thêm không (kèm bước hiện hành vi), đừng dựng lại cả chuỗi đo X.

**Xong khi:** có checklist đánh số khớp 100% tài liệu, gồm cả các điểm lân cận nhãn LÀM và các spec cần sửa. → Tự sang B1.

## B1 — Code FE

- Load skill liên quan trước khi viết (ví dụ: `ppt-nc-toan-trinh:02-gd2-trien-khai-code.rule`, `cau-truc-du-an`, `tao-master-page`, `tao-dialog-new`, `api-service-conventions`, `hook-conventions`...).
- Làm lần lượt theo checklist B0: constants → types → services → hooks → components → dialogs → pages → đăng ký route/menu/quyền.
- Nếu BE chưa có API: FE dùng **mock theo đúng hợp đồng API trong tài liệu**, đánh dấu rõ chỗ mock để B5 gỡ ra.
- Không refactor ngoài phạm vi; không `eslint --fix` file cũ.

**Xong khi:** mọi mục FE trong checklist đã có code. → Tự sang B2.

## B2 — Kiểm FE (cổng tĩnh)

Chạy và **phải sạch**:

```powershell
npm run lint
npm run check:taisan
npm run check:taisan-types      # KHÔNG dùng `npm run type-check` (lệnh rỗng)
```

- Lỗi → sửa ngay → chạy lại cho đến khi sạch (không được làm tăng số lỗi TS so với ratchet).

**Xong khi:** 3 lệnh đều đạt. → Tự sang B3.

## B3 — Đối chiếu FE với tài liệu

- Đi từng dòng checklist B0, tick từng mục FE: có code? đúng nhãn/field/rule/thứ tự?
- Đi lại danh sách điểm lân cận (B0.2): mọi điểm nhãn LÀM đã có code (grep lại từng lối vào, xác nhận cùng đi qua logic mới).
- Thiếu hoặc lệch → quay lại B1 sửa, rồi B2 chạy lại.

**Xong khi:** 100% mục FE khớp tài liệu. → Tự sang B4.

## B4 — Code BE

- Chỉ làm sau khi FE xong B3.
- Bám hợp đồng API trong tài liệu (route, request/response, mã lỗi, validate, quyền, migration/DB).
- Field FE đã dùng mà BE thiếu → bổ sung phía BE (không bắt FE tự điền mặc định).
- Chạy build + unit test BE; lỗi → sửa → chạy lại đến khi sạch.

**Xong khi:** mọi mục BE trong checklist có code, BE build sạch, test BE đạt. → Tự sang B5.

## B5 — Nối FE ↔ BE

- Gỡ mock ở B1, nối API thật; đối chiếu field-parity FE–BE (tên field, kiểu, nullable, enum).
- Đảm bảo BE đang chạy là **bản mới** (restart nếu cần) trước khi test.

**Xong khi:** FE gọi API thật, không còn mock. → Tự sang B6.

## B6 — Vòng lặp TEST → FIX (lặp đến khi hết lỗi)

```
repeat:
    chạy bộ test đầy đủ        # lint + check:taisan + check:taisan-types + build BE + test BE + e2e/Playwright UI
    nếu có lỗi:
        phân tích nguyên nhân gốc  → sửa (FE hoặc BE đúng chỗ gây lỗi)
        ghi lại: lỗi gì, nguyên nhân, đã sửa ở đâu
        quay lại đầu vòng, chạy lại TOÀN BỘ (không chỉ case vừa sửa)
    nếu không lỗi:
        thoát vòng
```

Quy tắc của vòng lặp:
- **Test thật**: mở UI chạy luồng chính, luồng lỗi, validate, phân quyền, trường hợp biên theo tài liệu; có e2e thì chạy e2e (`tao-e2e-portal`, `kiem-thu`).
- **Sửa nguyên nhân gốc**, không sửa test cho khớp lỗi, không bỏ qua/skip case đang fail, không nới lỏng điều kiện để "xanh".
- Sau mỗi lần sửa **chạy lại toàn bộ**, vì sửa chỗ này có thể làm hỏng chỗ khác (hồi quy).
- Không đổi hành vi so với tài liệu để né lỗi. Nếu lỗi do tài liệu sai/thiếu → ghi vào báo cáo, chọn cách sửa tối thiểu, nêu rõ.
- **Spec cũ mã hóa hành vi cũ** (đỏ vì hành vi MỚI là đúng, vd thêm một hộp xác nhận): sửa spec theo hành vi mới trong CÙNG lượt, không skip, và liệt kê các spec đã sửa ở báo cáo. Phân biệt với đỏ do hồi quy thật (sửa code) và đỏ có sẵn / chập chờn của phiên khác (chạy lại riêng nhiều lần, ghi rõ không do thay đổi này).
- Spec mới phải có ca chứng minh nó nhạy: tạm vô hiệu tính năng thì ca mới phải đỏ, rồi hoàn lại.
- Sau khi thêm lối vào mới ở vòng sửa (vd áp tính năng cho thêm một nút), chạy lại các spec dùng lối vào đó, không dựa vào lượt chạy trước.
- Mỗi vòng ghi vào nhật ký: số lỗi còn lại. Số lỗi phải giảm dần; nếu **3 vòng liên tiếp** không giảm hoặc cùng một lỗi lặp lại → dừng, đổi hướng chẩn đoán (đọc log BE/console, `find-bug-by-logs`) trước khi lặp tiếp.

**Xong khi:** một lượt chạy **toàn bộ** bộ test cho kết quả 0 lỗi. → Tự sang B7.

## B7 — Nghiệm thu cuối

- Đối chiếu lần cuối checklist B0: mọi mục đều có code **và** có bằng chứng test đạt.
- Chạy lại cổng tĩnh FE (B2) và build/test BE (B4) một lần cuối để chắc không bị vỡ do các lần fix.
- Rà `git status`/`git diff`: không có file rác, không có thay đổi ngoài phạm vi, không lẫn phần của phiên khác.

### Cổng chống sót (BẮT BUỘC trước khi viết báo cáo)

Với MỖI việc định ghi vào "Việc còn lại" / "Chưa làm", tự trả lời bằng bằng chứng, không bằng cảm giác:

| Câu hỏi | Nếu trả lời "có" |
|---|---|
| Nó đi qua cùng quyết định / cùng lối vào / cùng tiêu chí chấp nhận với yêu cầu gốc? | Nhãn LÀM → làm ngay, chạy test, rồi mới báo cáo |
| Sửa nhỏ (một hàm / một nút / vài chục dòng) và không cần quyết định của user? | Nhãn LÀM → làm ngay. "Hơi nhiều việc" không phải lý do để dời |
| Thêm nó nghĩa là tự đặt luật user chưa nói (ngưỡng, điều kiện, ngoại lệ)? | Nhãn PHẠM VI → không làm, báo riêng kèm lý do |
| Có bước người dùng ở đó không? (đọc code xác minh) | Không có → nhãn KHÔNG TỒN TẠI, nêu file / hàm làm bằng chứng; đừng viết "chưa làm" |
| Có bị chặn thật (thiếu quyền / môi trường / quyết định)? | Nhãn CHẶN → mới được ghi "Việc còn lại" |

Báo "chưa làm" cho một việc không bị chặn là lỗi của quy trình, không phải thông tin hữu ích cho user.

**Xong khi:** checklist 100%, các cổng đều sạch và đã qua cổng chống sót. → Tự sang B8.

## B8 — Báo cáo & bàn giao

- Cập nhật `docs/coding-plan/PROGRESS.md` (+ traceability matrix nếu có), cập nhật API doc nếu BE thay đổi.
- Báo cáo ngắn gọn bằng tiếng Việt cho user:
  - Đã làm gì (theo checklist), file chính đã đổi ở FE và BE.
  - Kết quả test: số vòng test–fix, các lỗi đã gặp và cách sửa, kết quả lượt chạy cuối.
  - Điểm tài liệu thiếu/mâu thuẫn (nếu có) và cách đã xử lý.
  - Các lối vào lân cận đã áp dụng (B0.2) và spec cũ đã sửa theo hành vi mới.
  - **Quyết định phạm vi** (nhãn PHẠM VI / KHÔNG TỒN TẠI): mỗi mục một dòng, nêu lý do và bằng chứng; KHÔNG đặt chúng dưới tiêu đề "Chưa làm".
  - **Việc còn lại / cần user quyết** — CHỈ việc bị chặn thật (nhãn CHẶN), mỗi mục nêu bị chặn bởi gì và user cần làm gì. Không có thì ghi "Không có", đừng điền cho đủ danh sách.
- **Không tự commit/push** trừ khi user yêu cầu; commit chỉ stage đúng phần của mình.

---

## Điều kiện dừng (được phép hỏi user)

Chỉ dừng giữa chừng khi:
- Tài liệu duyệt mâu thuẫn nhau hoặc thiếu thông tin quyết định mà không thể suy ra từ tài liệu/code.
- Cần quyền/môi trường không có (BE không chạy được, DB không truy cập được, thiếu tài khoản test).
- Hành động khó đảo ngược hoặc ra ngoài phạm vi (xóa dữ liệu, đổi schema production, push).
- Vòng B6 bế tắc theo quy tắc "3 vòng liên tiếp không giảm lỗi" sau khi đã đổi hướng chẩn đoán.

Ngoài các trường hợp trên: **không hỏi "có làm tiếp không?" — tự làm tiếp bước kế.**

Bốn điều kiện trên cũng chính là danh sách DUY NHẤT được phép nằm ở "Việc còn lại" của báo cáo (nhãn CHẶN). Việc không rơi vào điều kiện nào thì phải làm xong, hoặc phân loại PHẠM VI / KHÔNG TỒN TẠI có lý do (B0.2, B7).

## Những điều cấm

- Làm BE trước FE, hoặc làm xen kẽ FE/BE khi chưa xong bước hiện tại.
- Tự thêm/bớt tính năng so với tài liệu đã duyệt.
- Báo "xong" khi chưa chạy test hoặc test còn lỗi.
- Skip/xóa/sửa test cho qua; dùng `--no-verify`; che lỗi bằng try/catch rỗng.
- Dùng `npm run type-check` làm căn cứ (lệnh rỗng).
- Ghi "Chưa làm" / "Việc còn lại" cho việc KHÔNG bị chặn (xem cổng chống sót ở B7), hoặc liệt kê điểm lân cận chỉ để cho đủ danh sách.
- Khẳng định "không có chỗ nào để áp dụng" khi chưa đọc code xác minh.
- Tự thêm ngưỡng / điều kiện / ngoại lệ user không yêu cầu để "làm cho hoàn chỉnh" (đó là loại PHẠM VI, báo riêng).
- Dựng lại cả chuỗi đo hệ thống tham chiếu (MISA…) khi user chưa xác nhận hành vi đó có ở hệ thống tham chiếu (xem B0.2 mục 4).
