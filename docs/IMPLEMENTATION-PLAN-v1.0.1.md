# CEMS v1.0.1 — Security Hardening & Packaged User Guide

**Status:** Approved implementation plan  
**Baseline:** `v1.0.0` at commit `b40edeb` (public repo `saintshanks/CEMS`, MIT)  
**Target:** `v1.0.1` Windows x64 NSIS installer + portable build, source on `main`, GitHub Release `v1.0.1`

---

## 1. Objective

Deliver a hardened, honest `v1.0.1` release that:

1. Fixes the high-priority security findings from the v1.0.0 review without requiring a code-signing certificate.
2. Removes plaintext storage of contract data and secrets on the Windows desktop build.
3. Makes all visible security/email/backup/storage claims truthful.
4. Ships a comprehensive end-user README that is present when the installer/extracted app is inspected and is reachable from inside the app.
5. Is verified by static checks, unit tests, Electron/CDP smoke tests, package inspection, dependency audit, and an independent security review.

**Explicitly out of scope / blocked:**

- **Code signing** — requires a trusted code-signing certificate. Build remains unsigned; README and release notes will state the SmartScreen warning accurately.
- **Real SMTP/email delivery** — not implemented. The simulated SMTP feature will be replaced by a truthful local Reminder Center (desktop notifications + copyable reminder drafts).
- **Real document file storage** — document attachments remain metadata-only and will be labelled as such.
- **Automatic updates** — not implemented in this release; noted as a residual limitation.
- **Android/iOS store builds** — manifest hardening only; store signing/SDK builds remain out of scope.

---

## 2. Findings addressed

| ID | Finding | Fix in v1.0.1 |
| --- | --- | --- |
| S1 | Contracts, thresholds, email config and `smtpPassword` stored in plaintext localStorage | Move desktop app data into an OS-encrypted vault (`safeStorage`/DPAPI); migrate and scrub legacy localStorage; remove SMTP secret entirely |
| S2 | Desktop notification helper writes contract summaries to IndexedDB before checking Electron `file://` runtime | Skip IndexedDB/service worker on desktop; purge legacy `cems_notifications_db` on startup; store alert sent-state securely |
| S3 | SMTP password collected/stored; simulated send UI claims "Delivered by SMTP" / fake failures | Remove SMTP fields, password, fake test/failure/retry flows; replace with local Reminder Center and honest labels |
| S4 | Clipped `shell.openExternal(url)` allowed arbitrary schemes; no `will-navigate` guard | Remove renderer-driven external opening; restrict navigation/redirects to the local app URL; deny all new windows; harden webPreferences |
| S5 | No Content-Security-Policy | Inject strict CSP into production HTML via Vite build plugin; verify no violations |
| S6 | `xlsx@0.18.5` has high prototype-pollution/ReDoS advisories | Replace with maintained MIT libraries (`read-excel-file` + `write-excel-file`); drop legacy `.xls` with clear guidance |
| S7 | No spreadsheet import limits | Add file-size, row-count, column-count and cell-length caps; show clear errors |
| S8 | No app lock | Add optional PIN app lock enforced in main process (PBKDF2-SHA-256 salted hash, rate limiting, vault IPC gated), idle auto-lock, and lock screen |
| S9 | Uninstaller keeps data while privacy page says removed | Set `deleteAppDataOnUninstall: true`; update privacy policy and settings copy; remove fake in-app uninstall simulation |
| S10 | Android `allowBackup=true`, `INTERNET` permission | Set `allowBackup=false`; remove `INTERNET` permission (no Android build validation available this pass) |
| S11 | Misleading mock claims: SQLite/DPAPI AppData explorer, fake backups, fake SMTP, simulated document upload | Replace AppData explorer with real local data/security info; make JSON export real; label document register as metadata-only; remove fake uninstall/backup history |
| S12 | Dev server binds `0.0.0.0`; build tool advisories | Bind dev server to `127.0.0.1`; update dependencies where safe; document remaining build-tool advisories |
| S13 | User guide not included in packaged app | Add `docs/USER-GUIDE.md`; package as `README.md` in install/extraction root; add in-app open/reveal action; upload as release asset |

