# Saarthi Dharshan Assisstant

**Save Once. Reuse Anytime. Book Faster.**

A Manifest V3 Google Chrome Extension built with **React 18**, **TypeScript**, **Vite 6**, and **Tailwind CSS** to manage family pilgrim profiles and speed up Tirumala Tirupati Devasthanams (TTD) Special Entry Darshan (Sri PAT) form entry.

> **Safety Boundary:** This extension assists with pilgrim form data entry only. It never bypasses CAPTCHAs, OTPs, booking queues, availability checks, or payment verification. You remain responsible for reviewing all details and completing booking and payment yourself.

---

## Features & Modules

1. **Welcome Dashboard** — KPIs, booking readiness indicator, quick-select family groups, upcoming darshan countdown, and recent activity.
2. **Saved Pilgrims** — Full CRUD management for pilgrim profiles (Name, Age, Gender, Aadhaar Card number) with **Verhoeff checksum** validation, duplicate ID detection, search/filters, and ID masking.
3. **Family & Pilgrim Sets** — Reusable family groups and custom sets referencing saved profiles (no duplicate records), with slot ordering (`#1`–`#6`).
4. **Smart Autofill** — Pre-autofill validation and preview table, dual-world execution (MAIN-world React internals with isolated content script fallback), multi-strategy DOM detection, field highlighting, and detailed per-field reports.
5. **Darshan Tracker** — Private local record of planned, booked, completed, and cancelled visits with booking references, reporting time/location, ticket counts, and countdowns.
6. **Backup & Restore** — Export/import passphrase-encrypted backups (PBKDF2-SHA256 + AES-GCM 256-bit), plain JSON exports, and CSV pilgrim export, with **Merge** or **Replace** restore preview.
7. **Trust Center** — Overview of the local-only storage model, Chrome permissions, encryption mode, automation boundaries, and one-click local data wipe.
8. **Options & Settings** — Autofill timing/highlighting behavior, optional Master Passphrase lock with inactivity auto-lock, ID masking default, default landing tab, and custom CSS selector overrides for future TTD site updates.

---

## Quick Start: Load in Google Chrome

A prebuilt `dist/` bundle is included in this repository, so you can load the extension directly without building:

1. Open `chrome://extensions/` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `dist/` folder in this project.
4. On first install, the Welcome Dashboard opens automatically with sample demo profiles so you can explore right away.

---

## Local Development & Build

### Prerequisites
- Node.js 18+ and npm

### Install & Run Dev Server

```bash
npm install
npm run dev
```

In development and preview modes, visiting `http://localhost:5173/` automatically redirects to `/dashboard.html` (configured in `vite.config.ts`). You can also open each entry page directly:

- **Dashboard:** `http://localhost:5173/dashboard.html`
- **Popup:** `http://localhost:5173/popup.html`
- **Test Sandbox:** `http://localhost:5173/sandbox.html`

> **Note:** The Vite dev server uses `localStorage` for UI previews. To test live autofill injection into the Sandbox or TTD portal, load the built `dist/` folder as an unpacked Chrome extension.

### Typecheck & Production Build

```bash
npm run typecheck   # Run tsc --noEmit
npm run build       # Typecheck, generate icons, build dist/ + content.js, and verify MV3 output
npm run icons       # Regenerate PNG icons (16, 32, 48, 128)
```

---

## Testing Autofill Safely (Built-in Sandbox)

1. From the Dashboard or Popup, click **Open Test Sandbox** (`sandbox.html`).
2. Choose a ticket count (`1`, `2`, `4`, or `6`).
3. Open the **Saarthi** toolbar popup (or the **Smart Autofill** tab).
4. Click **Highlight detected form fields** to verify detection, then click **Autofill**.
5. Confirm that the simulated CAPTCHA field is intentionally left untouched.

---

## How the Autofill Engine Works

- **Primary (MAIN World):** `src/shared/mainWorldAutofill.ts` is injected via `chrome.scripting.executeScript({ world: 'MAIN' })` to interact reliably with React controlled inputs and custom dropdowns (`_valueTracker`, `__reactProps$`, `__reactFiber$`).
- **Fallback (Isolated World):** `src/content/index.ts` (bundled as an IIFE `dist/content.js`) handles custom CSS selector overrides and pages where MAIN-world execution is restricted.
- **Detection Order:** Custom selectors → TTD `input.floating-input` / `input[label]` rows → generic row containers → visual row geometry fallback.
- **Safety Filter:** Explicit keyword exclusions skip CAPTCHA, OTP, PIN, CVV, password, email, mobile, address, slot, and payment fields.

---

## Security & Storage

- **Local-only:** No backend server, analytics, or external requests. All data stays in `chrome.storage.local`.
- **Encryption at rest:** Data is encrypted with **AES-GCM (256-bit)** via the Web Crypto API. By default it uses a local device key stored alongside the vault; enabling the optional **Master Passphrase** upgrades encryption to **PBKDF2-SHA256 (120,000 iterations) + AES-GCM**.
- **Minimal permissions:** `storage`, `activeTab`, `scripting`, and host permissions limited to `ttdevasthanams.ap.gov.in` and `tirupatibalaji.ap.gov.in`.

---

## Project Structure

```text
├── dashboard.html           # Full-page dashboard & options entry
├── popup.html               # Compact toolbar popup
├── sandbox.html             # Built-in TTD form autofill test sandbox
├── public/
│   ├── manifest.json        # Chrome Extension Manifest V3
│   └── icons/               # Generated 16/32/48/128 PNG icons
├── scripts/
│   ├── generate-icons.mjs   # Pure Node PNG icon generator
│   └── postbuild.mjs        # Dist bundle verification
├── src/
│   ├── background/index.ts  # MV3 service worker
│   ├── content/index.ts     # Self-contained IIFE autofill engine (fallback)
│   ├── components/          # Shared UI components & LockScreen
│   ├── context/AppContext.tsx
│   ├── dashboard/           # Dashboard shell + 8 modules
│   ├── popup/               # Toolbar popup app
│   ├── sandbox/             # TTD SED test sandbox form
│   ├── shared/              # Types, constants, crypto, storage, validation, MAIN-world autofill
│   └── styles/index.css
├── vite.config.ts           # Multi-page + background build + dev `/` redirect
└── vite.content.config.ts   # Dedicated IIFE content script build
```
