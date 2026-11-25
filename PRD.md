# Product Requirements Document (PRD): Hisaab

**Status:** DRAFT  
**Date:** 16 November 2026  
**Document Goal:** What are we building, and for whom? *(No technology, architecture, or implementation choices appear in this document.)*

---

> [!IMPORTANT]
> **READ THESE FIRST (Open Questions for the Client)**  
> Before approving this document or commencing work, please review Section 2: "Check These First". The client idea leaves 10 critical operational forks unspecified. Each requires an explicit decision. We have not resolved them for you.

---

## 1. What Was Said, and What It Means for the Build

The starting brief:  
*"A simple digital ledger for a local shop, like the notebook a kirana keeps for who owes what, with a WhatsApp reminder in one tap."*

Translating the core words into practical operational requirements and costs:

- **"Simple"**  
  *What it implies:* The interface cannot have nested menus, multi-step wizards, account setup flows, or complex bookkeeping hierarchies. Every interaction must be directly actionable from the main screen within one or two gestures.  
  *Cost / Consequence:* Any secondary feature (such as advanced filtering, category tagging, or multi-user permissions) is rejected to preserve instant comprehension on a small screen.

- **"Digital ledger"**  
  *What it implies:* Two-sided accounting of transactions: credit (shop gave goods without immediate cash) and payment (customer settled part or all of their debt). Running totals must be mathematically exact, strictly ordered by transaction date, and never lose recorded items when the application is exited.  
  *Cost / Consequence:* The system must maintain consistent math across customer records and shop-wide summaries without requiring an external server or remote database.

- **"Local shop"**  
  *What it implies:* The user is a single merchant standing at a physical retail counter, often serving customers in rapid succession under noisy or rushed conditions. The device is a personal handheld phone (approximately 375 px screen width), used one-handed.  
  *Cost / Consequence:* Large touch targets, zero horizontal scrolling, high-contrast text that is readable in outdoor or bright counter lighting, and minimal typing required during transaction recording.

- **"Notebook a kirana keeps"**  
  *What it implies:* Replicates the physical *khata* / ledger notebook workflow. Each customer gets their own chronological page. When a customer walks up, the merchant flips directly to their name, views the current balance, notes down items/amount, and records incoming cash or online settlements.  
  *Cost / Consequence:* Layout must visually evoke the transparency and straightforwardness of a paper ledger (who took what, who paid what, net balance), without adopting rigid or slow corporate accounting workflows.

- **"Who owes what"**  
  *What it implies:* The primary question answered at a glance is debt: individual customer balances (total credit minus total payments) and aggregate outstanding credit across all customers combined.  
  *Cost / Consequence:* The total outstanding amount must be prominently displayed at the very top of the primary view at all times.

- **"WhatsApp reminder"**  
  *What it implies:* Direct communication channel to the debtor using their saved phone number. The message pre-populates with the customer's name, the outstanding balance in rupees, and the shop's identity.  
  *Cost / Consequence:* Relies on the external communication app being accessible on the device. Message text must be generated cleanly so the shopkeeper can trigger dispatch without manual composition.

- **"In one tap"**  
  *What it implies:* Zero intermediate dialogs or copy-pasting. Tapping the reminder button on a customer's record immediately initiates the message action addressed to that specific customer.  
  *Cost / Consequence:* The reminder trigger must live directly on the customer's ledger entry or detail view, pre-binding phone number and calculated balance.

---

## 2. Check These First (Resolved Test Harness Contract & Remaining Open Questions)

The client's automated test specification has resolved several critical operational and evaluation questions:

### A. Resolved by Client Test Specification (LOCKED CONTRACT)
1. **Import Mechanism:** Resolved. The tester uses a textarea element `#import-box` and a trigger button `#import-go`. The tester directly pastes shop JSON and presses the button. Importing replaces the active shop data cleanly so the new shop can be evaluated.
2. **Reference "Today" Date:** Resolved. The application must honour `?today=YYYY-MM-DD` in the URL (e.g., `?today=2026-11-15`). If present, all date calculations (such as days since last payment) use this parameter; otherwise fallback to the current system date.
3. **Exact Test Selectors & DOM Contract:**
   - **Total Outstanding:** `#total-outstanding` (must contain the number, e.g. `11820` or `Rs 11,820`).
   - **Customer Row:** `[data-customer="<phone>"]` for each customer (e.g. `[data-customer="9000000101"]`).
   - **Customer Balance:** Inside the customer row, an element with `[data-balance]` containing the numeric balance.
   - **WhatsApp Reminder:** An anchor tag `a[data-remind="<phone>"]` with `href="https://wa.me/91<phone>?text=<message>"`. The message must contain the customer's name and balance in rupees.
   - **Payment Screenshot Attachment:** A file input `#shot-input` on the payment form. After saving, the entry displays `img[data-shot]`.

