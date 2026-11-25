# Tech Stack Architecture: Hisaab

**Document Goal:** What do we build it with, and why that?  
**Scale Target:** **[N]** Users (Evaluated at MVP: 1 active shopkeeper session / 1 automated testing bot; Scaled at Production: [N] = 1 to 1,000 independent kirana shops).

---

## 1. Scale and Resource Constraints

- **MVP Evaluation Scale:** Exactly 1 user (or automated grading robot) interacting with 1 shop ledger at a time on a mobile viewport (375 px). The client explicitly mandated: *"Data is still there after the app is closed and reopened. No database needed."*
- **Production Scale ([N] Users):** 1 to 1,000 independent local merchants operating on low-end Android smartphones across spotty 4G/3G mobile networks.
- **Budget Constraint:** $0.00 / month (100% Free Tier). Every component must run indefinitely on provider free allowances until specific user/storage thresholds force an upgrade.
- **Project Limitation:** Exactly **one** Supabase project utilized across all environments.

---

## 2. Layer-by-Layer Architecture

### 2.1 Database & Client Persistence

| Lifecycle Phase | Technology Choice | Constraint That Forced It |
| :--- | :--- | :--- |
| **MVP** | **Browser IndexedDB via Dexie.js** | Client constraint: *"Data is still there after the app is closed and reopened. No database needed"* + *"An import box that loads a data file... the client's tester will do this."* IndexedDB operates in-memory/on-disk locally with zero network roundtrips, zero credentials to leak, zero server cold starts, and immediate offline availability. |
| **Production** | **Supabase (PostgreSQL 15) with Row-Level Security (RLS)** | Multi-device backup, phone loss recovery, and cross-device sync require a centralized relational database. Postgres guarantees ACID transactions so debits and credits never desync. |

- **Why Dexie.js for MVP:** Native IndexedDB has an awkward, verbose event-based API. Dexie.js provides a clean, promise-based transactional repository pattern with indexed querying for customer phone numbers and transaction dates.
- **Rejected Alternatives:**
  - *Browser LocalStorage:* Rejected because LocalStorage has a rigid 5 MB limit, blocks the main thread synchronously during JSON serialization, and cannot store binary screenshot Blobs.
  - *Firebase Firestore:* Rejected because Firestore uses a NoSQL document model where balance recalculations require distributed document reads or complex cloud aggregation functions. Free tier also aggressively meters read/write counts.
  - *SQLite (WASM in browser):* Rejected because WASM binary overhead (~2 MB bundle) slows initial load time on 375 px budget phones and introduces filesystem sync complexity.
- **Transition from MVP to Production:** **REWRITE.** Replacing local Dexie.js repositories with Supabase Postgres client calls requires refactoring the data access layer into a unified repository interface.
- **Free Tier Boundary:** Supabase free plan provides 500 MB database storage. At ~200 bytes per transaction, 500 MB holds ~2.5 million transactions (supporting 500 shops recording 15 entries daily for nearly a year).

---

### 2.2 Authentication & Shop Identity

| Lifecycle Phase | Technology Choice | Constraint That Forced It |
| :--- | :--- | :--- |
| **MVP** | **Zero-Auth (Implicit Local Device Session)** | Client constraint: Zero cloud backend needed; the automated testing bot evaluates via a direct public link. Login walls, passwords, or SMS OTPs would immediately break headless automated grading. |
| **Production** | **Supabase Auth (Phone OTP via Twilio or WhatsApp OTP)** | Kirana owners do not use email/password combinations or Google social login for store operations. A 10-digit Indian mobile number with a one-time passcode is the only acceptable merchant onboarding flow. |

- **Rejected Alternatives:**
  - *Email & Password:* Rejected. Indian shopkeepers rarely use email for daily store accounting; forgotten password workflows create fatal support overhead.
  - *Custom JWT / OAuth Server:* Rejected. Requires maintaining auth server infrastructure, key rotations, and session tables, exceeding the zero-cost operational mandate.
- **Transition from MVP to Production:** **REWRITE.** Requires injecting an auth guard, tenant isolation (linking `shop_id` to `auth.uid()`), and migration of locally stored records into cloud account tables upon first login.
- **Free Tier Boundary:** Supabase Auth permits 50,000 Monthly Active Users (MAUs). The real constraint is SMS OTP cost (Twilio charges ~$0.02 - $0.05 per SMS in India). For free-tier production, WhatsApp OTP or Magic Link/free-tier SMS gateways must be capped.

---

### 2.3 Frontend Framework & State Management

