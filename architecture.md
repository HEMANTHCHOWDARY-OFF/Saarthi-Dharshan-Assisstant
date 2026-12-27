# Architecture — Saarthi Dharshan Assistant

> Status: Living document · Drafted 2026-12-25
> Legend: ✅ Implemented today · 🚧 Planned / proposed
> Companions: `README.md`, `package.json`, `public/manifest.json`
> Related product: SaarthiGuide (`E:\Projects\Saarthi\saarthiguide1`, https://www.saarthiguide.in)

---

## 1. Purpose, scope and safety boundary

Saarthi Dharshan Assistant is a Manifest V3 Chrome extension that stores TTD
pilgrim details on-device (encrypted) and autofills TTD online booking forms.
It is the companion extension to **SaarthiGuide** (web app + Android app),
which will issue the access codes that unlock the extension.

Non-negotiable boundaries (apply to every module, current and planned):

- Fills pilgrim / person identity fields only. **Never submits a form.**
- Never touches CAPTCHA, OTP, login, password, payment, card/CVV, booking
  queues, slot availability, or booking choices (date / slot / ticket count /
  laddu quantity).
- The user always performs those steps manually on the official TTD portal.
- Vault and pilgrim PII stay on the device. The only planned outbound request
  is license activation/refresh to SaarthiGuide, carrying the access code, a
  hashed random install id and the extension version — never pilgrim data.
- Booking on TTD is only via the official portal `ttdevasthanams.ap.gov.in`.
  TTD states no agents/third parties are authorised; this extension is a
  local form-entry aid, not a booking agent and not a queue bypass.

### 1.1 Why this product exists

Quota-release bookings for popular darshans sell out in minutes. The identity
step (typing name/age/gender/ID for up to 6 pilgrims) is pure friction at
10 AM release time. Compressing that step from ~1–2 minutes of typing to a
few hundred milliseconds gets the pilgrim to the payment step inside the
session window. The extension **cannot** hold a slot, bypass waiting lines or
beat TTD servers — it only removes typing latency.

## 2. System context

```mermaid
flowchart LR
  subgraph Extension["Chrome Extension (this repo)"]
    UI["Dashboard / Popup"] --> CTX["AppContext"]
    CTX --> ST[("chrome.storage.local")]
    CTX --> LIC["License module 🚧"]
    UI --> BR["extensionBridge"]
    BR --> MAIN["MAIN-world autofill"]
    BR --> CS["content.js (ISOLATED world)"]
    MAIN --> TTD["TTD booking DOM"]
    CS --> TTD
  end
  APP["SaarthiGuide App / Site"] -->|issues / shows code| API["SaarthiGuide License API 🚧"]
  API --> DB[("Postgres / Supabase 🚧")]
  LIC <-->|activate / refresh| API
```

Actors:

| Actor | Role |
| --- | --- |
| Pilgrim | Stores profiles, selects a group, enters access code, triggers autofill, reviews and pays. |
| SaarthiGuide | Issues access codes, validates redemption, signs license tokens. |
| Extension | Local vault, license verification/enforcement, form detection and filling. |
| TTD portal | `ttdevasthanams.ap.gov.in`, `tirupatibalaji.ap.gov.in` — booking pages. |

---

## 3. Current extension architecture ✅

### 3.1 Entry points and bundles

| Bundle | Source | Purpose |
| --- | --- | --- |
| `dashboard.html` | `src/dashboard/*` | Full-page workspace (tabs: dashboard, pilgrims, groups, autofill, tracker). |
| `popup.html` | `src/popup/*` | Toolbar popup: active-tab detect, group select, autofill, diagnostics. |
| `sandbox.html` | `src/sandbox/*` | Local TTD Special Entry Darshan-shaped test form (1/2/4/6 tickets). Ungated test harness. |
| `background.js` | `src/background/index.ts` | MV3 service worker: install seeding, open-dashboard/sandbox messages. |
| `content.js` | `src/content/index.ts` | ISOLATED-world autofill fallback (dedicated IIFE Vite build). |

Build (`npm run build` in `package.json`):

```
tsc --noEmit && node scripts/generate-icons.mjs && vite build
  && vite build --config vite.content.config.ts && node scripts/postbuild.mjs
```

`scripts/postbuild.mjs` verifies required `dist/` artifacts: `manifest.json`,
`dashboard.html`, `popup.html`, `sandbox.html`, `background.js`, `content.js`,
icons 16/32/48/128.

Manifest (`public/manifest.json`, MV3): permissions `storage`, `activeTab`,
`scripting`; host permissions restricted to TTD booking hosts.

### 3.2 Module map

| Path | Responsibility |
| --- | --- |
| `src/shared/types.ts` | Domain types: `PilgrimProfile`, `PilgrimGroup`, `DarshanRecord`, `ExtensionSettings`, `VaultData`, `RuntimeMessage`, reports, `DashboardTab`. |
| `src/shared/constants.ts` | Storage keys, defaults, `APP_NAME`, ID proof hints, TTD hosts, darshan categories, `MAX_PILGRIMS_PER_BOOKING = 6`. |
| `src/shared/crypto.ts` | WebCrypto AES-GCM envelopes; PBKDF2-SHA256 (120k iterations) for passphrase mode; local device key. |
| `src/shared/storage.ts` | `chrome.storage.local` (localStorage fallback in dev); vault load/save/normalize/migrate; seeding; wipe. |
| `src/shared/validation.ts` | Aadhaar Verhoeff checksum, normalization, masking, duplicate-ID detection, pilgrim validation. |
| `src/shared/extensionBridge.ts` | Tab messaging, MAIN-world injection, MAIN → ISOLATED fallback orchestration. |
| `src/shared/mainWorldAutofill.ts` | Self-contained MAIN-world engine (React `_valueTracker` / `__reactProps$` / `__reactFiber$` access). |
| `src/shared/sampleData.ts` | Demo pilgrims/groups/records seeded on first run. |
| `src/shared/utils.ts` | Formatting, date ID, byte formatting helpers. |
| `src/content/index.ts` | ISOLATED-world engine + handlers: `TDA_DETECT_FORM`, `TDA_GET_DIAGNOSTICS`, `TDA_HIGHLIGHT_FIELDS`, `TDA_CLEAR_HIGHLIGHTS`, `TDA_AUTOFILL`; verification banner; sensitive-field safety filter. |
| `src/context/AppContext.tsx` | Single React state layer: vault/settings CRUD, passphrase lock/unlock + auto-lock, backup/restore hooks, activity log, toasts. |
| `src/dashboard/App.tsx` | Dashboard shell, sidebar nav, tab routing (dashboard/pilgrims/groups/autofill/tracker). |
| `src/dashboard/modules/*` | `WelcomeDashboard`, `PilgrimsModule`, `GroupsModule`, `AutofillModule`, `TrackerModule`, `BackupModule`, `TrustCenterModule`, `SettingsModule`. |
| `src/popup/App.tsx` | Compact autofill flow: detect → select group → fill → report; highlight + diagnostics actions. |
| `src/components/ui.tsx`, `src/components/LockScreen.tsx` | Shared UI primitives; passphrase lock screen. |
| `src/sandbox/App.tsx` | Test form with `data-pilgrim-row` / `data-tda-field` hooks and ticket-count switcher. |
| `src/background/index.ts` | Seeding on install; `openDashboard` / `openSandbox` messages. |

Stack: React 18, TypeScript 5, Vite 6, Tailwind, `lucide-react`. No automated
tests today.

### 3.3 Storage and encryption

Storage keys (prefix `tda_`, versioned):

| Key | Content |
| --- | --- |
| `tda_vault_v1` | Encrypted vault envelope (or plaintext in pre-encryption dev data). |
| `tda_settings_v1` | `ExtensionSettings`: autofill options, security, UI prefs, `customSelectors`, `selectedGroupIdForAutofill`, `ui.defaultTab`. |
| `tda_device_key_v1` | Random 256-bit device key for default encryption mode. |
| `tda_seeded_v1` | First-run sample seeding flag. |

Core data model (`src/shared/types.ts`):

```ts
PilgrimProfile { // the SED 5 fields today
  id, fullName, age, gender,
  idProofType: 'Aadhaar Card',   // 🚧 expand — see §7
  idProofNumber,
  createdAt, updatedAt
}
PilgrimGroup  { id, name, pilgrimIds[], notes? }
DarshanRecord { id, title, category, bookingRef, darshanDate, slotTime,
                reportingTime, reportingLocation, ticketCount,
                amountPaid, status, groupId, notes } // Tracker
VaultData     { schemaVersion: 1, pilgrims, groups, records, activity }
```

Vault encryption (`src/shared/crypto.ts`, `src/shared/storage.ts`):

- AES-GCM 256-bit via WebCrypto; random 12-byte IV per save.
- Modes: `LOCAL-DEVICE-KEY` (default) or `PBKDF2-SHA256`, 120,000 iterations,
  when a master passphrase is enabled. Passphrase held in memory only;
  cleared on lock; auto-lock supported.
- `VaultData.schemaVersion = 1`; `normalizeVault()` is the migration hook
  (fills defaults without dropping unknown fields).
- Backups: passphrase-encrypted `.tda.json` (PBKDF2 + AES-GCM), plain JSON,
  and CSV export. Merge/replace restore. Backups contain vault data only.
- Lock behaviour: in-memory vault is wiped while locked.

Validation (`src/shared/validation.ts`): required-field checks, age range,
Aadhaar normalization + Verhoeff checksum, duplicate ID detection within the
vault, masking helpers for display.

### 3.4 Autofill execution (today — Special Entry Darshan only)

1. UI (popup or Smart Autofill tab) collects selected pilgrims (max 6) and
   runs pre-flight validation.
2. `extensionBridge.runAutofillOnTab` chooses the execution path:
   - **Primary — MAIN world:** `chrome.scripting.executeScript({ world: 'MAIN',
     func: mainWorldAutofill })` so React internals are reachable. The function
     is serialised via `.toString()`: it must stay 100% self-contained (no
     imports/closures). Handles React `_valueTracker`, `__reactProps$`,
     `__reactFiber$`.
   - **Fallback — ISOLATED world:** `chrome.tabs.sendMessage` to `content.js`.
     Also used when custom selector overrides are provided, and where MAIN
     execution is restricted.
3. Detection order (both engines):
   custom selectors → TTD floating-input rows (`#pilgrimDetailsError`,
   `input.floating-input[label]`) → row containers (`[data-tda-row]`,
   `.pilgrim-row`, `tbody tr`, …) → geometry/label heuristics → label sweep.
4. Fill adapters: native value setter + React tracker reset + `InputEvent`/
   change dispatch; retry with `execCommand('insertText')`; last resort React
   `props.onChange`. Custom dropdowns opened via fiber props or DOM
   open-and-pick. Native `<select>` via value + change event.
5. Field order matters: ID proof type is filled before ID number (TTD unlocks
   the number field afterwards).
6. Result: per-field `filled | skipped | missing | mismatch` report,
   highlighting toggle, optional page banner, activity-log entry.
   Current per-field waits are 40–250 ms (see rush optimisation, §8.4).

Safety filter (content script): labels matching captcha / otp / pin / cvv /
card / password / email / mobile / address / slot / amount / payment etc. are
never touched. A verification banner tells the user to verify before paying.

> Architectural cost today: the detection/fill logic is duplicated between
> `mainWorldAutofill.ts` (~MAIN) and `content/index.ts` (ISOLATED), both
> hardcoding `name, age, gender, idProofType, idProofNumber`. Unifying them
> is a core goal of §8.

### 3.5 Known gaps (as of 2026-12-25)

- **ID proof types:** `IdProofType = 'Aadhaar Card'` only
  (`src/shared/types.ts`); `ID_PROOF_TYPES = ['Aadhaar Card']` and Aadhaar-only
  validators/hints (`src/shared/constants.ts`, `validation.ts`). TTD accepts
  more (§5).
- **Single-form autofill:** detection/fill hardcode the SED 5-field × ≤6-row
  form. No gotram/nakshatram/DOB, no couple forms, no contact fields.
- **Duplicated engines** (MAIN vs ISOLATED) with the `func.toString()`
  self-containment constraint.
- **Dashboard wiring:** nav exposes 5 tabs (`dashboard/pilgrims/groups/
  autofill/tracker`); `BackupModule`, `TrustCenterModule`, `SettingsModule`
  exist but are not reachable from the dashboard UI, despite README describing
  8 modules.
- **Branding/encoding nits:** name spelled "Dharsham Assisstant" in
  `public/manifest.json` / `constants.ts` / popup vs README "Dharshan
  Assisstant"; mojibake (`�`) in several UI strings (e.g. Tracker amount
  label `Amount Paid (?)`). Folder name on disk: `Saarthi-Dharshan-Assisstant`.
