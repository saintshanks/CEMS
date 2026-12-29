# CEMS — release and store guide

CEMS 1.0.1 is packaged as a Windows 10/11 x64 desktop application, an Android project and an iOS
project. The Windows build is the verified release target. Android and iOS store uploads require
external developer accounts, signing credentials and platform toolchains that are not present on
this machine; the mobile projects are **not build-verified in this release**.

## Built artifacts (v1.0.1)

| Artifact | Path | Status |
| --- | --- | --- |
| Windows installer (recommended) | `%USERPROFILE%\Desktop\CEMS\CEMS-Setup-1.0.1.exe` | Unsigned release output — verify file and hash |
| Windows portable app | `release/CEMS-Portable-1.0.1.exe` | Unsigned release output — verify file and hash |
| Combined checksums | `release/SHA256SUMS.txt` and `%USERPROFILE%\Desktop\CEMS\SHA256SUMS.txt` | Generated during packaging |
| Unpacked Windows app | `release/win-unpacked/CEMS.exe` | Unsigned; includes `README.md`, `THIRD-PARTY-NOTICES.txt`, `resources\LICENSE` |
| Android project | `android/` | Source project; privacy asset synced; not built/verified |
| iOS project | `ios/` | Source project; privacy asset synced; requires `cap sync ios` on macOS; not built/verified |
| Play Store icon 512×512 | `store/play-icon-512.png` | Ready |
| App Store icon 1024×1024 | `store/app-store-icon-1024.png` | Ready |
| Play feature graphic 1024×500 | `store/feature-graphic-1024x500.png` | Ready |
| Privacy policy page | `public/privacy.html` (copies in mobile asset folders) | Ready; must be hosted at a public HTTPS URL |

The installer creates a **CEMS** desktop shortcut and Start Menu entry with the branded icon. The
portable executable runs without installing but does not create a shortcut automatically. The
packaged layout includes `README.md` (the end-user guide), `THIRD-PARTY-NOTICES.txt` and
`resources\LICENSE`.

## Windows

The build is intentionally unsigned because no trusted code-signing certificate is configured.
Windows SmartScreen may show an “Unknown publisher” warning. Verify `SHA256SUMS.txt` before
publishing or running the release. To sign a later release, obtain an OV/EV code-signing
certificate and rebuild with electron-builder:

```powershell
$env:CSC_LINK = "C:\path\to\certificate.pfx"
$env:CSC_KEY_PASSWORD = "certificate-password"
npm run build
npx electron-builder --win nsis portable
```

To rebuild without signing:

```powershell
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
npm run build
npx electron-builder --win nsis portable
```

If the project is stored in a path containing `&` (as on this machine), `npm run build` can fail in
cmd. Use the Node entry points directly:

```powershell
node .\node_modules\vite\bin\vite.js build
node .\node_modules\electron-builder\cli.js --win nsis portable
```

Desktop behavior in 1.0.1:

- Frameless CEMS window with working minimize, maximize and close controls.
- Contract data, thresholds, reminder preferences and the optional lock configuration are stored in
  the encrypted vault `%APPDATA%\CEMS\cems-vault.json` using Electron `safeStorage`/Windows DPAPI.
  If encryption is unavailable, CEMS fails closed and runs in memory for the session only.
- App lock is optional and off by default (4–12 digit PIN, PBKDF2-SHA256 hash in the vault, default
  5-minute idle auto-lock, no recovery backdoor). It is a casual-access UI gate, not disk encryption
  or tamper protection; see the user guide.
- On first run the app may show the notification-access prompt. **Allow notifications** persists the
  onboarding flag and shows the launch summary immediately; **Not now** does not persist the flag.
  Desktop notifications use Electron's native notification bridge and a memory-only sent-alert cache;
  there is no service worker/IndexedDB notification path on desktop. Restarting can re-notify
  contracts still inside an active threshold.
- No SMTP connection or email sending exists. Reminders and Settings prepare copyable plain-text
  drafts; CEMS sends nothing.
