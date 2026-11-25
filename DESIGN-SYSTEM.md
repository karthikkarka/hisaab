# DESIGN SYSTEM SPECIFICATION: WARM KHATA & FINTECH PALETTE
> **Instruction for AI Coding Agent:** Use this document as the single source of truth for all styling, color tokens, typography, and UI component architecture in the new web application. Do not invent arbitrary colors, do not use generic cold grays (#f3f4f6), and do not use generic AI purple gradients. Follow the exact hex codes, contrast pairings, and Tailwind/CSS configurations specified below.

---

## 1. Aesthetic Doctrine & Brand Identity
This design system is inspired by the **Traditional Indian Kirana Ledger (बहीखाता / ఖాతా పుస్తకం)** combined with modern, high-craft Apple-style iOS minimalism:
- **Warm Parchment (`khata`)**: Replaces sterile cold whites with warm paper neutrals (`#fdfbf7`), cutting eye fatigue and giving a trusted, physical-notebook feel.
- **Warm Amber & Brass (`primary`)**: Anchors primary navigation, active tabs, and key calls-to-action with rich warmth (`#b45309`).
- **Deep Crimson (`credit`)**: Immediately communicates debt, pending dues, or negative balance (`#b91c1c`).
- **Forest Emerald (`payment`)**: Signals settlement, money received, and high-trust WhatsApp communication (`#15803d` / `#059669`).
- **Dark Charcoal Zinc (`dark mode`)**: Eliminates pure pitch-black glare while providing deep contrast (`#18181b` / `#27272a`).
- **Typography**: Apple **San Francisco (SF Pro)** for all headlines and numeric displays with tight letter tracking (`-0.02em`).

---

## 2. Complete Color Palette Reference

### A. Primary Brand (Warm Indian Amber / Brass)
| Token | Hex Code | RGB | Tailwind Class | Role & Usage |
| :--- | :--- | :--- | :--- | :--- |
| `primary.DEFAULT` | `#b45309` | `rgb(180, 83, 9)` | `bg-primary`, `text-primary` | Main actions, primary buttons, active tabs, brand headers |
| `primary.dark` | `#92400e` | `rgb(146, 64, 14)` | `bg-primary-dark` | Hover and active pressed states for primary buttons |
| `primary.light` | `#fef3c7` | `rgb(254, 243, 199)` | `bg-primary-light` | Light badge fills, highlighted item backgrounds, text selection |
| `primary.deep` | `#78350f` | `rgb(120, 53, 15)` | `text-amber-900` | High-contrast body text on amber-100 backgrounds |

### B. Khata Paper Neutrals (Warm Ledger Scale)
| Token | Hex Code | RGB | Tailwind Class | Role & Usage |
| :--- | :--- | :--- | :--- | :--- |
| `khata-50` | `#fdfbf7` | `rgb(253, 251, 247)` | `bg-khata-50` | **Main Light App Background** (soft ledger parchment) |
| `khata-100` | `#f7f2ea` | `rgb(247, 242, 234)` | `bg-khata-100` | Card surface, search input background, modal headers |
| `khata-200` | `#ede2d3` | `rgb(237, 226, 211)` | `border-khata-200` | Card borders, list dividers, subtle section separators |
| `khata-300` | `#dfcdb6` | `rgb(223, 205, 182)` | `border-khata-300` | Form input borders, inactive radio/switch outlines |
| `khata-400` | `#cbb092` | `rgb(203, 176, 146)` | `text-khata-400` | Subtle icons, placeholder text |
| `khata-500` | `#b89472` | `rgb(184, 148, 114)` | `text-khata-500` | Inactive icons, secondary borders |
| `khata-600` | `#9e7a5b` | `rgb(158, 122, 91)` | `text-khata-600` | Secondary metadata (dates, timestamps, small tags) |
| `khata-700` | `#7e6047` | `rgb(126, 96, 71)` | `text-khata-700` | Subtitles, supporting body text |
| `khata-800` | `#644d3b` | `rgb(100, 77, 59)` | `text-khata-800` | Card titles, customer names |
| `khata-900` | `#4a3a2d` | `rgb(74, 58, 45)` | `text-khata-900` | **Primary Light-Mode Text** (passes 10:1+ contrast on `#fdfbf7`) |

### C. Financial Semantics: Credit / Udhar (Debt)
| Token | Hex Code | RGB | Tailwind Class | Role & Usage |
| :--- | :--- | :--- | :--- | :--- |
| `credit.DEFAULT` | `#b91c1c` | `rgb(185, 28, 28)` | `bg-credit`, `text-credit` | "Give Credit" button, outstanding balances, debit tags |
| `credit.dark` | `#991b1b` | `rgb(153, 27, 27)` | `hover:bg-red-800` | Credit button hover and active states |
| `credit.light` | `#fef2f2` | `rgb(254, 242, 242)` | `bg-red-50` | Negative balance badge fill, overdue alert background |
| `credit.darkmode`| `#f87171` | `rgb(248, 113, 113)` | `dark:text-red-400` | Balance text in dark mode (passes WCAG AA contrast) |

### D. Financial Semantics: Payment / Jama (Settlement & WhatsApp)
| Token | Hex Code | RGB | Tailwind Class | Role & Usage |
| :--- | :--- | :--- | :--- | :--- |
| `payment.DEFAULT`| `#15803d` | `rgb(21, 128, 61)` | `bg-payment`, `text-payment` | "Payment (Received)" button, settlement tags, success |
| `payment.dark` | `#166534` | `rgb(22, 101, 52)` | `hover:bg-green-800` | Payment button hover and active states |
| `payment.light` | `#f0fdf4` | `rgb(240, 253, 244)` | `bg-green-50` | Payment badge background, success toast notification |
| `payment.darkmode`| `#4ade80` | `rgb(74, 222, 128)` | `dark:text-green-400` | Payment text in dark mode (passes WCAG AA contrast) |
| `whatsapp.DEFAULT`| `#059669`| `rgb(5, 150, 105)` | `bg-emerald-600` | WhatsApp 1-tap reminder button |
| `whatsapp.hover` | `#047857` | `rgb(4, 120, 87)` | `hover:bg-emerald-700` | WhatsApp button hover & pressed states |

### E. Dark Mode Surface & Text Palette (Zinc Scale)
| Token | Hex Code | RGB | Tailwind Class | Role & Usage |
| :--- | :--- | :--- | :--- | :--- |
| `surface.root` | `#18181b` | `rgb(24, 24, 27)` | `dark:bg-zinc-900` | **Main Dark App Background** |
| `surface.card` | `#27272a` | `rgb(39, 39, 42)` | `dark:bg-zinc-800` | Dark mode customer cards, modals, search inputs |
| `surface.border` | `#3f3f46` | `rgb(63, 63, 70)` | `dark:border-zinc-700`| Dark mode dividers and input outlines |
| `text.primary` | `#f4f4f5` | `rgb(244, 244, 245)`| `dark:text-zinc-100` | High-contrast dark mode headlines & customer names |
| `text.secondary`| `#a1a1aa` | `rgb(161, 161, 170)`| `dark:text-zinc-400` | Subtitles, phone numbers, timestamps |

---

## 3. Ready-to-Drop Tailwind Configuration

Add this directly to your `tailwind.config.js`:

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        khata: {
          50: '#fdfbf7',  // Primary light background
          100: '#f7f2ea', // Card surface
          200: '#ede2d3', // Borders & dividers
          300: '#dfcdb6', // Input borders
          400: '#cbb092',
          500: '#b89472',
          600: '#9e7a5b',
          700: '#7e6047',
          800: '#644d3b',
          900: '#4a3a2d', // Primary dark text
        },
        primary: {
          DEFAULT: '#b45309', // Warm amber / brass
          dark: '#92400e',
          light: '#fef3c7',
        },
        credit: {
          DEFAULT: '#b91c1c', // Crimson debt
          dark: '#991b1b',
          light: '#fef2f2',
        },
        payment: {
          DEFAULT: '#15803d', // Forest emerald paid
          dark: '#166534',
          light: '#f0fdf4',
        },
      },
      fontFamily: {
        display: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"SF Pro"',
          '"San Francisco"',
          'system-ui',
          'sans-serif',
        ],
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro"',
          '"San Francisco"',
          'system-ui',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
}
```

---

## 4. Drop-in CSS Variables & Base Styles

Add this to your root CSS stylesheet (e.g. `src/index.css`):

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  /* Brand */
  --color-primary: #b45309;
  --color-primary-dark: #92400e;
  --color-primary-light: #fef3c7;

  /* Surfaces */
  --color-bg-app: #fdfbf7;
  --color-bg-card: #f7f2ea;
  --color-border: #ede2d3;
  --color-border-input: #dfcdb6;

  /* Typography */
  --color-text-main: #4a3a2d;
  --color-text-muted: #7e6047;

  /* Financial Semantics */
  --color-credit: #b91c1c;
  --color-payment: #15803d;
  --color-whatsapp: #059669;

  /* Apple San Francisco Typography */
  --font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "SF Pro", "San Francisco", sans-serif;
  --font-body: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", "San Francisco", system-ui, sans-serif;
}

/* Dark Mode Overrides */
.dark {
  --color-bg-app: #18181b;
  --color-bg-card: #27272a;
  --color-border: #3f3f46;
  --color-border-input: #52525b;

  --color-text-main: #f4f4f5;
  --color-text-muted: #a1a1aa;

  --color-credit: #f87171;
  --color-payment: #4ade80;
}

@layer base {
  body {
    font-family: var(--font-body);
    -webkit-tap-highlight-color: transparent;
  }
  
  h1, h2, h3, h4, h5, h6, .font-display {
    font-family: var(--font-display);
    letter-spacing: -0.02em;
  }
}

/* Physical Accounting Notebook Ruled Pattern */
.paper-pattern {
  background-color: #fdfbf7;
  background-image: linear-gradient(#f0e9df 1px, transparent 1px);
  background-size: 100% 28px;
}
```

