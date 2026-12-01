---
name: nhap-tu-excel
description: Gắn tính năng "Nhập từ Excel" (component dùng chung ExcelImportWizard) vào 1 form/tab bất kỳ trong KetoanApp. Đọc trước khi thêm nút "Nhập từ Excel" cho 1 danh mục/nghiệp vụ mới.
---

# Áp dụng "Nhập từ Excel" cho 1 form

## Tổng quan

- Component dùng chung nằm ở `src/modules/KetoanApp/components/excel-import/`, export qua barrel `@/modules/KetoanApp/components`.
- Luồng **3 bước**, dialog **full màn**: Chọn tệp → Kiểm tra dữ liệu → Kết quả.
- Không upload nguyên file lên server. Client tự đọc file bằng `xlsx`, tự ghép cột theo tên tiêu đề, validate, kiểm tra tồn tại trong hệ thống, rồi **POST tuần tự từng dòng hợp lệ** lên API tạo mới sẵn có của form (không cần endpoint import riêng ở BE).
- Tiêu đề cột trên file Excel **phải khớp** `field.label` (hoặc nằm trong `field.aliases`) — không có bước ghép cột thủ công, nên field.label chính là hợp đồng với người dùng.
- Tham khảo cách làm đầy đủ tại `src/modules/KetoanApp/features/nghiep-vu/so-du-dau-ky/components/comSoDuDauKy.page.SoDuTaiKhoan.tsx` (tab Tài khoản — đã áp dụng xong).

## Thông tin cần user cung cấp trước khi code

Nếu thiếu bất kỳ dòng nào dưới đây, **phải hỏi lại user**, không tự đoán — đặc biệt là "API/dữ liệu check tồn tại" và "giá trị mặc định khi tạo", vì đoán sai sẽ tạo nhầm dữ liệu thật lên hệ thống.

| Thông tin | Mô tả | Ví dụ (tab Tài khoản) |
|---|---|---|
| File component đích | Component bảng/tab có toolbar cần thêm nút | `comSoDuDauKy.page.SoDuTaiKhoan.tsx` |
| Danh sách field | Mỗi field: `key`, `label` (= tiêu đề cột bắt buộc trên Excel), `required?`, `type` (`'text'`\|`'number'`) | `accountNumber`* , `debitAmount`, `creditAmount` |
| `uniqueKeyField` | Field dùng để phát hiện trùng lặp (trong file + với dữ liệu đã có) | `accountNumber` |
| `existingKeys` | Cách lấy tập giá trị đã tồn tại trên trang hiện tại | `typedItems.map(i => i.accountNumber)` — **lưu ý**: nếu danh sách trang đang phân trang thì chỉ check được trong phạm vi đã tải, xem mục Giới hạn |
| API/dữ liệu check "tồn tại trong hệ thống" | Dùng để xác nhận mã tham chiếu (số tài khoản/mã KH/mã NV/mã hàng...) có thật trong danh mục gốc, và lấy ID thật để tạo mới | `TKApiService.getTree()` (đã tải sẵn cho trang, không cần gọi thêm API) |
| API tạo mới | API create sẵn có của form, và field nào là bắt buộc trong payload | `SoDuDauKyApiService.createAccount()` |
| Giá trị mặc định khi tạo | Field bắt buộc trong payload create nhưng không có cột tương ứng trên Excel | `refDate: new Date().toISOString()`, `exchangeRate: 1`, `debitAmountOC/creditAmountOC: 0`, `displayOnBook: 1` |

## Quy tắc bắt buộc

1. **Không sửa file nào trong `excel-import/`** — mọi hành vi riêng của form phải tiêm qua props, không thêm nhánh `if (refType === ...)` vào component dùng chung.
2. `fields[].label` phải là chuỗi hiển thị cho user và đồng thời là tiêu đề cột kỳ vọng trên Excel — không đặt khác nhau.
3. `checkExistence` là optional nhưng **nên có** nếu field tham chiếu tới 1 danh mục khác (tài khoản, khách hàng, nhân viên, hàng hóa...). Ưu tiên tái dùng dữ liệu đã tải sẵn trên trang (map/Set, chạy client, nhanh) trước khi nghĩ tới gọi API riêng cho từng dòng.
4. `onCreateRow` **không được throw** cho lỗi nghiệp vụ (server trả `success:false`) — phải trả `{ success:false, message }` để wizard tiếp tục các dòng còn lại; chỉ để lỗi mạng thật sự propagate (hook `useExcelImportWizard` tự bắt).
5. Dialog luôn full màn — đã cấu hình sẵn trong `ExcelImportWizard.tsx`, không cần chỉnh gì thêm ở nơi gọi.
6. Nút "Nhập từ Excel" đặt **bên trái** nút hành động chính hiện có (vd "Thêm mới"/"Nhập số dư") trong `extraActions` của `DmSearchToolbar`, dùng `variant='outline'` + icon `Upload` (lucide-react), `data-qa='btn_nhap_excel'`.

