# CEMS — Contract Expiry Monitoring System

**User guide for CEMS 1.0.1 (Windows desktop, web/PWA, Android, iOS)**

CEMS is a local-first contract register and renewal command center. It helps you keep contract dates, responsible owners, notes, milestones and document references in one place, see what is expiring, and prepare renewal reminders before a deadline is missed.

This guide explains every feature in the Windows desktop app, how data is stored and protected, and the real limits of the application. Please read the security and limitations sections before relying on CEMS for critical renewals.

---

## Contents

1. [What is in the box](#1-what-is-in-the-box)
2. [Install and first launch](#2-install-and-first-launch)
3. [Quick start](#3-quick-start)
4. [Dashboard](#4-dashboard)
5. [Contracts register](#5-contracts-register)
6. [Contract details, notes, milestones and document records](#6-contract-details-notes-milestones-and-document-records)
7. [Importing spreadsheets](#7-importing-spreadsheets)
8. [Excel template](#8-excel-template)
9. [Expiry Center](#9-expiry-center)
10. [Expiry calendar](#10-expiry-calendar)
11. [Reminders and desktop notifications](#11-reminders-and-desktop-notifications)
12. [Reports](#12-reports)
13. [Settings](#13-settings)
14. [Where data is stored and how it is protected](#14-where-data-is-stored-and-how-it-is-protected)
15. [App lock (PIN)](#15-app-lock-pin)
16. [Data export, backup and restore](#16-data-export-backup-and-restore)
17. [Uninstall and data deletion](#17-uninstall-and-data-deletion)
18. [Security limitations and residual risk](#18-security-limitations-and-residual-risk)
19. [What changed in 1.0.1 (and features removed)](#19-what-changed-in-101-and-features-removed)
20. [Browser, PWA, Android and iOS differences](#20-browser-pwa-android-and-ios-differences)
21. [Troubleshooting](#21-troubleshooting)
22. [License, credits and support](#22-license-credits-and-support)

---

## 1. What is in the box

The Windows distribution provides two unsigned x64 executables:

| File | What it is | Notes |
| --- | --- | --- |
| `CEMS-Setup-1.0.1.exe` | Per-user Windows installer | Installs shortcuts and the app. It places `README.md` (this guide) and `THIRD-PARTY-NOTICES.txt` beside the app; `LICENSE` is installed in `resources\LICENSE`. |
| `CEMS-Portable-1.0.1.exe` | Single-file portable launcher | Runs without installation. It still stores app data in `%APPDATA%\CEMS` on the same Windows profile. |

A checksum file (`SHA256SUMS.txt`) is published with the release. Verify it before installing if you downloaded the file from the internet. The build is **not code-signed**, so Windows SmartScreen may warn you. Only run an installer whose SHA-256 hash matches the published checksum.

The repository also contains the web/PWA source and Capacitor Android/iOS projects. Those builds share the same React interface but do not have the Windows encrypted vault or desktop app lock. See [section 20](#20-browser-pwa-android-and-ios-differences).

The Windows app is fully self-contained: it does not require Node.js, npm, an internet connection or a CEMS account.

---

## 2. Install and first launch

### Installer

1. Run `CEMS-Setup-1.0.1.exe`.
2. Windows may show a SmartScreen warning because the build is unsigned. Choose **More info > Run anyway** only if you obtained the file from the official release and verified its SHA-256 checksum.
3. Choose the installation folder if prompted (the default is under your user profile, normally `%LOCALAPPDATA%\Programs\CEMS`), then finish setup.
4. Launch **CEMS** from the Start Menu or desktop shortcut. The installer offers to run it after setup.

The installer is per-user. It does not install a Windows service, scheduled task, browser extension or background agent. CEMS runs only when you open it.

### Portable

Run `CEMS-Portable-1.0.1.exe`. The portable executable unpacks to a temporary folder for the session, so first startup can take several seconds while it extracts the bundled runtime. To read this guide from the portable app, use **Settings > User guide and version > Open user guide**. If you want a permanent copy of the guide, save it or use the installed build; the portable file is a single executable.

### First launch

- The app opens on the Dashboard with the bundled **illustrative sample contracts** so the interface is not empty. These are demo records, not real OGDCL contracts, and they are not individually labelled as samples in the interface. You can delete them, add or import your own records, or use **Settings > Data, export and restore > Restore sample data** later.
- If the app detects an existing v1.0.0 installation profile, it migrates the old plaintext contract register, thresholds and reminder preferences into the encrypted vault on first run, and removes the old plaintext copies. If the vault is unavailable, CEMS does **not** silently keep writing plaintext; it runs in memory for that session and shows a warning.
- On first launch, the app shows a **Turn on contract alerts** notification-access prompt with **Allow notifications** and **Not now**. **Allow notifications** enables the launch summary and expiry alerts. **Not now** closes the prompt for the current session only, so it can appear again on a later launch. You can also manage alerts in **Settings > Expiry alerts and reminder thresholds** or on **Reminders**.
- App data is stored in the encrypted vault file `%APPDATA%\CEMS\cems-vault.json` (created when app data is first saved).
- The optional app lock is **off** by default. See [App lock (PIN)](#15-app-lock-pin).

### Reading this guide inside the app

Use **Settings > User guide and version > Open user guide** (the **Local data & security** panel also has an **Open user guide** button). On the installed build, the guide is stored as `README.md` in the installation directory next to `CEMS.exe` (for example `%LOCALAPPDATA%\Programs\CEMS\README.md`). Windows opens `.md` files with your default Markdown/text editor. If Windows has no associated viewer, CEMS selects the file in File Explorer instead.

---

## 3. Quick start

1. Open **Excel Template** and download the sample `.xlsx` or `.csv` template, or use your own spreadsheet with the required columns.
2. Open **Excel Import**, choose the file (or use **Use sample sheet**), map the columns, review valid and flagged rows, and import.
3. Check **Expiry Center** and **Reminders** for contracts that are overdue, due today, or inside your reminder thresholds.
4. Open a contract to add notes, milestones or document reference metadata, and change its status when renewal work starts.
5. Open **Settings > Reminder preferences** to set your **Sender display email**, **Default recipient email** and **App display name**.
6. Use **Settings > Security & app lock** if you want a PIN and automatic locking on this Windows profile.
7. Use **Settings > Data, export and restore > Export data** to save a JSON copy of your register before major changes or before uninstalling.

CEMS never sends email and never contacts a server in the packaged desktop build. A reminder is a local desktop notification and/or a plain-text draft that you copy and send from your own email client.

---

## 4. Dashboard

The Dashboard is the landing page. Its header is **Contract portfolio** and has two buttons: **Import Excel** (opens Excel Import) and **All contracts** (opens the register). It contains:

- **Summary cards (five):**
  - **Total contracts** — total register count with the number of `Active` contracts beneath it.
  - **Expiring** — contracts whose stored status is `Expiring`, with the hint "within 30 days".
  - **Expired** — contracts whose stored status is `Expired`.
  - **Health score** — starts at 100, subtracts 15 for each contract with status `Expired` and 10 for each `High`-risk contract with status `Expiring`, and is clamped to 0–100.
  - **Vendors** — the number of entries in the static initial vendor/partner list. It does not change when you import or add contracts.
- **15-day alert banner** — appears when contracts with status `Active` or `Expiring` are 0–15 days from expiry. **Timeline** opens Calendar; **Review** opens Expiry Center.
- **Contracts by department** — contract volume per department and an "at risk" count for contracts whose stored status is `Expiring` or `Expired`.
- **Contracts table** — up to five contracts, sorted by days remaining (most urgent/overdue first). The search box matches title, reference or partner and filters this table only. The eye button opens contract details; **View all** opens the full register. The footer shows how many rows are currently displayed out of the total register.
- **Renewals due** — lists every contract whose stored status is `Expiring` (it uses the stored status, not a date calculation), with **Renew or edit** (opens contract details) and **Draft** (opens Reminders).
- **Expiry windows** — counts `Active` and `Expiring` contracts by days remaining in 0–7, 8–15, 16–30 and 31–90 day bands, with an **Open Expiry Center** button.

Dashboard counts are calculated from the local register on the device. The sample data shown on a fresh install is illustrative only and is not real OGDCL contract data.

---

## 5. Contracts register

Open **Contracts** to search, filter, sort and maintain the full register.

### Search, filters and sorting

- The search box matches title, reference number, partner name and procurement category.
- Quick presets are **All contracts**, **Due in 30 days**, **Expired**, **High risk** and **Drilling**:
  - **All contracts** clears status, risk, expiry range, department and partner filters and the search text.
  - **Due in 30 days** applies status `Expiring` and the 1–30 days expiry range (it does not clear search).
  - **Expired** applies status `Expired` and the overdue/expired date range (it does not clear search).
  - **High risk** filters risk level `High`; **Drilling** filters department `Drilling`.
- The quick filter row also has **All statuses** (Active, Expiring, Expired, Terminated, In renewal, Draft, Archived), **All risk levels** (Low, Medium, High) and a search icon button that toggles the **Filters** side panel.
- The **Filters** panel provides multi-select **Department** and **Partner** checkboxes (each with **All**, **None** and per-item counts), a partner search box, and an **Expiry** radio filter with **All expiries**, **Overdue / expired** (days remaining ≤ 0), **Critical (0–30 days)** (1–30 days), **Near term (31–90 days)**, **Medium term (91–180 days)**, **Long term (180+ days)** and **Custom range** with **Min days** / **Max days**.
- Click column headers to sort by reference, title, partner, expiry/days left or status.
- On narrow/mobile screens, the wide table is replaced by a mobile-friendly card list with a **Select all** control; filters and bulk actions still work. Tapping a card opens contract details.

### New contract

Choose **New contract** and complete the form. Mandatory fields are **Reference number**, **Title**, **Partner**, **Department** (choose Drilling, Production, Exploration, HSE (Health, Safety, Env), Logistics or Procurement; default Drilling), **Risk level** (Low Risk, Medium Risk or High Risk; default Medium Risk), **Start date** (defaults to today) and **Expiry date**. Optional fields are **Manager email**, **Procurement category** (defaults to `Exploration & Production Services`) and **Scope of work** (used as the contract description).

- A reference number is the human-readable contract code (for example `CEMS/PROC/DRIL-5209`). Duplicate reference numbers are allowed; CEMS does not enforce uniqueness.
- When saved, the contract gets a generated internal ID (`C-<year>-<100–999>`). Its status is calculated from the expiry date: `Expired` (date already passed), `Expiring` (0–30 days remaining, including today) or `Active` (more than 30 days remain).
- A local reminder schedule/checkpoints are generated from the expiry date, and the first note and initial audit/History entry are added automatically.

### Selecting and bulk actions

Select individual rows (or select all visible filtered rows) to:

- **Set active** (`Active`), **Set expiring** (`Expiring`) or **Archive** (`Archived`).
- **Delete** selected contracts after a confirmation dialog.
- **Cancel** the selection.

### Preview, editing and deletion

- On desktop, clicking a table row opens or closes the **Overview** side panel with a quick summary, days left, manager, start/expiry dates, **Open contract** and **View in calendar**. The eye action opens **Contract details** directly.
- On mobile, tapping a card opens **Contract details**.
- Contract details lets you change the status and add notes, milestones and document metadata records. It does not provide a form for editing the title, partner or dates of an existing contract.
- Deleting removes the contract from the local register. The confirmation dialog appears before deletion.

### CSV export of the register

The **Export** button on the Contracts page downloads a CSV snapshot of the currently filtered and sorted rows named `CEMS_Contracts_Export_YYYY-MM-DD.csv` (the date is the UTC date). Columns are Ref Number, Title, Vendor, Department, Start Date, End Date, Days Remaining, Manager Email, Risk Level and Status. Cells beginning with `=`, `+`, `-`, `@`, tab or carriage return are prefixed with an apostrophe so spreadsheet programs do not execute them as formulas. This is a one-way plaintext CSV export for use in a spreadsheet; it is not a restorable backup. Use **Settings > Data, export and restore > Export data** for a full JSON export.

### Status values

CEMS filters recognise these statuses: `Active`, `Expiring`, `Expired`, `Terminated`, `In Renewal`, `Draft`, `Archived`. Risk levels are `Low`, `Medium`, `High`. The status selector in Contract details only offers **Active**, **Expiring soon** (stored as `Expiring`), **Expired** and **Terminated**; bulk actions set `Active`, `Expiring` or `Archived`. **Archived** and **Terminated** contracts are excluded from the Reminders queue.

---

## 6. Contract details, notes, milestones and document records

Opening a contract shows a header with a back button, **Contracts register**, the reference number and a **Status** selector. The selector offers **Active**, **Expiring soon** (stored as `Expiring`), **Expired** and **Terminated**. The page shows a summary card (category, title, description, Contractor, Risk level, Department, Time to expiry), a right-hand **Contract term** card with days left/expired/terminated status, start/expiry dates and progress bar, and four tabs: **Overview**, **Milestones**, **Documents** and **History** (with counts).

### Overview and notes

- The Overview tab is the notes area. Choose an author from **Authorized Operator**, **GM Drilling Operations**, **Senior Legal Auditor** or **Plant Manager Uch II**, enter the note, and choose **Post**. Notes are stored on the contract record and a History entry is appended.
- The right-hand **Reminder schedule** lists local checkpoints derived from the expiry date. Each shows **Scheduled** (not yet reached), **Due** (date reached and not toggled) or **Reviewed** (toggled). The check button toggles the reviewed state; it does not send email, change the contract's expiry date or add a separate History entry.

### Milestones

- Add a **Milestone title** and a target date (the date field defaults to today), then choose **Add**.
- Use the checkbox to mark a milestone complete or incomplete. Items show **Pending** or **Completed**.
- Adding or toggling a milestone appends a contract History entry.

### Document records (metadata only)

The Documents tab records **references only**:

- Enter a **Document name or file reference** (required, up to 180 characters) and an optional **Label, e.g. 2.4 MB** (up to 40 characters), then choose **Add record**. The record displays the added local date, the label and a **No file stored** badge.
- CEMS does **not** open a file picker, copy, upload, download or store the actual document. Adding a document record writes a History entry; the file stays wherever you keep it.
- Keep the real document in your own managed document system and use this record as a pointer.

### History

The **History** tab lists the contract's audit entries newest first: imports, status changes, notes, milestones, document metadata records and other contract updates. Entries use local timestamps (`YYYY-MM-DD HH:mm`) and are appended for the operations described above. History is stored only inside the contract record; it is not tamper-evident, cryptographically signed or maintained as a separate global audit trail across the app session.

---

## 7. Importing spreadsheets

Open **Excel Import** (page heading **Import contracts**) to load contracts from `.xlsx` or `.csv` files. The workflow has four steps: **Upload**, **Map columns**, **Review** and **Done**.

### Supported files and limits

| Item | Limit / rule |
| --- | --- |
| File types | `.xlsx` and `.csv` only. Legacy `.xls` files are rejected; open them in Excel and save as `.xlsx` or `.csv` first. |
| Maximum file size | **5 MB** |
| Maximum data rows | **5,000** per import (excluding the header row) |
| Maximum columns | **50** |
| Maximum cell length | **1,000 characters** |
| Maximum header length | **120 characters** |

Files are read and parsed locally on your device. They are not uploaded anywhere. The app uses the `read-excel-file` library for `.xlsx` files and a built-in CSV parser for `.csv` files. The legacy SheetJS `xlsx` dependency was removed in 1.0.1 because of security vulnerabilities. `.xlsx` parsing runs with web workers disabled (`worker: false`) for compatibility with the strict CSP, so a large file near the limits may briefly pause the interface.

### Upload

- The page header has **Template** (opens the Excel Template page) and **Sample file** (downloads a sample `.xlsx` generated locally).
- In the **Upload** step, drag a file onto the drop zone, choose **Choose file**, or choose **Use sample sheet** to load the built-in example and continue to **Map columns**.
- If a `.xlsx` workbook has more than one worksheet, a **Worksheet** selector appears in **Map columns**. Only the first worksheet is read initially; selecting another worksheet re-reads the mapping preview. A CSV file is treated as a single sheet named `CSV`.

### Map columns

The mapper tries to auto-detect common header names (for example `reference`, `ref`, `reference_no`, `contract_title`, `vendor`, `partner`, `contractor_partner`, `department`, `start_date`, `expiry_date`, `end_date`, `manager_email`). You can override every mapping from the dropdowns.

| Template field | Required | If not mapped |
| --- | --- | --- |
| `Reference_No` | Yes | Row is flagged |
| `Contract_Title` | Yes | Row is flagged |
| `Contractor_Partner` | Yes | Row is flagged |
| `Operating_Department` | No | Defaults to `Procurement` |
| `Start_Date` | No | Defaults to today |
| `Expiry_Date` | Yes | Row is flagged |
| `Manager_Email` | No | Reminder drafts fall back to the default recipient |

Dates can be ISO `YYYY-MM-DD`, common slash dates or Excel date cells/serial values; they are normalised to `YYYY-MM-DD`. Invalid dates are flagged. Use **Choose another file** to return to Upload or **Review** to continue.

### Review and complete

- The **Review** header summarises rows, valid rows, rows due within 30 days and flagged rows. Its right side shows the fixed reminder-checkpoint label **30/15/7/3/1-day reminders**.
- Preview columns are **#**, **Reference**, **Contract**, **Partner**, **Expiry**, **Days left** and **Status**; rows also show available detail. Days left and computed status (`Expired`, `Expiring` or `Active`) are derived from the expiry date.
- Flagged rows are skipped and explain why they are flagged. Valid rows are imported. Use **Back** to return to column mapping, or **Import N contracts** to append the valid rows; the import button is disabled when no valid rows remain.
- Imported rows are appended to the register with a generated ID in the form `C-IMP-<last4>-<index>`, category `<Department> Agreement`, description, generated local reminder checkpoints, a note, a History entry and a risk level derived from days remaining (`High` up to 7 days including overdue, `Medium` up to 30 days, otherwise `Low`).
- The **Done** step is titled **Import complete** and shows **Source file**, **Rows evaluated**, **Contracts imported** and (when greater than zero) **Due within 30 days**. Shortcut buttons are **Import another file**, **Expiry center** and **Contracts**.

> **Duplicate reference numbers:** Import does not reject or merge a row solely because its reference already exists. Check the register for duplicates if you re-import the same file.

---

## 8. Excel template

Open **Excel Template** to see the expected layout. Row 1 must contain these column names:

| Column | Required | Format | Notes |
| --- | --- | --- | --- |
| `Reference_No` | Yes | Text/code | Contract code used in the register. Duplicate values are allowed and kept as separate contracts. |
| `Contract_Title` | Yes | Text | Title shown in tables, reminder drafts and notifications. |
| `Contractor_Partner` | Yes | Text | External contractor, supplier or partner. |
| `Operating_Department` | Yes (template) / optional in import | Text | e.g. Drilling, Production, Exploration, Logistics, HSE, Procurement. |
| `Start_Date` | No | `YYYY-MM-DD` | Used for timeline progress; defaults to today if blank. |
| `Expiry_Date` | Yes | `YYYY-MM-DD` | Drives status and local reminder checkpoints. |
| `Manager_Email` | No | Email address | Default recipient for prepared reminder drafts. |

- Download the sample `.xlsx` workbook (sheet name `Expiry_Tracking`, styled header, frozen header row, sample rows dated relative to today) or the sample `.csv`.
- The same import limits apply. Do not add pricing or budget columns; CEMS does not track contract value or budget.

---

## 9. Expiry Center

The **Expiry Center** groups contracts by time remaining so you can work through deadlines. It uses fixed day bands based on the expiry date:

- **Expired** (days remaining below 0)
- **Expires today** (0 days)
- **Within 1 day** (1 day)
- **Within 3 days** (2–3 days)
- **Within 7 days** (4–7 days)
- **Within 15 days** (8–15 days)
- **Within 30 days** (16–30 days)
- **Beyond 30 days** (more than 30 days)

Each group is collapsible and shows a count. Search matches only title, reference number or partner; the department dropdown filters by department (or **All departments**). Groups are not filtered by status, so `Archived`, `Terminated` and other contracts also appear here based on their dates.

Each entry shows the reference, department, partner, title, description, start and expiry dates, manager email (if set) and days remaining/overdue. **Open** opens Contract details.

**Copy reminder** appears only for entries with 30 days or fewer remaining (including overdue and expired). It builds the plain-text reminder draft and copies it to the clipboard; it does not send email or change the contract. Paste the draft into your own email client and send it yourself. If copying fails, open **Reminders** to preview and copy the draft manually.

---

## 10. Expiry calendar

The **Calendar** page shows renewal dates on a calendar and list views:

- View buttons are **Month**, **30 days** and **Agenda**.
- **Month** shows the calendar grid with high-risk/other expiry dots and reference markers. Previous/next month buttons change the month; **Today** returns to the current month and day.
- Selecting a day lists that day's contracts in the **Selected day** side panel, where **Open contract** opens Contract details. The **Legend** side panel explains **High-risk expiry**, **Other expiry** and **Today** markers.
- **30 days** lists contracts with 30 days or fewer remaining (including overdue) under **Expiring within 30 days**; **Agenda** lists all contracts under **All renewals**. Both are sorted by days remaining (overdue/nearest first), and each entry has an **Open** button.
- List views do not filter out `Archived` or `Terminated` contracts; they sort all matching register records by expiry date.

The calendar is a view over your local register; it does not sync with Outlook, Google Calendar or any other calendar service.

---

## 11. Reminders and desktop notifications

The sidebar item **Reminders** opens the page headed **Reminders**: "Local reminder queue and system alerts. CEMS prepares reminder drafts for you to copy — it does not send email." This replaces the simulated SMTP email panel in 1.0.0. **CEMS does not send email and does not connect to an SMTP server.**

### The reminder queue

The page shows three summary cards and a filterable queue built from contracts and active thresholds:

- **Overdue** — expiry date already passed (days remaining below 0).
- **Due today** — expiry date is today (0 days).
- **Upcoming** — days remaining above 0 and at least one active threshold is greater than or equal to it. The item shows the smallest matching threshold. If no thresholds are configured, only overdue and due-today contracts appear.

`Archived` and `Terminated` contracts are excluded. Items are sorted by urgency (`Overdue`, then `Due today`, then `Upcoming`), then days remaining ascending, then contract title alphabetically.

- The search box matches contract title, reference, partner, department or recipient. The urgency dropdown offers **All reminders**, **Overdue**, **Due today** and **Upcoming**; **Clear filters** appears when a filter is active and nothing matches.
- Each row shows the urgency badge, days remaining/overdue, reference, title, partner, department, expiry date, active matching threshold (for upcoming items) and the resolved recipient (or "No recipient - set a default in Settings").
- Row actions are **View contract** (opens Contract details), **Preview** (opens a modal with the draft recipient, subject, body and a **Copy reminder** button; Escape or clicking the backdrop closes it) and **Copy reminder**.

### Reminder drafts (nothing is transmitted)

**Copy reminder** copies a ready-to-paste plain-text draft to the clipboard and shows brief "Copied" feedback. It does **not** send email, mark the contract or a checkpoint as sent, change the reminder queue, or record a sent state. The action only writes a session log entry in the app. The draft has this structure:

```text
To: <contract manager email, else default recipient email, else (recipient)>
Subject: Contract renewal reminder: <reference> — <title>

Hello,

This is a reminder that the following contract is approaching its expiry date.

Contract: <title>
Reference: <reference>
Partner: <partner or —>
Department: <department or —>
Expiry date: <YYYY-MM-DD>
Time remaining: <Expired N days ago | Expires today | Expires in N days>

Please review the renewal status and coordinate next steps with the contract manager.

Regards,
<App display name, or CEMS>
Reminder prepared for: <Sender display email>   (only if set)

Prepared locally by CEMS — send from your own email client.
```

The recipient is the contract's manager email if present, otherwise the **Default recipient email** from Settings. The **Sender display email** and **App display name** only populate draft labels/signature; there is no email account configuration, host, port or password. Paste the draft into your own email client and send it yourself.

### System notifications

On Windows desktop, CEMS can show real Windows notifications through Electron:

- **Permission status** is shown with one of these labels: **Active**, **Blocked**, **Not allowed** or **Unsupported**. On Windows desktop, notification support is determined by the operating system and Electron; if unsupported, use the queue and copy drafts manually.
- **Allow alerts** appears when notification permission has not been granted yet and requests it. **Send test alert** and **Scan now** are disabled until notifications are granted.
- **Scan now** checks the register against active thresholds plus the expiry day and dispatches notifications for due checkpoints that have not already been alerted in this app session. When permission is granted, CEMS also runs a scan on launch and repeats the check every 60 minutes while it stays open.
- When notifications are allowed, a launch summary notification is shown once per app session; choosing **Allow notifications** in the first-run prompt also shows it immediately.
- If notifications are blocked, allow CEMS in Windows Settings > System > Notifications and turn off Focus Assist / Do Not Disturb. Use **Settings > Expiry alerts and reminder thresholds** for **Allow alerts** and **Send test notification**.
- On desktop, CEMS bypasses the browser service worker and IndexedDB notification path used by the web/PWA build. The dispatched-alert deduplication cache is kept **in memory only**, so it resets when the app closes; reopening CEMS can notify again for contracts still inside an active threshold. Nothing is written to localStorage or IndexedDB.

### Important limits

- Notifications are **on-device and app-dependent**. CEMS does not run a Windows service, scheduled task or background process; a reminder can only be generated while CEMS is running or when you next launch it. Do not rely on CEMS as your only reminder mechanism for critical contracts.
- CEMS does not send email, SMS, WhatsApp or Microsoft Teams messages. It does not integrate with Outlook.
- **Reminder preferences** (**Sender display email**, **Default recipient email**, **App display name**) are used only to fill in drafts. They are not an email account configuration.
- The **Reminder schedule** checkboxes on a contract details page (Reviewed/Due/Scheduled) are separate local checkpoints; toggling them does not send a notification or email and does not mark anything sent in the Reminders queue.

---

## 12. Reports

The **Reports** page provides printable views generated from the local register. Filter templates with **All**, **Expiry**, **Risk** or **Operations**, then choose **Open** on a template. The four built-in templates are:

| ID | Title | Category / frequency / author | Scope and order |
| --- | --- | --- | --- |
| `REP-001` | **Monthly renewal pipeline** | Operations / Monthly / Procurement | Contracts expiring within the next 90 days including today (0–90 days remaining), sorted by nearest expiry date. |
| `REP-002` | **Risk profile and exposure** | Risk / Weekly / Risk and audit | Contracts with risk level `High`, sorted by nearest expiry date. |
| `REP-003` | **Departmental expiry forecast** | Expiry / Weekly / Compliance | All contracts ordered by department, then by expiry date within each department. |
| `REP-004` | **Partner scorecard** | Risk / Monthly / Vetting | All contracts ordered by partner name, then by expiry date within each partner. |

The report sheet shows the letterhead **CEMS · Contract Expiry Monitoring**, the template title/description, generation date, and three summary counts computed from the report's own scoped rows: **Contracts in report**, **Expiring in 30 days** (0–30 days remaining) and **Expired or overdue** (date in the past or stored status `Expired`). The **Contract index** table has columns **Ref** (last segment of the reference), **Contract**, **Partner**, **Department**, **Expiry**, **Days left** and **Status**. If the scope matches nothing, the table shows "No contracts match this report's scope."

The sheet includes static sign-off blocks for Procurement / Contracts & Procurement and Managing Director / CEO / Authorized signatory; these are formatted labels only and do not represent an approval workflow. The **Partner scorecard** does not compute vendor grades and the departmental forecast does not list milestones beyond the table columns above.

Choose **Print** to call the system print dialog (you can print to PDF using Windows' Microsoft Print to PDF). Reports are **print-only views**; CEMS does not generate a report `.pdf` or `.xlsx` file. For data files, use **Settings > Data, export and restore > Export data** (JSON) or the Contracts page **Export** (CSV).

---

## 13. Settings

The Settings page is organised into five working cards, in this order: **Security & app lock**, **Reminder preferences**, **Expiry alerts and reminder thresholds**, **Data, export and restore**, and **User guide and version**. The header toolbar also has a database-style icon that opens the **Local data & security** panel (see [section 14](#14-where-data-is-stored-and-how-it-is-protected)).

### Security & app lock

On Windows desktop, the **Encrypted storage** box shows **Status:** `Available (fail-closed)` or `Unavailable — session-only memory mode`, **Backend:** (for example Windows DPAPI / Electron safeStorage) and **Vault:** path. The **App lock** box shows **PIN:** `Enabled` or `Not set (off)`, **Auto-lock:** minutes of inactivity or `Takes effect after a PIN is set`, and the no-recovery warning.

- With no PIN set: **Set up app lock PIN** has **New PIN**, **Confirm PIN** and **Enable PIN** (4–12 digits). Enabling keeps the current session unlocked; it takes effect on the next launch, **Lock now**, or idle timeout.
- With a PIN set:
  - **Auto-lock after inactivity** offers **Never (manual lock and cold start only)**, **1 minute**, **5 minutes (default)**, **15 minutes** and **30 minutes**.
  - **Lock now** clears contract data from the interface and returns to the PIN screen.
  - **Change PIN** has **Current PIN**, **New PIN**, **Confirm new PIN** and **Update PIN**.
  - **Disable app lock** has **Current PIN** and **Disable PIN**. CEMS stays unlocked after disabling.
- A warning appears after failed PIN attempts showing how many of the 5 attempts were used and either the remaining attempts or the cooldown countdown.
- There is no PIN recovery or backdoor.

On web/mobile builds, a notice explains that the build uses unencrypted `localStorage` and that the encrypted Windows vault and app lock require the Windows desktop build.

### Reminder preferences

These values only prefill plain-text reminder drafts:

- **Sender display email** — label in the draft ("Reminder prepared for" when set).
- **Default recipient email** — used when a contract has no manager email.
- **App display name** — appears in the draft signature, max 80 characters.
- **Save preferences** validates both email addresses and saves the preferences. There is **no SMTP host, port, encryption mode, password or "send test email"** option. Legacy password fields from old profiles are stripped.

### Expiry alerts and reminder thresholds

- **System notifications** shows `Permission: <Allowed | Blocked | Not supported | Not requested yet>` (Settings labels) and states that CEMS checks expiring contracts on launch, hourly while open, and when you run a scan. **Allow alerts** appears while permission is not granted; **Send test notification** sends a test system notification (or reports that notifications are not allowed). On desktop the underlying bridge reports granted whenever Windows notifications are supported; if Windows blocks them, fix that in Windows settings.
- **Reminder thresholds (days before expiry)** — up to five whole-number lead times between 1 and 365 days. The expiry day itself is always treated as due today. **Reset defaults** returns the defaults (30, 15, 7, 3 and 1 days). Remove a threshold with its × control, or enter **Days before expiry** and choose **Add**. Duplicate values are not added; thresholds are stored sorted descending. Removing every threshold still leaves overdue and due-today items in the Reminders queue.

### Data, export and restore

- **Export data (JSON)** — saves contracts, reminder thresholds and reminder preferences as an unencrypted snapshot; it contains no PIN hash or vault keys. On desktop, the button shows **Waiting for save dialog.** while the native Save As dialog is open. There is **no JSON import/restore** in this release.
- **Restore sample data** — choose **Restore sample data…**, then confirm with **Yes, overwrite with samples** or cancel. It replaces the contracts and thresholds with the original illustrative sample dataset, resets the bundled vendor list, and resets the session-only global audit/system logs to their initial entries. It does **not** change reminder preferences (`Sender display email`, `Default recipient email`, `App display name`) and does not import an exported JSON file. Export first if you need to keep the current state.
- **Uninstall and data deletion** explains that a normal uninstall removes the app and `%APPDATA%\CEMS` (including the vault) and that exported files elsewhere are kept. There is no simulated uninstall button.

### User guide and version

- **Open user guide** opens the packaged `README.md` beside the installed app.
- **Version** shows the app version (for example `1.0.1 — Windows desktop` or `Browser/mobile build`) and reminds you that the build is unsigned, that SmartScreen may warn, and that you should verify the published SHA-256 checksum.
- The app no longer contains a fake SQLite viewer, fake backup history, fake restore simulation, fake installer reset or appearance/preferences section.

---

## 14. Where data is stored and how it is protected

### Windows desktop

- **App data folder:** `%APPDATA%\CEMS` (shown in Settings and the **Local data & security** panel; the panel also shows the vault file path and backend).
- **Encrypted vault file:** `%APPDATA%\CEMS\cems-vault.json`.
- App data values (`contracts`, `thresholds`, `emailConfig` and the reserved app-lock configuration) are encrypted **individually** with Electron `safeStorage`, which uses **Windows DPAPI** on Windows. The vault file contains version/cipher metadata and base64-encoded ciphertext; CEMS does not write app data to plaintext `localStorage` on desktop. On macOS/Linux, `safeStorage` uses Keychain/keyring, but Windows is the supported release target.
- **Reserved lock key:** the renderer vault API refuses to read or write `cems_app_lock_v1`, so app code cannot extract or alter the PIN configuration through normal IPC. This is an application boundary, not a defence against someone editing files as your Windows user.
- **Encryption key scope:** DPAPI protects the data for the signed-in **Windows user account**. Another Windows user or someone who copies `cems-vault.json` to another account/machine cannot normally decrypt it without that user's DPAPI keys. It does **not** protect against a process or malware running as the same Windows user while you are logged in, nor against someone with write access to that user's app-data folder deleting or rolling back the vault/lock entry.
- **Fail-closed behaviour:** if `safeStorage` encryption is unavailable, CEMS refuses to read/write the encrypted vault and does not write plaintext to the vault or `localStorage`; it runs in memory for that session and shows a warning that changes will not persist. Existing encrypted data cannot be opened in that session. If the Electron preload bridge itself fails to load, CEMS shows a blocking security notice and quits instead of falling back to browser storage.
- **Vault file corruption vs. damaged lock entry:**
  - If `cems-vault.json` is structurally corrupt (invalid JSON/structure), CEMS preserves it as `cems-vault.json.corrupt-<timestamp>` (with a numeric suffix if needed) and starts with an empty vault and fresh lock state (app lock off, default auto-lock). The quarantined file remains ciphertext and is not automatically imported back.
  - If the vault is readable but its app-lock entry is undecryptable/invalid, CEMS fails closed and keeps the app locked. Unlocking returns: `App lock configuration is damaged. Reset local CEMS data to continue: close CEMS and delete cems-vault.json from the CEMS app-data folder.` No PIN can repair that entry.
  - Deleting the whole `%APPDATA%\CEMS` folder while CEMS is closed is the clean reset; it removes the vault, lock and Chromium profile data. Deleting only the vault clears app data and the PIN but leaves Chromium profile files.
- **Migration from v1.0.0:** for each app-data key missing from the vault, legacy `localStorage` is validated, written to the encrypted vault first, and removed from active `localStorage` only after the vault write succeeds. If the write fails, the legacy plaintext is left untouched and the app shows the data in memory for that session with a warning. Unusable legacy payloads are dropped. On desktop, the legacy notification IndexedDB `cems_notifications_db` is deleted and leftover dispatched-alert and SMTP/credential-looking keys are scrubbed. No migration marker is persisted; migration runs when a vault value is missing and legacy keys still exist. Because Chromium manages its profile storage, deleted LevelDB/localStorage values may remain in browser-managed files until compaction; migration is not a forensic secure erase.
- **Audit and history storage:** only each contract's `auditLogs` persist inside its contract record (and in exports, if exported). The global `auditTrail` and `systemLogs` are React session state held in memory only; they are not saved in the vault or exported, and reset when CEMS restarts or **Restore sample data** is used. Contract history is not tamper-evident or cryptographically signed.
- **Desktop notification storage:** on desktop, the service worker/IndexedDB notification path is skipped. The sent-alert deduplication cache is **memory-only** and resets on restart; no dispatched-alert metadata is written to localStorage, IndexedDB or the vault.
- **CSP, network and process hardening:** the packaged desktop app injects a strict Content-Security-Policy (`connect-src 'none'`, no remote frames/objects/media/form submissions, scripts/styles/fonts limited to self plus local assets). The renderer runs sandboxed with context isolation, Node integration disabled, webviews disabled and a narrow validated preload bridge (`window.cems`). IPC calls validate the main window, main frame and allowed app URL; permission requests are limited to notifications for the main window. External navigation, redirects, `window.open` popups and webview attachment are denied; there is no renderer-controlled external URL opener. The Vite dev server binds to `127.0.0.1`, and packaged devtools are disabled unless the test-only environment variable `CEMS_E2E=1` is set.
- **Size and performance limits:** each encrypted vault value and desktop JSON export is limited to **128 MB**. Very large contract lists/notes near that limit can make the single vault file slow to encrypt, save, load and export; the practical working set is much smaller. Exceeding a limit returns an error rather than truncating data.
- **Other files:** `Cache`, `Code Cache`, `GPUCache`, `Local Storage` and similar Chromium profile folders remain under `%APPDATA%\CEMS` for normal Electron operation. They may contain non-sensitive UI/session residue and old browser-managed data on upgraded profiles, but active app data is kept in `cems-vault.json`, not written there as plaintext by this version.

### Local data & security panel

The database-style icon in the header opens a read-only panel. On desktop it shows:

- **Encrypted storage:** Status (`Encryption available` or a warning state), Backend, Vault file and Data folder.
- **App lock and data counts:** PIN lock (`Enabled — auto-lock N min`, `Off (optional)` or `Desktop only`), Contracts (`N in memory`), Thresholds (`N active lead times`) and Documents (`Metadata records only; files are not stored`).
- Notes that DPAPI does not protect against same-user malware/processes, Chromium cache folders may remain, and JSON exports/reports are plaintext files; it also notes that SMTP credentials and simulated backup/uninstall/SQLite surfaces were removed.

It has **Open user guide** and **Close** buttons. On browser/mobile it states that data uses unencrypted `localStorage` and that the encrypted vault and app lock are desktop-only.

### Browser / PWA / mobile

Browser and mobile builds store contracts, thresholds and reminder preferences in the browser's or WebView's `localStorage`. It is not encrypted by CEMS, and the Windows app lock is not available. Use device/browser security controls and avoid shared browser profiles on untrusted devices. Legacy SMTP password fields are stripped when old browser storage is read. The Android manifest sets `android:allowBackup="false"` and does not request the `INTERNET` permission. Mobile builds were not build-verified in this release (see [section 20](#20-browser-pwa-android-and-ios-differences)).

### What is NOT stored

- CEMS does **not** store actual document files; only document metadata records.
- CEMS does **not** store SMTP passwords or server settings.
- CEMS does **not** store PINs in plaintext; only a salted PBKDF2-HMAC-SHA256 hash inside the encrypted vault.
- CEMS does **not** automatically store exports, backups or cloud copies. **Settings > Export data** is a manual plaintext file you must save and protect yourself.
- CEMS does **not** send telemetry, analytics or crash reports and makes no network requests in the packaged desktop build.

---

## 15. App lock (PIN)

App lock is an optional additional gate for the Windows desktop app. It is **off by default** until you enable it in **Settings > Security & app lock**.

- **PIN length:** 4–12 digits; only digits are accepted. Both **New PIN** and **Confirm PIN** (or **Confirm new PIN**) must match.
- **How it is stored:** a random 16-byte salt and PBKDF2-HMAC-SHA256 hash (210,000 iterations, 32-byte output) are stored inside the encrypted vault under the reserved key `cems_app_lock_v1`. The PIN is not stored in plaintext; the renderer can request verification/change/disable through IPC but cannot read the stored hash or lock key.
- **Enabling:** choose **Set up app lock PIN**, enter **New PIN** and **Confirm PIN**, then **Enable PIN**. The current session stays unlocked; the PIN takes effect on the next launch, after **Lock now**, or after the idle timeout. Settings confirms: `App lock enabled. CEMS will ask for this PIN on the next launch, after Lock now, or after the auto-lock timeout.` Use **Lock now** or restart to verify the lock screen works before relying on it.
- **When it locks:**
  - On cold start / launch whenever a PIN is enabled (the main process starts locked and refuses vault data requests until verified).
  - When you choose **Lock now**; after the main process confirms the lock, CEMS clears contract data from the interface, reloads, and shows the PIN screen.
  - After the selected **Auto-lock after inactivity** period — **Never (manual lock and cold start only)**, **1 minute**, **5 minutes (default)**, **15 minutes** or **30 minutes** — with no mouse, keyboard, touch, scroll, wheel or pointer activity (checked every 15 seconds and when the window becomes visible).
- **Unlock:** enter the PIN on the lock screen and press Enter or **Unlock**. While locked, the main process refuses vault reads/writes; reloading or restarting returns to the lock screen.
- **Failed attempts:** verification, **Change PIN** and **Disable app lock** share one in-memory counter. After 5 failed current-PIN attempts in a row, a 30-second cooldown applies (`Too many failed PIN attempts. Try again in 30 seconds.`; during cooldown the message counts down). Settings and the lock screen show attempts used/remaining and the countdown; a successful verification/change/disable or expiry of the cooldown resets the counter. Wrong-PIN verification includes a small artificial delay.
- **Changing/disabling:** **Change PIN** requires **Current PIN**, **New PIN**, **Confirm new PIN** and **Update PIN**. **Disable app lock** requires **Current PIN** and **Disable PIN**; CEMS stays unlocked after disabling. When no PIN is set, configuring one does not require an old PIN; configuring again while enabled is rejected with `App lock is already enabled. Use Change PIN instead.`
- **Damaged lock entry:** if the vault is valid but its lock configuration cannot be parsed/decrypted, CEMS fails closed. Unlock returns `App lock configuration is damaged. Reset local CEMS data to continue: close CEMS and delete cems-vault.json from the CEMS app-data folder.` and no PIN works. By contrast, a structurally corrupt vault file is quarantined and CEMS starts with an empty vault and lock fresh/off (see [section 14](#14-where-data-is-stored-and-how-it-is-protected)).
- **No recovery backdoor:** there is no "forgot PIN", recovery key, reset code or support override. If you forget the PIN, reset local data by closing CEMS and deleting the whole `%APPDATA%\CEMS` folder (or at minimum `cems-vault.json`), then restart; the app returns with sample data and no PIN. Uninstalling also removes `%APPDATA%\CEMS`. Anything not exported is lost. Deleting only the vault does not clean Chromium profile files left in the app-data folder.
- **What the lock is — and is not:** the PIN is **not** a cryptographic key protecting the vault file independently of DPAPI, and it is not full disk encryption. It is a casual-access UI gate in the main process. DPAPI provides at-rest protection against other Windows users/offline copying, but any same-user process or person with write access to `%APPDATA%\CEMS` can call the same APIs, decrypt through the same DPAPI context, delete the reserved lock item, replace it, or roll back `cems-vault.json` to an earlier copy with a different/absent PIN. App lock is therefore not tamper-proof against someone who can already write files as your Windows user. Use Windows account security, BitLocker, endpoint protection and least-privilege accounts.
- **Cooldown limits:** the failed-attempt counter/cooldown is in memory, so restarting CEMS resets it (the hash remains). A short numeric PIN can be brute-forced by an attacker with code execution as your Windows user; use a longer PIN and do not treat app lock as strong encryption.
- **Other limits:** app lock gates only the CEMS interface; it does not protect other files, exported JSON/CSV/PDF files or network accounts.

---

## 16. Data export, backup and restore

### Export JSON

Choose **Settings > Data, export and restore > Export data**.

- The file is pretty-printed JSON with these top-level keys: `app` (`"CEMS"`), `exportFormatVersion` (`1`), `exportedAt` (ISO UTC timestamp), `appVersion`, `contracts`, `reminderThresholds` and `reminderPreferences` (`senderEmail`, `recipientEmail`, `appName`).
- `contracts` contains the complete contract records, including notes, milestones, document metadata records, reminder schedules and each contract's `auditLogs`.
- On Windows desktop, **Export data** opens the native Save As dialog titled **Export CEMS data**, defaulting to `Documents\CEMS-export-YYYY-MM-DD.json` (the local date) with a JSON filter and overwrite confirmation. The button shows **Waiting for save dialog…** while open. If the renderer supplies an invalid filename, the main process sanitizes it and falls back to `CEMS-Data-YYYY-MM-DD.json` (UTC date). Hitting Cancel writes nothing and leaves the app unchanged.
- On web/mobile, a Blob download is triggered with the same `CEMS-export-YYYY-MM-DD.json` local-date name.
- **The export is plaintext JSON, not encrypted.** It contains contract details, notes, manager email addresses and reminder preferences. Store exports in a protected location, encrypt them if needed, and do not email them carelessly.
- **The export does not include** the app-lock PIN/hash, lock configuration, SMTP credentials (removed), actual document files (never stored), vault encryption keys, or global session-only audit/system logs.
- Desktop export content is limited to **128 MB**; larger exports return `Export content exceeds the 128 MB limit.` and vault values share the same limit. Browser/mobile download size is bounded only by browser memory.
- Successful export appends a session-only log entry; a failed export shows the error and does not create a file.
- **There is no automatic backup, cloud sync or JSON import/restore in this release.** Exports are for archival, reporting or migration by a developer/administrator; the app's built-in restore only resets to the sample dataset. Keep this limitation in mind for disaster recovery. Export before uninstalling, wiping a profile, or testing app lock. An export can only be made while the app is unlocked.

### Restore sample data

**Settings > Data, export and restore > Restore sample data…** shows a confirmation: `Replace your current contracts and thresholds with sample data?` with **Yes, overwrite with samples** and **Cancel**. Confirming replaces contracts and reminder thresholds with the original illustrative sample set, resets the bundled vendor list, and resets the session-only global audit/system logs to their initial entries. It does **not** restore exported JSON, does **not** change reminder preferences (`emailConfig`), and overwrites current register state. Export first if you need your current records.

### Upgrades and migrations

- Installing a newer version over an existing per-user install keeps `%APPDATA%\CEMS` and migrates/reads the vault.
- The uninstaller is configured not to delete app data during an update (`isUpdated`), but deletes app data on a normal uninstall.
- Downgrading is not supported; the vault format and migration path are one-way for 1.0.1.
- Legacy v1.0.0 `localStorage` migration details are in [section 14](#14-where-data-is-stored-and-how-it-is-protected). Upgrading cannot recover an export back into the app; there is no importer.

---

## 17. Uninstall and data deletion

### Installed Windows build

1. Export any data you need to keep (you must be able to unlock the app to export).
2. Open **Windows Settings > Apps > Installed apps**, find **CEMS**, and choose **Uninstall** (or use the uninstall entry created by the installer).
3. On a **normal uninstall**, the uninstaller removes the installed files and deletes `%APPDATA%\CEMS` (via `deleteAppDataOnUninstall: true`), including `cems-vault.json` and the Chromium profile folders. During an **update** installation, the uninstaller skips app-data deletion (`isUpdated`).
4. Files you exported elsewhere (for example in `Documents`) are **not** deleted by the uninstaller. Remove them separately if required.
5. Shortcuts and uninstall registry entries are removed by the uninstaller. If any residual `%APPDATA%\CEMS` files remain after a normal uninstall, delete that folder manually while CEMS is closed.

If the app is installed per-user and you changed the install directory, the data folder is still `%APPDATA%\CEMS`.

### Portable build

The portable executable has no uninstaller. Delete the `.exe` to remove the program. To delete app data, close CEMS and manually remove `%APPDATA%\CEMS` (after exporting anything you need). If you share a Windows profile between installed and portable builds, they share the same data folder.

### Browser / PWA / mobile

Clear the site's storage in browser settings or uninstall the app from Android/iOS. On Android, system backup is disabled for the app (`allowBackup="false"`). On iOS, follow standard app deletion (iOS may keep app data in backups according to your iCloud settings and the app's sandbox). Web/mobile storage is unencrypted `localStorage` and has no app lock; mobile builds were not built or verified in this release.

### Privacy policy

A copy of the privacy policy is in `public/privacy.html` (included in the web build assets) and summarises the same points. For privacy questions, use the public issue tracker at <https://github.com/saintshanks/CEMS/issues>; do not post confidential contract data, PINs or exported register contents in a public issue.

---

## 18. Security limitations and residual risk

CEMS 1.0.1 hardens the app materially, but it is **not "fully secure"** and makes no such claim. Understand these limits:

- **Unsigned build:** no code-signing certificate is configured, so the installer and portable `.exe` are unsigned. Windows SmartScreen may warn, and publisher identity cannot be verified cryptographically. Obtain the release from the official repository and verify the published SHA-256 checksum before running it. An attacker who can replace the binary can also replace a checksum served from the same compromised source; verify independently if this matters.
- **Same-user malware/processes:** DPAPI encryption protects data at rest against other Windows users and offline copying of `cems-vault.json`, but any malware or process running as your Windows user (while you are logged in) can generally read decrypted data, capture keystrokes, call the same IPC/DPAPI APIs, or read clipboard content. Use Windows account security, BitLocker, endpoint protection and least-privilege accounts.
- **App lock is a gate, not encryption or tamper protection:** the PIN is not a cryptographic key protecting the vault independently of DPAPI; the vault's at-rest protection is DPAPI. The PIN is stored as a salted PBKDF2 hash in the encrypted vault and gated in the main process, but someone with write access as your Windows user can delete/replace the reserved lock item or roll back `cems-vault.json` to bypass/weaken the gate. The failed-attempt cooldown is in memory and resets on restart; a short numeric PIN can be brute-forced by a same-user attacker. Do not use a trivial PIN.
- **No PIN recovery / corrupt lock fail-closed:** losing the PIN without an export means losing access to local app data; there is no backdoor. A damaged lock entry inside a valid vault remains locked and requires a local-data reset. A structurally corrupt vault file is quarantined and CEMS starts empty with lock off; quarantined ciphertext is not automatically restored.
- **No multi-user roles or server-side access control:** anyone using your unlocked Windows session and unlocked CEMS can view and edit the register. There are no user accounts, permissions or approval workflows.
- **No encrypted export, import or automatic backup:** JSON, CSV and print-to-PDF outputs are plaintext files you control. CEMS has no automatic backup, cloud sync, encrypted export or JSON import/restore.
- **Browser-managed remnants:** Chromium cache/profile folders can retain UI/session data and previously deleted localStorage values until compaction or folder deletion. Uninstalling (normal uninstall) or deleting the whole `%APPDATA%\CEMS` folder while closed removes these; deleting only `cems-vault.json` does not.
- **Reminder reliability and repeat alerts:** desktop notifications depend on CEMS running and Windows notification settings. There is no background service, scheduler or email delivery, so reminders can be missed when the app is closed, the device is off, notifications are suppressed/blocked or Focus Assist is on. The sent-alert cache exists only in memory, so restarting CEMS can notify again for contracts still inside an active threshold.
- **Browser/mobile storage:** `localStorage` on web/PWA/Android/iOS is not encrypted by CEMS and is not protected by the Windows vault or app lock. The Android manifest removes `INTERNET` and disables backups, but storage still depends on the OS/WebView sandbox and device security. Mobile builds were not build-verified in this release because Android/iOS SDK toolchains were not available; treat them as source projects requiring your own build and testing.
- **Dependency and platform risk:** at release time, `npm audit --omit=dev` was checked for production dependencies; full `npm audit` still reports findings in development/build tooling (electron-builder chain and related packages) that are not included in the packaged app. No software is vulnerability-free and audit results are a point-in-time check. Keep Windows and the app updated and monitor advisories.
- **CSP and performance limits:** the packaged app blocks network connections (`connect-src 'none'`) and external navigation, so cloud sync/integrations are not present. Strict CSP required disabling spreadsheet web workers (`worker: false`), so large files within the 5 MB limit parse on the UI thread and may briefly pause the interface. Each vault value and desktop export is capped at 128 MB, and large records can be slow to save/export.
- **Imported spreadsheet content is untrusted data:** formulas and macros are not executed; only cell values are read. Large files, long cells and unsupported formats are rejected by the limits, but malformed/unexpected values can still produce misleading text or dates. The 5 MB limit applies to the compressed file; the uncompressed workbook XML size is not separately capped before parsing, so only import spreadsheets from trusted sources. Inspect imported data before relying on it; dates/calculations depend on cell values and the system clock/timezone.
- **Audit/history scope:** only per-contract `auditLogs` persist (inside the contract record and any export); global `auditTrail`/`systemLogs` are session-only. History is client-generated, not tamper-evident, not cryptographically signed and not independently audited; anyone with app access can change data and generate entries.
- **Sample data is not individually labelled:** the initial sample contracts and reports are illustrative only and not real OGDCL records. If you mix them with real data, check records individually; do not present samples as actual contract data.
- **No external email/calendar integration:** there is no SMTP send, no Outlook/Teams integration and no calendar sync. Reminder drafts are copied to the clipboard for you to send.
- **No formal security certification:** this is a self-assessment/hardening release, not a penetration-tested or independently certified product. Have your security team review it for your environment.

---

## 19. What changed in 1.0.1 (and features removed)

CEMS 1.0.1 is a security and honesty hardening release. It preserves the core local contract register, import/template, expiry views, reminders queue and reports, while removing misleading simulations from 1.0.0.

### Security and storage

- Replaced plaintext browser/Electron storage for app data with an **Electron `safeStorage` (Windows DPAPI) encrypted vault** (`%APPDATA%\CEMS\cems-vault.json`), fail-closed if encryption is unavailable, with validated IPC and a narrow preload bridge.
- Added **migration** from v1.0.0 localStorage into the vault (write first, then remove plaintext) and cleanup of legacy notification IndexedDB/plaintext secret keys.
- Added optional **app lock**: 4–12 digit PIN, PBKDF2-SHA256 salted hash (210,000 iterations), main-process vault gating, failed-attempt cooldown, cold-start/manual/idle auto-lock, no recovery backdoor.
- Removed SMTP password/settings and fake email delivery/log simulation. Reminder preferences now store only sender/recipient display email and app name; passwords from old profiles are stripped.
- Added strict production **Content-Security-Policy** injection, blocked renderer-controlled external navigation/windows, removed renderer `shell.openExternal`, restricted permissions, disabled packaged devtools unless testing, sandboxed renderer/webPreferences, limited dev server to `127.0.0.1`.
- Desktop notification path no longer writes service worker/IndexedDB or plaintext sent-alert metadata; it uses real Windows notifications with an in-memory-only deduplication cache.
- Updated Android manifest: `allowBackup="false"`, removed `INTERNET` permission.
- Updated privacy policy for the encrypted vault, optional app-lock limitations, no SMTP, metadata-only documents, session-only global logs, DPAPI scope and normal-uninstall data deletion.
- Clarified that a structurally corrupt vault is quarantined (empty start, lock fresh/off), while a invalid lock entry in a valid vault fails closed; deleting the whole `%APPDATA%\CEMS` folder is the clean reset.
- Raised the vault value and desktop export cap to **128 MB** (practical performance caveat documented).

### Spreadsheet import/export

- Removed vulnerable `xlsx` (SheetJS) and replaced it with `read-excel-file` and `write-excel-file` (MIT).
- Legacy `.xls` is no longer accepted; convert to `.xlsx` or `.csv` first.
- Added explicit import limits: **5 MB file**, **5,000 rows**, **50 columns**, **1,000-character cells**, **120-character headers**; `.xlsx`/`.csv` only; .xlsx parsing and sample .xlsx generation disable web workers for CSP compatibility.
- Sample `.xlsx` download is generated locally; sample `.csv` remains available.

### Removed misleading surfaces (now truthful)

- **Fake SMTP/email delivery log and retry simulation** → replaced by the **Reminders** page with real desktop notifications where supported and copyable plain-text reminder drafts. CEMS does not send email.
- **Fake AppData/SQLite/Serilog/ciphertext explorer** → replaced by a truthful **Local data & security** panel showing actual paths, encryption backend/status, lock status and counts.
- **Fake backup history, restore simulation and uninstall simulation in Settings** → replaced by real **Export data** JSON export, real sample-data restore (with confirmation), guide/version info and uninstall instructions. The installer uninstaller deletes app data on uninstall.
- **Simulated document upload / dead Download link** → replaced by **Document records (metadata only)**: name/size label/date pointers; actual files are not stored or downloadable.
- **Fake "back up, then exit" title bar flow** → exit dialog now offers Minimize and Exit only.
- **Misleading SQLite/PWA installer copy in desktop** → corrected/kept honest; desktop app does not use SQLite.

### Fixed release metadata

- App version is **1.0.1**; `README.md` user guide is packaged beside the installed app; `deleteAppDataOnUninstall` is enabled; dev server binds to `127.0.0.1`.

---

## 20. Browser, PWA, Android and iOS differences

The same React source can be built as a web app/PWA and packaged with Capacitor for Android/iOS. The Windows desktop build is the primary verified target for 1.0.1.

| Capability | Windows desktop 1.0.1 | Web / PWA | Android / iOS (Capacitor source) |
| --- | --- | --- | --- |
| Encrypted vault (DPAPI/safeStorage) | Yes (Windows DPAPI) | No — browser `localStorage` (unencrypted) | No — WebView `localStorage` (unencrypted); relies on OS sandbox |
| App lock PIN / idle lock | Yes | No | No |
| Desktop/OS notifications | Real Windows notifications (supported OS) | Browser Notification API + service worker path where browser supports/permission granted | WebView notification support varies; not build-verified here |
| SMTP / email send | No | No | No |
| Spreadsheet import `.xlsx`/`.csv` with limits | Yes | Yes | Shared source only; not build-verified |
| JSON export | Native Save As dialog | Browser Blob download | WebView download (platform-dependent; not build-verified) |
| CSP network blocking | Strict packaged CSP (`connect-src 'none'`) | Vite injects strict CSP into `index.html`; host headers/behavior must be verified | WebView assets include CSP; no `INTERNET` permission in manifest |
| Auto-update | No | N/A | N/A |
| Verified build in this release | Yes (installer + portable on Windows x64) | Source build only | Source projects only; SDK/emulator build not verified here |

### Web/PWA deployment notes

- If you host the web build yourself, use HTTPS and appropriate security headers (CSP, HSTS, etc.). The Vite build injects the strict CSP into `index.html` at build time; verify it works behind your server configuration. `connect-src 'none'` blocks network fetches by design.
- Browser/PWA builds store contracts, thresholds and reminder preferences in `localStorage`; old SMTP password fields are removed when read. There is no encryption or app lock.
- Browser notifications require permission and typically HTTPS/localhost; service worker registration is used only in browser builds (desktop Electron skips it and uses the native bridge). Notification behavior depends on browser support; the sent-alert cache in browsers uses IndexedDB/service-worker paths, unlike the desktop memory-only cache.

### Android/iOS project notes

- The Android project asserts `android:allowBackup="false"` and no `INTERNET` permission. Building it requires the Android SDK and project configuration; iOS requires macOS/Xcode. No native binaries are included in the Windows distribution and native builds were not verified in this release.
- Mobile builds cannot read or write the Windows vault; they use `localStorage` inside the WebView. They have no app lock and no desktop notifications path; protect the physical device accordingly. The copies of `privacy.html` under the mobile asset folders are kept in sync with `public/privacy.html`.

---

## 21. Troubleshooting

### Windows SmartScreen says "Windows protected your PC"

The build is unsigned. Confirm you downloaded it from the official GitHub release and verify its SHA-256 checksum against the published `SHA256SUMS.txt`. In PowerShell, for example:

```powershell
Get-FileHash .\CEMS-Setup-1.0.1.exe -Algorithm SHA256
Get-FileHash .\CEMS-Portable-1.0.1.exe -Algorithm SHA256
```

Only then choose **More info > Run anyway**. If the hash does not match, do not run the file.

### The app says encrypted storage is unavailable / changes will not persist

Electron's `safeStorage` could not encrypt/decrypt for this Windows profile, so CEMS fails closed: it keeps changes in memory for that session and does not write plaintext. Check **Settings > Security & app lock** / **Local data & security** for status. Common causes include a restricted profile/DPAPI problem or running as a different user. Close CEMS, sign in to your normal Windows profile, and check permissions on `%APPDATA%\CEMS`. Existing encrypted data cannot be read until encryption is available; do not delete the vault unless you intend to reset.

### Vault file was corrupt or the app says lock configuration is damaged

- If `cems-vault.json` had invalid JSON/structure, CEMS renames it to `cems-vault.json.corrupt-<timestamp>` and starts with an empty vault and lock off. The quarantined file is kept as ciphertext for inspection, but CEMS does not re-import it and has no JSON import feature.
- If the app says `App lock configuration is damaged. Reset local CEMS data to continue: close CEMS and delete cems-vault.json from the CEMS app-data folder.`, the vault is readable but its lock entry cannot be parsed/decrypted; the app fails closed. Close CEMS and delete `cems-vault.json` (or the whole `%APPDATA%\CEMS` folder for a clean reset), then restart. Data in that vault is lost unless exported earlier.

### Vault or folder location

Open **Settings > Security & app lock** or the **Local data & security** panel. The default vault is `%APPDATA%\CEMS\cems-vault.json`; the app-data folder is `%APPDATA%\CEMS`. You can open `%APPDATA%` in File Explorer by typing it in the address bar.

### I forgot my PIN / the app did not lock yet

There is no recovery method. The PIN cannot be recovered or bypassed. Close CEMS, delete the whole `%APPDATA%\CEMS` folder (or at minimum `cems-vault.json`), and restart to reset local data and the PIN; uninstalling also removes `%APPDATA%\CEMS`. Anything not exported is lost (and you cannot export while locked). Expected behavior: enabling a PIN keeps the current session unlocked — it locks on next launch, after **Lock now**, or after the idle timeout. Changing the PIN reports that the new PIN is used next time CEMS locks. Deleting only the vault does not remove Chromium profile files. See [App lock (PIN)](#15-app-lock-pin).

### "Too many failed attempts" / cooldown

After 5 failed current-PIN attempts, wait 30 seconds before trying again. The same counter applies to unlock, **Change PIN** and **Disable app lock**, and resets on a successful current-PIN check or when the cooldown expires. The cooldown is in memory, so restarting CEMS resets it; avoid treating this as a strong offline protection. If you do not remember the PIN, reset local data as above.

### Notifications are not appearing

- On Windows: **Settings > System > Notifications**, ensure CEMS notifications are allowed and Focus Assist/Do Not Disturb is off. Windows desktop notifications depend on Electron/Windows support; if unsupported, use the Reminders queue and copy drafts.
- In CEMS: open **Reminders**, check the permission label (**Active**, **Blocked**, **Not allowed**, **Unsupported**), choose **Allow alerts** if shown, use **Send test alert**, and choose **Scan now**. In Settings > Expiry alerts and reminder thresholds the same permission appears as **Allowed**, **Blocked**, **Not supported** or **Not requested yet**, with **Send test notification**.
- Notifications only fire while CEMS is open (on launch, hourly, or on scan) or on the next launch. Because the desktop sent-alert cache is memory-only, restarting can re-notify for contracts still inside an active threshold. Use your own calendar/reminder process as a backup.

### Spreadsheet import fails

- Ensure the file is `.xlsx` or `.csv`; `.xls` is rejected — open it in Excel and save as `.xlsx` or `.csv`.
- Check the limits: 5 MB, 5,000 data rows, 50 columns, 1,000-character cells, 120-character headers. Oversized/unsupported files and cells are rejected with an error.
- Map the required fields: `Reference_No`, `Contract_Title`, `Contractor_Partner` and `Expiry_Date`. Department/start/manager email are optional and have defaults.
- Dates must be recognisable Excel date cells, serial values, ISO `YYYY-MM-DD`, or common slash dates; use `YYYY-MM-DD` in CSV to avoid ambiguity. Invalid dates are flagged.
- Only valid rows are imported; flagged rows are skipped with a reason. If no valid rows remain, the import button is disabled.
- If a `.xlsx` workbook has multiple worksheets, choose the right one in **Map columns**; only the selected worksheet is imported. CSVs are treated as sheet `CSV`.
- `.xlsx` parsing and sample generation run without web workers for CSP compatibility; near-limit files can briefly freeze the UI.

### The sample `.xlsx` download fails

Try the `.csv` template instead (**Excel Template** or the sample file actions), or use **Use sample sheet** in Excel Import (which loads built-in example data without downloading). The `.xlsx` is generated locally with `write-excel-file` via a browser download; strict corporate browser/Electron download policies or disk permissions can block it. On desktop, verify the target folder is writable.

### Exported JSON is unreadable or I cannot import it back

The export is plaintext UTF-8 JSON for archival/reporting. CEMS 1.0.1 has no import/restore of exported JSON; only **Restore sample data** exists. You can open the JSON in a text editor or process it with another tool; restoring records from it requires a developer/administrator to rebuild the register. Keep exports secure because they contain contract data. If export fails with a size error, the snapshot exceeds the 128 MB desktop limit.

### Uninstall left files / I want a clean reset

- Installed app: uninstall through Windows Settings > Apps > Installed apps > CEMS. A normal uninstall is configured to delete `%APPDATA%\CEMS`; updates skip that deletion. Confirm the folder is gone; if residual files remain, delete `%APPDATA%\CEMS` manually while CEMS is closed after exporting anything you need.
- Portable app: delete the `.exe` and remove `%APPDATA%\CEMS` manually (shared with an installed copy on the same Windows profile).
- Exports in Documents/Desktop are not deleted; remove them separately.
- To reset a forgotten PIN or damaged lock/vault, deleting the whole `%APPDATA%\CEMS` folder while CEMS is closed is the cleanest reset.

### Reports print layout

Reports use the browser/Electron print stylesheet. Choose **Print** in a report, then select your printer or **Microsoft Print to PDF**; adjust margins/scale if needed. There is no server-side PDF generator and no report `.pdf`/`.xlsx` file exported by CEMS.

### Performance with large data

The app is a local single-user tool. Imports are capped at 5,000 rows, and each vault value/desktop export is capped at 128 MB, but very large contract text/notes, many audit entries or huge browser profiles can slow rendering, encryption and saving. Keep imports within the stated limits and archive/delete obsolete records. Spreadsheet parsing blocks briefly on large files because workers are disabled for CSP.

### Open user guide does nothing

The guide is packaged as `README.md` beside the application in the installed/portable layout. If the file is missing (for example, you copied only the `.exe` out of its folder), the button reports that the guide could not be opened. Use the guide in this document/repository or reinstall from the official package.

---

## 22. License, credits and support

- **License:** MIT. The repository root contains `LICENSE`; installed builds package a copy at `resources\LICENSE` inside the application directory. There is no warranty; see `LICENSE`.
- **User guide packaging:** this document is packaged as `README.md` beside the CEMS executable (installer/portable layout) and shown by **Open user guide**.
- **Third-party notices:** the repository copy is `public/third-party-notices.txt`; packaged builds include it beside the executable as `THIRD-PARTY-NOTICES.txt` (alongside `README.md`). It lists bundled components and their licenses/credits.
- **Key bundled components:** React and React DOM (MIT), Vite (MIT), TypeScript (Apache-2.0; build-time), Tailwind CSS (MIT), Motion (MIT), Lucide icons (ISC), Geist / Geist Mono fonts via `@fontsource-variable` (SIL Open Font License 1.1), `read-excel-file` and `write-excel-file` (MIT, Copyright (c) 2018 gitlab.com/catamphetamine), `fflate` (MIT, Copyright (c) 2026 Arjun Barrett), Electron (MIT), electron-builder (MIT; build-time), Capacitor (MIT), and their transitive dependencies. `xlsx` (SheetJS) and its vulnerable transitive packages were removed in 1.0.1. See the packaged notices and package manifests for full license texts/credits.
- **Source and issues:** <https://github.com/saintshanks/CEMS> — report bugs and privacy questions via GitHub Issues. Do not include confidential contract data, real contract screenshots, PINs, secrets or exported register contents in public issues.
- **Privacy policy:** `public/privacy.html` (published with the repository and included in web/mobile public assets) describes local storage, vault encryption scope, app-lock limits, session-only global logs, metadata-only document records, uninstall deletion and removed SMTP handling.
- **Support scope:** this is a self-published open-source utility with no guaranteed support SLA, no certified compliance/security attestation, and no warranty. It is a monitoring aid, not a legal contract management system of record and not a substitute for your organization's renewal controls.

---

*End of CEMS 1.0.1 user guide.*