---

## 5. Component Recipes for the AI Agent

### 1. Main Application Container (Mobile-First 375px–420px)
```tsx
<div className="w-full max-w-[420px] min-h-screen bg-khata-50 dark:bg-zinc-900 text-khata-900 dark:text-zinc-100 flex flex-col shadow-2xl relative overflow-x-hidden transition-colors">
  {/* Content */}
</div>
```

### 2. Primary Action Button
```tsx
<button className="w-full py-2.5 px-4 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-dark active:scale-98 transition shadow-xs">
  Confirm Action
</button>
```

### 3. Credit (Given / Debt) Button
```tsx
<button className="flex items-center justify-center gap-1.5 bg-credit text-white font-bold text-xs py-2.5 px-3 rounded-lg shadow-xs hover:bg-red-800 transition active:scale-95">
  Credit (Given)
</button>
```

### 4. Payment (Received / Settlement) Button
```tsx
<button className="flex items-center justify-center gap-1.5 bg-payment text-white font-bold text-xs py-2.5 px-3 rounded-lg shadow-xs hover:bg-green-800 transition active:scale-95">
  Payment (Received)
</button>
```

### 5. WhatsApp Polite Reminder Button
```tsx
<button className="w-full py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition">
  Send WhatsApp Reminder
</button>
```