---

## 3. Architecture decisions

### 3.1 Encrypted desktop vault

- New `electron/vault.cjs`:
  - Stores encrypted values in `app.getPath('userData')/cems-vault.json`.
  - Encrypts each value with Electron `safeStorage.encryptString` (Windows DPAPI on Windows) and stores base64 ciphertext.
  - Validates keys against a strict allowlist pattern, rejects prototype-pollution keys, caps key/value sizes (`128 MB` max value; desktop JSON export also capped at 128 MB), writes atomically (temp file + rename), and preserves a `.corrupt-<timestamp>` copy if the vault JSON cannot be parsed.
  - Exposes internal main-process methods for app data + lock config.
- New IPC surface in `electron/main.cjs` / `electron/preload.cjs`:
  - `window.cems.vault.get(key)`, `.set(key, value)`, `.remove(key)`, `.clear()` (async, validated sender + key + size).
  - `window.cems.getStorageInfo()` → `{ userDataPath, vaultPath, encryptionAvailable, encryptionBackend, appVersion }`.
  - `window.cems.openUserGuide()` → opens packaged `README.md` (fallback: reveal in folder), returns `{ ok, path, error? }`.
  - `window.cems.exportData(fileName, jsonText)` → native save dialog + write; browser fallback uses download anchor.
  - `window.cems.copyText(text)` → Electron clipboard; browser fallback uses `navigator.clipboard`.
  - `window.cems.getLockStatus()`, `configurePin(pin)`, `verifyPin(pin)`, `changePin(currentPin, newPin)`, `disablePin(currentPin)`, `setAutoLock(minutes)`, `lock()` (implementation exposes enabled state through `getLockStatus()` rather than a separate `hasPin()` method).
  - `window.cems.version` read from `app.getVersion()` via preload IPC (no hardcoded version).
- **Threat model stated honestly:** DPAPI ties encryption to the Windows user account; it protects the vault file at rest against offline copy/other-user access, not against malware/admin running as the same user. App lock is an additional UI gate; it does not replace Windows account security, BitLocker, or EDR. Full-disk encryption is still recommended.

### 3.2 App lock (optional, off by default)

- Stored as an encrypted vault record `cems_app_lock_v1`:
  `{ version: 1, enabled: true, salt: base64, hash: base64, iterations: 210000, autoLockMinutes: 5 }`
- PIN validation: 4–12 digits. Hash = PBKDF2-HMAC-SHA256; compare with `crypto.timingSafeEqual`.
- Main process tracks `sessionUnlocked`; when a PIN is enabled, vault data IPC is rejected while locked, even if renderer calls it directly.
- Cold start: renderer asks `getLockStatus()` first. If locked, shows `AppLockScreen` before loading contracts. Unlock via `verifyPin` then loads data.
- Manual lock / idle timeout: main sets locked, renderer clears state and reloads to the lock screen.
- Failed attempts: 5 attempts then 30-second cooldown (in-memory); failed verify delayed slightly.
- No recovery backdoor. Forgot PIN = local data cannot be decrypted through the app; user can reset local data by uninstalling/deleting `%APPDATA%\CEMS` (documented in user guide). No destructive in-app reset button on lock screen in this pass.
- Auto-lock choices: 1, 5, 15, 30 minutes, or Never (still locks on launch/manual lock). Default 5 minutes.
- Existing users: lock is disabled until enabled in Settings → Security. No forced lockout on upgrade.

### 3.3 Storage client & migration