### B. Remaining Open Questions for Client / Product Owner
1. **Screenshot File Size Quota:** For live counter usage, maximum image file size accepted by `#shot-input` before local compression downsamples it.
2. **UPI Merchant ID for Bonus:** To embed the bonus UPI link (`upi://pay?pa=...&am=...`), what default Merchant Virtual Payment Address (`pa`) and Payee Name (`pn`) should be used? (e.g. `lakshmi.kirana@upi`).
3. **Overdue Duration for Zero-Payment Customers:** If a customer has only credit entries and 0 payments, calculate days since their oldest credit entry, or rank them at the top?
4. **Final Deadline Date & Live URL Host:** What is the hard deadline timestamp when the automated AI tester will hit the public deployment?

---

## 3. Who This Is For

### Primary Persona: The Kirana Shop Owner ("Dukaandaar")
- **Profile:** Runs a busy neighbourhood provision store. Manages hundreds of walk-in transactions daily while balancing suppliers, inventory, and family. Interacts with the phone intermittently with one hand while packing goods.
- **Goals:**  
  1. Instantly check how much an individual owes when they walk up to the counter.  
  2. Record a credit sale or cash/online payment in under ten seconds before serving the next customer.  
  3. Send polite, accurate debt reminder messages at the end of the month without manually typing numbers or re-calculating balances.  
  4. Ensure records are never wiped when the phone screen turns off or the application is reopened.

### Secondary Persona: The Customer
- **Profile:** Neighbourhood resident buying daily staples on short-term trust credit.
- **Goals:**  
  1. Receive clear, dispute-free reminders detailing their exact dues in rupees.  
  2. Have payment proof (such as transaction receipts) acknowledged and verified against their ledger.

### Tertiary Persona: The Client Assessor / Automated Evaluation Harness
- **Profile:** Automated testing script operating headlessly against a public web link.
- **Goals:**  
  1. Load sample shop datasets via an import interface without errors.  
  2. Verify numerical accuracy of customer balances, total outstanding credit, and sorting orders against known ground truth.

---

## 4. Scope, Locked (What Is In)

The following features form the core commitments of the initial build:

1. **Compact Mobile Form-Factor**  
   - Layout strictly tailored to approximately 375 px screen width.  
   - Single-column flow, zero horizontal scrolling, tap targets of at least 44 px for one-handed thumb interaction.

2. **Customer Directory**  
   - Register a customer with their full Name and a valid 10-digit phone number.  
   - List all registered customers with their individual current balance.  
   - Prominent header displaying the Shop's Total Outstanding Balance (the sum of all customer balances).

3. **Customer Ledger Detail**  
   - Dedicated ledger view per customer displaying complete transaction history.  
   - Chronological presentation with newest transactions listed first.  
   - Clear visual differentiation between Credit (goods given on debt) and Payment (money received).

4. **Transaction Recording**  
   - Add transaction entry with:  
     - Transaction Type: Credit or Payment  
     - Amount in rupees  
     - Transaction Date  
     - Short note / description (e.g., "rice and oil", "cash settled")  
   - Instant mathematical recalculation of the customer's balance and the shop total upon entry.

5. **Payment Receipt Visual Proof**  
   - Optional photo/screenshot attachment capability on payment transactions.  
   - Thumbnail preview displayed directly on the transaction entry row, expandable upon tap.

6. **One-Tap WhatsApp Reminder**  
   - Dedicated action button for each customer that directly launches a communication reminder via WhatsApp.  
   - Pre-formatted text including the customer's name, the shop name, and the exact outstanding amount in rupees.

7. **Zero-Database Local Persistence**  
   - Data persists reliably across application restarts, browser reloads, or device screen-offs without needing an external cloud server or remote database.

8. **Sample Data Import Interface**  
   - Dedicated import mechanism accepting data files structured in the client's provided shop format.  
   - Enables seamless switching of shop profiles for automated assessment.

---

## 5. Not Building, and Why (Scope Exclusions & Client Extras)

To maintain structural clarity and protect the delivery schedule, the following boundaries are established. Each optional extra listed by the client (worth 5 marks each) is evaluated below with its status:

