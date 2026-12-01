/**
 * Script debug: inspect DOM để tìm grid MISA
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const AUTH_FILE = 'exports/clone-results/misa-deposit/auth.json';
const TARGET_URL = 'https://actasp.misa.vn/app/BA/BADepositWithdraw/BADepositWithdrawList/Deposit';

async function main() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'vi-VN',
    storageState: AUTH_FILE,
  });
  const page = await context.newPage();

  await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => {});
  // Đợi lâu hơn cho data load
  await page.waitForTimeout(8000);

  // Scroll để trigger load nếu cần
  await page.evaluate('window.scrollTo(0, 500)');
  await page.waitForTimeout(2000);

  // Debug: tìm tất cả các element có thể là grid
  const debug = await page.evaluate(`
    (function() {
      var result = {};

      // Tìm table elements
      var tables = document.querySelectorAll('table');
      result.tableCount = tables.length;
      result.tableDetails = [];
      tables.forEach(function(t, i) {
        var ths = t.querySelectorAll('th');
        var tbody = t.querySelector('tbody');
        var allTr = t.querySelectorAll('tr');
        var trs = tbody ? tbody.querySelectorAll('tr') : [];
        result.tableDetails.push({
          index: i,
          thCount: ths.length,
          tbodyExists: !!tbody,
          allTrCount: allTr.length,
          trCount: trs.length,
          className: t.className || '',
          sampleTH: Array.from(ths).slice(0,10).map(function(h) { return h.textContent?.trim() }),
          sampleTD: Array.from(trs).slice(0,3).map(function(r) {
            return Array.from(r.querySelectorAll('td')).slice(0,6).map(function(d) { return d.textContent?.trim() });
          })
        });
      });

      // Check grid-list-data container
      var gridList = document.querySelector('.grid-list-data');
      result.hasGridList = !!gridList;
      if (gridList) {
        result.gridListChildren = gridList.children.length;
        result.gridListHTML = gridList.innerHTML.substring(0, 500);
        // Tìm tất cả các row-like elements
        var rowLike = gridList.querySelectorAll('[class*="row"], [class*="Row"], tr, .ms-row');
        result.gridListRowLike = rowLike.length;
        result.gridListRowClasses = Array.from(rowLike).slice(0,5).map(function(r) {
          return { tag: r.tagName, className: r.className?.substring(0,80), childCount: r.children.length };
        });
      }

      // Check ms-grid-viewer
      var gridViewer = document.querySelector('.ms-grid-viewer');
      result.hasGridViewer = !!gridViewer;
      if (gridViewer) {
        result.gridViewerChildren = gridViewer.children.length;
        result.gridViewerInnerHTML = gridViewer.innerHTML.substring(0, 1000);
      }

      // Check table-scroll
      var tableScroll = document.querySelector('.table-scroll');
      result.hasTableScroll = !!tableScroll;
      if (tableScroll) {
        result.tableScrollChildren = tableScroll.children.length;
        var allTableTr = tableScroll.querySelectorAll('tr');
        result.tableScrollTrCount = allTableTr.length;
        result.tableScrollTrClasses = Array.from(allTableTr).slice(0,30).map(function(r) {
          return { 
            className: r.className?.substring(0,80), 
            cellCount: r.querySelectorAll('td, th').length,
            sampleText: r.textContent?.trim().substring(0, 100)
          };
        });
      }

      // Check ms-tbody-viewer (MISA custom tbody)
      var tbodyViewer = document.querySelector('.ms-tbody-viewer');
      result.hasTbodyViewer = !!tbodyViewer;
      if (tbodyViewer) {
        var tbodyTr = tbodyViewer.querySelectorAll('tr, .ms-tr-viewer');
        result.tbodyViewerTrCount = tbodyTr.length;
        result.tbodyViewerTrDetails = Array.from(tbodyTr).slice(0,10).map(function(r) {
          var cells = r.querySelectorAll('td, .ms-td-viewer, th');
          return {
            className: r.className?.substring(0,100),
            cellCount: cells.length,
            cellTexts: Array.from(cells).slice(0,10).map(function(c) { return c.textContent?.trim()?.substring(0,50); })
          };
        });
      }

      // Check ALL tr in the document
      var allTr = document.querySelectorAll('tr');
      result.allDocumentTrCount = allTr.length;
      result.allDocumentTrDetails = Array.from(allTr).slice(0,10).map(function(r, i) {
        return {
          index: i,
          className: r.className?.substring(0,100),
          cellCount: r.querySelectorAll('td, th').length,
          text: r.textContent?.trim()?.substring(0, 150)
        };
      });

      // Check detail-grid area (might be detail panel)
      var detailGrid = document.querySelector('.detail-grid');
      result.hasDetailGrid = !!detailGrid;
      if (detailGrid) {
        result.detailGridText = detailGrid.textContent?.trim()?.substring(0, 300);
      }

      return result;
    })()
  `);

  writeFileSync('exports/clone-results/misa-deposit/raw/debug-grid.json', JSON.stringify(debug, null, 2));
  console.log(JSON.stringify(debug, null, 2));

  await browser.close();
}

main().catch(console.error);
