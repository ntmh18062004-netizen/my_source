# Prompt mẫu cho các agent

Thay `{{...}}` trước khi gọi. Prompt viết tiếng Việt; agent trả lời tiếng Việt.

---

## §1. Khảo sát tính năng (agent `Explore`, very thorough, chạy chờ kết quả)

```
Very thorough survey of the "{{TEN_PHAN_HE}}" product across two repos:
- BE: {{BE}} (API project, Docs folders, business-rules, nc_*.md, URD/đặc tả)
- FE: {{FE}} (pages, routes, menus). NOTE: the FE folder may be its own nested git repo ignored by the parent; run git commands inside it.

Goal: feature inventory for writing SALES documentation. Report concisely:
1. Functional groups/screens (menus, routes) with 1-line purpose; mark implemented / partial / only designed.
2. Business document types and lifecycle statuses.
3. Integrations (accounting, HR/master data, SSO, hub, file storage, multi-tenant).
4. Reusable documentation (URD, BA, business rules, API docs, screenshots) with paths.
5. Tech/deployment facts useful for sales (SaaS, platforms, packaging/pricing hints).
6. Gaps vs typical competitors.
Keep under ~900 words with file paths.
```

## §2. Ma trận trạng thái có bằng chứng (agent `Explore`, very thorough, chạy nền)

```
Build a detailed, evidence-based feature status matrix for {{TEN_PHAN_HE}} as an internal source of truth for the sales team.
Repos: BE {{BE}} (controllers, services, background jobs, enums, PROGRESS docs); FE {{FE}} (nav menu, route config, pages, services, *Mock*/mock data, placeholder pages, "đang phát triển" toasts). Record the git HEAD you read for each repo.

For EVERY menu item (walk the FE nav menu in order) and every BE-only capability (jobs, notifications, integrations, import/export, print, audit log, data permissions, tenant toggles), output one row:
| Nhóm | Tính năng | FE route + page | BE controller + endpoints | Real API or mock (cite file:line) | Status: CODE_DONE / PARTIAL / BE_ONLY / FE_MOCK / DESIGN_ONLY | Notes for sales |

Specifically verify: every report template (data source, print/export), dashboard cards, core calculations (e.g. depreciation) actually implemented vs enum-only, integrations actually wired, approval flows that propagate back to source documents, permission enforcement in BE, notification delivery configuration, import paths (client vs server).
IMPORTANT: before concluding something is missing/mock, search all feature folders and all branches.
Return the matrix (up to ~2500 words) + top risks (things docs/URD claim but code lacks), with file paths.
```

## §3. Agent viết tài liệu (agent `general-purpose`, 6 agent chạy nền song song)

Phần chung (đặt đầu mọi prompt):
```
Bạn viết một phần bộ tài liệu bán hàng cho phân hệ {{TEN_PHAN_HE}} của Sasuco. ĐỌC KỸ và tuân thủ hướng dẫn chung: {{DUONG_DAN_HUONG_DAN_DA_DIEN}} (đọc cả các file nguồn bắt buộc trong đó).
```

Phần riêng từng agent (đã dùng ở bộ Tài sản; điều chỉnh tên phân hệ, điểm nhấn):

**Agent 1 (A2, A3) → `A-noi-bo/`**
- `A2-dinh-vi-thong-diep[.ky-thuat].md`: chân dung khách mục tiêu (các phân khúc ưu tiên theo PRD), persona theo vai trò (nỗi đau, mục tiêu, phản đối), tuyên bố giá trị 1 câu + 3 thông điệp chính (một thông điệp là {{DIEM_NHAN}}), thông điệp theo vai trò, elevator pitch 30 giây và 2 phút, từ nên dùng/tránh. Bản kỹ thuật: đối chiếu từng thông điệp với thực trạng, rủi ro "hứa quá".
- `A3-doi-thu-battlecard[.ky-thuat].md`: nghiên cứu web (WebSearch/WebFetch) đối thủ tại Việt Nam {{DOI_THU}} và Excel; dữ liệu crawl có sẵn {{DU_LIEU_CRAWL}}. Bảng so sánh (chỉ điều kiểm chứng được), battlecard từng đối thủ (khi nào thắng/thua, câu hỏi gài, cách trả lời, bẫy). Bản kỹ thuật: URL nguồn từng thông tin, "cần kiểm chứng", cột thực trạng, danh sách khoảng trống cạnh tranh ưu tiên.

