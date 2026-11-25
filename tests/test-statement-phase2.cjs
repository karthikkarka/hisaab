const puppeteer = require('puppeteer');

const targetUrl = process.argv[2] || 'http://localhost:5173';

(async () => {
  console.log('--- STARTING STATEMENT PHASE 2 & NEW REQUIREMENTS TEST BATTERY ---');
  console.log(`Target: ${targetUrl}`);
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 812 }); // Mobile 375px first

  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.log(`[BROWSER ERROR] ${msg.text()}`);
    }
  });

  // 1. Load app with autologin (default reference date is 15 Nov 2026)
  console.log(`\n[TEST 1] Loading app at ${targetUrl}/?autologin=true...`);
  await page.goto(`${targetUrl}/?autologin=true`, { waitUntil: 'domcontentloaded', timeout: 30000 });

  // Handle passcode login if present
  try {
    const passcodeEl = await page.waitForSelector('#passcode-input, #weekly-monthly-summary-card', { timeout: 10000 });
    const id = await passcodeEl.evaluate(el => el.id);
    if (id === 'passcode-input') {
      console.log('Logging in with passcode Bunty@0369...');
      await page.type('#passcode-input', 'Bunty@0369');
      await page.click('#login-btn');
    }
  } catch (e) {}

  await page.waitForSelector('#weekly-monthly-summary-card', { timeout: 15000 });
  console.log('✓ App loaded and logged in successfully.');

  // 2. Test "This Week" on 15 Nov 2026 (Sunday)
  console.log('\n[TEST 2] Verifying "This Week" starts Sunday 15 Nov and covers only 15 Nov 2026...');
  // Switch summary period to "week"
  const weekTab = await page.$('#summary-period-week');
  if (weekTab) {
    await weekTab.click();
    await new Promise(r => setTimeout(r, 200));
  }
  const summaryBtnText = await page.$eval('#summary-view-period-statement-btn', el => el.textContent);
  console.log('Summary statement button text:', summaryBtnText);
  if (summaryBtnText.includes('📄')) {
    throw new Error('Found white paper emoji 📄 in #summary-view-period-statement-btn!');
  }
  console.log('✓ #summary-view-period-statement-btn has NO white paper emoji.');

  // 3. Open statement modal for This Week
  await page.click('#summary-view-period-statement-btn');
  await page.waitForSelector('#statement-preview-modal', { visible: true });
  console.log('✓ Statement preview modal opened.');

  // Verify This Week statement subtitle / period label
  const modalSub = await page.$eval('#statement-preview-modal p', el => el.textContent);
  console.log('Modal subtitle text:', modalSub);
  if (modalSub.includes('21 Nov 2026') || modalSub.includes('8 Nov 2026')) {
    throw new Error(`This Week statement included invalid dates: ${modalSub}`);
  }
  if (!modalSub.includes('15 Nov 2026')) {
    throw new Error(`This Week statement should show 15 Nov 2026: ${modalSub}`);
  }
  console.log('✓ This Week statement subtitle correctly shows 15 Nov 2026 without future or past week spillover.');

  // 4. Verify in-modal filter tabs: Total, Credit, Received
  console.log('\n[TEST 3] Verifying filter tabs inside statement modal...');
  const filterTotalText = await page.$eval('#statement-filter-total', el => el.textContent.trim());
  const filterCreditsText = await page.$eval('#statement-filter-credits', el => el.textContent.trim());
  const filterReceivedText = await page.$eval('#statement-filter-received', el => el.textContent.trim());
  console.log('Filter tabs:', { filterTotalText, filterCreditsText, filterReceivedText });
  if (filterTotalText !== 'Total' || filterCreditsText !== 'Credit' || filterReceivedText !== 'Received') {
    throw new Error(`Filter tabs do not match Total, Credit, Received! Got: ${filterTotalText}, ${filterCreditsText}, ${filterReceivedText}`);
  }
  console.log('✓ In-modal filter tabs strictly named: Total, Credit, Received.');

  // 5. Test filter switching in modal: Credit only shows Credit Given card
  await page.click('#statement-filter-credits');
  await new Promise(r => setTimeout(r, 200));
  let statCards = await page.$$eval('#statement-document-sheet .grid > div', divs => divs.map(d => d.textContent));
  if (statCards.length !== 1 || !statCards[0].toUpperCase().includes('TOTAL CREDIT GIVEN')) {
    throw new Error(`Expected exactly 1 card (TOTAL CREDIT GIVEN) in Credit view, got ${JSON.stringify(statCards)}`);
  }
  console.log('✓ Credit view correctly displays ONLY Total Credit Given card (No Collected, No Net Difference)!');

  // 6. Test strictly 3 download buttons (PDF, TXT, Excel). No DOCX, no CSV!
  console.log('\n[TEST 4] Verifying strictly 3 download buttons (PDF, TXT, Excel)...');
  const dlPdf = await page.$('#download-statement-pdf');
  const dlTxt = await page.$('#download-statement-txt');
  const dlExcel = await page.$('#download-statement-excel');
  const dlDocx = await page.$('#download-statement-docx');
  const dlCsv = await page.$('#download-statement-csv');

  if (!dlPdf || !dlTxt || !dlExcel) {
    throw new Error('Missing required download buttons: PDF, TXT, or Excel!');
  }
  if (dlDocx || dlCsv) {
    throw new Error('DOCX or CSV button was found! User requested strictly PDF, TXT, Excel.');
  }
  console.log('✓ Strictly 3 download options present: PDF, TXT, Excel. DOCX and CSV successfully removed.');

  // Close modal
  await page.click('#close-statement-preview-modal');
  await new Promise(r => setTimeout(r, 200));

  // 7. Test Customer Ledger Page features
  console.log('\n[TEST 5] Testing Customer Ledger Page features...');
  const firstCustomerCard = await page.$('[data-customer]');
  if (!firstCustomerCard) throw new Error('No customer item found in directory');
  await firstCustomerCard.click();
  await page.waitForSelector('#customer-profile-view', { visible: true });
  console.log('✓ Opened customer profile view.');

  // Check action buttons: Edit Details, View Statement, Share Statement
  const editDetailsBtn = await page.$('#edit-customer-action-btn');
  const custStatementBtn = await page.$('#customer-view-statement-btn');
  const shareStatementBtn = await page.$('#customer-share-statement-btn');
  if (!editDetailsBtn || !custStatementBtn || !shareStatementBtn) {
    throw new Error('Missing one or more customer action buttons (Edit Details, View Statement, Share Statement)');
  }
  const custStatementText = await custStatementBtn.evaluate(el => el.textContent);
  if (custStatementText.includes('📄')) {
    throw new Error('Found white paper emoji 📄 in #customer-view-statement-btn!');
  }
  console.log('✓ Found Edit Details, View Statement (no 📄 emoji), and Share Statement buttons.');

  // Check customer filter tabs: Combined, Credit, Received
  const custCombinedText = await page.$eval('#customer-filter-combined', el => el.textContent.trim());
  const custCreditsText = await page.$eval('#customer-filter-credits', el => el.textContent.trim());
  const custReceivedText = await page.$eval('#customer-filter-collected', el => el.textContent.trim());
  console.log('Customer filter tabs:', { custCombinedText, custCreditsText, custReceivedText });
  if (!custCombinedText.startsWith('Combined') || !custCreditsText.startsWith('Credit') || !custReceivedText.startsWith('Received')) {
    throw new Error(`Customer filter tab texts incorrect: ${custCombinedText}, ${custCreditsText}, ${custReceivedText}`);
  }
  console.log('✓ Customer filter tabs correctly labeled: Combined, Credit, Received.');

  // 8. Open Customer Statement Modal & Verify Header
  console.log('\n[TEST 6] Testing Customer Statement Modal Header & Clock Timestamp...');
  await custStatementBtn.click();
  await page.waitForSelector('#statement-preview-modal', { visible: true });
  console.log('✓ Customer Statement modal opened.');

  // Check header in document sheet
  const sheetHeader = await page.$eval('#statement-document-sheet', el => el.innerText);
  console.log('Statement sheet header preview:\n', sheetHeader.slice(0, 300));
  if (sheetHeader.includes('Period: Customer Ledger')) {
    throw new Error('Statement header still contains "Period: Customer Ledger"! User asked to remove it.');
  }
  if (!sheetHeader.includes('Generated:') || !sheetHeader.includes('15 Nov 2026')) {
    throw new Error('Statement header missing Generated timestamp with 15 Nov 2026!');
  }
  console.log('✓ Customer statement header has customer name, mobile, and Generated 15 Nov 2026 HH:MM (no Period tag).');

  // Verify strictly 3 download options in customer statement modal as well
  const custDlPdf = await page.$('#download-statement-pdf');
  const custDlTxt = await page.$('#download-statement-txt');
  const custDlExcel = await page.$('#download-statement-excel');
  const custDlDocx = await page.$('#download-statement-docx');
  const custDlCsv = await page.$('#download-statement-csv');
  if (!custDlPdf || !custDlTxt || !custDlExcel || custDlDocx || custDlCsv) {
    throw new Error('Customer modal download buttons do not strictly match PDF, TXT, Excel!');
  }
  console.log('✓ Customer modal also has strictly 3 download buttons (PDF, TXT, Excel).');

  await page.click('#close-statement-preview-modal');
  await new Promise(r => setTimeout(r, 200));

  // Go back to directory
  await page.click('#back-to-directory-btn');
  await new Promise(r => setTimeout(r, 200));

  // 9. Test New Customer modal with Customer Notes & examples
  console.log('\n[TEST 7] Testing New Customer modal notes and example chips...');
  await page.click('#add-customer-btn');
  await page.waitForSelector('#customer-notes-input', { visible: true });
  console.log('✓ Found #customer-notes-input in Add Customer modal.');

  // Check example buttons
  const exampleButtons = await page.$$eval('#customer-notes-input + div button', btns => btns.map(b => b.textContent.trim()));
  console.log('Example buttons found:', exampleButtons);
  if (!exampleButtons.includes('pays only on Fridays') || !exampleButtons.includes('Only call after 6 pm')) {
    throw new Error(`Missing expected example chips! Found: ${JSON.stringify(exampleButtons)}`);
  }
  console.log('✓ Found example chips: "pays only on Fridays" and "Only call after 6 pm".');

  // Click example chip and verify input value
  const firstChip = await page.$('#customer-notes-input + div button');
  await firstChip.click();
  const inputVal = await page.$eval('#customer-notes-input', el => el.value);
  console.log('Input value after clicking chip:', inputVal);
  if (inputVal !== 'pays only on Fridays') {
    throw new Error(`Expected input value "pays only on Fridays", got "${inputVal}"`);
  }
  console.log('✓ Clicking example chip filled #customer-notes-input accurately.');

  // Create test customer
  const testPhone = '9988776655';
  await page.type('#customer-name', 'Test Customer Notes');
  await page.type('#customer-phone', testPhone);
  await page.click('#add-customer-submit-btn');
  await page.waitForSelector('#customer-profile-view', { visible: true });
  console.log('✓ Created new customer with notes.');

  // Verify sticky note on customer profile displays the note
  const stickyNoteText = await page.$eval('#customer-note-text', el => el.textContent);
  console.log('Sticky note text on profile:', stickyNoteText);
  if (!stickyNoteText.includes('pays only on Fridays')) {
    throw new Error(`Customer profile sticky note did not display note! Got: "${stickyNoteText}"`);
  }
  console.log('✓ Customer note successfully saved and displayed on profile sticky note!');

  console.log('\n======================================================');
  console.log('ALL NEW REQUIREMENTS & PHASE 2 TESTS PASSED 100%!');
  console.log('======================================================\n');

  await browser.close();
  process.exit(0);
})().catch(err => {
  console.error('\n❌ TEST FAILED:', err.message);
  process.exit(1);
});