- New `src/utils/secureStorage.ts`:
  - Desktop: delegates to `window.cems.vault`.
  - Web/mobile fallback: `localStorage` (documented as not OS-encrypted).
  - `loadAppData()` loads contracts/thresholds/email-config from vault; if absent, migrates legacy localStorage keys, sanitizes email config (drops SMTP fields/password), writes to vault, then removes legacy localStorage keys.
  - `emailConfig` trimmed to `{ senderEmail, recipientEmail, appName }` — no SMTP host/port/encryption/password.
  - After migration, `cems_notifications_db` IndexedDB is deleted on desktop.
- `App.tsx` becomes async-bootstrap aware:
  - `isBootstrapping` state + branded loading screen.
  - Persist effects only run after bootstrap and while unlocked.
  - Notification sent-cache is memory-only on desktop (not persisted); `notificationService.ts` exits early for desktop before IndexedDB/service-worker sync.
- `src/main.tsx`/App unaffected for browser PWA except storage fallback.

### 3.4 Navigation, external URLs, CSP, Electron hardening

- `electron/main.cjs`:
  - Remove `shell.openExternal` from window-open handler; `setWindowOpenHandler` always returns `{ action: 'deny' }`.
  - `will-navigate` and `will-redirect`: allow only the app's own `file://.../dist/index.html` (packaged) or exact dev-server origin; prevent everything else.
  - Reject `will-attach-webview`.
  - Explicit webPreferences: `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `nodeIntegrationInWorker: false`, `nodeIntegrationInSubFrames: false`, `webviewTag: false`, `webSecurity: true`, `allowRunningInsecureContent: false`, `devTools: !app.isPackaged || CEMS_E2E === '1'`.
  - Permission handlers allow notifications only for the main window.
  - IPC handlers validate sender (`event.sender === mainWindow.webContents`, frame URL is app URL).
- `vite.config.ts`:
  - Production-only plugin injects CSP meta:
    `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'self'; base-uri 'none'; form-action 'none'` (note: `frame-ancestors` is intentionally omitted because Chromium ignores it when delivered via a `<meta>` tag; the desktop window is a top-level local `file://` document with webviews disabled and `frame-src 'none'`.)
  - Verify CSP does not break file:// module loads; adjust only if test proves a needed local directive (no remote relaxations).
- `package.json`: dev script host `127.0.0.1`.

### 3.5 Spreadsheet import/export replacement

- Install `read-excel-file` and `write-excel-file`; uninstall `xlsx`.
- `ImportExcelView.tsx`:
  - Accept `.xlsx` and `.csv`; reject `.xls` with conversion guidance.
  - Store workbook buffer + sheet names; switch sheets via `readXlsxFile(buffer, { sheet })`.
  - Limits (constants in `src/utils/importLimits.ts`):
    - `MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024` (5 MB)
    - `MAX_IMPORT_ROWS = 5000`
    - `MAX_IMPORT_COLUMNS = 50`
    - `MAX_CELL_LENGTH = 1000`
    - `MAX_HEADER_LENGTH = 120`
  - Enforce before/during parse and show specific error messages; CSV parser aborts cleanly if limits exceeded.
  - Preview still handles dates via `normalizeSpreadsheetDate`.
- `excelTemplateHelper.ts`: use `write-excel-file` for `.xlsx` sample download; keep CSV generator. Update template text (`.xlsx`/`.csv`).
- Verify `npm audit --omit=dev` is clean after swap; check full audit and attempt safe updates.

### 3.6 Honest product surfaces

- **Reminders page (`NotificationsView.tsx`)**: replace SMTP settings/test/outbox simulation with real Reminder Center:
  - Desktop notification permission/status/test/scan actions (existing real behavior).
  - Reminder queue computed from contracts + thresholds: expired, due today, upcoming within configured thresholds, with recipient (`managerEmail || recipientEmail`).
  - “Copy reminder” prepares a plain-text message and copies via clipboard; optional “Open contract” / navigate.
  - Clear empty state and copy explaining CEMS does not send email itself.