| Component | Technology Choice | Constraint That Forced It |
| :--- | :--- | :--- |
| **UI Framework** | **React 18 + Vite** | Need rapid single-page component reactivity, strict TypeScript typing for ledger math, and lightning-fast client-side routing. Vite produces lightweight static assets (~150 KB gzip) that load instantly on low-end phones. |
| **Styling** | **Tailwind CSS** | The screen must be locked to 375 px width with custom 44 px touch targets, high-contrast text, and zero horizontal scrolling. Utility-first CSS compiles to a tiny purged stylesheet (<15 KB). |
| **Icons** | **Lucide React** | Client guideline prohibits emoji in UI. Lucide renders lightweight, tree-shakeable inline SVGs with crisp visual scaling. |
| **State Store** | **Zustand** | Transaction additions, customer balance tallies, and shop totals must trigger instant UI re-renders without prop drilling or heavy context re-render cascades. |

- **Rejected Alternatives:**
  - *Next.js / SSR Framework:* Rejected. Server-Side Rendering (SSR) requires Node.js server compute or edge runtime infrastructure, increasing hosting cost and introducing cold starts. The app is a local-first utility tool.
  - *Flutter / React Native:* Rejected. Client specifies testing via a public live web link, not app store APK/IPA distribution.
  - *Vanilla JavaScript (No Framework):* Rejected. Maintaining reactive balance recalculations, live search filtering, modal states, and thumbnail previews across multiple views in raw DOM manipulation becomes brittle and error-prone.
- **Transition from MVP to Production:** **CONFIG SWITCH.** Frontend components remain identical. Only data fetching hooks switch from Dexie.js observables to Supabase sync hooks.

---

### 2.4 Hosting & Static Delivery

| Component | Technology Choice | Constraint That Forced It |
| :--- | :--- | :--- |
| **Hosting Provider** | **Vercel (Hobby Free Plan)** | Need zero-cost static single-page web hosting, automated Git deployments, instant rollback, and global edge CDN caching for low-latency delivery. |

- **Rejected Alternatives:**
  - *AWS S3 + CloudFront:* Rejected. Requires AWS IAM setup, billing alarms, bucket policies, and payment credentials.
  - *Self-Hosted VPS (DigitalOcean/Linode):* Rejected. Violates the $0 budget constraint ($4–$6/month minimum) and requires OS patching and manual uptime monitoring.
  - *GitHub Pages:* Rejected. Inferior single-page application (SPA) client-side routing support (requires 404 hacks for direct URL routing).
- **Transition from MVP to Production:** **CONFIG SWITCH.** Custom domain addition and environment variable updates.
- **Free Tier Boundary:** Vercel Hobby tier allows 100 GB bandwidth/month and 100 daily build deployments. A 200 KB web app can serve 500,000 page views per month without paying a cent.

---

### 2.5 Server Functions & Backend Compute

| Lifecycle Phase | Technology Choice | Constraint That Forced It |
| :--- | :--- | :--- |
| **MVP** | **None (100% Client-Side Static Architecture)** | PRD requirement: zero database, sample data loaded via client import box, zero AI. Running all ledger math, date parsing, and image scaling directly in the browser completely eliminates backend failures and latency. |
| **Production** | **Supabase Edge Functions (Deno / TypeScript)** | Used strictly for scheduled daily overdue checks, database maintenance, or webhook notifications. |

- **Rejected Alternatives:**
  - *Dedicated Express/Fastify Node.js Server:* Rejected. Requires persistent server process hosting (Render, Railway, or VPS), introducing idle costs or cold-start sleep delays (50+ seconds on free tiers).
- **Transition from MVP to Production:** **CONFIG SWITCH / ADDITION.** Adding edge functions does not disrupt the static frontend.
- **Free Tier Boundary:** Supabase Edge Functions include 500,000 invocations per month on the free tier.

---

### 2.6 Feature-Specific Demands

#### A. Payment Receipt Screenshot Handling
- **MVP Constraint:** Screenshots must be attached to payment transactions and displayed as inline thumbnails without an external file server.
- **Technology Choice (MVP):** **Client-Side HTML5 Canvas Compression + IndexedDB Blob Storage.**
  - When the user selects an image, a hidden `<canvas>` resizes it to maximum dimensions of 800 × 800 px at 0.7 JPEG quality, reducing 5 MB phone photos down to ~60–100 KB.
  - The compressed image is stored directly as a binary `Blob` in IndexedDB.
- **Production Choice:** **Supabase Storage Bucket (`receipts`).**
  - Compressed images are uploaded to a public/authenticated bucket via standard multipart upload; only the resulting storage URL is stored in Postgres.
- **Road Not Taken:** Storing raw uncompressed Base64 strings. Base64 adds a 33% size penalty and quickly exceeds client storage limits.
- **Transition:** **REWRITE.** Media storage engine shifts from local IndexedDB object store to Supabase Storage client SDK.

#### B. WhatsApp Reminder Dispatch
- **Constraint:** One-tap dispatch pre-populated with customer name and outstanding balance in rupees, functioning reliably on both mobile devices and desktop test harnesses without API fees.
- **Technology Choice:** **Universal URI Scheme (`https://wa.me/<number>?text=<encoded_message>`).**
  - Formats phone number into international format (`91XXXXXXXXXX`).
  - Encodes message text with URL encoding (`encodeURIComponent`).
  - Tapping opens the native WhatsApp application instantly via OS deep link.
