const puppeteer = require('puppeteer');

const targetUrl = process.argv[2] || 'http://localhost:5173';

(async () => {
  console.log('========================================================================');
  console.log(`         PASSCODE SYSTEM COMPREHENSIVE TEST: ${targetUrl}              `);
  console.log('========================================================================\n');

  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 812 });

  // 1. Initial Load: Clear local storage and cookies to test unauthenticated state
  await page.goto(`${targetUrl}/?today=2026-11-15`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });

  // 1a. Verify old ID and Password fields are removed
  const oldLoginId = await page.$('#login-id');
  const oldLoginPw = await page.$('#login-password');
  if (oldLoginId || oldLoginPw) {
    console.error('FAIL: Old login-id or login-password fields still exist in DOM!');
    process.exit(1);
  }
  console.log('[PASS] Old ID and Password input fields are completely removed.');

  // 1b. Verify new Passcode field is present
  const passcodeField = await page.$('#login-passcode');
  if (!passcodeField) {
    console.error('FAIL: #login-passcode input field not found!');
    process.exit(1);
  }
  console.log('[PASS] #login-passcode input field is present.');

  // 1c. Verify 1-Tap Demo Login button is present
  const demoLoginBtn = await page.$('#quick-demo-login-btn');
  if (!demoLoginBtn) {
    console.error('FAIL: #quick-demo-login-btn not found!');
    process.exit(1);
  }
  console.log('[PASS] #quick-demo-login-btn (1-Tap Demo Login) is present.');

  // 1d. Verify passcode "Bunty@0369" is displayed for judges
  const pageText = await page.evaluate(() => document.body.innerText);
  if (!pageText.includes('Bunty@0369')) {
    console.error('FAIL: Passcode Bunty@0369 is not displayed for judges!');
    process.exit(1);
  }
  console.log('[PASS] Passcode "Bunty@0369" is clearly displayed for judges/evaluators.');

  // 1e. Verify zero sideways scroll at 375px
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  console.log(`[PASS] 375px scrollWidth: ${scrollWidth}px (Has sideways scroll: ${scrollWidth > 375 ? 'YES' : 'NO'})`);
  if (scrollWidth > 375) {
    console.error('FAIL: Sideways scroll detected on login screen at 375px!');
    process.exit(1);
  }

  // 2. Test Invalid Passcode
  console.log('\n--- Test 2: Testing Invalid Passcode ---');
  await passcodeField.type('WrongPass999');
  await page.click('#login-submit');
  await page.waitForSelector('#login-error', { timeout: 3000 });
  const errorText = await page.$eval('#login-error', el => el.innerText);
  console.log(`[PASS] Error message displayed correctly: "${errorText}"`);

  // 3. Test Valid Passcode "Bunty@0369"
  console.log('\n--- Test 3: Testing Valid Passcode "Bunty@0369" ---');
  await page.evaluate(() => {
    const input = document.getElementById('login-passcode');
    input.value = '';
  });
  await passcodeField.type('Bunty@0369');
  await page.click('#login-submit');

  // Verify dashboard is shown
  await page.waitForSelector('#total-outstanding', { timeout: 5000 });
  const outstanding = await page.$eval('#total-outstanding', el => el.innerText);
  console.log(`[PASS] Login succeeded with passcode! Total Outstanding: "${outstanding}"`);

  // 4. Test Logout
  console.log('\n--- Test 4: Testing Logout ---');
  const logoutBtn = await page.waitForSelector('#logout-btn');
  await logoutBtn.click();
  await page.waitForSelector('#login-passcode', { timeout: 5000 });
  console.log('[PASS] Logout successfully returned to Passcode screen.');

  // 5. Test 1-Tap Demo Login
  console.log('\n--- Test 5: Testing 1-Tap Demo Login ---');
  await page.click('#quick-demo-login-btn');
  await page.waitForSelector('#total-outstanding', { timeout: 5000 });
  const outstandingAfterDemo = await page.$eval('#total-outstanding', el => el.innerText);
  console.log(`[PASS] 1-Tap Demo Login succeeded! Total Outstanding: "${outstandingAfterDemo}"`);

  // 6. Test Autologin URL override: ?autologin=true
  console.log('\n--- Test 6: Testing ?autologin=true ---');
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${targetUrl}/?today=2026-11-15&autologin=true`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#total-outstanding', { timeout: 5000 });
  console.log('[PASS] URL autologin parameter (?autologin=true) verified successfully.');

  // Take screenshot of passcode screen for verification
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${targetUrl}/?today=2026-11-15`, { waitUntil: 'networkidle0' });
  await page.screenshot({ path: 'test-passcode-screen.png' });
  console.log('\n[PASS] Saved screenshot to test-passcode-screen.png');

  await browser.close();

  console.log('\n========================================================================');
  console.log('            ALL PASSCODE SYSTEM TESTS PASSED 100%!                      ');
  console.log('========================================================================');
})();