- **SettingsView.tsx**:
  - Remove Email/SMTP card; replace with Reminder preferences (app name, sender display email, default recipient) — stored in vault, no password.
  - Add Security card: app lock status, enable PIN / change PIN / disable PIN, Lock now, auto-lock timeout, encryption-at-rest status via `getStorageInfo()`.
  - Add User guide card/button: “Open user guide (`README.md`)” + reveal path; shows app version.
  - Keep notification permissions, thresholds, interface preferences (note: density/animations remain session-only unless persisted — user guide will be precise).
  - Backups: make “Export data (JSON)” real via `window.cems.exportData` (browser download fallback), including contracts, thresholds, reminder preferences, exportedAt, appVersion. Remove fake backup history and fake restore-simulation. Keep “Restore sample data” with confirmation (real, resets contracts/queue).
  - Remove fake uninstall section; replace with static uninstall note (Windows Settings → Apps; uninstaller deletes local app data).
- **DesktopFileExplorer.tsx**: rewrite as truthful “Local data & security” panel using `getStorageInfo()` + counts/status: vault file path, encryption backend, app lock state, app version, legacy migration/purge note, user guide button. No fake SQLite/backup/Serilog/DPAPI ciphertext.
- **ExpiryCenterView.tsx**: replace simulated email alert with “Copy reminder” using real clipboard; no fake outbox success alert; no fabricated vendor email address.
- **ContractDetailsView.tsx**: rename simulated upload to “Add document record (metadata only)”; remove nonfunctional Download link, add explanatory note.
- **DesktopTitleBar.tsx**: remove fake “Back up, then exit” action; exit dialog offers Minimize and Exit. Backup/export lives in Settings.
- **DesktopInstaller/DesktopSplash**: check copy for SQLite/local DB claims; adjust if misleading (minimal edits).
- **public/privacy.html**: update storage/security/retention copy: desktop vault encrypted with OS `safeStorage` (Windows DPAPI), optional app lock, no SMTP credentials collected, uninstall removes local app data, web/mobile browser storage differs, no analytics.
- **Android manifest**: `allowBackup="false"`, remove `INTERNET`.
- **package.json**: version `1.0.1`; `deleteAppDataOnUninstall: true`; add `extraFiles: [{ from: "docs/USER-GUIDE.md", to: "README.md" }]`; keep `LICENSE` extra resource; update `build` metadata if needed. Update lockfile/version references and root license field.

### 3.7 Packaged user README

- New `docs/USER-GUIDE.md`: comprehensive, plain-language guide covering:
  - Install/uninstall/portable, SmartScreen unsigned warning, system requirements.
  - First launch, desktop notifications, navigation and keyboard shortcuts.
  - Every real feature: Dashboard, Excel Import (limits, `.xlsx`/`.csv`, template, mapping, validation, duplicate caveat), Contracts register/add/edit/status/delete, Contract Details (notes, milestones, status changes, document metadata-only), Expiry Center, Calendar, Reminders/Reminder Center, Reports/print, Excel Template downloads, Settings (reminder preferences, thresholds, interface, export JSON, restore sample, user guide), Local data & security panel, App lock/PIN, vault encryption, uninstall/data deletion.
  - What CEMS does **not** do in this release: send email/SMTP, store document files/downloads, auto-update, multi-user sync, store data in SQLite, signed binaries, Android/iOS store builds.
  - Backup/export guidance; forgotten PIN consequences; emergency data reset path.
  - Troubleshooting: SmartScreen, notifications not showing, import errors, vault/DPAPI availability, locked out, where data lives (`%APPDATA%\CEMS`).
  - Privacy summary.
- Package via `extraFiles` → `$INSTDIR/README.md` (and extraction root for portable/unpacked). Also upload `README.md` (or `CEMS-User-Guide.md`) as release asset. Verify presence in `release/win-unpacked/README.md`, installer payload, and portable extraction where practical.
- Root `README.md`: update version, download artifacts, tech stack (replace SheetJS), security/privacy/limitations, link to `docs/USER-GUIDE.md`, release notes mention v1.0.1. Update `store/README.md` artifact names if present.