- **No tests, no license subsystem** (licensing is §6).

---

## 4. TTD online-bookable services (ground truth for profiles)

Source: official TTD portal notices (`ttdevasthanams.ap.gov.in`) as of late
Dec 2026. Release dates/times and quotas change monthly — always confirm on
the portal. Example: the March 2027 SED quota opened 24 Dec 2026, 10:00 AM IST.

### 4.1 Bookable online

| Service | Cost | Release pattern | Form shape / notes |
| --- | --- | --- | --- |
| **Special Entry Darshan (SED / Seeghra)** | ₹300/person | Monthly, ~3 months ahead, ~24th 10:00 AM | Per-person rows, **max 6 booking**. Core target. |
| **SRIVANI Trust Darshan** | ₹10,000 donation + ticket | Monthly, ~23rd ~11 AM | Break darshan; donor rules revised periodically. |
| **Senior Citizens 65+ / Differently abled / chronic disease** | Free | Monthly, ~23rd ~3 PM | Separate quota (~1,000/day senior); separate entry at Tirumala. Age eligibility ≥65 matters. |
| **Arjitha Sevas — e-DIP lucky dip** (Suprabhatam, Thomala, Archana, Ashtadala…) | varies (~₹1,600–2,000+) | Dip ~18th–20th, ~90 days ahead | Registration form; gotram/nakshatram; includes darshan for specified persons. |
| **Arjitha Sevas — direct** (Kalyanotsavam, Unjal, Arjitha Brahmotsavam, Sahasra Deepalankara…) | varies | Monthly, ~22nd 10 AM | Couple/single forms; gotram, nakshatram, DOB. 1 seva/user/180 days; no refund/reschedule. |
| **Virtual Seva + connected darshan** | varies | Monthly, ~22nd ~3 PM | Participant + family; seva fields. |
| **Angapradakshinam tokens** | nominal | Monthly, ~23rd 10 AM (+offline) | Per-person identity form. |
| **Accommodation** (Tirumala/Tirupati) | varies | Monthly, ~24th ~3 PM | Contact/guest details. 1 booking/user/90 days; limited current-booking rooms. |
| **Extra laddu prasadam** | ₹50/laddu | Add-on in SED flow; separate laddu booking | Quantity selection — booking choice, not identity autofill. |