| Item / Feature | Status | Justification |
| :--- | :--- | :--- |
| **Search by name or phone** *(Optional Extra)* | **IN (Phase 1)** | Essential counter utility: finding a customer among dozens by name or phone digits is fundamental to keeping transaction recording under ten seconds. |
| **Edit and delete an entry with recalculation** *(Optional Extra)* | **IN (Phase 1)** | Critical reliability feature: shopkeepers frequently make keystroke typos under rush conditions. Allowing correction prevents permanent ledger corruption. |
| **Overdue list sorted by days since last payment** *(Optional Extra)* | **IN (Phase 1)** | Core debt recovery tool: directly reinforces the central value proposition of identifying who owes money the longest. |
| **UPI payment link inside reminder** *(Optional Extra)* | **LATER (Phase 2)** | Requires merchant UPI ID configuration and deep verification of bank payment link URI standards. Pushed to immediate follow-up once core ledger calculations pass test gates. |
| **Spreadsheet-style data export** *(Optional Extra)* | **LATER (Phase 2)** | Secondary to core daily operations. The import box is mandatory for grading, while export is an administrative utility scheduled for Phase 2. |
| **Hindi and Telugu regional labels** *(Optional Extra)* | **LATER (Phase 2)** | Useful for regional adoption, but risks introducing layout overflow on 375 px screens if terminology strings are unvetted. Scheduled after primary English layout is locked. |
| **Reading amount from payment screenshot** *(Optional Extra)* | **OUT** | Requires optical text recognition / computer vision. The client's explicit brief states: *"No AI is needed in the product."* Adding visual text parsing introduces latency, error risk, and breaks the no-AI contract. |
| **Cloud User Authentication & Login** | **OUT** | No server or database is required. Adding passwords, SMS OTPs, or authentication servers creates unnecessary operational friction for a single-counter shop. |
| **Multi-Shop Tenant Switching in UI** | **OUT** | The app serves one local shop at a time. Alternate shops are loaded exclusively via the test import interface. |
| **Automated Payment Gateway / In-App Settlement** | **OUT** | App is a ledger, not a payment processor. It tracks debt and drafts reminders; it does not process bank debit or credit card clearing. |

---

## 6. Phasing

### Phase 1: Core Ledger & Evaluation Foundation (Immediate Delivery)
- Mobile-first interface (375 px baseline) with zero horizontal overflow.
- Customer management: Add customer (name + 10-digit phone), directory list, balance tally.
- Ledger entry engine: Add credit and payment entries (amount, date, note).
- Calculation engine: Total shop outstanding at top, individual customer balances.
- Payment screenshot attachment with thumbnail preview.
- One-tap WhatsApp reminder pre-filled with customer name and balance in rupees.
- Local persistence surviving application reloads.
- Data file import interface strictly matching client sample format.
- High-yield extras: Customer search, entry edit/delete with balance re-computation, overdue list.

### Phase 2: Enhanced Recovery & Localization (Follow-up)
- Inclusion of merchant UPI collection links inside WhatsApp reminder text.
- Spreadsheet-style structured data export.
- Bilingual toggle for Hindi and Telugu interface labels.

### Phase 3: Post-Evaluation Enhancements (Future Consideration)
- PDF account statement generation for dispute resolution.
- Granular backup export and restore archives.

---

## 7. Success Metrics (Quantifiable Acceptance Criteria)

The application build will be validated against exact numerical thresholds:

1. **Sample Dataset Verification (Ground Truth Test)**  
   When the sample shop dataset (`Lakshmi Provision Store`) is loaded with reference date `15 November 2026`:
   - **Shop Total Outstanding:** Exactly **₹11,820**.
   - **Active Debtors:** Exactly **8 out of 8 customers** possess an outstanding balance.
   - **Customer Individual Balances:**
     - Sunita Devi (`9000000102`): **₹3,470** (Highest balance / top debtor)
     - Mohd Irfan (`9000000103`): **₹2,810**
     - Fatima Begum (`9000000106`): **₹2,830**
     - Anjali Reddy (`9000000104`): **₹1,260**
     - Ravi Kumar (`9000000101`): **₹670**
     - Kavitha S (`9000000108`): **₹300**
     - Venkat Naidu (`9000000107`): **₹250**
     - Prakash Rao (`9000000105`): **₹230**
   - **Total Transactions Loaded:** Exactly **35 entries** spanning September to October 2026.

2. **Interaction Efficiency Metrics**  
   - **Reminder Dispatch Speed:** A WhatsApp reminder must be triggered in **at most 2 taps** from the home directory, or **1 tap** from the customer's detail view.
   - **Transaction Logging Speed:** Adding a new credit or payment entry requires **under 15 seconds** of user effort.

