---
name: tao-hdsd-hub-doc-taisan
description: |
  Tạo và submit bài Hướng dẫn sử dụng (HDSD) cho phân hệ QUẢN LÝ TÀI SẢN (TaiSanApp, projectCode TAI_SAN) lên hub-doc, có ảnh chụp từ app thật. Dùng khi: viết HDSD tài sản, hướng dẫn sử dụng phân hệ tài sản, tài liệu người dùng cuối TaiSanApp, bổ sung ảnh cho HDSD tài sản.

  KHÁC tao-hdsd-hub-doc (dành cho Kế toán KetoanApp, project KETOAN). Bộ công cụ tách riêng để không ảnh hưởng bản Kế toán.

  Cách gọi:
    /tao-hdsd-hub-doc-taisan <id bài trong hdsd-registry-taisan.json>   (vd: /tao-hdsd-hub-doc-taisan 2)

  Args:
    <id> : bài cần viết, tra trong .github/skills/tao-hdsd-hub-doc/taisan/hdsd-registry-taisan.json
---

# Tạo bài HDSD cho phân hệ Tài sản

> **Quy trình, nguyên tắc, template, checklist, các bẫy recipe:** dùng nguyên văn skill
> [`tao-hdsd-hub-doc`](tao-hdsd-hub-doc.md) (đọc trực tiếp bằng `Read` nếu skill đó chưa tự nạp).
> File này CHỈ ghi những điểm khác cho Tài sản.

## Bộ công cụ (bản clone riêng)

Thư mục: `.github/skills/tao-hdsd-hub-doc/taisan/`

| Thành phần | Ghi chú |
|---|---|
| `hdsd-registry-taisan.json` | 22 bài, `projectCode: TAI_SAN`, `routePrefix: #/tai-san/` |
| `scripts/*.mjs` | Clone của 4 script Kế toán, đã chỉnh cho TaiSanApp. **Không sửa script Kế toán để phục vụ Tài sản** |
| `recipes/` | Recipe của Tài sản (thư mục riêng) |
| `out/` | Kết quả probe, metadata thử |

## Điểm khác so với Kế toán

| Mục | Kế toán | Tài sản |
|---|---|---|
| FE module | `KetoanApp` | `TaiSanApp` (`Sasuco-web/src/modules/TaiSanApp`) |
| Route | `#/ketoan/...` | `#/tai-san/...` — route = `tai-san/` + `path` trong `routes/routeConfig.tsx` |
| Component | `DmPageHeader`, `DmFormField` | `TsPageHeader`, `TsFormField`, `TsAddButton`, `TsDialogFooter` |
| `projectCode` | `KETOAN` | `TAI_SAN` |
| `groupCode` | 12 nhóm Kế toán | Theo `registry.convention.groupCode` (owner duyệt) |
| CDN `appType` | `ketoan` | Theo `registry.appType` (bucket `sasuco-taisan`) |
| Menu | `NavMenuKetoan.tsx` | `layout/NavMenuTaiSanApp.tsx` |
| Ranh giới dữ liệu | — | Kho/phòng ban/nhân viên/NCC/loại TSCĐ thuộc BaseIndexApi: TaiSanApi chỉ đọc. Không khẳng định hành vi tạo/sửa các danh mục này nếu chưa thấy trên màn hình |

## Lệnh

```bash
T=.github/skills/tao-hdsd-hub-doc/taisan
node $T/scripts/extract-page-meta.mjs --feature danh-muc/loai-tai-san --out <scratchpad>/meta.json
node $T/scripts/probe-routes.mjs --routes "#/tai-san/danh-muc/loai-tai-san" --out <scratchpad>/probe.json
node $T/scripts/capture.mjs --recipe $T/recipes/<file>.json --out <scratchpad>/shots-<id>
node $T/scripts/upload-cdn.mjs --dir <scratchpad>/shots-<id> --app-type <registry.appType>
```

`meta.json` có thêm `dataQaAll` (toàn bộ `data-qa` của feature) — dùng để viết recipe, khỏi grep tay.

## Lưu ý riêng

- Đa số màn hình Tài sản **trống dữ liệu** trên Development → recipe dùng `clickIfVisible` / `hoverIfVisible`; ảnh danh sách trống phải nói rõ là danh sách trống.
- Một số `pageId` có hai thư mục feature (cũ/mới): `dieu-chuyen`, `thanh-ly`, `viec-can-lam`. Kiểm `routeConfig.tsx` import từ đâu trước khi extract.
- Tài liệu nc_ Draft (Linh kiện, Kiểm đếm) có thể chưa khớp FE — chỉ viết cái thấy trên màn hình.
- Quy tắc ghi dữ liệu (mục 1b của skill Kế toán) áp dụng nguyên: chỉ TẠO MỚI, tiền tố `HDSD-`, `allowWrite` + `writeNote`, cấm Lưu ở màn hình cấu hình/phân quyền.
- Bài đầu tiên của TAI_SAN: submit **Draft**, `docType: 1`.
