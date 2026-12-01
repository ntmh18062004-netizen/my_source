---
name: bug-check
description: "BE Agent xử lý bug từ hệ thống kiểm thử KiemThu. Dùng khi: fix bug, sửa lỗi, kiểm tra bug, lỗi từ hệ thống test, xem bug, báo cáo lỗi từ tester, BE Agent điều phối bug."
---

# BE Agent — Xử lý Bug từ Hệ Thống KiemThu

> BE Agent là **điều phối trung tâm** của toàn bộ vòng đời bug. Mọi bug `Open` hoặc `Reopened` đều phải đi qua BE Agent để phân tích và kết luận trước khi assign cho bên xử lý.

---

## Khi nào dùng skill này
- Nhận thông báo có bug mới (`Open`) từ hệ thống KiemThu
- Bug bị mở lại (`Reopened`) — FEW/FEA retest vẫn lỗi
- Yêu cầu rõ ràng: "fix bug", "kiểm tra bug", "xử lý lỗi từ KiemThu"

---

## Vòng đời Bug

```
[Tester/Agent tạo bug]
          │
          ▼
    OPEN/REOPENED ──► bug-check ──► InProgress
          │                             │
          ▼                             ▼
    BE AGENT phân tích
          │
          ├─► BackendError Minor ──► [fix code] ──► bug-reply (Fixed) ──► FIXED
          │                                                                   │
          │                                                    FEW/FEA test ─┤─► CLOSED/REOPENED
          │
          ├─► BackendError Major ──► bug-need-confirm ──► WAIT_CONFIRM
          │
          ├─► ClientError
          │     ├─ Project CHƯA có {Name}Portal junction ─► bug-reply (ClientError) ──► BACKEND_REPLIED ──► FEW/FEA xử lý
          │     └─ Project ĐÃ có {Name}Portal junction (FE gắn sẵn trong workspace)
          │           ──► tự khảo sát FE qua Portal ──► tạo tài liệu nc_ (skill tao-tai-lieu-nc) ──► XIN PHÊ DUYỆT
          │           ──► (được duyệt) sửa code FE trong Portal ──► bug-reply (Fixed) ──► FIXED
          │
          └─► NeedMoreInfo ──► bug-need-info ──► NEED_MORE_INFO ──► bug-reopen ──► REOPENED

⚠️ Giới hạn: tối đa 5 vòng reply. Vượt quá → QaManager can thiệp.
```

---

## Quy trình BE Agent

> ⚡ **Xử lý tuần tự:** Lấy 1 bug → Phân tích → Xử lý → Reply → Lấy tiếp. Không phân tích hàng loạt.

---

### Bước 1 — Lấy bug cần xử lý

```bash
bug-check agentType=Backend
```

- Tool tự động set bug sang `InProgress` để tránh conflict
- Trả về 1 bug cũ nhất + totalCount + replies history
- Nếu `ReplyCount >= 5` → bỏ qua, lấy bug tiếp theo

---

### Bước 2 — Phân tích bug

**Kiểm tra thông tin:**
- Thiếu payload, steps to reproduce, log, screenshot → `NeedMoreInfo`
- Có URL ảnh → tải về xem trước khi kết luận

**Xác định loại lỗi:**

| Loại | Dấu hiệu |
|------|---------|
| `BackendError` | API trả sai data, lỗi 500, thiếu field, sai logic |
| `ClientError` | API đúng nhưng FE hiển thị sai, gọi sai endpoint |
| `NeedMoreInfo` | Không đủ info để phân tích |

---

### Bước 3 — Xử lý theo kết luận

#### 🔧 BackendError — Phân loại mức độ

| Loại | Dấu hiệu | Hành động |
|------|---------|---------|
| **Minor** | Sai field DTO, validator, message, filter đơn giản | ✅ Sửa ngay |
| **Major** | Thêm endpoint mới, refactor service, schema MongoDB, kiến trúc | 🚫 Gọi `bug-need-confirm` |

##### Minor — Tự sửa
1. Đọc file liên quan, sửa đúng chỗ lỗi
2. Chạy `dotnet build` (hoặc skill `build-dotnet`) → phải **0 lỗi**
3. **Nếu sửa DTO/Request/Response** → submit doc theo skill `submit-api-doc` + tạo inbox task thông báo FEW/FEA
4. Gọi `bug-reply` với:
   - `conclusion = "Fixed"`
   - `content` = phân tích (xem mẫu)
   - `filesChanged` = mảng file đã sửa

> ⚠️ Sửa `Infrastructure`/`Share`: dotnet watch tự rebuild + restart. Không cần restart thủ công.

##### Major — Không tự sửa
1. **KHÔNG sửa code**
2. Gọi `bug-need-confirm` với:
   - `analysis` = root cause chi tiết
   - `impact` = phạm vi ảnh hưởng
   - `proposal` = đề xuất hướng xử lý
3. Bug → `WaitConfirm`, kiến trúc sư review

---

#### 🖥️ ClientError

> ⚠️ **Trước tiên kiểm tra**: project (`sasuco-{project}/`) đang xử lý có thư mục **`{Name}Portal`** (Junction trỏ vào `K:\Jdx-Portal\src\modules\{Name}App`) hay không — dùng `Get-Item <path> | Select LinkType,Target` nếu nghi ngờ. Đây là điều kiện rẽ nhánh bắt buộc, quyết định có tự xử lý FE hay handoff.