### 4.2 NOT bookable online (offline only)

- **Sarva Darshan (free)** — walk-in queue at Vaikuntam Queue Complex.
- **Slotted Sarva Darshan (SSD) tokens** — offline counters in Tirupati
  (Srinivasam, Vishnu Nivasam, Bhudevi Complex), first-come. (SaarthiGuide
  monitors these live — §5.)
- **Divya Darshan (footpath)** via Srivari Mettu / Alipiri — offline tokens.
- **VIP/break darshan via recommendation** — official channels only.

### 4.3 SED booking flow and rules that shape the data model

1. Login with mobile + OTP (account registration).
2. *Special Entry Darshan* → date → reporting slot (colour-coded availability).
3. 1–6 persons; optional extra laddus (₹50 each).
4. Per pilgrim: **name exactly as on ID, age, gender, photo ID proof type,
   ID number** → exactly the 5 vault fields.
5. Accept terms → pay (UPI / net banking / card) within session timeout.
6. Download e-ticket (QR); SMS/email confirmation.

Rules: carry the **same original photo ID** used at booking (mismatch =
denial); children <12 generally free with parents (carry age proof);
typically one darshan per ID per month; group reports together at slot time;
tickets non-transferable/non-refundable; phones/luggage/footwear barred in
queue; strict dress code.