---

## 4. Workstreams and agent ownership

| Phase | Owner | Deliverables |
| --- | --- | --- |
| P0 Plan | system-orchestrator, security-auditor, backend-engineer, frontend-architect, test-engineer + UI/quality skills | This plan; architecture and acceptance criteria |
| P1 Backend/Electron | **backend-engineer agent** (edits `electron/*`, `src/types/electron.d.ts`, `vite.config.ts`, dev host) | Vault, lock enforcement, IPC, navigation/CSP, export/open guide, version, permission hardening |
| P2 Frontend/data/UI | **frontend-architect agent** + JARVIS integration | secureStorage utility, App bootstrap/lock/idle-lock, AppLockScreen, Settings security/reminders/backup, Reminder Center, Local data panel, honest labels, expiring-center/contracts adjustments |
| P3 Import swap | **frontend-architect/backend-engineer agent** (or JARVIS) | read/write-excel-file migration, limits utility, UI copy |
| P4 Docs | JARVIS (with office-specialist/README review if needed) | `docs/USER-GUIDE.md`, root README, privacy policy, release notes/install notes |
| P5 Build & tests | **test-engineer agent** + JARVIS | unit tests, Electron CDP E2E, package checks, audit/lint/build |
| P6 Security review & fixes | **security-auditor agent** → remediation by backend/frontend agents/JARVIS | Review report; fix all P0/P1 findings; re-run tests |
| P7 Release | JARVIS + system-orchestrator review | v1.0.1 tag, installer/portable build, checksums, GitHub Release assets, release verification |

All agents instructed to preserve existing design language, avoid unrelated rewrites, and never commit signing keys/release binaries.

---

## 5. Verification gates

### Static / unit
- `npm run lint` (TypeScript) passes.
- `npm run build` passes.
- Unit tests (`npm run test:unit`; `node --import tsx --test tests/unit/*.test.{mjs,cjs}`):
  - import limit validators (file size, rows, columns, cell length, `.xls` rejection)
  - vault encryption/quarantine/lock helpers and spreadsheet/template round-trip
  - CSV export formula-injection neutralization and Electron user-agent detection
  - CSP meta presence check (build output)
- `npm audit --omit=dev` → 0 known production vulnerabilities. Full audit reviewed; build-tool findings documented.

### Electron integration (CDP / temp profile, `CEMS_E2E=1`, `CEMS_USER_DATA_DIR` temp)
- App starts packaged/built; no CSP console violations; no remote requests.
- Vault file created encrypted: contract/reference strings do not appear in plaintext in vault file or localStorage.
- Legacy migration: seed old localStorage (contracts, thresholds, email config with smtpPassword) in temp profile → restart → data loaded into vault, legacy keys removed, no password/SMTP fields remain.
- Legacy IndexedDB `cems_notifications_db` deleted on startup.
- App lock: enable PIN, lock, vault IPC rejected while locked, wrong PIN fails, cooldown after repeated wrong PIN, correct PIN unlocks and data loads; lock persists across restart; disable requires correct PIN.
- Settings export calls export dialog/writes real JSON (test IPC handler or headless stub) and contains expected data, no secrets.
- Navigation/window-open abuse blocked (`https`, `file:`, custom scheme); CSP blocks injected remote script.
- Import limits reject oversize/too-many-rows/too-many-columns files and `.xls`; valid sample `.xlsx`/`.csv` still imports.
- Open user guide returns existing packaged README path.
- UI smoke: Dashboard, Import, Contracts, Expiry Center, Calendar, Reminders, Reports, Excel Template, Settings, contract details, local data panel render without runtime errors.
- Reminder copy action works via clipboard bridge.

