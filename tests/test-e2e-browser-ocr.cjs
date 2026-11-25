const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const uploadDir = 'C:/Users/karth/.gemini/antigravity/brain/540429aa-54e9-4c39-ad67-53016126fe0c/.user_uploaded';

const isProd = process.argv.includes('--prod');
const baseUrl = isProd ? 'https://hisaab-app-sand.vercel.app' : 'http://localhost:5173';

const testCases = [
  { file: 'media_1794897223013_0f4acadf.jpg', expected: '50000', label: 'Google Pay ₹50,000' },
  { file: 'media_1794897223013_2276e606.jpg', expected: '50000', label: 'Google Pay ¥50,000' },
  { file: 'media_1794897223013_e3f17024.jpg', expected: '5000', label: 'PhonePe ₹5,000' },
  { file: 'media_1794897223021_c4a60a85.jpg', expected: '1000', label: 'PhonePe ₹1,000' },
  { file: 'media_1794897223022_0ef80cf4.png', expected: '3999', label: 'PhonePe ₹3,999' },
  { file: 'media_1794897223022_663edf1f.png', expected: '50000', label: 'Google Pay ₹50,000 (Gold)' },
  { file: 'media_1794897223026_340ae5dd.jpg', expected: '10000', label: 'Easypaisa Rs. 10,000' },
  { file: 'media_1794897223026_42c30167.jpg', expected: '1413356', label: 'PhonePe Balance 14,13,356' },
  { file: 'media_1794897223028_8e6e149b.jpg', expected: '4999', label: 'Easypaisa Rs. 4,999 (Thumbnail)' },
  { file: 'media_1794897223227_56ddcb05.jpg', expected: '800', label: 'Easypaisa Rs. 800' },
  { file: 'media_1794901117955_29695135.jpg', expected: '30300', label: 'BHIM ₹30,300 (Green Banner)' },
  { file: 'media_1794899935532_36395355.jpg', expected: '100', label: 'PhonePe Dark ₹100' },
  { file: 'media_1794899935541_d20a1d36.jpg', expected: '1530', label: 'PhonePe Dark ₹1,530' },
  { file: 'media_1794899935544_bee5feee.jpg', expected: '1500', label: 'PhonePe Dark ₹1,500' },
  { file: 'media_1794899935550_b3b3cc00.jpg', expected: '1660', label: 'PhonePe Dark ₹1,660' }
];

(async () => {
  console.log('========================================================================');
  console.log(`  E2E OCR TEST TARGET: ${baseUrl}`);
  console.log('========================================================================\n');

  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 812 });

  await page.goto(`${baseUrl}/?today=2026-11-15&autologin=true`, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 2000));

  const firstRow = await page.waitForSelector('[data-customer]');
  await firstRow.click();

  let passed = 0;
  let totalTime = 0;

  for (const tc of testCases) {
    const fullImgPath = path.join(uploadDir, tc.file);

    const addPaymentBtn = await page.waitForSelector('#record-payment-btn');
    await addPaymentBtn.click();

    const fileInput = await page.waitForSelector('#shot-input');
    const start = Date.now();
    await fileInput.uploadFile(fullImgPath);

    await page.waitForFunction(() => {
      const input = document.getElementById('entry-amount');
      const val = input ? input.value : '';
      const bodyText = document.body.innerText;
      return (val && val.length > 0) || bodyText.includes('Auto-captured') || bodyText.includes('Receipt attached');
    }, { timeout: 15000 });

    const elapsed = Date.now() - start;
    totalTime += elapsed;

    const detectedAmount = await page.$eval('#entry-amount', el => el.value);
    const ok = detectedAmount === tc.expected;
    if (ok) passed++;

    console.log(`[${ok ? 'PASS' : 'FAIL'}] ${tc.label.padEnd(35)} | Extracted: ${detectedAmount.padEnd(8)} (Expected: ${tc.expected.padEnd(8)}) | Time: ${elapsed}ms`);

    const cancelled = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const cancelBtn = btns.find(b => b.innerText.includes('Cancel') || b.innerText.includes('రద్దు') || b.innerText.includes('रद्द'));
      if (cancelBtn) {
        cancelBtn.click();
        return true;
      }
      return false;
    });
    if (!cancelled) {
      await page.keyboard.press('Escape');
    }
    await new Promise(r => setTimeout(r, 200));
  }

  await browser.close();

  console.log('\n========================================================================');
  console.log(`TEST RESULT: ${passed} / ${testCases.length} PASSED (${((passed / testCases.length) * 100).toFixed(1)}%)`);
  console.log(`AVERAGE SCAN SPEED: ${(totalTime / testCases.length).toFixed(0)}ms per image`);
  console.log('========================================================================');
})();