**Accepted photo ID types:** Aadhaar, Voter ID, Passport, Driving Licence,
PAN (ration card listed historically on some pages). Today the extension
supports Aadhaar only — a real coverage gap (§7).

---

## 5. SaarthiGuide (sibling product)

Local checkout: `E:\Projects\Saarthi\saarthiguide1` (GitHub
`saarthitirupati/saarthiguide1`). Public: https://www.saarthiguide.in ,
Android `in.saarthiguide.travel` ("Saarthi Guide" by Saarthi Team).

What it is: **"Your Real-Time Pilgrim Companion for Tirupati & Tirumala"** —
the guidance/live-status/trip side of the Saarthi family. The Chrome
extension is the booking-form companion (sensitive identity data stays local).

| Aspect | Detail |
| --- | --- |
| Web | Next.js 16 (App Router) + React 19 + TypeScript, Tailwind, deployed via `@opennextjs/cloudflare` to Cloudflare Workers. |
| Data/realtime | Supabase (Postgres + WebSockets: `live_alerts`, `live_metrics`, `places`), Sanity CMS, Upstash Redis with failover. |
| Backend | FastAPI (Python, Alembic) under `backend/`. |
| Mobile | `android-app/` (Kotlin/Gradle). ~3.7 MB, no ads, English + Telugu. |
| AI | "Saarthi AI" chat, strictly Tirupati/Tirumala-scoped (system prompt with verified pilgrimage facts). |
| Push | `web-push` / FCM for wait-time, SSD-counter, weather/crowd alerts. |

Feature modules (`src/app` routes): darshan guides (`darshan/special-entry`
₹300 SED, `sarva-darshan`, `ssd-token`, `entry-points` — 15-gate interactive
map), live **SSD & DD token monitor** (10,000 SSD / 2,000 DD per day, 3
Tirupati counters, next-release estimate), `footpaths`, `free-bus`, trip
planning (`itinerary`, `planner`, `journey`, `trip-estimator`, `route`,
`offline-maps`, `essentials`, `festivals`, `weather`, `alerts`, `live-desk`,
`medical`), stays/travel (`hotel`, `rooms`, `cab-booking`, `parking`), and
admin/billing suites (`saarthiadmin`, `saarthihoteladmin`, monthly ledger).

Public footprint (Dec 2026): live SSD/DD status page, per-darshan guide
pages linking to the official TTD portal, Product Hunt listing (Oct 2026),
privacy policy (Aug 2026) stating Firebase Cloud Messaging for push and no
collection/sale of names/phones/emails/govt IDs. The autofill-extension
category is crowded (per Stringers, Nov 2026: several TTD autofill extensions
with 6k–30k users) — speed and reliability across darshan types is the
differentiator, and **nothing publicly links this extension to SaarthiGuide
yet**. That link is the licensing plan in §6.

---

## 6. Access licensing — SaarthiGuide access code 🚧

> Decision (2026-12-25): "Code unlocks the extension **for now**." One plan;
> the protocol stores entitlements so tiering can be added later without
> changing the wire format.

### 6.1 Principles

- Semi-offline entitlement: verify locally (signature/claims/expiry/device).
  Network only for activation/refresh — **never during booking rush**.
- The signing private key never ships in the extension; only the public JWK.
- No PII transmitted: `{ code, sha256(installId), extensionVersion }` only.
- Pilgrim vault data is never sent to, or gated by, the license server.

### 6.2 Activation flow