### Package / release
- `release/win-unpacked/README.md` exists and matches `docs/USER-GUIDE.md`.
- NSIS installer and portable artifacts produced (`CEMS-Setup-1.0.1.exe`, `CEMS-Portable-1.0.1.exe`).
- Installed/extracted app shows version `1.0.1`; `LICENSE` present; package metadata MIT.
- Installer config has `deleteAppDataOnUninstall: true`; package smoke test doesn't touch real `%APPDATA%\CEMS` profile.
- SHA-256 checksums generated and verified (`SHA256SUMS.txt` and the versioned `SHA256SUMS-1.0.1.txt`).
- GitHub Release `v1.0.1` is public/latest with all assets HTTP 200; both `SHA256SUMS.txt` and `SHA256SUMS-1.0.1.txt` match local hashes.
- Final security review report; no unresolved P0/P1 findings except documented code-signing dependency.

---

## 6. Risks / tradeoffs

- **No code-signing certificate:** unsigned build remains; cannot claim "fully secure" or warning-free. Must be prominent in README/release notes/final answer.
- **DPAPI + optional app lock:** protects data at rest and casual access; same-user malware can access via DPAPI/API. State honestly.
- **PIN forgotten:** no recovery; data is intentionally not backdoored. User guide gives reset path via uninstall/data deletion.
- **`.xls` dropped:** legacy Excel format loses support; UI tells user to save as `.xlsx` or `.csv`. Avoids vulnerable parser; acceptable security tradeoff.
- **Zip/XLSX expansion limits:** file size + post-parse row/column caps; compressed workbook expansion not bounded at ZIP layer in this pass. Document as residual if not fully solvable.
- **No automated test framework existed:** introduce Node built-in test runner/scripts; E2E via Electron remote debugging and temp userData. Windows paths with `&` require `spawn` arg arrays.
- **Browser/mobile builds:** no Electron vault/lock; localStorage fallback remains. More honest privacy/README wording; Android manifest changed without SDK build verification.
- **Mock surface cleanup:** removing fake SMTP/backups/uninstall/AppData may change screenshots/features; user guide will describe real v1.0.1 behavior. Screenshots may be refreshed only if needed.

---

## 7. Rollback / compatibility

- Git tag `v1.0.0` and release remain intact. If v1.0.1 has a release-blocking regression, fix forward or publish a superseding release; do not rewrite tags.
- Legacy localStorage migration is one-way but non-destructive until verified; migration writes to vault first, then removes legacy key. If vault unavailable, app surfaces an explicit error rather than silently falling back on desktop.
- Vault file format includes `version: 1`; future versions can extend.
- Before replacing `release/win-unpacked` v1.0.0, preserve/copy it to a temp fixture if needed for migration tests; final build writes new artifacts in `release/`.

---

## 8. Release checklist

1. All implementation phases complete; working tree reviewed (`git diff`).
2. Tests + lint + build green; audit clean for production.
3. Security auditor re-review; P0/P1 resolved.
4. Docs/README/privacy/version links updated to v1.0.1.
5. Build final installer + portable; verify README/LICENSE/version in package.
6. Copy artifacts to Desktop release folder; compute SHA-256; update `SHA256SUMS`.
7. Commit source and docs; push `main`.
8. Create annotated tag `v1.0.1`; push tag.
9. Create GitHub Release `v1.0.1` (public, not draft/prerelease) with installer, portable, checksums, INSTALL, LICENSE, README; verify all asset URLs 200.
10. Final report to Mr. Saad: what fixed, what verified, what remains (unsigned build, no email sending, no auto-update, etc.).

---

## 9. Final verification results (2026-12-30)

**Build:** CEMS `1.0.1`, Electron `45.7.0`, Windows x64, unsigned.

### Automated checks

