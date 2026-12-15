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

The latest Windows installer and portable build are available on the
[Releases page](https://github.com/saintshanks/CEMS/releases/latest). The installer is unsigned;
Windows SmartScreen may show an unknown-publisher warning on another laptop.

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
| **Contract register** | Searchable contract records with reference number, title, vendor, department, manager, start/end dates, value, status, and renewal context. |
| **Excel import** | Bring an existing register into CEMS from a spreadsheet instead of re-keying every row. A sample template is built into the app. |
| **Expiry Center** | Contracts grouped by urgency: expired, expires today, and within 1, 3, 7, 15, and 30 days. |
| **Calendar** | A month view of expiry and renewal milestones so deadlines are visible before they become urgent. |
| **Reminders** | Notification preferences, a reminder queue, and on-device alerts for approaching renewals. |
| **Reports** | Portfolio and expiry reports with a print-ready view for review meetings. |
| **Excel template** | A documented column format and downloadable sample file to standardize future imports. |
| **Responsive UI** | The same workspace is usable on a laptop, tablet, or phone, with the Electron build providing a dedicated desktop app. |
| **Audit trail** | Local records of contract changes and notification actions to support internal follow-up. |

## How CEMS helps the business

| Business pain | How CEMS changes it | Time and efficiency impact |
| --- | --- | --- |
| Contract dates are spread across spreadsheets and inboxes. | One searchable register becomes the working source of truth. | Less time hunting for the latest version or asking colleagues for an update. |
| Days remaining are calculated manually, often with errors. | CEMS calculates days left and groups contracts into expiry bands automatically. | The team spends time on decisions instead of date arithmetic. |
| Renewals are discovered too late. | The dashboard and Expiry Center surface urgent items first; on-device notifications can prompt action. | Fewer emergency renewals and less reactive firefighting. |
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
4. **Act and record.** Update renewal status, notify the responsible manager, or prepare a report
   for the next review meeting.

## Screens

The desktop workspace is designed around a clear hierarchy: navigation on the left, portfolio
signals at the top, and the most urgent contracts in the main working area.

<p align="center">
  <img src="store/screenshots/phone-01-dashboard.png" width="280" alt="CEMS dashboard on a phone" />
</p>
<p align="center"><em>The responsive layout carries the same portfolio view to phone and tablet.</em></p>

## Tech stack

- **React 19 + TypeScript** for the application UI.
- **Vite 6** for development and production builds.
- **Tailwind CSS 4** with custom CEMS design tokens.
- **Electron 45 + electron-builder** for the Windows desktop package.
- **Capacitor 9** for the companion Android and iOS projects.
- **SheetJS (`xlsx`)** for spreadsheet import and sample template generation.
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

The development server runs at `http://localhost:3000`.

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

- `CEMS-Setup-1.0.0.exe` - NSIS installer with Start Menu and desktop shortcuts.
- `CEMS-Portable-1.0.0.exe` - single-file portable build.

The Windows build is currently unsigned. Windows SmartScreen may show an "Unknown publisher"
warning until a code-signing certificate is configured. Build artifacts, signing keys, and local
installers are intentionally excluded from this repository.

### Android and iOS

```bash
npm run mobile:sync
npx cap open android
# or, on macOS:
npx cap open ios
```

Android requires JDK 21 and the Android SDK. iOS requires macOS and Xcode. Store publication also
requires the relevant developer accounts and signing credentials; see `store/README.md`.

### Validate the source

```bash
npm run lint
npm run build
```

## Data and privacy

- CEMS is **local-first**. The desktop application does not require a CEMS account or a cloud
  service, and it does not include advertising, third-party analytics, or cross-app tracking.
- Contract records, settings, and notification consent are kept in the local application profile.
- The desktop app bundles its fonts and application assets; it does not fetch them from a CDN at
  runtime.
- Notifications are generated on the device through Electron's native notification bridge or
  Capacitor's local-notification plugin.
- The notification permission prompt appears on first use and can be revisited in Settings.
- The included SMTP configuration screen is a local reminder-workflow surface; external email
  delivery is not connected in this release.

If you are evaluating CEMS with real contracts, treat the laptop profile as sensitive business
data and apply your organization's device, backup, and access-control policies.

## Project structure

```text
src/                 React application, views, components, demo data and utilities
electron/            Electron main process, preload bridge and native notifications
public/              Static assets, manifest and privacy policy
build/               Branded icons and the NSIS installer include script
android/             Capacitor Android project
ios/                 Capacitor iOS project
store/               Store listing copy, screenshots and release guide
docs/screenshots/    Documentation screenshots
scripts/             Icon and store-asset generation helpers
```

## Current status and limitations

- Version **1.0.0** is a Windows 10/11 x64 desktop build.
- The installer is unsigned; code signing is required to remove SmartScreen warnings reliably.
- Data is local to the application profile. There is no built-in multi-user sync or central server.
- On-device notifications are implemented; external email/SMTP delivery is not part of this
  release.
- Android and iOS projects are present, but store-ready native builds require the platform SDKs,
  signing material, and developer accounts.
- The bundled records are illustrative demo data. Replace them with your own register through the
  Excel import flow.

## License

CEMS is released under the [MIT License](LICENSE). You may use, modify, and distribute the source
under the terms of that license. The bundled Geist and Geist Mono fonts remain under the SIL Open
Font License; see `public/third-party-notices.txt`.

## Questions and feedback

Use the repository's **Issues** tab for bug reports, questions, or feature requests.