```mermaid
sequenceDiagram
  actor P as Pilgrim
  participant App as SaarthiGuide App/Site/Admin
  participant Ext as Chrome Extension
  participant API as License API (saarthiguide.in)
  participant DB as Database

  App->>API: authenticated user / admin requests a code
  API-->>App: code (shown once), e.g. SG-7K2M-9QXP
  P->>Ext: paste code, click Activate
  Ext->>Ext: normalize + checksum validation
  Ext->>Ext: request optional host permission (saarthiguide.in)
  Ext->>API: POST /api/extension/activate { code, deviceIdHash, extensionVersion }
  API->>DB: hash lookup; status / expiry / device-slot checks; INSERT license
  API-->>Ext: { token (ES256 JWS), license { plan, entitlements, expiresAt } }
  Ext->>Ext: verify signature with embedded public JWK
  Ext->>Ext: persist token at tda_license_v1
  Ext-->>P: Unlocked
```

### 6.3 Code format

- Display: `SG-XXXX-XXXX`. Alphabet: Crockford Base32
  (`0123456789ABCDEFGHJKMNPQRSTVWXYZ`) — no I, L, O, U.
- 7 random symbols + 1 check symbol (validated client-side) = 35 bits.
- Normalisation: uppercase, strip whitespace/dashes, strip optional `SG`,
  map `I/L → 1`, `O → 0`. Server stores `SHA-256(normalized)` only; plaintext
  shown once at generation. Store `code_prefix` (first 4 chars) for admin lookup.
- Per-code server constraints: `max_devices` (default **1**), `expires_at`
  (redemption deadline), `license_valid_days` (default **365**).

### 6.4 License token (compact JWS, ES256)

Header `{ alg: "ES256", kid, typ: "JWT" }`, signed by the SaarthiGuide
license private JWK (server env only: `EXTENSION_LICENSE_PRIVATE_JWK`).
Extension embeds the **public** JWK set (keyed by `kid`, for rotation) and
verifies with WebCrypto ECDSA P-256.

| Claim | Value |
| --- | --- |
| `iss` | `https://saarthiguide.in` |
| `aud` | `saarthi-extension` |
| `sub` | license id (uuid) |
| `jti` | token id (uuid) |
| `plan` | `extension_full` |
| `ent` | `["autofill", "all_darshans"]` |
| `dev` | `sha256(installId)` hex — device binding |
| `iat`, `exp` | issued-at / expiry; `exp = min(now + 30d, license.expiresAt)` |

Extension verification order: known `alg/kid` → signature → `iss/aud` →
`dev` matches local device hash → expiry (5 min skew) → entitlement present.

### 6.5 License API (Next.js route handlers in `saarthiguide1`)

Base: `https://saarthiguide.in/api/extension/*` — HTTPS only, JSON only,
rate-limited (e.g. 10 attempts/10 min/IP; 20/hour/code-prefix).

**`POST /activate`** — req `{ code, deviceId, extensionVersion }` →
200 `{ token, license: { id, plan, entitlements, expiresAt } }`.
Errors: `INVALID_CODE` (400; also used for malformed codes to avoid oracle),
`CODE_REVOKED` (403), `CODE_EXPIRED` (410), `DEVICE_LIMIT_REACHED` (409),
`RATE_LIMITED` (429), `SERVER_ERROR` (500).

**`POST /refresh`** — req `{ token, deviceId }`. Server checks license row
(not revoked, license `expires_at` not passed; token `exp` ignored), returns
fresh token. Errors: `LICENSE_INVALID` (401), `LICENSE_REVOKED` (401),
`LICENSE_EXPIRED` (410).

**`POST /deactivate`** — req `{ token, deviceId }` → marks license revoked,
frees the device slot; extension clears local license.

### 6.6 Server data model

```sql
create table extension_access_codes (
  id                 uuid primary key default gen_random_uuid(),
  code_hash          text not null unique,       -- sha256(normalized code), hex
  code_prefix        text not null,              -- first 4 chars, admin lookup
  plan               text not null default 'extension_full',
  max_devices        int  not null default 1,
  expires_at         timestamptz,                -- redemption deadline (null = none)
  license_valid_days int  not null default 365,
  status             text not null default 'active'
                       check (status in ('active', 'revoked')),
  note               text, created_by text,
  created_at         timestamptz not null default now()
);

create table extension_licenses (
  id              uuid primary key default gen_random_uuid(),
  code_id         uuid not null references extension_access_codes(id),
  device_hash     text not null,                 -- sha256(installId), hex
  plan            text not null,
  entitlements    jsonb not null default '["autofill","all_darshans"]',
  issued_at       timestamptz not null default now(),
  expires_at      timestamptz,                   -- null = never (not default)
  revoked_at      timestamptz, last_refresh_at timestamptz,
  unique (code_id, device_hash)
);
```

Issuance surfaces: `saarthiadmin` generator (generate/revoke/inspect) and/or
an authenticated "Extension Access" screen in app/site showing the code,
expiry and remaining activations. Privacy policy updated to disclose the
single activation endpoint.

### 6.7 Extension license module