- **Rejected Alternatives:**
  - *WhatsApp Business Cloud API:* Rejected. Requires Meta Business verification, template approvals, payment card attachment, and per-conversation messaging fees ($0.01 per utility message).
- **Transition:** **CONFIG SWITCH.** Stays universal URI. An API service can be toggled in future if automated non-interactive background dispatch is ever desired.

#### C. Sample Data Import & Validation Engine
- **Constraint:** Automated testing harness will upload a data file matching the client's sample format (`shop`, `customers`, `entries`).
- **Technology Choice:** **Client-Side File Reader + Zod Schema Validation.**
  - Browser native `FileReader` parses uploaded file.
  - `Zod` validates the structure at runtime (rejecting invalid types, missing phone numbers, or corrupted dates).
  - Validated records are atomically committed to the local ledger store.
- **Rejected Alternatives:** Manual untyped `JSON.parse()` without validation. Rejection risk: Malformed test data could throw uncaught runtime exceptions and crash the testing runner.

---

## 3. MVP vs. Production Comparison Matrix

| Component | MVP Architecture (What We Build Now) | Production Architecture (Scale [N]) | Migration Type |
| :--- | :--- | :--- | :--- |
| **Client App** | React 18 + Vite (SPA) | React 18 + Vite (SPA / PWA) | Config Switch |
| **Styling & UI** | Tailwind CSS (375 px baseline) | Tailwind CSS + RTL/i18n fonts | Config Switch |
| **Data Storage** | Browser IndexedDB (Dexie.js) | Supabase PostgreSQL 15 | **REWRITE** |
| **Authentication** | Zero-Auth / Single Local Shop | Supabase Auth (Phone OTP) | **REWRITE** |
| **Receipt Images** | IndexedDB Binary Blobs (<100 KB) | Supabase Storage Bucket | **REWRITE** |
| **Reminders** | Direct `wa.me` URL Deep Link | `wa.me` URL or Cloud API | Config Switch |
| **Data Import** | Client-side File Reader + Zod | Client-side File Reader + Zod | Unchanged |
| **Hosting** | Vercel Static Hosting (Hobby) | Vercel Static Hosting (Hobby) | Config Switch |
| **Backend Compute**| None (Pure Client-Side) | Supabase Edge Functions | Config Switch |

---

## 4. Free Tier Thresholds & Upgrade Triggers

We remain on 100% free tiers until reaching the following exact operational boundaries:

| Provider | Free Limit Metric | What Forces the Upgrade to Paid |
| :--- | :--- | :--- |
| **Vercel** | 100 GB bandwidth / month | App bundle is ~200 KB. Would require >500,000 monthly site loads. |
| **Supabase DB** | 500 MB PostgreSQL storage | ~2.5 million ledger entries. At 15 entries/day/shop, supports 450 shops for a full year. Exceeding forces $25/month Pro tier. |
| **Supabase Storage**| 1 GB file storage | At ~80 KB per compressed receipt thumbnail, holds ~12,500 receipts. Exceeding forces upgrade to Pro plan. |
| **Supabase Inactivity**| Pauses project after 7 days without activity | Free tier projects pause if no queries occur for 7 days. Production needs a periodic health ping cron or Pro tier ($25/mo). |
| **Twilio / SMS** | $0 (No free tier in India) | Phone OTP requires paid credit from day one of cloud rollout (~₹1.50 per SMS). |

---

## 5. The Decision Most Expensive to Reverse

### The Choice: **Local-First Client Storage (Dexie.js) vs. Direct Cloud Database (Supabase Postgres)**

**Why this is the most expensive decision:**  
For the MVP, choosing client-side IndexedDB is mandatory: it matches the client's explicit *"No database needed"* constraint, eliminates backend infrastructure points of failure, allows instant zero-latency test data import, and guarantees that the client's automated tester evaluates a rock-solid, zero-network-delay application.

However, moving from a local-only IndexedDB architecture to a multi-tenant cloud PostgreSQL database in production is an **asymmetric architectural rewrite**:
1. **Data Access Layer Refactor:** Every synchronous or local async repository query must be rewritten to handle remote network latencies, offline sync conflict resolution, optimistic UI updates, and error states.
2. **Security Architecture Overhaul:** Moving to Postgres requires writing and testing Supabase Row-Level Security (RLS) policies to ensure Shop A cannot read or write records belonging to Shop B.
3. **Migration Mechanics:** Once real shopkeepers record entries locally on their phones, upgrading them to cloud sync requires building a client-to-cloud migration pipeline to securely upload their local IndexedDB state into Postgres without duplicating or losing transactions.

**Mitigation in MVP code:**  
To minimize this future cost, the MVP must encapsulate all Dexie.js database operations inside a clean **Repository Interface** (`CustomerRepository`, `TransactionRepository`). When moving to Supabase, only the repository implementation classes change, leaving the React UI components, ledger calculation logic, and validation hooks completely untouched.
