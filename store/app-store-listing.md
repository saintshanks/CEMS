# App Store listing — CEMS

> Draft copy for CEMS 1.0.1. The iOS project is a source project and was **not built or verified** for
> this release. Build and test it on macOS before submitting; re-check every claim below against the
> build you upload. Store screenshots must be recaptured after the 1.0.1 UI changes.

## App identity

- App name (30 characters max): **CEMS**
- Subtitle (30 characters max): **Contract expiry and renewals**
- Bundle ID: `com.cems.app` (verify uniqueness before creating the app record)
- Primary category: Business
- Secondary category: Productivity
- Age rating: 4+ (business utility; no objectionable content)
- Price: Free
- In-app purchases: None

## Promotional text (170 characters max)

Keep renewals visible. Import your contract register, see what expires next, and work one queue
with local reminder drafts and print-ready reports.

## Description

CEMS is a contract expiry and renewal workspace for teams that need to stay ahead of deadlines.

Import your contract register from `.xlsx` or `.csv`, see which agreements expire next, and work
from a single renewal queue. CEMS keeps the register, reminder drafts, per-contract history and
print-ready reports together on your device — no account, no server and no analytics.

Key features:

- Spreadsheet import with guided column mapping and validation (`.xlsx`/`.csv`; `.xls` is rejected).
  Import limits: 5 MB, 5,000 data rows, 50 columns, 1,000-character cells, 120-character headers.
- Dashboard with portfolio totals, health score, vendor count and expiring/expired contract counts.
- Expiry Center grouped by urgency: expired, today, 1, 3, 7, 15 and 30 days, and beyond.
- Calendar (month, 30-day and agenda) and a Reminders queue for upcoming deadlines.
- Contract records with vendor/partner, department, manager email, start/end dates, risk, status,
  notes, milestones, metadata-only document records and per-contract audit history.
- Report templates for monthly renewal pipeline, high-risk profile, departmental expiry forecast
  and partner scorecard — print-ready only, with no report PDF or spreadsheet export.
- On-device reminders while the app is open or launched, plus plain-text reminder drafts you copy
  into your own email client. CEMS does not send email and has no SMTP or push service.
- Layouts for iPhone, iPad and desktop; the shared codebase also ships a verified Windows desktop
  application.

CEMS is designed for contract administrators, procurement teams, legal operations and project
offices that manage a portfolio of supplier agreements. Contract value/budget fields are not part
of CEMS; document records store metadata only (no file picker and no stored files).

Data stays on the device in this release. CEMS does not include advertising, third-party analytics
or cross-app tracking. Mobile storage is unencrypted WebView `localStorage` with no app lock. iOS
notification behavior depends on the WebView/platform build and is not verified in 1.0.1. See the
privacy policy for details.

## Keywords (100 characters max)

contracts,renewals,expiry,procurement,vendors,compliance,audit,business,reminders

## Support and marketing URLs

Recommended public URLs for this open-source project:

- Support URL: https://github.com/saintshanks/CEMS/issues
- Marketing URL: https://github.com/saintshanks/CEMS
- Privacy policy URL: host `public/privacy.html` at a public HTTPS URL (repository source:
  https://github.com/saintshanks/CEMS/blob/main/public/privacy.html)

## App Privacy

Suggested answers for this local-only release (verify before submission):

- **Data linked to you:** None.
- **Data not linked to you:** None.
- **Data used to track you:** None.
- **Analytics / advertising / attribution SDKs:** None.
- Local data includes contract records, vendor details, preferences, metadata-only document records
  and optional reminder preferences; it is not transmitted to the developer. The mobile build has
  no `INTERNET` permission/network feature in its shared Android manifest and no server integration.
- Local storage is unencrypted WebView `localStorage`; the iOS app sandbox/device protections apply.
- No remote push notifications or APNs service are used. Notification behavior is local/platform
  dependent and not build-verified in 1.0.1.

## Screenshots

Required sizes as of App Store Connect (confirm again before upload, because Apple periodically
changes accepted sizes):

- 6.9-inch iPhone (for example 1320×2868 or 1290×2796).
- 6.5-inch iPhone if required by the current App Store Connect form.
- 13-inch iPad if you support iPad (for example 2064×2752 or 2048×2732).

Existing captures in `store/screenshots/` predate the 1.0.1 changes (reminder queue, settings,
privacy/app-lock surfaces and report renames). Recapture them on a current build before upload.

## Review notes

CEMS is a business utility with no login, account creation or payment. The bundled sample register
(illustrative demo data) lets the reviewer exercise the dashboard, Expiry Center, reminders,
calendar and print-only reports immediately.

1. Launch the app; if a notification prompt appears, it is optional and not required to use CEMS.
   (Notification behavior is platform/WebView dependent and not build-verified in 1.0.1.)
2. Browse the Dashboard and open **Expiry Center**.
3. Open **Reports** and preview/print a template using the system print dialog. Reports are
   print-only; there is no generated PDF or spreadsheet file.
4. Open **Reminders** to view the queue and copy a reminder draft.
5. No payment or external service is required.

## Export compliance

The iOS source uses standard WebView local storage and platform APIs; it implements no custom
cryptography, no SMTP and no network transmission to a developer server. (The Windows desktop
build uses Electron `safeStorage`/DPAPI for its local vault.) Answer export-compliance questions
according to your Apple account and legal guidance.

## Version 1.0.1 release notes

Hardening and accuracy release for the shared CEMS workflow:

- Desktop: encrypted local vault (`safeStorage`/DPAPI), optional PIN app lock with idle lock, strict
  CSP/renderer hardening, and removal of the vulnerable `xlsx` dependency in favor of
  `read-excel-file`/`write-excel-file` with import limits.
- Removed simulated SMTP/email sending; Reminders now provides real on-device notifications where
  supported and copyable plain-text drafts.
- Document records are metadata-only; contract value fields are not part of CEMS.
- Reports are the four scoped print-only templates; per-contract audit history is local.
- Android manifest disables backups and removes the `INTERNET` permission.
- Mobile projects remain source projects and were not build-verified for this release; mobile
  storage is unencrypted WebView localStorage with no app lock, no SMTP and no server sync.