New keys: `tda_install_id_v1` (random 128-bit id, created on first run),
`tda_license_v1` (`{ token, lastVerifiedAt, licenseId, plan }`, written only
after local verification).

New module `src/shared/license.ts`:

- `normalizeCode`, `isValidCodeFormat` (Crockford checksum)
- `getInstallId`, `getDeviceHash` (`sha256(installId)`)
- `verifyLicenseToken(jws, deviceHash)` → claims or typed error
- `activate(code)` → optional-permission request → `POST /activate` → verify → persist
- `refreshLicense()`, `deactivateLicense()` (best-effort remote, always clears locally)
- `evaluateLicense()` → state

License state machine:

| State | Meaning | UI |
| --- | --- | --- |
| `checking` | Boot verification in progress. | Loading. |
| `unlocked` | Valid token (signature/device/claims verified). | Normal extension. |
| `unlocked` + grace | Token `exp` passed, within 7-day offline grace. | Normal + "refresh needed" banner. |
| `locked` | No/invalid/expired-beyond-grace token. | Activation screen. |

Refresh policy: non-blocking on boot / opening Settings when
`now - lastVerifiedAt > 7d` or `exp - now < 7d`. Failed refresh never locks a
still-valid token. Vault data is never affected by license state.

Persistence rules:

- "Erase local data" (`wipeEverything`) clears vault/settings/device key but
  **preserves** `tda_license_v1` + `tda_install_id_v1` (else the single-use
  code is burnt). Backups never include license/install id.
- "Deactivate this device" clears both and calls `/deactivate` when online.
- Dev/preview (Vite dev server) bypasses the gate (`VITE_LICENSE_DEV_BYPASS=1`);
  `sandbox.html` always ungated.

### 6.8 Gating and UX

- Precedence in dashboard + popup: `loading → ActivationScreen → LockScreen
  (vault passphrase) → app`.
- `src/components/ActivationScreen.tsx` (full + compact popup variant):
  formatted code input, Activate, server-code → human error mapping,
  "Get a code from SaarthiGuide", offline/retry states.
- `SettingsModule`: License & Access card (plan, expiry, Refresh, Deactivate).
- `TrustCenterModule` + `README.md`: disclose permission + activation call;
  replace "0 external network calls" with "0 during normal use; activation/
  refresh to saarthiguide.in only".
- Defense in depth: autofill handlers (`popup/App.tsx`, `AutofillModule.tsx`,
  `extensionBridge`) re-check `isUnlocked()` before filling.

### 6.9 Permissions delta

| Permission | When requested | Why |
| --- | --- | --- |
| `storage`, `activeTab`, `scripting` | install (existing) | Unchanged. |
| `host_permissions`: TTD hosts | install (existing) | Unchanged. |
| `optional_host_permissions`: `https://saarthiguide.in/*`, `https://*.saarthiguide.in/*` | on Activate click | License activate/refresh/deactivate only. |

### 6.10 Threat model

| Threat | Mitigation |
| --- | --- |
| Code guessing/brute force | 35-bit + check symbol; hashed storage; rate limits; uniform `INVALID_CODE`. |
| Code sharing | Device binding (`max_devices=1`), revocation, expiry. |
| Token tampering | ES256 signature vs embedded public JWK. |
| MITM/replay | HTTPS; signed token; `dev` binding; short (30d) TTL. |
| Signing-key leak | Private key server-only env secret; rotation via `kid`. |
| Unpacked-extension patching | Accepted: this is access control, not DRM. |
| Device transfer | Deactivate frees slot; admin can issue replacement code. |

---

## 7. Profile-driven multi-darshan autofill 🚧

Goal (2026-12-25): autofill for **all online-bookable darshans**, prioritising
the hard quota-rush ones where tickets vanish in minutes. Design principle:
one generic, profile-driven engine; each darshan type declares its fields,
shape and rules.

### 7.1 Priority tiers

| Tier | Services | Form shape |
| --- | --- | --- |
| **A — quota rush** | SED ₹300, Senior/Differently-abled, SRIVANI, Angapradakshinam | Per-person rows (≤6): `name, age, gender, idType, idNumber` + eligibility |
| **B — seva rush** | Arjitha direct + e-DIP, Virtual Seva | Couple/single: names (+2nd person), gotram, nakshatram, DOB/age |
| **C — contact-heavy (optional)** | Accommodation, laddu booking | Contact fields (mobile/email/address) — policy decision; current safety filter excludes these |

### 7.2 Darshan profile registry (`src/shared/darshanProfiles.ts`, new)

Each `DarshanProfile` declares: `id`, `label`, `urlHints` (auto-select from
active tab), `placement` (`per-row | couple-row | single-form`), `maxPersons`,
`fields[]` (`FieldKey`, label aliases incl. Telugu variants, control type,
validator), `entitlement` (from §6 token), `safetyNotes`.
Eligibility rules per profile: senior age ≥65, couple completeness +
gotram/nakshatram, max-persons cap.

### 7.3 Canonical fields and schema v2

