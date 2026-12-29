# Google Play listing — CEMS

> Draft copy for CEMS 1.0.1. The Android project is a source project and was **not built or
> verified** for this release. Build and test the signed bundle before uploading; re-check every
> claim and the final manifest permissions against that build. Store screenshots must be recaptured
> after the 1.0.1 UI changes.

## App identity

- App name (30 characters max): **CEMS: Contract Renewals**
- Package name: `com.cems.app` (verify uniqueness before the first upload)
- Default language: English (United States)
- App or game: App
- Free or paid: Free
- Category: Business
- Tags: Business, Productivity

## Store listing copy

**Short description (80 characters max):**

Track contract expiries, renewal status and print-ready reports on device.

**Full description:**

CEMS is a contract expiry and renewal workspace for teams that need to stay ahead of deadlines.

Import your contract register from `.xlsx` or `.csv`, see which agreements expire next, and work
from a single renewal queue. CEMS keeps the register, reminder drafts, per-contract history and
print-ready reports together on your device — no account, no server and no analytics.

Key features:

- Spreadsheet import with a guided column mapping and validation step (`.xlsx`/`.csv`; `.xls` is
  rejected). Import limits: 5 MB, 5,000 data rows, 50 columns, 1,000-character cells,
  120-character headers.
- Dashboard with portfolio totals, health score, vendor count and expiring/expired contract counts.
- Expiry Center grouped by urgency: expired, today, 1, 3, 7, 15 and 30 days, and beyond.
- Calendar (month, 30-day and agenda) and a Reminders queue for upcoming deadlines.
- Contract records with vendor/partner, department, manager email, start/end dates, risk, status,
  notes, milestones, metadata-only document records and per-contract audit history.
- Report templates for monthly renewal pipeline, high-risk profile, departmental expiry forecast
  and partner scorecard — print-ready only, with no report PDF or spreadsheet export.
- Reminder drafts are prepared as plain text for you to copy into your own email client. CEMS does
  not send email and has no SMTP, push notification service or server sync.
- On-device notifications are supported in the verified Windows desktop build; mobile WebView
  notification behavior was not build-verified in 1.0.1. Reminders always remain visible in the
  app's Reminders queue.
- Shared layouts for Android, iOS and desktop; the Windows desktop build is the verified target.

CEMS is designed for contract administrators, procurement teams, legal operations and project
offices that manage a portfolio of supplier agreements. Contract value/budget fields are not part
of CEMS; document records store metadata only (no file picker and no stored files).

Data stays on the device in this release. CEMS does not include advertising, third-party analytics
or cross-app tracking. Mobile storage is unencrypted WebView `localStorage` with no app lock; the
Android manifest disables backups and declares no `INTERNET` permission. See the privacy policy
for details.

## Contact details

Recommended public URLs for this open-source project:

- Support: https://github.com/saintshanks/CEMS/issues
- Website: https://github.com/saintshanks/CEMS
- Privacy policy: host `public/privacy.html` at a public HTTPS URL (repository source:
  https://github.com/saintshanks/CEMS/blob/main/public/privacy.html)

## Graphics

| Asset | Requirement | File |
| --- | --- | --- |
| App icon | 512×512 PNG, 32-bit | `store/play-icon-512.png` |
| Feature graphic | 1024×500 PNG/JPEG | `store/feature-graphic-1024x500.png` |
| Phone screenshots | 2–8, 16:9 or 9:16, min 1080 px | `store/screenshots/` (recapture for 1.0.1) |
| 7-inch tablet screenshots | Optional | `store/screenshots/` (recapture for 1.0.1) |
| 10-inch tablet screenshots | Optional | `store/screenshots/` (recapture for 1.0.1) |

Existing captures in `store/screenshots/` predate the 1.0.1 hardening/UI changes. Review and
recapture them before submission.

## Data safety answers

Use these answers only if the shipped build remains local-only. Re-check before each release against
the final build and manifest.

- Does your app collect or share any of the required user data types? **No.**
- Is all user data encrypted in transit? **Not applicable — no developer server transmission.**
- Is data encrypted at rest? **No CEMS encryption on mobile** — WebView `localStorage` relies on the
  app sandbox/OS device encryption; the manifest disables Android backup. (The Windows desktop build
  has its own DPAPI-encrypted vault; do not attribute that to Android.)
- Do you provide a way for users to request data deletion? **Users delete data by uninstalling the
  app or clearing app storage.** There is no developer-held data to delete.
- Data types stored locally and not transmitted: contract records, vendor details, reminder
  preferences, metadata-only document records, local app settings.
- Permissions in the current shared manifest: **none declared** (specifically no `INTERNET`,
  contacts, camera, microphone, location or advertising ID). No runtime notification permission is
  currently declared; notification behavior depends on WebView/platform support and is not
  build-verified. Re-audit permissions if you add plugins before building.

## Content and declarations

- Ads: No ads.
- In-app purchases: None.
- Target audience: 18+ business users.
- Content rating questionnaire: utility/business app; no violence, sexual content, gambling, drugs,
  user-generated public content or web browsing.
- News app: No.
- COVID-19 contact tracing: No.
- Financial features: No payments, loans, trading or financial advice.
- Health: No.
- Government app: No.
- App access: No login required. All features are available without credentials; illustrative demo
  data is included.
- Notifications: the Android manifest currently declares no notification permission or push service.
  Do not declare local notification delivery for Android unless you add and verify it in the build;
  no push notification service is used.

## Release notes — 1.0.1

Hardening and accuracy release for the shared CEMS workflow:

- Removed simulated SMTP/email sending; Reminders offers plain-text reminder drafts to copy, plus
  on-device notifications where the platform supports them (Windows desktop verified).
- Document records are metadata-only; contract value fields are not part of CEMS.
- Reports use the four scoped print-only templates; per-contract audit history is stored locally.
- Spreadsheet support uses `read-excel-file`/`write-excel-file` with explicit import limits
  (5 MB, 5,000 data rows, 50 columns, 1,000-character cells, 120-character headers); legacy `.xls`
  is rejected.
- Android manifest disables backups and removes the `INTERNET` permission.
- Shared web/UI hardening (strict CSP, import validation and updated privacy policy). The Android
  project is a source project and was not build-verified for this release; storage is unencrypted
  WebView localStorage with no app lock or server sync.

## Review instructions

1. Launch the app; no login or payment is required. If a notification prompt appears, it is
   optional (mobile notification behavior is not build-verified in 1.0.1).
2. The dashboard opens with the bundled illustrative sample register.
3. Open **Expiry Center** to see contracts grouped by urgency.
4. Open **Reports** and use the system print option; reports are print-only and generate no PDF or
   spreadsheet file.
5. Open **Reminders** to see the queue and copy a reminder draft. CEMS sends no email.