- `node ./node_modules/typescript/bin/tsc --noEmit`: pass.
- `node ./node_modules/vite/bin/vite.js build`: pass; production assets `index-Cj8NYP2G.js`, `index-CNyk5pAC.css`, `web-DjHfnu7_.js`; strict CSP present.
- `npm run test:unit`: **17/17 pass** — vault encryption/quarantine/lock helpers, import limits, spreadsheet/template round-trip, CSV formula-injection neutralization, Electron user-agent detection.
- `npm audit --omit=dev`: **0 vulnerabilities**.
- `npm run test:e2e`: pass — **4 scenarios / 26 steps** (fresh profile/vault/security/UI/export/import/reminders/app lock; tampered-lock fail-closed; corrupt-vault quarantine; legacy localStorage migration/scrubbing), isolated temporary profiles, zero unexpected renderer exceptions/console errors.
- `node tests/e2e/packaged-smoke.mjs both`: pass for `win-unpacked` and portable — version `1.0.1`, `isPackaged: true`, Windows DPAPI backend, isolated temporary vault paths, strict CSP, bundled guide hash match, zero renderer exceptions/console errors, clean exit.

### Packaged artifact verification

- `release/win-unpacked/resources/app.asar`: 34 entries, only `dist/`, `electron/` and pruned `package.json`; no `src`/`tests`; all three Electron files and all 26 `dist` files match the verified workspace build. Packaged `package.json` preserves name/version `1.0.1`/main/license/repository; scripts are pruned by electron-builder (expected).
- `release/win-unpacked/README.md`: 79,204 bytes, matches `docs/USER-GUIDE.md`.
- `release/win-unpacked/THIRD-PARTY-NOTICES.txt`: 17,124 bytes, matches `public/third-party-notices.txt`.
- `release/win-unpacked/resources/LICENSE`: 1,061 bytes, matches `LICENSE`.
- NSIS installer payload includes `README.md` (79,204 bytes), `THIRD-PARTY-NOTICES.txt` (17,124 bytes), `resources\app.asar` (2,467,768 bytes), `resources\icon.png` and `resources\LICENSE`.
- `release/win-unpacked/CEMS.exe`: ProductVersion `1.0.1.0`, FileVersion `1.0.1`; both EXEs `NotSigned`.

### Final release artifacts

- `CEMS-Setup-1.0.1.exe`: 123,387,707 bytes; SHA-256 `E07A5C46B196AC1F86E8C6B785FB10AC094EC1FD91A88C524F2821760F5D2E34`.
- `CEMS-Portable-1.0.1.exe`: 112,304,107 bytes; SHA-256 `0491AFCC7BBE7BEDE2CF5BCF1267ED9CD0D9453AF0F7D3C56A9AD6D5BEE1A0D2`.
- `release/SHA256SUMS.txt` and `release/SHA256SUMS-1.0.1.txt` regenerated from the final EXEs; copies in `C:\Users\DELL\Desktop\CEMS\` verified with matching hashes. The archived `v1.0.0` folder remains in `C:\Users\DELL\Desktop\CEMS\v1.0.0\`.

### Security review follow-up and residual limitations

- Read-only security review found no unresolved P0/P1 issues beyond the documented unsigned-build limitation.
- Fixed after review: CSV formula-injection neutralization (`escapeCsvCell` / `buildContractsCsv` plus unit tests), missing-preload fail-closed behavior (blocking renderer security notice, storage guard and main-process bridge verification), Windows reserved device-name check using the first dot-delimited segment, and corrected stale plan lines.
- Residual/documented limitations: unsigned builds trigger SmartScreen warnings (no code-signing certificate); XLSX compressed expansion is not separately bounded at the ZIP layer before parsing (file-size/row/column/cell limits apply after parsing); the legacy plaintext write-failure path was not simulated in a real Electron E2E run (logic is implemented and guide-documented); Android/iOS source projects were not build-verified; browser/mobile builds use unencrypted browser storage and no app lock; packaged E2E hooks remain behind `CEMS_E2E=1`; app lock is a casual-access gate and DPAPI does not protect against same-user malware; non-content IPC endpoints are not all lock-gated; the user-guide opener can open a writable adjacent `README.md`; test-only environment disclosure is documented. Real `%APPDATA%\CEMS` profile data was untouched by tests.