- `FieldKey`: existing five + `gotram`, `nakshatram`, `dob`, `secondPersonName`
  (+ contact keys only if Tier C approved).
- `IdProofType`: `Aadhaar Card | Voter ID | Passport | Driving Licence |
  PAN Card`, each with format validator (Aadhaar Verhoeff; PAN/passport/DL/
  voter-ID patterns), masking and input hints.
- `PilgrimProfile` gains optional `gotram`, `nakshatram`, `dob`;
  `VaultData.schemaVersion: 2` via `normalizeVault` migration; backup
  `formatVersion: 2` while still reading v1.
- `ContactProfile` (applicant name/mobile/email) only if Tier C is approved.
- Profile-level validation (`validateForProfile`): eligibility, max persons,
  duplicate ID, optional "ID already booked this month" cross-check vs Tracker.

### 7.4 Unified engine (replace the two duplicated ones)

- Shared core (`src/autofill/core.ts`): alias-based matching against the
  active profile + custom selectors + TTD floating-input fast path; detection
  strategies in order (custom selectors → floating input → row containers →
  geometry → label sweep); control adapters (text, native select, custom
  dropdown, radio, date) reusing current React-tracker logic.
- Built as `content.js` (ISOLATED wrapper) **and** `autofill-main.js` (IIFE
  injected via `executeScript({ files: ['autofill-main.js'], world: 'MAIN' })`)
  — removes the `func.toString()` self-containment constraint and the ~1,500
  lines of duplication. Update `vite.content.config.ts`, `vite.config.ts`,
  `scripts/postbuild.mjs`.
- `extensionBridge` passes `{ profile, data }` instead of a pilgrim array;
  report is per-`FieldKey` and includes `darshanType` + per-field timings.
- Custom selector overrides become dynamic from the profile's `fields[]`
  (Settings UI generation) instead of the hardcoded five.

### 7.5 Rush-day mechanics

- Trim per-field sleeps (40–250 ms today) to settle-checks /
  `requestAnimationFrame`; wait only when TTD unlocks a field (e.g. ID number
  after ID-proof type). Target: sub-second for a 6-row SED form.
- **Standby / pre-arm:** user picks group + darshan type before release;
  arming stores state in `chrome.storage.session`; a `MutationObserver` in the
  content script fills the instant the form renders. Autofill must never
  depend on network (license is cached offline by design, §6).
- In-page trigger: keyboard command (`Ctrl+Shift+A` via `commands`) and/or a
  small Fill HUD after arming — skips popup focus latency at 10 AM.
- SPA resilience: re-detect on route/DOM change; retry with timeout under
  release load; bump content-script guard version.
- Warm data: decrypted snapshot kept in memory for the armed tab so fill does
  not wait on storage/decryption.

### 7.6 UI changes

- Darshan-type selector in popup + Smart Autofill (auto-guessed from tab URL,
  manual override; `settings.selectedDarshanType` or per-session).
- Adaptive preview/validation table driven by profile (Tier B columns appear;
  eligibility errors block fill).
- Pilgrim editor: optional gotram/nakshatram/DOB (collapsible or when a Tier B
  profile exists); expanded ID-type dropdown with per-type placeholder/masking.
- Settings: custom selectors generated from active profile fields.
- Tracker records carry `darshanType`; CSV/JSON exports gain new fields.
- Sandbox: darshan switcher with one fixture per shape — SED (exists), senior
  quota, SRIVANI, couple Arjitha (two names + gotram + nakshatram), single
  seva, e-DIP registration, optional contact form. This is the offline
  regression harness.

### 7.7 Ground-truth caveat

The real TTD form DOM cannot be inspected from this repo (login required).
Phase A0 (below) captures actual labels/input types per service — via the
existing *Copy Diagnostics* tool on each step, or screenshots — otherwise
label aliases are informed guesses and must stay tunable in profiles.

---

## 8. Planned file map

This repo (`Saarthi-Dharshan-Assisstant`):

