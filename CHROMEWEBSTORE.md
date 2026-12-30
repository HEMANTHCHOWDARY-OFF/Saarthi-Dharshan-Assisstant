# Chrome Web Store Listing — Saarthi Dharsham Assisstant

> Last Updated: 2026-12-30

## Store Listing

**Extension Name** [REQUIRED]
Saarthi Dharsham Assisstant

**Short Description** [REQUIRED]
Save pilgrim profiles once, organize family sets, and autofill TTD Special Entry Darshan forms faster with local encrypted storage.

**Detailed Description** [REQUIRED]
Save your family's pilgrim details once and fill Tirumala Tirupati Devasthanams (TTD) Special Entry Darshan and Seva booking forms in seconds without retyping.

Key features:
Save pilgrim profiles with built-in format validation for names, ages, genders, and Aadhaar numbers
Organize reusable family groups and Seva-specific sets (up to 6 pilgrims per booking) with custom slot ordering
Preview and validate all details before autofilling supported TTD booking pages
Auto-detect the active Seva booking page and match your saved group automatically
Track planned, booked, completed, and cancelled darshan visits with dates, slots, and booking references
Export and restore encrypted backups or CSV files locally

How to use it:
1. Open the extension dashboard and add your family's pilgrim profiles (or create a Seva group).
2. Navigate to a TTD booking form on ttdevasthanams.ap.gov.in or tirupatibalaji.ap.gov.in.
3. Click the extension toolbar icon, select your group, and review the detected form rows.
4. Click Autofill to populate the form fields, then review every field and complete CAPTCHA and payment yourself.

Privacy and safety:
This is an independent, unofficial utility and is not affiliated with, sponsored by, or endorsed by Tirumala Tirupati Devasthanams (TTD). All pilgrim profiles, groups, and booking notes stay exclusively on your device with local storage protection (and an optional master passphrase lock for stronger encryption at rest). The extension makes no external network requests, collects no analytics, and sends no data to any server. It never solves or bypasses CAPTCHAs, OTPs, queues, slot availability checks, or payment steps.

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Saves pilgrim profiles locally and autofills TTD Special Entry Darshan and Seva booking forms on official TTD portals when triggered by the user.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `public/icons/icon128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 4 | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 5 | 1280×800 or 640×400 | ⬜ Not created | |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | |
| Marquee Promo Tile | 1400×560 | ⬜ Not created | |

### Screenshot Notes
- Screenshot 1: Welcome Dashboard showing empty/fresh or clearly fictional demo state (do not use real Aadhaar numbers).
- Screenshot 2: Seva Groups view showing reusable family group creation and slot ordering.
- Screenshot 3: Toolbar popup detecting a supported TTD booking form and highlighting fields.
- Screenshot 4: Darshan Tracker and Backup & Restore screens highlighting local encrypted backup options.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Stores the user's encrypted pilgrim profiles, family/Seva groups, darshan tracker entries, and extension preferences locally on the device. |
| `activeTab` | permissions | Reads the active tab's URL and title when the user clicks the extension icon so the popup can check whether a supported TTD booking page is open. |
| `scripting` | permissions | Runs the autofill and field-detection logic on the active booking tab strictly when the user clicks Scan, Highlight, or Autofill. |
| `https://ttdevasthanams.ap.gov.in/*`, `https://*.ttdevasthanams.ap.gov.in/*` | host_permissions | Needed to detect pilgrim form fields and populate user-approved pilgrim details on the official TTD Devasthanams booking portal. |
| `https://tirupatibalaji.ap.gov.in/*`, `https://*.tirupatibalaji.ap.gov.in/*` | host_permissions | Needed to detect pilgrim form fields and populate user-approved pilgrim details on the alternate official TTD Tirupati Balaji booking portal. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

All pilgrim details, family groups, tracker records, and settings are entered by the user and stored strictly locally in the user's browser profile. Zero data is transmitted off-device, no analytics/telemetry are collected, and no external API calls are made.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | Stored locally only | No | User enters pilgrim names/ages/IDs solely for on-device form autofill | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | No | No | Optional master passphrase is used only locally to encrypt stored data | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | — | No |
| User activity | No | No | — | No |
| Website content | No | No | Form fields are read locally solely on user action to perform autofill | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
TODO: Host a public privacy policy URL before submitting to the Chrome Web Store (e.g., GitHub Pages, your website, or a public page stating that all data stays locally on the user's device, with zero external transmission or third-party sharing).

## Distribution

**Visibility**: Public
**Regions**: All regions (or India if preferred)

## Developer Info

**Publisher Name** [REQUIRED]
TODO: Add publisher / organization name

**Contact Email** [REQUIRED]
TODO: Add monitored support email

**Support URL / Email** [RECOMMENDED]
TODO: Add GitHub Issues URL or support website

**Homepage URL** [RECOMMENDED]
TODO: Add homepage URL

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-30 | Production-ready public release: local-only encrypted vault, no preloaded test data, no test sandbox, daily access code gate removed (ready for future app integration), minimal MV3 permissions. | Draft |

## Review Notes

### Known Issues / Limitations
- **Extension name spelling / consistency:** `manifest.json` currently uses `"Saarthi Dharsham Assisstant"`, while `README.md` / backup format strings reference `"Tirumala Darshan Assistant"`. Confirm before submitting which single name to use and fix any spelling typos so `manifest.json`, UI, and Chrome Web Store listing match exactly.
- **Minimum Chrome version:** `manifest.json` sets `"minimum_chrome_version": "102"` to guarantee `chrome.scripting.executeScript` with `world: 'MAIN'` support.
- **Unwired dashboard modules:** `BackupModule.tsx`, `SettingsModule.tsx`, and `TrustCenterModule.tsx` exist in `src/dashboard/modules/` but are not currently exposed in `src/dashboard/App.tsx`'s navigation sidebar (`NAV_ITEMS`). Wire them in if you want end users to access Backup/Restore, Master Passphrase settings, and Trust Center before publishing, or remove unused copy from the store description so listing claims match visible UI exactly.
- **Affiliation disclaimer:** Clearly states that this is an independent, unofficial utility and is not affiliated with or endorsed by Tirumala Tirupati Devasthanams (TTD).
- **Zero external calls:** The daily access code flow and `optional_host_permissions` for `saarthiguide.in` were removed so the extension runs 100% locally until future app integration is re-added.

### Rejection History
None yet.