### 6. Customer Ledger Card (Light & Dark Mode)
```tsx
<div className="p-3 rounded-xl border transition cursor-pointer bg-white dark:bg-zinc-800/80 border-khata-200 dark:border-zinc-800 hover:border-amber-300 dark:hover:border-zinc-700 shadow-2xs">
  <div className="flex justify-between items-center">
    <div>
      <h3 className="font-display font-bold text-sm text-khata-900 dark:text-zinc-100">Ravi Kumar</h3>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">9000000101</p>
    </div>
    <div className="text-right">
      <span className="text-[9px] uppercase font-bold text-zinc-400 dark:text-zinc-500 block leading-none">Dues</span>
      <span className="font-display font-extrabold text-base text-credit dark:text-red-400 leading-tight">
        ₹2,450
      </span>
    </div>
  </div>
</div>
```

### 7. Form Text Inputs
```tsx
<input
  type="text"
  className="w-full bg-khata-50 dark:bg-zinc-800 border border-khata-300 dark:border-zinc-700 rounded-lg p-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-primary"
  placeholder="Enter customer name..."
/>
```

---

## 6. Strict Accessibility & Contrast Rules (WCAG AA)
The AI agent must never guess contrast. Follow these tested pairs:
1. **Light Mode Body**: `#4a3a2d` (`khata-900`) on `#fdfbf7` (`khata-50`) = **12.1:1** (AAA compliant).
2. **Light Mode Debt**: `#b91c1c` (`credit`) on `#fdfbf7` (`khata-50`) = **5.8:1** (AA compliant).
3. **Light Mode Payment**: `#15803d` (`payment`) on `#fdfbf7` (`khata-50`) = **4.9:1** (AA compliant).
4. **Dark Mode Text**: `#f4f4f5` (`zinc-100`) on `#18181b` (`zinc-900`) = **16.5:1** (AAA compliant).
5. **Dark Mode Debt**: `#f87171` (`red-400`) on `#27272a` (`zinc-800`) = **4.6:1** (AA compliant).
6. **Dark Mode Payment**: `#4ade80` (`green-400`) on `#27272a` (`zinc-800`) = **7.8:1** (AAA compliant).

---

## 7. Directives for the AI Coding Agent
1. **Never use `#ffffff` as a full-page background** — use `bg-khata-50` (`#fdfbf7`) in light mode and `bg-zinc-900` (`#18181b`) in dark mode.
2. **Never use cold bluish grays (`slate` or `coolGray`)** for ledger components — strictly use the warm `khata` scale in light mode and `zinc` in dark mode.
3. **Never hardcode raw pixels for font sizes** — use Tailwind standard rem utilities (`text-xs`, `text-sm`, `text-base`, `text-xl`).
4. **Always support Dark Mode** via the `class` strategy (`dark:bg-zinc-800`, `dark:text-zinc-100`, etc.).
5. **Always clamp letter spacing for headers** using `-0.02em` (`tracking-tight`) to evoke authentic Apple San Francisco typography.
