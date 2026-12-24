# Tirumala Darshan Assistant

**Save Once. Reuse Anytime. Book Faster.**

A Manifest V3 Google Chrome Extension built with React, TypeScript, Vite, and Tailwind CSS to simplify and speed up Tirumala Tirupati Devasthanams (TTD) Special Entry Darshan (Sri PAT) pilgrim data entry.

> **Important Safety Note:** This extension assists with pilgrim form data entry only. It never bypasses CAPTCHAs, booking queues, availability checks, or payment verification. Users remain responsible for reviewing all details and completing booking and payment themselves.

---

## Key Modules

1. **Welcome Dashboard** — Overview KPIs, booking readiness indicator, quick-select family groups, upcoming darshan countdown, and recent activity.
2. **Saved Pilgrims** — Full CRUD management for individual pilgrim profiles storing the 5 required TTD details (Name, Age, Gender, Photo ID Proof Type, Photo ID Number), with live format validation, duplicate ID detection, search/filters, and masking toggle.
3. **Family & Pilgrim Sets** — Reusable family groups and custom pilgrim combinations referencing saved profiles (zero duplicate records), with drag-free slot ordering (`#1`–`#6`).
4. **Smart Autofill** — Pre-autofill validation & preview table, resilient multi-strategy DOM detector (custom CSS selectors, row containers, repeating inputs), React-compatible native value setter, field highlighting, and detailed fill report.
5. **Darshan Tracker** — Private local record of planned, booked, completed, and cancelled visits with receipt references, reporting time/location, ticket counts, and countdowns.
6. **Backup & Restore** — Export/import passphrase-encrypted backups (`.tda.json` using PBKDF2-SHA256 + AES-GCM 256-bit), plain JSON exports, and CSV pilgrim export, with safe **Merge** or **Replace** restore preview.
7. **Trust Center** — Transparent explanation of local-only architecture, Chrome permissions, encryption mode, strict automation boundaries, and one-click data wipe.
8. **Options & Settings** — Autofill timing/highlighting behavior, optional Master Passphrase lock with auto-lock timer, ID masking default, landing module preference, and custom CSS selector overrides for future TTD site updates.

---

## Local Build & Loading in Chrome

### 1. Build the Extension

```bash
npm install
npm run build
```

This generates PNG icons (`16`, `32`, `48`, `128`), type-checks with `tsc --noEmit`, bundles the Dashboard, Popup, Sandbox, Service Worker, and a self-contained IIFE `content.js` into `dist/`, and verifies required Manifest V3 files.

### 2. Load in Google Chrome

1. Open `chrome://extensions/` in Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `dist/` folder inside this project.
4. On first install, the Welcome Dashboard opens automatically with **sample demo profiles** so you can explore right away.

### 3. Test Autofill Live (Without Waiting for a Booking Slot)

1. From the Dashboard or Popup, click **Open Test Sandbox** (`sandbox.html`).
2. Switch the ticket count (`1`, `2`, `4`, or `6`).
3. Click the **Tirumala Darshan Assistant** toolbar icon (or use the **Smart Autofill** tab).
4. Click **Highlight detected form fields** to inspect detection, then click **Autofill**.
5. Notice that the simulated CAPTCHA field is intentionally left untouched.

---

## Security & Storage

- **No backend or telemetry:** All data stays inside `chrome.storage.local`.
- **Automatic encryption:** Even before enabling a master passphrase, your local vault is encrypted using AES-GCM (256-bit) via the Web Crypto API.
- **Optional Master Passphrase:** Upgrade to PBKDF2-SHA256 (120,000 iterations) + AES-GCM encryption with configurable inactivity auto-lock.
- **Minimal permissions:** `storage`, `activeTab`, `scripting`, and host permissions restricted strictly to `ttdevasthanams.ap.gov.in` and `tirupatibalaji.ap.gov.in`.

---

## Project Structure

```text
├── dashboard.html           # Full-page dashboard & options entry
├── popup.html               # Compact toolbar popup (400×540)
├── sandbox.html             # Built-in TTD form autofill test sandbox
├── public/
│   ├── manifest.json        # Chrome Extension Manifest V3
│   └── icons/               # Generated 16/32/48/128 PNG icons
├── scripts/
│   ├── generate-icons.mjs   # Pure Node PNG icon generator
│   └── postbuild.mjs        # Dist bundle verification
├── src/
│   ├── background/index.ts  # MV3 service worker
│   ├── content/index.ts     # Self-contained IIFE autofill engine
│   ├── components/          # Shared UI components & LockScreen
│   ├── context/AppContext.tsx
│   ├── dashboard/           # Dashboard shell + all 8 modules
│   ├── popup/               # Toolbar popup app
│   ├── sandbox/             # TTD SED test sandbox form
│   ├── shared/              # Types, constants, crypto, storage, validation
│   └── styles/index.css
├── vite.config.ts           # Main multi-page + background build
└── vite.content.config.ts   # Dedicated IIFE content script build
```