3. **Layout & Usability Metrics**  
   - **Viewport Integrity:** 100% compliant at **375 px viewport width** with **0 px horizontal scroll**.
   - **Touch Target Standard:** All interactive buttons, tabs, and form elements measure at least **44 × 44 px**.
   - **Contrast Compliance:** All text and background combinations maintain a minimum contrast ratio of **4.5:1** for standard text and **3:0:1** for large text (24 px+).

4. **Persistence & System Integrity**  
   - **Data Retention:** **0% transaction or balance data loss** following application close, browser refresh, or session termination.
   - **Recalculation Accuracy:** 100% mathematical consistency across all balances after any entry edit or deletion.

---

## 8. Open Dependencies

We are currently blocked or awaiting input on the following external items:

1. **Client Resolution on Section 2 Questions:** Specifically regarding import replace vs. merge behavior, reference date override mechanism for automated grading, and duplicate phone handling.
2. **Definitive Submission Deadline:** Date and exact hour when the client's automated test bot will evaluate the live link.
3. **Automated Tester Specification:** Target browser viewport, user-agent details, or automated harness endpoint conventions expected by the client's testing bot.
4. **Deployment Destination Details:** Confirmation of target public web address constraints or environment requirements for hosting the live evaluation link.

---

## 9. Assumptions Log

Every item below represents an assumption introduced to flesh out practical requirements where the client brief remained silent. A real client would have specified these:

1. `[ASSUMPTION: Currency]` All financial transactions and calculations are denominated in Indian Rupees (₹ / Rs.), as implied by Indian kirana terminology and phone numbering.
2. `[ASSUMPTION: Unique Identifier]` A 10-digit phone number is assumed to be the unique identifier for a customer record; two customers cannot share the same phone number.
3. `[ASSUMPTION: Import Behavior]` In the absence of clarification, importing a new data file is assumed to **replace** existing records to ensure predictable testing states for grading.
4. `[ASSUMPTION: Default Reference Date]` When running under evaluation, the app assumes "Today" defaults to `15 November 2026` if provided by sample data, falling back to system clock otherwise.
5. `[ASSUMPTION: Overdue Calculation Baseline]` For customers who have never made a payment, "days since last payment" is assumed to be calculated from the date of their oldest unpaid credit entry.
6. `[ASSUMPTION: Negative Balances / Overpayments]` A payment exceeding the current balance is assumed to be permissible, resulting in a negative balance representing advance credit.
7. `[ASSUMPTION: Image Storage & Compression]` Attached screenshot images are assumed to be client-side compressed to under 1 MB to prevent device storage quotas from failing.
8. `[ASSUMPTION: WhatsApp Integration Mechanism]` Assumed to be triggered via standard universal device communication web links that pre-fill the recipient phone number and message body.
9. `[ASSUMPTION: Primary Language]` The base interface language is assumed to be Indian English, with regional localization reserved for Phase 2.
10. `[ASSUMPTION: Non-Paper Visual Style]` Design suggestions (such as faux-paper backgrounds, ruled notebook lines, or skeuomorphic leather binders) are treated as optional stylistic proposals, not mandatory requirements.

---

## 10. Period & Breakdown Bank Statement Feature (Locked Specification)

- **Goal:** Provide the shopkeeper with bank-grade formal account statements for all time periods (Today, This Week, This Month, Custom Date Range).
- **Triggers:**
  1. Main Summary Card: Full-width button `📄 View Period Statement` located directly beneath `Credit Given` and `Collected` boxes.
  2. Credit Breakdown Modal: `📄 Statement of Credits` button.
  3. Collected Breakdown Modal: `📄 Statement of Collected` button.
- **In-App Document Preview Modal ("Watch Document"):**
  - Shop branding ("Bunty Kirana Store - Digital Khata Ledger").
  - Clear statement period dates, generation timestamp honoring `?today=YYYY-MM-DD`.
  - Financial summary cards (Total Credits, Total Payments Collected, Net Difference, Transaction Count).
  - Clean itemized tabular ledger (Index, Date, Customer Name, Mobile, Type, Amount in Rupees, Note).
- **Multi-Format Export Options:**
  - **PDF (.pdf):** Clean bank-style statement document generated via jsPDF and browser print dialog.
  - **Word Document (.docx):** Structured MSO document.
  - **Plain Text (.txt):** Neatly aligned monospace ASCII ledger report.
  - **CSV (.csv):** Standard RFC 4180 comma-separated values with UTF-8 BOM.
  - **Excel (.xls):** Native spreadsheet table with styled headers and currency numbers.
- **Viewport & Contrast:**
  - Fully responsive at 375 px mobile viewport.
  - Dark mode and Light mode WCAG AA compliance.

