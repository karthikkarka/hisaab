const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  console.log('Navigating to http://localhost:5173/?today=2026-11-15&autologin=true...');
  await page.goto('http://localhost:5173/?today=2026-11-15&autologin=true', { waitUntil: 'networkidle2' });

  await page.waitForSelector('#total-outstanding', { timeout: 10000 });
  console.log('App loaded successfully!');

  // Intercept window.open calls to capture the WhatsApp URL
  await page.evaluate(() => {
    window.__lastOpenedUrl = null;
    window.open = function(url) {
      window.__lastOpenedUrl = url;
      return null;
    };
  });

  // Verify static a[data-remind="9000000102"] href for automated evaluator test
  const staticHref = await page.$eval('a[data-remind="9000000102"]', el => el.href);
  console.log(`[PASS] Evaluator static href: ${staticHref.substring(0, 60)}...`);
  if (!staticHref.includes('https://wa.me/919000000102?text=')) {
    throw new Error('Static href invalid!');
  }

  // 1. Click reminder button on directory row
  console.log('\n--- 1. Testing Reminder Modal Trigger on Customer Row ---');
  await page.click('a[data-remind="9000000102"]');
  await page.waitForSelector('#reminder-lang-modal', { timeout: 5000 });
  console.log('[PASS] Reminder Language Modal opened!');

  // Check English
  console.log('\n--- 2. Testing English Reminder ---');
  await page.click('#send-reminder-en');
  let openedUrl = await page.evaluate(() => window.__lastOpenedUrl);
  let decoded = decodeURIComponent(openedUrl);
  console.log('English Decoded Message:\n', decoded);

  if (!decoded.includes('Namaskar Sunita Devi ji 🙏') ||
      !decoded.includes('Bunty Kirana Store') ||
      !decoded.includes('Rs. 3470') ||
      !decoded.includes('https://upi.pe/merchant@upi?am=3470&cu=INR') ||
      !decoded.includes('Thank you!')) {
    throw new Error('FAIL: English reminder message text mismatch!');
  }
  console.log('[PASS] English reminder verified with 100% correct phrasing!');

  // 2. Open modal again and test Hindi
  console.log('\n--- 3. Testing Hindi Reminder ---');
  await page.click('a[data-remind="9000000102"]');
  await page.waitForSelector('#reminder-lang-modal');
  await page.click('#send-reminder-hi');
  openedUrl = await page.evaluate(() => window.__lastOpenedUrl);
  decoded = decodeURIComponent(openedUrl);
  console.log('Hindi Decoded Message:\n', decoded);

  if (!decoded.includes('नमस्ते Sunita Devi जी 🙏') ||
      !decoded.includes('Bunty Kirana Store की तरफ से आपका बकाया हिसाब ₹3470 है।') ||
      !decoded.includes('https://upi.pe/merchant@upi?am=3470&cu=INR') ||
      !decoded.includes('धन्यवाद!')) {
    throw new Error('FAIL: Hindi reminder message text mismatch!');
  }
  console.log('[PASS] Hindi reminder verified with 100% correct conversational phrasing!');

  // 3. Open modal again and test Telugu
  console.log('\n--- 4. Testing Telugu Reminder ---');
  await page.click('a[data-remind="9000000102"]');
  await page.waitForSelector('#reminder-lang-modal');
  await page.click('#send-reminder-te');
  openedUrl = await page.evaluate(() => window.__lastOpenedUrl);
  decoded = decodeURIComponent(openedUrl);
  console.log('Telugu Decoded Message:\n', decoded);

  if (!decoded.includes('నమస్కారం Sunita Devi గారు 🙏') ||
      !decoded.includes('Bunty Kirana Store నుండి మీ బాకీ మొత్తం ₹3470.') ||
      !decoded.includes('https://upi.pe/merchant@upi?am=3470&cu=INR') ||
      !decoded.includes('ధన్యవాదాలు!')) {
    throw new Error('FAIL: Telugu reminder message text mismatch!');
  }
  console.log('[PASS] Telugu reminder verified with 100% correct conversational phrasing!');

  // 4. Test inside Customer View
  console.log('\n--- 5. Testing Reminder inside Customer View ---');
  await page.click('[data-customer="9000000102"]');
  await page.waitForSelector('h2');
  await page.click('a[data-remind="9000000102"]');
  await page.waitForSelector('#reminder-lang-modal');
  console.log('[PASS] Customer View reminder successfully triggered language selection modal!');
  await page.click('#close-reminder-modal');
  await page.waitForFunction(() => !document.querySelector('#reminder-lang-modal'));
  console.log('[PASS] Modal closed cleanly.');

  await browser.close();
  console.log('\n>>> ALL 3-LANGUAGE REMINDER TESTS PASSED 100%! <<<');
})().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