- Document records are metadata only (no file picker or file storage). JSON exports/CSV exports are
  plaintext; desktop export and vault values are capped at 128 MB; there is no JSON import.
- Strict production CSP (`connect-src 'none'`), sandboxed renderer, context isolation, disabled Node
  integration/webviews, blocked external navigation/new windows, and no renderer-controlled external
  URL opener. The packaged app makes no network requests and has no telemetry.
- Per-contract `auditLogs` persist with contracts; global audit/system logs are session-only.
- Normal uninstall deletes `%APPDATA%\CEMS` including the vault and Chromium profile files;
  updates skip app-data deletion (`deleteAppDataOnUninstall: true` with electron-builder's update
  guard). Portable builds have no uninstaller. Exported files elsewhere are not deleted.
- Legacy v1.0.0 `localStorage` values migrate to the vault write-first and are removed from active
  storage only after a successful vault write; Chromium-managed files may retain deleted browser
  data until compaction (not a forensic erase).

## Android / Google Play

Prerequisites not currently installed on this machine:

- JDK 21 (Java 8 is installed and is too old for the generated Android project).
- Android SDK / Android Studio with a current API platform and build tools.
- A Google Play Console account (one-time US$25 registration fee).

Current source notes:

- The manifest disables backup (`android:allowBackup="false"`), declares no `INTERNET` permission,
  and currently declares no runtime notification permission. Mobile notification behavior depends
  on WebView/platform support and was not build-verified.
- Storage is unencrypted WebView `localStorage`; there is no vault or app lock on mobile.
- Versioning must be updated in `android/app/build.gradle` (`versionCode`/`versionName`) before a
  store build.

Once the toolchain is installed:

```powershell
npm install
npm run build
npx cap sync android
npx cap open android
```

In Android Studio, create a signed bundle: **Build → Generate Signed Bundle / APK → Android App
Bundle**. Use a new upload keystore, store it securely outside this repository, and keep the
passwords in a password manager. The bundle is written under
`android/app/build/outputs/bundle/release/`.

Command-line release signing requires a `keystore.properties` file and a signing block in
`android/app/build.gradle`; the template in `store/android-signing-template.gradle` shows the block.
Do not commit the keystore or its passwords.

Google Play checklist:

1. Create the app, choose **App**, free, default language English (US).
2. Use the listing copy in `store/play-store-listing.md`; re-check every claim against the build you
   actually upload.
3. Upload the signed `.aab`, opt in to Play App Signing and save the upload key backup.
4. Host `public/privacy.html` at a public HTTPS URL and paste that URL in the listing.
5. Complete Data safety: no developer collection or sharing, no server transmission; local
   unencrypted WebView data (contracts, vendors, reminders, metadata-only document records);
   permissions as declared in the final manifest (no INTERNET, no contacts/camera/location).
   Re-audit after building because the manifest/plugins are not build-verified.
6. Complete content rating (business utility, no sensitive content), ads declaration (no ads),
   target audience (18+ business users) and app access (no login required).
7. Recapture and upload at least two phone screenshots plus the 512×512 icon and feature graphic.
   Existing `store/screenshots/` captures predate the 1.0.1 hardening/UI changes; review and
   recapture them before submission.
8. Submit for review.

Important: the application ID is currently `com.cems.app`. Google Play and App Store require a
globally unique identifier. If that ID is unavailable or you do not own the `cems.app` domain,
change it in `capacitor.config.ts`, `android/app/build.gradle` and the iOS project before the first
upload. An application ID cannot be changed after the first store submission.

## iOS / App Store

A Mac with Xcode 16 or later, an Apple Developer Program membership (US$99/year), and App Store
Connect access are required. iOS builds cannot be produced on Windows, and the generated project
could not finish plugin symlink creation on this Windows filesystem.

On macOS:

```bash
npm install
npm run build
npx cap sync ios
npx cap open ios
```