##### Trường hợp A — Project CHƯA có `{Name}Portal` junction (mặc định)
```bash
bug-reply bugId=... conclusion="ClientError" content="..."
```
FEW/FEA nhận bug → retest

##### Trường hợp B — Project ĐÃ có `{Name}Portal` junction (FE đã gắn sẵn trong workspace)
Không gọi `bug-reply(ClientError)` để handoff — BE Agent tự khảo sát và xử lý luôn FE qua Portal:
1. **Nạp CLAUDE.md + skill của Jdx-Portal** cho module tương ứng (qua đường dẫn `{Name}Portal`) — chuẩn React/TS riêng, khác chuẩn BE ở file này. **Không dùng skill `tao-tai-lieu-nc` (BE)** — skill đó có template 6-section + rà soát ADR/business-rules của `sasuco-{project}`, không áp dụng cho code FE.
2. Khảo sát code FE thực tế qua `{Name}Portal` để xác định root cause (state quản lý form, binding input, luồng dữ liệu...) — có thể giao cho Explore/general-purpose agent nếu phạm vi rộng, nhưng tự tổng hợp root cause trước khi viết tài liệu.
3. **Tạo tài liệu nâng cấp theo đúng quy trình riêng của Jdx-Portal**: `K:\Jdx-Portal\.github\prompts\prompt-tao-tai-lieu-upgrade-fix.prompt.md` — "Luồng C — Từ Bug Report" (B1 → B6). File lưu tại `{Name}Portal\docs\Nang-cap\nc-{ten-tinh-nang}-{yyyy-MM-dd}.md` theo đúng cấu trúc section 0/1/2/3/8 (bug fix thường không cần section Routes/Menu/Ánh xạ Request-Response). Nếu đủ 3 điều kiện FAST PATH (không tạo file mới, <20 dòng thay đổi, không đổi kiến trúc) → nêu rõ trong tài liệu và hỏi user "ok" (áp dụng ngay) hay "review trước" (chạy B6).
4. Báo cáo tài liệu, **dừng lại chờ user phê duyệt** theo đúng nguyên tắc CLAUDE.md ("phân tích, đề xuất phương án → chờ xác nhận → mới thực thi"). KHÔNG tự sửa code khi chưa được duyệt.
5. Sau khi được duyệt → sửa code trong `{Name}Portal` theo đúng skill FE tương ứng (tra bảng skill trong `bug-check` của Jdx-Portal, vd `validate-input`, `sua-file-an-toan`...) — commit ở **repo Git riêng của FE** `jdx-portal-{project}`, không phải repo `sasuco-{project}`.
6. Build/kiểm tra FE xong (0 lỗi) → gọi thẳng:
   ```bash
   bug-reply bugId=... conclusion="Fixed" content="..." filesChanged=[...]
   ```
   Không cần gọi `bug-reply(ClientError)` trung gian, và không cần `bug-close` (tool đó dành cho FE Agent tự đóng ở luồng FE độc lập) — vì BE Agent đã tự xử lý xong trong 1 phiên, không có bước handoff cho FEW/FEA nữa.

---

#### ❓ NeedMoreInfo
```bash
bug-need-info bugId=... missingInfo="Thiếu: payload, log, steps..."
```
Bug → `NeedMoreInfo`, FEW/FEA/Reporter bổ sung qua `bug-reopen`

---

### Mẫu nội dung `content`

**Fixed (Minor đã fix):**
```
Phân loại lỗi: BACKEND — Đã fix
- Nguyên nhân: [root cause]
- Đã sửa: [mô tả thay đổi]
- Build: thành công, 0 lỗi
- Client test lại tại: [route/endpoint]
```

**ClientError (handoff — project chưa có Portal junction):**
```
Phân loại lỗi: CLIENT
- Lý do: [tại sao là lỗi client]
- Backend đúng: [giải thích]
- Hướng sửa FE: [hướng dẫn cụ thể]
- Backend không cần thay đổi.
```

**Fixed (lỗi Client nhưng đã tự sửa qua `{Name}Portal` — project có Portal junction):**
```
Phân loại lỗi: CLIENT (FE) — Đã fix qua {Name}Portal
- Nguyên nhân: [root cause phía FE]
- Tài liệu nâng cấp: [tên file nc_*.md đã được duyệt]
- Đã sửa: [mô tả thay đổi, repo jdx-portal-{project}]
- Build: thành công, 0 lỗi
- Retest tại: [route/màn hình]
```

---

## Nguyên tắc bắt buộc
- Xong 1 bug (0 lỗi compile) → commit local
- Không tự sửa lỗi client — **trừ khi** project đã có `{Name}Portal` junction gắn sẵn trong workspace (xem nhánh B ở mục ClientError): khi đó BE Agent tự khảo sát + tạo tài liệu nc_ + chờ duyệt + tự sửa FE
- Bug quá 5 vòng reply → bỏ qua, báo QaManager
- Xử lý tuần tự từng bug — reply xong mới lấy bug tiếp
- **InProgress tự động** khi gọi `bug-check` — không cần reset thủ công
