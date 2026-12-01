# Rule 05 - Tạo stack Docker Swarm + khai báo route nginx (doc-deploy-sasuco)

**Luôn làm** cho mọi portal vừa tách (không chờ user yêu cầu), sau khi dựng khung + chuẩn hóa route xong và trước GATE 2. **Không cần BuildDocker/image thật** (rule 03 độc lập): stack chỉ là tài liệu + script, chưa tác động server. Mẫu đã áp dụng: `stack-invoice-portal`, `stack-KiemThuPortal`, `stack-ktdv-portal`.

## 1. Vị trí và tên

`doc-deploy-sasuco/He-thong-Development/Dockerswarm/stack-<x>-portal/` (môi trường Development; Production làm riêng theo skill `trien-khai-stack-production`, không đặt script Production ở đây).
```
stack-<x>-portal/
├── compose-<x>-portal.yml
└── Khai-bao-route-proxy/
    ├── giai-phap-khai-bao-route-<x>-portal.md
    └── khai-bao-route-<x>-portal.ps1
```

## 2. Tra thông tin trước khi sinh (không đoán)

| Cần | Lấy ở |
|-----|-------|
| Port web `P` của portal (publish Dev = `10000 + P`) | `Quy-hoach-he-thong/02-quy-hoach-port.md` mục 5 (dòng `<x>-web`). Chưa có → dừng, hỏi user |
| Network, node `placement`, hostname | compose của backend cùng dịch vụ (`stack-<X>Api/compose-*.yml`) + `stack-invoice-portal` |
| Biến runtime `window.ENV` | khóa portal thực đọc trong `shared/services/api/ApiConfig.ts` + `public/config.js` của portal |
| Mẫu | `stack-invoice-portal` (hoặc stack portal mới nhất cùng cách làm) |

## 3. Sinh file (sao chép mẫu rồi thay có kiểm soát)

- Thay `invoice`→`<x>`, `Invoice`→`<X>`, `INVOICE`→`<X hoa>` (marker `JDX-<X>-PORTAL`, `JDX-<X>-LEGACY-HASH`), port `18101`/`8101` → `1<P>`/`P`, tên hiển thị ("Hóa đơn" → tên nghiệp vụ của portal).
- **GIỮ NGUYÊN** (không thay): `docker_invoiceweb` (upstream image gộp cho mọi path khác), `invoiceweb`, và tên network của backend (thường `shared_net_invoice`). Bẫy: thay mù `invoice` làm hỏng ba chỗ này → grep `invoice` sau khi sinh, chỉ được còn đúng các chỗ trên.
- `compose`: `image: havn1184/<x>-portal:latest-dev` (**giả định** — ghi rõ trong comment khi chưa có image/Dockerfile), `environment` chỉ gồm khóa portal đọc (SSO, API của chính nó, `PORTAL_ROOT_URL`, `ENVIRONMENT`), healthcheck `wget http://localhost/<x>/`.
- Link cũ `#/<x>` (HashRouter): marker legacy trong `.ps1` theo tiền tố URL cũ của module (kiemthu có thêm `#/kiem-thu`). Mặc định tắt (`-LegacyHashRedirect`).
- Tài liệu `.md`: sửa câu "đề xuất ngày / tách đầu tiên" của mẫu cho đúng thực tế; ghi mục "Chưa kiểm chứng" (nginx dev-app chưa khảo sát, image chưa build).
- Giữ nguyên encoding mẫu (BOM nếu có); ghi file bằng Python/Write, không `Set-Content` mặc định.

## 4. Kiểm tra (chỉ đọc, không chạy lên server)

```powershell
$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path 'khai-bao-route-<x>-portal.ps1'),[ref]$null,[ref]$e);$e   # rỗng = parse OK
```
`grep -n -i invoice stack-<x>-portal -r` chỉ còn `docker_invoiceweb` / `invoiceweb` / `shared_net_invoice`; port đúng quy hoạch ở mọi chỗ.

## 5. Báo cáo

Nêu: file đã tạo; phần giả định (tên image, biến env); **chưa chạy gì lên server**; chưa commit (repo `doc-deploy-sasuco` — chỉ commit/push khi user yêu cầu). Việc kế tiếp (khi user cần): rule 03 để có image, rồi `Plan`/`Apply` script route theo quy trình tác động (backup + user duyệt).