**Agent 2 (B1, B2) → `B-khach-hang/`**
- `B1-brochure`: 1–2 trang: tiêu đề, vấn đề, giải pháp, 6 tính năng nổi bật ({{DIEM_NHAN}} trong 2 điểm đầu), lợi ích theo vai trò, vì sao chọn, triển khai rút gọn, CTA với [Hotline] [Email] [Website]; gợi ý bố cục. Kỹ thuật: đối chiếu từng khẳng định, ảnh chụp được ngay/chưa.
- `B2-slide-gioi-thieu`: 12–15 slide markdown (tiêu đề, ≤ 6 dòng, gợi ý hình, lời thoại); slide riêng cho {{DIEM_NHAN}}, slide lộ trình, slide bước tiếp theo. Kỹ thuật: ảnh lấy được từng slide, slide nói về tính năng chưa sẵn sàng, thứ tự hoàn thiện.

**Agent 3 (B3, B4) → `B-khach-hang/`**
- `B3-tai-lieu-giai-phap`: 15–20 trang cho người đánh giá phía khách, viết lại từ BA + URD: tổng quan, vòng đời/trạng thái, từng quy trình (sơ đồ mermaid, ai làm gì, biên bản sinh ra), mục riêng cho {{DIEM_NHAN}}, phê duyệt & nhắc việc, báo cáo, phân quyền, cấu hình theo quy mô, tích hợp, triển khai; phạm vi 1.x ở phụ lục. Kỹ thuật: nhãn từng bước, chênh lệch BA/URD với code.
- `B4-kich-ban-theo-nganh`: 4 kịch bản ({{NGANH}}), mỗi kịch bản: bối cảnh, nỗi đau, cấu hình đề xuất, một ngày làm việc, báo cáo quan trọng, giá trị (không bịa số). Kỹ thuật: bước demo được, phụ thuộc.

**Agent 4 (B5, B6) → `B-khach-hang/`**
- `B5-bang-gia-goi-dich-vu`: KHÔNG bịa giá. Khung đề xuất cho BOD: các mô hình giá, cấu trúc gói theo A1 v1.0, cách đóng gói {{DIEM_NHAN}}, dịch vụ triển khai, dùng thử, ưu đãi đối tác sớm, bán kèm gói; bảng giá ô trống "BOD quyết định". Kỹ thuật: hệ thống đã có cơ chế giới hạn/feature toggle theo gói chưa (kiểm code), chi phí vận hành (dựa tài liệu hạ tầng), giá đối thủ có nguồn.
- `B6-bao-mat-ha-tang-faq`: SaaS đa đơn vị, tách dữ liệu, SSO, phân quyền, nhật ký, mã hóa đường truyền, sao lưu, nơi đặt máy chủ, quyền riêng tư (nếu có agent/thu thập dữ liệu thiết bị), 25–30 câu FAQ. Sale/BOD không cam kết con số chưa xác minh. Kỹ thuật: từng khẳng định đúng/chưa đúng/chưa xác minh (kiểm `doc-deploy-sasuco` và code), việc cần làm, câu hỏi cho đội hạ tầng.

