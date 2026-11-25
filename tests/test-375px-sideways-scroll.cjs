const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 812 });

  const url = 'https://hisaab-app-sand.vercel.app/?today=2026-11-15&autologin=true';
  console.log(`Testing 375px viewport on live production: ${url}...`);
  await page.goto(url, { waitUntil: 'networkidle2' });

  await page.waitForSelector('#total-outstanding', { timeout: 15000 });

  async function checkSidewaysScroll(viewName) {
    const result = await page.evaluate((name) => {
      const docScrollWidth = document.documentElement.scrollWidth;
      const bodyScrollWidth = document.body.scrollWidth;
      const rootScrollWidth = document.querySelector('#root')?.scrollWidth || 0;
      const windowWidth = window.innerWidth;

      // Find any element whose right bounding edge exceeds window width
      const overflowingElements = [];
      const all = document.querySelectorAll('*');
      for (const el of all) {
        const rect = el.getBoundingClientRect();
        // check if visible and extending beyond viewport width by more than 1px
        if (rect.width > 0 && rect.height > 0 && rect.right > windowWidth + 1) {
          overflowingElements.push({
            tag: el.tagName,
            id: el.id || '',
            className: (el.className || '').toString().slice(0, 60),
            right: Math.round(rect.right),
            width: Math.round(rect.width)
          });
        }
      }

      return {
        viewName: name,
        windowWidth,
        docScrollWidth,
        bodyScrollWidth,
        rootScrollWidth,
        hasSidewaysScroll: docScrollWidth > windowWidth || bodyScrollWidth > windowWidth || rootScrollWidth > windowWidth,
        overflowCount: overflowingElements.length,
        overflowingElements: overflowingElements.slice(0, 5) // top 5
      };
    }, viewName);

    console.log(`\n--- View: ${result.viewName} (Viewport Width: ${result.windowWidth}px) ---`);
    console.log(`  document.documentElement.scrollWidth: ${result.docScrollWidth}px`);
    console.log(`  document.body.scrollWidth:            ${result.bodyScrollWidth}px`);
    console.log(`  #root.scrollWidth:                    ${result.rootScrollWidth}px`);
    console.log(`  Has Horizontal Sideways Scroll:       ${result.hasSidewaysScroll ? 'YES (FAIL)' : 'NO (PASS)'}`);
    console.log(`  Elements Overflowing:                 ${result.overflowCount}`);

    if (result.hasSidewaysScroll) {
      console.error('Overflowing elements:', result.overflowingElements);
      throw new Error(`FAIL: Viewport width ${result.windowWidth}px exceeded in ${result.viewName}`);
    }

    return result;
  }

  // 1. Dashboard (Light Mode)
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await new Promise(r => setTimeout(r, 200));
  await checkSidewaysScroll('Dashboard (Light Mode)');
  await page.screenshot({ path: '375px-dashboard-light.png' });
  console.log('  [PASS] Screenshot saved: 375px-dashboard-light.png');

  // 2. Dashboard (Dark Mode)
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await new Promise(r => setTimeout(r, 200));
  await checkSidewaysScroll('Dashboard (Dark Mode)');
  await page.screenshot({ path: '375px-dashboard-dark.png' });
  console.log('  [PASS] Screenshot saved: 375px-dashboard-dark.png');

  // 3. Overdue Tab
  await page.click('#tab-overdue');
  await new Promise(r => setTimeout(r, 200));
  await checkSidewaysScroll('Overdue Tab (Dark Mode)');
  await page.screenshot({ path: '375px-overdue-dark.png' });
  console.log('  [PASS] Screenshot saved: 375px-overdue-dark.png');

  // Back to All Customers
  await page.click('#tab-all');
  await new Promise(r => setTimeout(r, 200));

  // 4. Customer Details View (Dark Mode)
  await page.click('[data-customer="9000000102"]');
  await page.waitForSelector('#edit-customer-action-btn', { timeout: 5000 });
  await checkSidewaysScroll('Customer Details View (Dark Mode)');
  await page.screenshot({ path: '375px-customer-view-dark.png' });
  console.log('  [PASS] Screenshot saved: 375px-customer-view-dark.png');

  // 5. 3-Language Reminder Modal
  await page.click('a[data-remind="9000000102"]');
  await page.waitForSelector('#reminder-lang-modal', { timeout: 5000 });
  await checkSidewaysScroll('3-Language Reminder Modal (Dark Mode)');
  await page.screenshot({ path: '375px-reminder-modal-dark.png' });
  console.log('  [PASS] Screenshot saved: 375px-reminder-modal-dark.png');
  await page.click('#close-reminder-modal');
  await page.waitForFunction(() => !document.querySelector('#reminder-lang-modal'));

  // 6. Edit Customer Modal
  await page.click('#edit-customer-action-btn');
  await page.waitForSelector('#edit-customer-modal', { timeout: 5000 });
  await checkSidewaysScroll('Edit Customer Modal (Dark Mode)');
  await page.screenshot({ path: '375px-edit-customer-modal-dark.png' });
  console.log('  [PASS] Screenshot saved: 375px-edit-customer-modal-dark.png');
  await page.click('button:has(svg.lucide-x)');
  await page.waitForFunction(() => !document.querySelector('#edit-customer-modal'));

  // 7. Back to Directory & Test Import Modal
  await page.click('#back-to-directory-btn');
  await page.waitForSelector('button[title="Import Shop JSON"]');
  await page.click('button[title="Import Shop JSON"]');
  await page.waitForSelector('#import-box', { timeout: 5000 });
  await checkSidewaysScroll('Import Shop Modal (Dark Mode)');
  await page.screenshot({ path: '375px-import-modal-dark.png' });
  console.log('  [PASS] Screenshot saved: 375px-import-modal-dark.png');
  await page.click('button:has(svg.lucide-x)');

  await browser.close();
  console.log('\n======================================================');
  console.log('>>> 100% VERIFIED: ZERO SIDEWAYS SCROLL AT 375 PX! <<<');
  console.log('======================================================');
})().catch(err => {
  console.error('375px scroll check failed:', err);
  process.exit(1);
});
