---
name: startup-environment-detection
description: "Pattern 3 nhánh tường minh trong Program.cs để phân biệt môi trường chạy: Windows (appsettings.DevLocal.json) / Docker (/run/secrets) / Unknown — tránh lộ credentials khi build Docker image và tránh nhập nhằng cấu hình. Dùng khi: cấu hình khởi động, chỉnh Program.cs startup, phân biệt môi trường dev/docker/prod, phát hiện Windows vs Linux lúc chạy, AddJsonFile DevLocal, RuntimeInformation."
---

# Phát hiện Môi trường Chạy khi Khởi động (Startup Environment Detection)

## 🛡️ QUY TẮC AN TOÀN SỐ 1 — TUYỆT ĐỐI KHÔNG LỘ MẬT KHẨU

> **`appsettings.json` và `appsettings.Development.json` SẼ ĐƯỢC COPY VÀO DOCKER IMAGE KHI BUILD.**
>
> Mọi credentials (connection string, password, API key, secret key) trong 2 file này **sẽ bị lộ vĩnh viễn** trong Docker image layer — kể cả sau này có xóa khỏi source code, image layer cũ vẫn tồn tại trên Docker Hub.
>
> **TUYỆT ĐỐI CẤM** để bất kỳ credential nào trong:
> - `appsettings.json`
> - `appsettings.Development.json`
> - `appsettings.Production.json`
>
> **Nguồn credentials DUY NHẤT hợp lệ:**
> - **Windows local**: `appsettings.DevLocal.json` (đã có trong `.gitignore`, KHÔNG copy vào Docker image)
> - **Docker**: `/run/secrets/*` (Docker Swarm secret, inject lúc runtime, không có trong image)

### 🔍 Cách kiểm tra trước khi build Docker

```powershell
# Tìm credentials trong tất cả file appsettings (TRỪ DevLocal.json)
Select-String -Path "appsettings.json","appsettings.Development.json","appsettings.Production.json" -Pattern "Password|ConnectionString|SecretKey|ApiKey|AccessKey" -SimpleMatch
```

> ⚠️ **Nếu lệnh trên có output → CHƯA AN TOÀN → phải xóa credentials khỏi các file đó trước khi build Docker!**

---

## Mục đích

Tránh nhập nhằng cấu hình khi chạy trên các môi trường khác nhau (Windows dev machine, Docker Development, Docker Production). Skill này định nghĩa pattern chuẩn để phân biệt 3 môi trường ngay trong `Program.cs`.

## Vấn đề

Khi dùng chung `ASPNETCORE_ENVIRONMENT` (Development / Production) cho cả Docker và máy local, dẫn đến:
- File `appsettings.Development.json` bị dùng chung giữa Docker Dev và Windows local
- **🚨 Credentials (MongoDB, JWT, S3) để trong `appsettings.json` hoặc `appsettings.Development.json` → BỊ LỘ KHI BUILD DOCKER IMAGE**
- `/run/secrets/` không tồn tại trên Windows → fallback ambiguous
- Không biết code đang chạy ở đâu để debug

## Giải pháp: 3 nhánh tường minh

```csharp
using System.Runtime.InteropServices;

var builder = WebApplication.CreateBuilder(args);

// ═══ Phát hiện môi trường ═══
bool isWindows = RuntimeInformation.IsOSPlatform(OSPlatform.Windows);
bool isDocker  = !isWindows && Directory.Exists("/run/secrets");
```

### Nhánh 1: Windows (Dev Machine)

```csharp
if (isWindows)
{
    // Luôn đọc appsettings.DevLocal.json (file local, KHÔNG commit Git)
    builder.Configuration.AddJsonFile("appsettings.DevLocal.json", optional: false, reloadOnChange: true);
}
```

- **File cấu hình**: `appsettings.DevLocal.json` — chứa TOÀN BỘ credentials (MongoDB connection string, S3 keys, JWT secret)
- **Phải có trong `.gitignore`**: TUYỆT ĐỐI không commit file này
- **Không đọc `/run/secrets/`**: vì thư mục này không tồn tại trên Windows
- **Không quan tâm `ASPNETCORE_ENVIRONMENT`**: dù profile là `http` (Development) hay `DevLocal`, file `DevLocal.json` luôn được load

### Nhánh 2: Docker (Development hoặc Production)