**Agent 5 (C1, C2, C3) → `C-cong-cu-sale/`**
- `C1-kich-ban-demo`: demo 15 và 45 phút theo vai trò người xem; từng bước: thao tác (tên menu thật), điều cần nói, điểm wow, câu hỏi; đặc tả tenant demo + dữ liệu mẫu; checklist trước demo; quy trình reset. Kỹ thuật: nhãn từng bước, bước phải tránh/đi vòng, cách seed dữ liệu, việc dev cần làm.
- `C2-sales-playbook`: quy trình bán, chấm điểm khách (BANT/MEDDIC rút gọn), câu hỏi khai thác theo vai trò, 10–13 lời từ chối, mẫu email/tin nhắn, kịch bản gọi, bàn giao triển khai. Kỹ thuật: câu trả lời phụ thuộc tính năng chưa sẵn sàng, rủi ro hứa sai.
- `C3-khao-sat-va-de-xuat`: phiếu khảo sát nhu cầu + mẫu đề xuất/báo giá (giá theo B5). Kỹ thuật: ánh xạ câu hỏi → cấu hình hệ thống, yêu cầu vượt phạm vi 1.0.

**Agent 6 (C4, D1, D2) → `C-cong-cu-sale/`, `D-trien-khai/`**
- `C4-thu-vien-anh-video`: danh sách ảnh (tên chuẩn, màn hình, dữ liệu, dùng cho tài liệu nào) + 6–8 video 1–2 phút (kịch bản, phân cảnh, dữ liệu); quy chuẩn hình ảnh. Kỹ thuật: quay được ngay/chờ tính năng, thứ tự quay.
- `D1-lo-trinh-trien-khai`: 2–6 tuần theo 3 quy mô, giai đoạn, RACI, checklist go-live, biên bản nghiệm thu, file Excel mẫu, tiêu chí thành công. Kỹ thuật: bước cấu hình thực tế trên hệ thống hiện tại, công cụ còn thiếu.
- `D2-bo-dao-tao-sale`: 3–4 buổi, nghiệp vụ cơ bản, "sản phẩm trong 1 trang", 20 câu trắc nghiệm có đáp án (có câu phân biệt 1.0/1.x/2.0 và về {{DIEM_NHAN}}), tiêu chí chứng nhận demo. Kỹ thuật: cảnh báo thực trạng trước khi demo, quy trình cập nhật đào tạo.

Phần kết (đặt cuối mọi prompt): `Trả về theo mục 5 của hướng dẫn.`

## §4. Agent đẩy hub-doc (agent `general-purpose`, mỗi agent 1–2 bài, chạy nền song song)

> Bài > ~20 KB: bỏ đoạn "chunks = …" trong bước 2 và thay bằng "**KHÔNG truyền tham số `chunks`**; escape đúng JSON cho dấu ngoặc kép, `\` và xuống dòng".

```
Đẩy tài liệu lên hub-doc qua MCP tool `mcp__hub-mcp__doc-article-submit` (nạp schema bằng ToolSearch "select:mcp__hub-mcp__doc-article-submit" nếu chưa có).

Registry: `{{THU_MUC_DAU_RA}}\hub-doc-registry.json` (projectCode `{{PROJECT_CODE}}`). Đường dẫn `file` trong registry là tương đối với thư mục `{{THU_MUC_DAU_RA}}`.

Phần của bạn: các mục có docCode từ **{{TU}} đến {{DEN}}**.

Với mỗi mục:
1. Đọc nguyên văn toàn bộ file (Read tool, đọc hết nếu dài).
2. Gọi `doc-article-submit` với: projectCode, docCode, slug, title, summary, groupCode, docType=1, status="Draft" lấy từ registry; contentMarkdown = nguyên văn toàn bộ nội dung file, không cắt bớt, không sửa; chunks = tách theo heading `## ` (headingPath = "<title> > <heading ##>", content = đoạn tới trước heading ## kế tiếp; đoạn trước heading ## đầu tiên có headingPath = "<title>"), không cần embeddingVector.
3. Lỗi thì thử lại một lần; vẫn lỗi thì ghi lại thông báo.

KHÔNG sửa bất kỳ file nào. Trả về bảng: docCode | file | kết quả (OK + articleId, hoặc lỗi).
```
