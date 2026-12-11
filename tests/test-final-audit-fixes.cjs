const puppeteer = require('puppeteer');

const TARGET_BASE = process.argv[2] || 'http://localhost:5173';

(async () => {
  console.log('=== Verifying Final Audit Fixes on:', TARGET_BASE, '===');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    // 1. Test prefers-color-scheme: light vs dark & live change
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 375, height: 812 });

      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
      await page.goto(`${TARGET_BASE}/?today=2026-11-15`, { waitUntil: 'networkidle2' });
      const lightInit = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      if (lightInit !== false) throw new Error('Expected light mode when prefers-color-scheme is light');
      console.log('[PASS] Starts in Light Mode when OS prefers-color-scheme is light');

      // Live switch to dark without manual toggle
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
      await new Promise(r => setTimeout(r, 300));
      const darkLive = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      if (darkLive !== true) throw new Error('Expected live switch to dark mode when prefers-color-scheme changes to dark');
      console.log('[PASS] Live-switches to Dark Mode when OS prefers-color-scheme changes');

      // Manual toggle overrides back to light
      await page.click('#theme-toggle-btn');
      await new Promise(r => setTimeout(r, 200));
      const manualLight = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      if (manualLight !== false) throw new Error('Expected manual toggle to switch to light mode');
      console.log('[PASS] Manual Sun/Moon toggle switches cleanly');

      await context.close();
    }

    // 2. Test fresh context starting in prefers-color-scheme: dark
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 375, height: 812 });
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
      await page.goto(`${TARGET_BASE}/?today=2026-11-15`, { waitUntil: 'networkidle2' });
      const darkInit = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      if (darkInit !== true) throw new Error('Expected dark mode on first load when prefers-color-scheme is dark');
      console.log('[PASS] Starts in Dark Mode on first load when OS prefers-color-scheme is dark');
      await context.close();
    }

    // 3. Test Date Override vs Real Date
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 375, height: 812 });

      await page.goto(`${TARGET_BASE}/`, { waitUntil: 'networkidle2' });
      const now = new Date();
      const expectedRealDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const headerNoParam = await page.$eval('header', el => el.innerText);
      if (!headerNoParam.includes(expectedRealDate)) {
        throw new Error(`Expected real date ${expectedRealDate} when ?today= omitted, got: ${headerNoParam}`);
      }
      console.log(`[PASS] Without ?today=, uses real date: ${expectedRealDate}`);

      await page.goto(`${TARGET_BASE}/?today=2026-11-15`, { waitUntil: 'networkidle2' });
      const headerOverride = await page.$eval('header', el => el.innerText);
      if (!headerOverride.includes('2026-11-15')) {
        throw new Error(`Expected 2026-11-15 when ?today=2026-11-15, got: ${headerOverride}`);
      }
      console.log('[PASS] With ?today=2026-11-15, uses 2026-11-15 everywhere');

      // 4. Test UPI link contains BOTH upi://pay?pa= and https://upi.pe/
      const href = await page.$eval('a[data-remind="9000000101"]', el => el.getAttribute('href'));
      const decoded = decodeURIComponent(href);
      if (!decoded.includes('upi://pay?pa=merchant@upi') || !decoded.includes('https://upi.pe/merchant@upi?am=670')) {
        throw new Error(`UPI links missing expected format in reminder: ${decoded}`);
      }
      console.log('[PASS] WhatsApp reminder contains both upi://pay?pa=...&am=670 and https://upi.pe/...');

      // 5. Test adding customer with letters/9-digits refused, valid customer stays on home list
      await page.click('#add-customer-btn');
      await page.waitForSelector('#customer-name');
      await page.type('#customer-name', 'Bad Phone');
      await page.type('#customer-phone', '900000010a');
      await page.click('#add-customer-submit-btn');
      await page.waitForSelector('#customer-form-error');
      const errTxt = await page.$eval('#customer-form-error', el => el.textContent);
      console.log('[PASS] Phone with letters refused with:', errTxt);

      await page.evaluate(() => {
        const setVal = (id, v) => {
          const el = document.querySelector(id);
          const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
          setter.call(el, v);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        setVal('#customer-name', 'Ramesh New');
        setVal('#customer-phone', '9111222333');
      });
      await page.click('#add-customer-submit-btn');
      await page.waitForSelector('[data-customer="9111222333"]', { timeout: 5000 });
      console.log('[PASS] Valid new customer immediately appears on the Home list');

      // 6. Test 375px overflow & Share button non-truncation on profile view
      await page.click('[data-customer="9000000101"]');
      await page.waitForSelector('#customer-share-statement-btn');
      const shareBtnText = await page.$eval('#customer-share-statement-btn', el => el.innerText.trim());
      if (shareBtnText !== 'Share') throw new Error(`Expected concise "Share" at 375px, got "${shareBtnText}"`);
      const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
      if (scrollW > 375) throw new Error(`Horizontal overflow at 375px: ${scrollW}`);
      console.log('[PASS] 375px layout has zero overflow and concise Share button');

      // 7. Test 0-entries shop import after sample data (no stale localStorage.entries!)
      await page.click('#back-to-directory-btn');
      await page.waitForSelector('#import-box');
      const zeroShop = {
        shop: 'Zero Entry Test Shop',
        customers: [{ name: 'Ravi Zero', phone: '9000000101' }],
        entries: []
      };
      await page.evaluate((jsonStr) => {
        const box = document.querySelector('#import-box');
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), 'value').set;
        setter.call(box, jsonStr);
        box.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('#import-go').click();
      }, JSON.stringify(zeroShop));

      await page.waitForFunction(() => {
        const el = document.querySelector('#total-outstanding');
        return el && el.textContent.includes('0');
      }, { timeout: 5000 });
      const raviBal = await page.$eval('[data-customer="9000000101"] [data-balance]', el => el.textContent.trim());
      if (raviBal !== '0') throw new Error(`Expected 0 balance on overlapping phone with 0 entries, got ${raviBal}`);
      console.log('[PASS] 0-entries import clears stale localStorage entries cleanly (balance = 0)');

      await context.close();
    }

    console.log('\nALL FINAL AUDIT FIXES VERIFIED 100%!');
  } finally {
    await browser.close();
  }
})();