## Các bước implement

1. Import:
   ```ts
   import {
     ExcelImportWizard, exportRowsToExcel,
     type ExcelImportFieldConfig, type ExistenceCheckResult, type ParsedImportRow,
   } from '@/modules/KetoanApp/components'
   ```
2. Khai báo field config ở module scope (label khớp tiêu đề cột):
   ```ts
   const EXCEL_IMPORT_FIELDS: ExcelImportFieldConfig[] = [
     { key: 'xxxCode', label: 'Mã xxx', required: true, aliases: ['...'] },
     { key: 'debitAmount', label: 'Dư Nợ', type: 'number' },
     { key: 'creditAmount', label: 'Dư Có', type: 'number' },
   ]
   ```
3. `const [excelImportOpen, setExcelImportOpen] = useState(false)`
4. Viết `checkXxxExistence(row: ParsedImportRow): Promise<ExistenceCheckResult>` — tra `row.values.xxxCode` trong dữ liệu/API danh mục gốc:
   - Không tìm thấy → `{ exists: false }`
   - Tìm thấy nhưng không dùng được (vd tài khoản cha/tổng hợp) → `{ exists: true, message: '...' }`
   - Hợp lệ → `{ exists: true, refId: <id thật> }`
5. Viết `handleDownloadExcelTemplate()` — sinh file mẫu **client-side**, không gọi BE:
   ```ts
   const handleDownloadExcelTemplate = useCallback(() => {
     exportRowsToExcel(EXCEL_IMPORT_FIELDS.map(f => f.label), [], 'mau-xxx.xlsx')
   }, [])
   ```
6. Viết `handleCreateExcelRow(row: ParsedImportRow)` — build payload từ `row.values`/`row.refId` + giá trị mặc định đã chốt với user, gọi API create, map response:
   ```ts
   const handleCreateExcelRow = useCallback(async (row: ParsedImportRow) => {
     const res = await XxxApiService.createXxx({ /* payload */ })
     if (res.success) return { success: true }
     return { success: false, message: (res.message as string) || 'Không thể tạo mới' }
   }, [])
   ```
7. Thêm nút + render:
   ```tsx
   <Button variant='outline' size='sm' className='h-8 text-sm px-3 border-[#CBD5E1]'
     data-qa='btn_nhap_excel' onClick={() => setExcelImportOpen(true)}>
     <Upload className='h-4 w-4 mr-1' />Nhập từ Excel
   </Button>

   <ExcelImportWizard
     open={excelImportOpen}
     onOpenChange={setExcelImportOpen}
     title='Nhập khẩu ... từ Excel'
     fields={EXCEL_IMPORT_FIELDS}
     uniqueKeyField='xxxCode'
     existingKeys={existingXxxCodes}
     checkExistence={checkXxxExistence}
     templateLinks={[{ label: 'Tải tệp mẫu', description: 'Tiêu đề cột: ...', onDownload: handleDownloadExcelTemplate }]}
     onCreateRow={handleCreateExcelRow}
     onSuccess={onRefetch}
   />
   ```

## Checklist

- [ ] `fields[].label` khớp đúng tiêu đề cột trong file mẫu sinh ra
- [ ] `checkExistence` dùng dữ liệu/API thật (đã xác nhận với user), không hardcode/giả định
- [ ] `onCreateRow` map đúng payload API create đã có, không throw cho lỗi nghiệp vụ
- [ ] Đã hỏi user và chốt giá trị mặc định cho các field bắt buộc không có trên Excel
- [ ] Nút "Nhập từ Excel" nằm bên trái nút hành động chính, đúng `data-qa`
- [ ] `npx tsc --noEmit -p tsconfig.app.json` không phát sinh lỗi mới ở file vừa sửa

## Giới hạn đã biết của component dùng chung

- `ParsedImportRow.refId` chỉ có **1 slot string** — đủ cho form có đúng 1 mã tham chiếu chính (số tài khoản/mã KH/mã NV/mã hàng...). Form cần resolve nhiều ID tham chiếu cùng lúc phải mở rộng `ExcelImport.types.ts`.
- Nếu `existingKeys` chỉ lấy từ danh sách đang hiển thị trên trang (có phân trang, vd `pageSize: 20`) thì việc check "đã tồn tại" chỉ đúng trong phạm vi đã tải, không phải toàn bộ dữ liệu trên server — nêu rõ giới hạn này với user, hoặc load đủ dữ liệu nếu cần chính xác tuyệt đối.
