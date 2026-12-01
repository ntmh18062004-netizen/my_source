import { test, expect } from '@playwright/test'
import JSZip from 'jszip'
import { readFile } from 'node:fs/promises'

/**
 * printDocuments (TaiSanApp/shared/utils/printDocument.ts) — không in chân trang của mẫu (đường kẻ + "Văn bản được lập từ hệ thống…").
 * Lỗi gốc: biên bản gần kín trang, đường kẻ chân trang gạch ngang qua tên người ký → bỏ hẳn chân trang khi in.
 * Test thuần FE: nạp module qua Vite dev server, không cần đăng nhập/BE; quét số dòng nội dung quanh vùng nguy hiểm.
 */
test.use({
  storageState: undefined,
  baseURL: process.env.E2E_FE_URL ?? 'http://localhost:3000',
})

const FIXTURE = 'e2e/taisanapp/fixtures/mau-in-bien-ban-e2e.docx'
const PRINT_MODULE = '/src/modules/TaiSanApp/shared/utils/printDocument.ts'

/** Dựng lại mẫu E2E với đúng `lines` dòng nội dung (bảng chữ ký + chân trang giữ nguyên) */
async function buildDocx(lines: number): Promise<number[]> {
  const zip = await JSZip.loadAsync(await readFile(FIXTURE))
  const xml = await zip.file('word/document.xml')!.async('string')
  const para = (i: number) =>
    `<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr><w:r><w:t xml:space="preserve">Dòng nội dung số ${i} của biên bản dùng để kiểm thử in.</w:t></w:r></w:p>`
  const filler = Array.from({ length: lines }, (_, i) => para(i + 1)).join('')
  const out = xml.replace(
    /(<w:p>(?:(?!<\/w:p>).)*?Dòng nội dung số \d+(?:(?!<\/w:p>).)*?<\/w:p>)+/s,
    filler
  )
  zip.file('word/document.xml', out)
  return Array.from(await zip.generateAsync({ type: 'uint8array' }))
}

test.describe('In biên bản: không in chân trang', () => {
  for (const lines of [50, 59, 62, 64, 66, 68, 72, 90]) {
    test(`${lines} dòng nội dung`, async ({ page, context }) => {
      await page.goto('/')
      const bytes = await buildDocx(lines)
      const html = await page.evaluate(
        async ({ mod, bytes }) => {
          const { printDocuments } = await import(/* @vite-ignore */ mod)
          let captured = ''
          const obs = new MutationObserver(muts => {
            for (const m of muts)
              m.addedNodes.forEach(n => {
                if (n instanceof HTMLIFrameElement && n.contentWindow) {
                  n.contentWindow.print = () => {
                    captured =
                      '<!doctype html>' +
                      n.contentDocument!.documentElement.outerHTML
                  }
                }
              })
          })
          obs.observe(document, { childList: true, subtree: true })
          await printDocuments([
            { blob: new Blob([new Uint8Array(bytes)]), fileName: 'mau.docx' },
          ])
          obs.disconnect()
          return captured
        },
        { mod: PRINT_MODULE, bytes }
      )
      expect(html.length, 'iframe in phải dựng được').toBeGreaterThan(500)

      const printPage = await context.newPage()
      await printPage.setViewportSize({ width: 794, height: 1123 })
      await printPage.emulateMedia({ media: 'print' })
      await printPage.setContent(html)

      // Không in chân trang của mẫu: không có thẻ footer, không có dòng "Văn bản được lập…"
      expect(html).not.toContain('<footer')
      expect(html).not.toContain('Văn bản được lập')
      expect(await printPage.locator('footer').count()).toBe(0)
      // Nội dung ký tên (dòng cuối của bảng) vẫn còn trong bản in
      expect(html).toContain('Thủ trưởng')

      // Biên bản 1 tờ phải ra đúng 1 trang; dài hơn thì chỉ ngắt tự nhiên (≤ 2 trang), không trang trắng
      const pdf = await printPage.pdf({ format: 'A4', printBackground: true })
      const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? [])
        .length
      console.log(`lines=${lines} pages=${pages}`)
      if (lines <= 68)
        expect(pages, 'vừa hoặc dài hơn 1 tờ chút ít vẫn phải ra 1 trang').toBe(
          1
        )
      else expect(pages).toBe(2)
      expect(pages).toBeLessThanOrEqual(2)
      await printPage.close()
    })
  }
})