```csharp
else if (isDocker)
{
    // Đọc tất cả secrets từ /run/secrets/ (Docker Swarm mount)
    builder.Configuration.AddKeyPerFile(directoryPath: "/run/secrets", optional: true);

    // Override từng secret vào Configuration
    if (File.Exists("/run/secrets/kiemthuapi_mongodb_connectionstr"))
        builder.Configuration["MongoDbSettings:ConnectionString"] = ...;
    
    if (File.Exists("/run/secrets/jwt_secret_key"))
        builder.Configuration["JwtSettings:SecretKey"] = ...;
    // ... các secrets khác
}
```

- **File cấu hình**: `appsettings.{Environment}.json` — CHỈ chứa cấu trúc, KHÔNG chứa credentials
- **Credentials**: đến từ Docker Swarm secrets (`/run/secrets/`)
- **Phân biệt Dev/Prod**: qua tên secret (vd: `mongodb_development_connnectionstr` vs `mongodb_production_connnectionstr`)

### Nhánh 3: Unknown (fallback)

```csharp
else
{
    Console.WriteLine("[ENV] ⚠️ UNKNOWN — not Windows, no /run/secrets");
    Console.WriteLine("[ENV] ⚠️ Will fallback to appsettings.{Environment}.json");
}
```

- Cảnh báo rõ ràng, fallback về `appsettings.{Environment}.json`

## Quy tắc phân bổ credentials

| Môi trường | File chứa credentials | Nguồn |
|-----------|----------------------|-------|
| **Windows (Dev)** | `appsettings.DevLocal.json` | File local, trong `.gitignore` |
| **Docker Dev** | `/run/secrets/mongodb_development_connnectionstr` | Portainer → Docker Swarm secret |
| **Docker Prod** | `/run/secrets/mongodb_production_connnectionstr` | Portainer → Docker Swarm secret |

## Quy tắc appsettings.json

| File | Nội dung |
|------|---------|
| `appsettings.json` | Cấu trúc chung, **KHÔNG credentials** |
| `appsettings.Development.json` | Override cho Dev, **KHÔNG credentials** |
| `appsettings.Production.json` | Override cho Prod, **KHÔNG credentials** |
| `appsettings.DevLocal.json` | **TOÀN BỘ credentials** cho local dev, trong `.gitignore` |

## Checklist khi tạo project mới

- [ ] Thêm `using System.Runtime.InteropServices;` vào `Program.cs`
- [ ] Thêm 3-nhánh `if (isWindows) / else if (isDocker) / else` vào `Program.cs`
- [ ] Tạo `appsettings.DevLocal.json` với đầy đủ credentials
- [ ] Thêm `appsettings.DevLocal.json` vào `.gitignore`
- [ ] **🛡️ Xóa TOÀN BỘ credentials khỏi `appsettings.json` và `appsettings.Development.json`**
- [ ] **🛡️ Kiểm tra bằng `Select-String` trước khi build Docker (xem lệnh ở trên)**
- [ ] **🔧 Thêm `&directConnection=true` vào ConnectionString trong `DevLocal.json`** (xem section "Lỗi Replica Set Discovery Timeout" bên dưới)
- [ ] Đảm bảo `launchSettings.json` có profile `DevLocal` với `ASPNETCORE_ENVIRONMENT=DevLocal`
- [ ] Docker compose: mount đúng secrets tương ứng với môi trường

## � Lỗi Replica Set Discovery Timeout khi Debug Local

### Triệu chứng

Khi debug local (`dotnet watch`), log báo lỗi timeout 30s kèm hostname Docker nội bộ:

```
System.TimeoutException: A timeout occurred after 30008ms selecting a server.
Client view of cluster state is { State : "Disconnected",
  Servers : [{ EndPoint: "Unspecified/mongodb-test:27017", ... }] }
---
MongoDB.Driver.MongoConnectionException: No such host is known.
```

### Nguyên nhân

- Connection string trỏ đúng VPN IP (vd: `100.64.0.13:27018`) → driver kết nối OK
- Nhưng MongoDB server là **Replica Set** có member với hostname Docker nội bộ (vd: `mongodb-test:27017`)
- Driver phát hiện replica set → cố gắng kết nối tới **TẤT CẢ** member
- `mongodb-test` là hostname Docker nội bộ, **không resolve được DNS từ máy Windows**
- Driver timeout 30s chờ kết nối tới member không tồn tại

### Giải pháp

**Thêm `&directConnection=true` vào ConnectionString** trong `appsettings.DevLocal.json`:

```json
{
  "MongoDbSettings": {
    "ConnectionString": "mongodb://user:pass@100.64.0.13:27018/Sasuco-DB?authSource=Sasuco-DB&directConnection=true"
  }
}
```

> `directConnection=true` buộc driver chỉ kết nối tới đúng host được chỉ định, **không khám phá replica set**. Điều này an toàn cho debug local vì developer chỉ cần kết nối tới 1 node VPN.

### ❗ Lưu ý

- **CHỈ dùng `directConnection=true` cho `DevLocal.json`** (debug local qua VPN)
- **KHÔNG thêm vào Docker secret** — trong Docker Swarm, các container có thể resolve hostname nội bộ, cần replica set để high availability
- Nếu MongoDB KHÔNG phải replica set (standalone) thì không cần `directConnection=true`

---

## �🛡️ Tại sao xóa khỏi source code vẫn chưa đủ? (Docker Image Layer)

Docker image được build từ nhiều layer, mỗi lệnh `COPY` tạo một layer. Nếu từng có credentials trong `appsettings.json`:

```
# Dockerfile
COPY . /app/    ← Layer này CHỨA appsettings.json với password cũ
```

Sau đó dù bạn xóa password khỏi source và build lại VẪN DÙNG `COPY . /app/`:

```
# Dockerfile (lần build sau)
COPY . /app/    ← Layer MỚI — nhưng layer CŨ có password vẫn nằm trên Docker Hub!
```

**Mọi layer của mọi phiên bản image đã push lên Docker Hub đều bị lộ vĩnh viễn.**

→ **Giải pháp duy nhất**: KHÔNG BAO GIỜ để credentials trong file được `COPY` vào image. Dùng `/run/secrets/` inject lúc runtime.

## Ví dụ appsettings.DevLocal.json

```json
{
  "MongoDbSettings": {
    "Host": "100.64.0.13",
    "Port": 27018,
    "DatabaseName": "Sasuco-MyProject",
    "AuthDatabase": "Sasuco-MyProject",
    "Username": "...",
    "Password": "...",
    "ConnectionString": "mongodb://...@100.64.0.13:27018/...?authSource=...&directConnection=true"
  },
  "JwtSettings": {
    "SecretKey": "..."
  },
  "S3Settings": {
    "AccessKey": "...",
    "SecretKey": "..."
  }
}
```

## 🚨 Anti-patterns — TUYỆT ĐỐI TRÁNH

| ❌ NGUY HIỂM — Không làm | ✅ AN TOÀN — Làm thay |
|--------------------------|----------------------|
| Để `ConnectionString` / `Password` / `SecretKey` trong `appsettings.json` | Để trong `appsettings.DevLocal.json` (có `.gitignore`) hoặc Docker secret |
| Để credentials trong `appsettings.Development.json` rồi build Docker | **Đây là lỗi BẢO MẬT NGHIÊM TRỌNG** — credentials sẽ có trong Docker image vĩnh viễn |
| Gọi `AddKeyPerFile("/run/secrets")` unconditionally | Chỉ gọi trong nhánh `isDocker` |
| Dùng `ASPNETCORE_ENVIRONMENT` để phân biệt Windows/Docker | Dùng `RuntimeInformation.IsOSPlatform()` |
| Copy credentials giữa `appsettings.Development.json` và `DevLocal.json` | `Development.json` không có credentials — đây là file dùng chung cho Docker |
| Để `appsettings.DevLocal.json` ngoài `.gitignore` rồi commit + push | **Lộ credentials lên Git history vĩnh viễn** — phải rewrite history để xóa |

## 🛡️ Quy trình kiểm tra an toàn trước mỗi lần build Docker

```powershell
# BƯỚC 1: Kiểm tra không có credentials trong file sẽ COPY vào Docker
Select-String -Path "appsettings.json","appsettings.Development.json","appsettings.Production.json" `
    -Pattern "Password|ConnectionString|SecretKey|ApiKey|AccessKey" -SimpleMatch

# BƯỚC 2: Đảm bảo DevLocal.json đã được .gitignore
Get-Content .gitignore | Select-String "DevLocal"

# BƯỚC 3: Đảm bảo DevLocal.json KHÔNG bị git track
git ls-files --error-unmatch appsettings.DevLocal.json 2>&1
# Output mong muốn: "error: pathspec 'appsettings.DevLocal.json' did not match any file(s) known to git"
```

> ⚠️ **Nếu bất kỳ bước nào fail → DỪNG BUILD DOCKER NGAY → sửa trước khi build.**
