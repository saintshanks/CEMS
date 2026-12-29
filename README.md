<p align="center">
  <img src="build/icon.png" width="88" alt="CEMS app icon" />
</p>

<h1 align="center">CEMS</h1>
<p align="center"><strong>Contract Expiry Monitoring System</strong></p>
<p align="center">A local-first contract register and renewal command center for teams that cannot afford to miss a date.</p>

<p align="center">
  <img alt="Windows 10/11 x64" src="https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0A2A3C?style=flat-square" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-0A2A3C?style=flat-square&logo=react&logoColor=61DAFB" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-0A2A3C?style=flat-square&logo=typescript" />
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-0A2A3C?style=flat-square&logo=electron" />
  <img alt="Offline first" src="https://img.shields.io/badge/offline-first-C5A059?style=flat-square" />
  <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-C5A059?style=flat-square" />
</p>

![CEMS contract dashboard](docs/screenshots/cems-desktop-dashboard.png)

> Screenshots use the bundled demo dataset. Replace it with your own contract register through the Excel import flow.

## Download

The latest Windows installer, portable build, checksums and release notes are on the
[Releases page](https://github.com/saintshanks/CEMS/releases/latest). For installation, upgrade,
security, uninstall and feature details, read the end-user guide:
[`docs/USER-GUIDE.md`](docs/USER-GUIDE.md) (packaged beside the installed app as `README.md`).

Release **v1.0.1** artifacts are unsigned, so Windows SmartScreen may show an unknown-publisher
warning. Verify the published `SHA256SUMS.txt` before running the installer or portable executable.

## Why CEMS exists

Contract dates rarely live in one place. They sit in spreadsheets, inboxes, shared drives, and
individual memory. By the time someone notices an approaching expiry, the team is already in
renewal mode: chasing documents, confirming terms, and negotiating against a deadline.

CEMS turns that scattered information into a focused renewal workflow. It keeps the contract
register, expiry dates, vendors, departments, and renewal context together, then puts the most
urgent work at the top of the screen.

The goal is simple: **less time reconstructing dates and status, more time making renewal
decisions.**

## What CEMS does

| Area | What it gives the team |
| --- | --- |
| **Contract dashboard** | A live view of total, active, expiring, and expired contracts, plus a portfolio health score and vendor count. |
| **Contract register** | Searchable contract records with reference number, title, partner/vendor, department, manager email, start/end dates, risk level, status, notes, milestones and document metadata records. CEMS does not track contract value/budget. |
| **Excel import** | Bring an existing register in from `.xlsx` or `.csv` with column mapping and a review step. Legacy `.xls` is rejected. Limits: 5 MB, 5,000 data rows, 50 columns, 1,000-character cells, 120-character headers. |
| **Expiry Center** | Contracts grouped by urgency: expired, expires today, and within 1, 3, 7, 15, 30 days, and beyond 30 days. |
| **Calendar** | Month, 30-day and Agenda views of expiry dates, with a selected-day panel and legend. |
| **Reminders** | A local reminder queue, real Windows notifications (while CEMS is open/on launch), and plain-text reminder drafts you copy into your own email client. |
| **Reports** | Four scoped print-ready report templates: monthly renewal pipeline (0–90 days), high-risk profile, departmental expiry forecast and partner scorecard. Print-only; no report PDF/XLSX export. |
| **Excel template** | A documented column format and downloadable sample `.xlsx`/`.csv` files generated locally. |
| **Responsive UI** | The shared React workspace also has Capacitor Android/iOS source projects (not built/verified in this release). |
| **History** | Per-contract audit entries for imports, status changes, notes, milestones and document metadata records; global audit/system logs are session-only. |
| **Security controls** | Windows desktop encrypted vault (Electron `safeStorage`/DPAPI), optional PIN app lock with idle lock, strict production CSP, sandboxed renderer and validated IPC. |

## How CEMS helps the business

| Business pain | How CEMS changes it | Time and efficiency impact |
| --- | --- | --- |
| Contract dates are spread across spreadsheets and inboxes. | One searchable register becomes the working source of truth. | Less time hunting for the latest version or asking colleagues for an update. |
| Days remaining are calculated manually, often with errors. | CEMS calculates days left and groups contracts into expiry bands automatically. | The team spends time on decisions instead of date arithmetic. |
| Renewals are discovered too late. | The dashboard and Expiry Center surface urgent items first; on-device notifications and copyable drafts can prompt action. | Fewer emergency renewals and less reactive firefighting. |
| Existing registers are too valuable to abandon. | Excel import and a standard template let teams start with the data they already have. | Faster adoption without a large data-entry project. |
| Reporting takes time to assemble. | Portfolio views and print-ready reports are generated from the same register. | Faster preparation for reviews, handovers, and internal reporting. |
| Ownership is unclear. | Vendor, department, and manager fields sit next to every contract. | Clearer accountability when a renewal needs a decision. |
| Field or travel work is not always online. | The desktop build is local-first and works without a server or internet connection. | The workflow remains available on a laptop wherever the work happens. |

## A typical workflow

1. **Import or add contracts.** Use the Excel template to bring in an existing register, or create
   a contract manually.
2. **Open the dashboard.** See the portfolio size, health score, and the number of contracts
   expiring in the next 30 days.
3. **Work the Expiry Center.** Start with expired and same-day items, then move through the
   1/3/7/15/30-day bands.
4. **Act and record.** Update renewal status, copy a prepared reminder draft to send from your own
   email client, and prepare a report for the next review meeting.

## Screens

The desktop workspace is designed around a clear hierarchy: navigation on the left, portfolio
signals at the top, and the most urgent contracts in the main working area.

<p align="center">
  <img src="store/screenshots/phone-01-dashboard.png" width="280" alt="CEMS dashboard on a phone" />
</p>
<p align="center"><em>The responsive layout carries the same portfolio view to phone and tablet; desktop is the verified release target.</em></p>

## Tech stack

- **React 19 + TypeScript** for the application UI.
- **Vite 6** for development and production builds, with strict production CSP injection.
- **Tailwind CSS 4** with custom CEMS design tokens.
- **Electron 45 + electron-builder** for the Windows desktop package.
- **Capacitor 9** for the companion Android and iOS source projects (not build-verified here).
- **`read-excel-file` + `write-excel-file`** (MIT) for `.xlsx` import and sample template
  generation; the vulnerable SheetJS `xlsx` dependency was removed in 1.0.1.
- **Lucide React + Motion** for iconography and interface motion.
- **Geist and Geist Mono** fonts bundled locally with Fontsource; no runtime font CDN.

## Getting started

### Requirements

- Node.js 20 or later
- npm
- Windows 10/11 x64 for the desktop installer
- Android Studio/JDK 21 for Android builds
- macOS with Xcode for iOS builds

CEMS does not need an API key, a server-side environment file, or a database service for the
desktop workflow.

### Run locally

```bash
git clone https://github.com/saintshanks/CEMS.git
cd CEMS
npm install
npm run dev
```

The development server binds to `http://127.0.0.1:3000`.

### Run the desktop shell

```bash
npm run build
npm run desktop
```

The Electron shell loads the production `dist/` bundle. Build first, then launch.

### Build the Windows installer

```bash
npm run build:win
```

Artifacts are written to `release/`:

- `CEMS-Setup-1.0.1.exe` — NSIS installer with Start Menu and desktop shortcuts.
- `CEMS-Portable-1.0.1.exe` — single-file portable build.
- `SHA256SUMS.txt` — published SHA-256 checksums for release verification (created for the
  GitHub release).

The installed/portable layout includes `README.md` (the user guide),
`THIRD-PARTY-NOTICES.txt`, and `resources\LICENSE`. The Windows build is unsigned; Windows
SmartScreen may show an "Unknown publisher" warning until a code-signing certificate is
configured. Build artifacts, signing keys, and local installers are intentionally excluded from
this repository.

### Android and iOS

```bash
npm run mobile:sync
npx cap open android
# or, on macOS:
npx cap open ios
```

Android requires JDK 21 and the Android SDK. iOS requires macOS and Xcode. Store publication also
requires the relevant developer accounts and signing credentials; see `store/README.md`. Mobile
builds were not compiled or verified for the 1.0.1 desktop release; treat the Android/iOS projects
as source projects requiring your own build and testing.

### Validate the source

```bash
npm run lint
npm run test:unit
npm run build
npm run test:e2e
```

The Electron E2E suite uses isolated temporary `CEMS_USER_DATA_DIR` profiles and `CEMS_E2E=1`
test hooks; it does not read or modify `%APPDATA%\CEMS`. After building the Windows release
artifacts, an optional packaged smoke test verifies the unpacked and portable executables:

```bash
node tests/e2e/packaged-smoke.mjs both
```

## Data and privacy

- CEMS is **local-first**. The desktop application does not require a CEMS account or a cloud
  service, and it does not include advertising, third-party analytics or cross-app tracking.
- On Windows desktop, app data (contracts, thresholds, reminder preferences and optional lock
  configuration) is encrypted per value with Electron `safeStorage` (**Windows DPAPI**) in
  `%APPDATA%\CEMS\cems-vault.json`. If encryption is unavailable, CEMS fails closed and keeps
  changes in memory for the session only rather than writing plaintext. Web/mobile builds use
  unencrypted browser/WebView `localStorage` and have no app lock.
- DPAPI protects the vault against other Windows users and offline copying, not against malware or
  other processes running as your Windows user. The optional 4–12 digit PIN app lock is a
  main-process UI gate with PBKDF2-SHA256 hashing and a 5-attempt/30-second in-memory cooldown; it
  is not disk encryption, has no recovery backdoor, and can be bypassed/rolled back by someone
  with write access as your Windows user (e.g. deleting the reserved vault lock entry or restoring
  an older vault file).
- Desktop notifications use Electron's native Notification bridge with an in-memory-only sent-alert
  cache; they only run while CEMS is open or on next launch, and restarting can re-notify contracts
  still inside an active threshold. There is no background service, SMTP connection, email
  delivery, Outlook/Teams integration or calendar sync.
- Reminder preferences (sender display email, default recipient email, app display name) only
  prefill plain-text drafts for you to copy and send from your own email client. CEMS prepares the
  draft locally and sends nothing.
- Document records are **metadata only** (name, optional size label, date). CEMS has no file
  picker and does not store, upload or download actual document files.
- JSON exports and CSV exports are **plaintext** files you save and protect yourself. Desktop JSON
  exports and each vault value are capped at 128 MB; there is **no JSON import/restore**. Only
  per-contract `auditLogs` persist; global audit/system logs are session-only.
- On a normal Windows uninstall, the uninstaller deletes `%APPDATA%\CEMS` (including the vault and
  Chromium profile files); update installs skip that deletion. Exported files elsewhere are not
  deleted. For a clean reset or forgotten PIN, close CEMS and delete `%APPDATA%\CEMS`.
- Legacy v1.0.0 `localStorage` values are migrated to the vault write-first, then removed from
  active storage; legacy notification IndexedDB and SMTP/dispatched-alert keys are cleaned up.
  Migration is not a forensic secure erase; Chromium-managed files can retain deleted browser data
  until compaction or folder deletion.
- The desktop build bundles its fonts/assets and injects a strict CSP (`connect-src 'none'`) with
  sandboxed renderer, disabled Node integration/webviews, blocked external navigation/new windows,
  and no renderer-controlled external URL opener. The packaged app makes no network requests.
- The bundled records are illustrative demo data and are not labelled individually as samples.
  Replace them with your own register through the Excel import flow.

If you are evaluating CEMS with real contracts, treat the laptop profile as sensitive business
data and apply your organization's device, backup, access-control and endpoint-protection policies.
CEMS 1.0.1 is hardened but is **not "fully secure"**; see the user guide's security limitations and
residual-risk section for the full list. Android/iOS source projects are not verified in this
release.

## Project structure

```text
src/                 React application, views, components, demo data and utilities
electron/            Electron main process, vault (safeStorage/DPAPI) and preload bridge
public/              Static assets, manifest, privacy policy and third-party notices
build/               Branded icons and the NSIS installer include script
android/             Capacitor Android project
ios/                 Capacitor iOS project
store/               Store listing copy, screenshots and release guide
docs/                User guide, implementation plan and dashboard screenshots
scripts/             Icon and store-asset generation helpers
```

## Current status and limitations

- Version **1.0.1** is a Windows 10/11 x64 desktop build (installer and portable executable).
- The build is **unsigned**; code signing requires a trusted certificate. Verify `SHA256SUMS.txt`
  and expect possible SmartScreen warnings.
- CEMS 1.0.1 is not "fully secure", certified or penetration-tested; it uses a self-assessment
  hardening model. Production dependency auditing (`npm audit --omit=dev`) is distinct from full
  audits of development/build tooling, which have known findings that are not shipped in the app.
- There is no built-in multi-user sync, central server, auto-update, cloud backup or encrypted
  export. JSON exports are plaintext and cannot be imported back by CEMS.
- Notifications are on-device only and require CEMS to be open or launched; there is no email/SMTP,
  Outlook, Teams or calendar integration.
- App lock is a UI gate, not disk encryption; there is no PIN recovery. Document records store
  metadata only. Each vault value/desktop export is capped at 128 MB.
- Android and iOS projects are source projects; store-ready builds require platform SDKs, signing
  credentials and developer accounts and were not built/verified for this release. Mobile storage
  is unencrypted WebView `localStorage` with no app lock.
- The bundled records are illustrative demo data. Replace them with your own register through the
  Excel import flow.
- See [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md) for complete feature, limitation, troubleshooting
  and security details.

## License

CEMS is released under the [MIT License](LICENSE). You may use, modify, and distribute the source
under the terms of that license. Installed builds include `resources\LICENSE`. Third-party notices
and licenses (including Geist/Geist Mono under SIL OFL 1.1, `read-excel-file`, `write-excel-file`
and `fflate` under MIT, Lucide, React, Vite, Tailwind CSS, Motion, Electron, Capacitor and others)
are in [`public/third-party-notices.txt`](public/third-party-notices.txt) and packaged beside the
app as `THIRD-PARTY-NOTICES.txt`.

## Questions and feedback

Use the repository's **Issues** tab for bug reports, questions, or feature requests. Do not post
confidential contract data, PINs, secrets or exported register contents in public issues.