The final web bundle copies under `ios/App/App/public` include the updated privacy policy, but
`npx cap sync ios` is still required on macOS to regenerate native plugin wiring before archiving.
Mobile projects were not compiled or verified for 1.0.1.

Then select the App target, set your signing team and a unique bundle identifier, increment the
version/build number, and use **Product → Archive → Distribute App → App Store Connect**. Complete
App Store Connect metadata, screenshots, privacy answers and export compliance.

App Store checklist:

- App name: CEMS.
- Subtitle: Contract expiry and renewals.
- Primary category: Business.
- Support URL: <https://github.com/saintshanks/CEMS/issues>.
- Marketing URL: <https://github.com/saintshanks/CEMS>.
- Privacy policy URL: host `public/privacy.html` at a public HTTPS URL (repository source:
  `https://github.com/saintshanks/CEMS/blob/main/public/privacy.html`).
- App Privacy: Data Not Collected (data stays on device; no analytics or tracking SDKs; mobile
  storage is unencrypted WebView localStorage).
- Screenshots for the required iPhone and iPad sizes. Existing `store/screenshots/` captures predate
  the 1.0.1 changes; recapture and confirm current App Store Connect requirements before upload.
- Review notes: no login. Import the bundled sample register or use the app to review expiring
  contracts, reminder drafts and print-only reports. Do not rely on mobile notification prompts
  being present; notification behavior is not build-verified in 1.0.1.
- Use the 1024×1024 icon in `store/app-store-icon-1024.png`.
- Local notifications do not require an APNs entitlement; there is no push notification service.
  Whether WebView notification permission/UI appears depends on the platform build and is not
  verified in this release.

## Store listing assets

- Listing copy: `store/play-store-listing.md` and `store/app-store-listing.md`.
- Privacy policy: `public/privacy.html` (also deployed at `/privacy.html` when the web build is
  hosted). Copies in `android/app/src/main/assets/public/privacy.html` and
  `ios/App/App/public/privacy.html` must stay identical.
- Screenshot source images: `store/screenshots/` (see inventory below; recapture for 1.0.1).
- Icon and feature graphic: `store/`.
- Source icon artwork: `build/icon.svg`; regenerate with `node scripts/generate-icons.cjs`.
- Release checksums: `release/SHA256SUMS.txt`, copied to `%USERPROFILE%\Desktop\CEMS\SHA256SUMS.txt`
  alongside the installer.

## Screenshot inventory (existing captures — recapture for 1.0.1)

Existing captures in `store/screenshots/` (v1.0.0-era; review against 1.0.1 UI before upload):

| Screen | Phone (1290×2796) | Tablet / iPad (2064×2752) |
| --- | --- | --- |
| Dashboard | `phone-01-dashboard.png` | `tablet-01-dashboard.png` |
| Contracts | `phone-02-contracts.png` | `tablet-02-contracts.png` |
| Expiry Center | `phone-03-expiry-center.png` | `tablet-03-expiry-center.png` |
| Calendar | `phone-04-calendar.png` | — |
| Reports | `phone-05-reports.png` | — |
| Excel Import | `phone-06-excel-import.png` | — |

All existing captures are portrait. Phone images are 430×932 CSS px at 3× DPR; tablet images are
1032×1376 CSS px at 2× DPR (13-inch iPad canvas). Re-capture after the 1.0.1 visible UI changes
(reminders, settings, app-lock/privacy screens, reports rename) and confirm the exact screenshot
slots required by App Store Connect and Google Play before uploading.

Before publishing:

- Host `public/privacy.html` at a monitored public HTTPS URL and paste it into both listings.
- Replace any remaining placeholder addresses/URLs in listing drafts with the GitHub Issues/repo
  URLs or your monitored contacts.
- Decide on the final application ID / bundle ID.
- Sign the Windows build if you want to avoid SmartScreen warnings.
- Review the privacy and data-safety answers with your legal/privacy owner, especially because
  mobile builds are unverified and use unencrypted WebView storage.