| File | Change |
| --- | --- |
| `architecture.md` | This document. |
| `public/manifest.json` | `optional_host_permissions` for saarthiguide.in; later `commands` (keyboard trigger). |
| `src/shared/types.ts` | License types + `Entitlement`; `DarshanType`/`FieldKey`; expanded `IdProofType`; schema-v2 `PilgrimProfile`. |
| `src/shared/constants.ts` | License keys, API base, public JWK set; ID-proof expansion; `MAX_PILGRIMS_PER_BOOKING` stays 6. |
| `src/shared/license.ts` | New: code format, device id/hash, JWS verify, activate/refresh/deactivate, state machine. |
| `src/shared/storage.ts` | License keys; preserve on wipe; vault v1→v2 migration. |
| `src/shared/validation.ts` | Per-ID validators; gotram/nakshatram/DOB checks; `validateForProfile`. |
| `src/shared/darshanProfiles.ts` | New: profile registry (§7.2). |
| `src/autofill/core.ts`, `src/content/index.ts`, `src/shared/mainWorldAutofill.ts` | Unified engine; `autofill-main.js` bundle; retire `func.toString()` path. |
| `src/shared/extensionBridge.ts` | Pass profile + data; `isUnlocked()` guard; timings in report. |
| `src/context/AppContext.tsx` | License state + actions; schema-2 CRUD fields. |
| `src/components/ActivationScreen.tsx` | New: activation UI (full + popup-compact). |
| `src/dashboard/App.tsx`, `src/popup/App.tsx` | Gating precedence; darshan selector; standby toggle. |
| `src/dashboard/modules/SettingsModule.tsx` | License card; dynamic selector overrides. |
| `src/dashboard/modules/TrustCenterModule.tsx` | Disclose activation call + optional permission; fix "0 requests" wording. |
| `src/dashboard/modules/PilgrimsModule.tsx` | Gotram/nakshatram/DOB fields; ID-type dropdown + hints. |
| `src/dashboard/modules/AutofillModule.tsx` | Adaptive preview; eligibility blocking; standby arm/status. |
| `src/dashboard/modules/TrackerModule.tsx` | `darshanType` on records; fix amount mojibake. |
| `src/dashboard/modules/BackupModule.tsx` | Backup formatVersion 2 (read v1); never include license. |
| `src/sandbox/App.tsx` | Multi-profile fixtures (§7.6). |
| `vite.config.ts`, `vite.content.config.ts`, `scripts/postbuild.mjs` | Emit + verify `autofill-main.js`. |
| `README.md` | Activation flow, revised trust claims, profile list. |

SaarthiGuide repo (`saarthiguide1`):

| File | Change |
| --- | --- |
| DB migration (Supabase SQL / Alembic) | `extension_access_codes`, `extension_licenses` (§6.6). |
| `src/lib/extensionLicense.ts` | Code generate/normalize/hash/checksum; JWS sign; rate limiting. |
| `src/app/api/extension/activate/route.ts` | Redeem code →license + token. |
| `src/app/api/extension/refresh/route.ts` | Re-issue token for valid license. |
| `src/app/api/extension/deactivate/route.ts` | Release device slot. |
| Admin (`src/app/saarthiadmin/*` or script) | Generate/revoke/inspect codes; export public JWK. |
| Privacy policy page (+ store listing) | Disclose extension activation endpoint. |
| Env: `EXTENSION_LICENSE_PRIVATE_JWK` | Server-only signing secret. |

---

## 9. Roadmap

| Phase | Scope | Done when |
| --- | --- | --- |
| **L1** | SaarthiGuide: schema, signing key, activate/refresh/deactivate API, code generator. | Code generated + redeemed end-to-end (curl). |
| **L2** | Extension: license core, ActivationScreen, gating, Settings/Trust/README updates, dev bypass. | Fresh install demands a valid code; activated extension works fully offline. |
| **L3** | Deactivate, refresh/grace policy, revocation, audit. | 2nd-device reuse blocked; refresh + 7-day grace verified. |
| **A0** | Ground truth: capture real TTD DOM/labels per service (diagnostics/screenshots). | Alias map per profile saved. |
| **A1** | Foundations: `FieldKey` + profile registry, expanded ID types/validators, schema v2 migration. | Existing SED sandbox still passes. |
| **A2** | Unified engine + `autofill-main.js`; trimmed latency; standby/pre-arm; keyboard trigger. | SED fills fast from one shared core; armed tab auto-fills on render. |
| **A3** | Tier A profiles + sandbox fixtures. | SED, senior/disabled, SRIVANI, Angapradakshinam fill from sandbox shapes. |
| **A4** | Tier B profiles (couple sevas, gotram/nakshatram/DOB, e-DIP, virtual). | Couple + e-DIP sandbox forms fill. |
| **A5** (optional) | Tier C contact fields, tracker `darshanType`, backup v2, quota-release reminders, automated tests. | — |

Sequencing note: L1–L3 and A0/A1 are independent; A2 depends on A1. Licensing
(L-series) gates access to the autofill profiles (A-series) via the `ent`
claim, so L2 is the natural first shippable slice.

## 10. Open decisions

1. License validity default (365 days recommended) and whether codes have a
   redemption deadline (`expires_at`) at issuance.
2. Refresh grace (7 days recommended): soft-lock autofill only, or vault
   read-only too, after grace?
3. First issuance surface: `saarthiadmin` only, or an authenticated
   user screen in the SaarthiGuide app/site from day one?
4. Tier C scope: are contact fields (mobile/email/address) ever autofilled,
   given the current safety filter excludes them? (Recommendation: no —
   identity fields only; accommodation stays manual or opt-in per profile.)
5. Is e-DIP lucky-dip *registration* (not a ticket) an autofill target?
6. Auto-match confidence indicator: show "detected: SED form" before fill, or
   trust the user-selected profile silently?
7. Captures: who provides real TTD diagnostics/DOM for Tier A/B services
   (A0), and on which release dates?
8. Branding fix: standardise on "Saarthi Dharshan Assistant" across manifest,
   constants, README and store assets during L2/A1.
