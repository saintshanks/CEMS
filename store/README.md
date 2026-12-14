# CEMS — release and store guide

CEMS 1.0.0 is packaged as a Windows desktop application, an Android project and an iOS project. The
Windows installers are built. Android and iOS store uploads require external developer accounts,
signing credentials and platform toolchains that are not present on this machine.

## Built artifacts

| Artifact | Path | Status |
| --- | --- | --- |
| Windows installer (recommended) | `%USERPROFILE%\Desktop\CEMS\CEMS-Setup-1.0.0.exe` | Built, unsigned |
| Windows portable app | `release/CEMS-Portable-1.0.0.exe` | Built, unsigned |
| Installer checksum | `%USERPROFILE%\Desktop\CEMS\SHA256SUMS.txt` | Ready |
| Portable checksum | `release/SHA256SUMS.txt` | Ready |
| Unpacked Windows app | `release/win-unpacked/CEMS.exe` | Built, unsigned |
| Android project | `android/` | Generated and web-synced |
| iOS project | `ios/` | Generated; run `cap sync ios` on macOS |
| Play Store icon 512×512 | `store/play-icon-512.png` | Ready |
| App Store icon 1024×1024 | `store/app-store-icon-1024.png` | Ready |
| Play feature graphic 1024×500 | `store/feature-graphic-1024x500.png` | Ready |
| Privacy policy page | `public/privacy.html` | Ready, must be hosted |

The installer creates a **CEMS** desktop shortcut and Start Menu entry with the branded icon. The
portable executable runs without installing but does not create a shortcut automatically.

## Windows

The build is intentionally unsigned. Windows SmartScreen may show an “Unknown publisher” warning
until a code-signing certificate is applied. To sign a release, obtain an OV/EV code-signing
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

Desktop behavior:

- Frameless CEMS window with working minimize, maximize and close controls.
- First launch shows the notification-access prompt before normal use.
- After consent, an on-device launch summary notification appears when the app opens.
- Contract data, settings and consent flags stay in the local app profile.
- The installer shortcut uses the CEMS icon; the app is registered as `com.cems.desktop`.

## Android / Google Play

Prerequisites not currently installed on this machine:

- JDK 21 (Java 8 is installed and is too old for the generated Android project).
- Android SDK / Android Studio with API 37 platform and build tools.
- A Google Play Console account (one-time US$25 registration fee).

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
2. Use the listing copy in `store/play-store-listing.md`.
3. Upload the signed `.aab`, opt in to Play App Signing and save the upload key backup.
4. Host `public/privacy.html` at a public HTTPS URL and paste that URL in the listing.
5. Complete Data safety: no developer collection or sharing; local contract data; notification
   permission. Complete content rating (business utility, no sensitive content), ads declaration
   (no ads), target audience (18+ business users) and app access (no login required).
6. Upload at least two phone screenshots (six are included in `store/screenshots/`) plus the
   512×512 icon and feature graphic.
7. Submit for review.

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

The final web bundle has also been copied into `ios/App/App/public` on this Windows machine, but
`npx cap sync ios` is still required on macOS to regenerate native plugin wiring before archiving.

Then select the App target, set your signing team and a unique bundle identifier, increment the
version/build number, and use **Product → Archive → Distribute App → App Store Connect**. Complete
App Store Connect metadata, screenshots, privacy answers and export compliance.

App Store checklist:

- App name: CEMS.
- Subtitle: Contract expiry and renewals.
- Primary category: Business.
- Support URL and marketing URL are required.
- Privacy policy URL is required; host `public/privacy.html`.
- App Privacy: Data Not Collected (data stays on device; no analytics or tracking SDKs).
- Screenshots for the required iPhone and iPad sizes (six phone captures at 1290×2796 and three
  iPad captures at 2064×2752 are included).
- Review notes: no login. Import the bundled sample register or use the app to review expiring
  contracts, reminders and reports.
- Use the 1024×1024 icon in `store/app-store-icon-1024.png`.
- Local notifications do not require an APNs entitlement; notification permission is requested on
  first launch.

## Store listing assets

- Listing copy: `store/play-store-listing.md` and `store/app-store-listing.md`.
- Privacy policy: `public/privacy.html` (also deployed at `/privacy.html` when the web build is
  hosted).
- Screenshot source images: `store/screenshots/` (see inventory below).
- Icon and feature graphic: `store/`.
- Source icon artwork: `build/icon.svg`; regenerate with `node scripts/generate-icons.cjs`.
- Release checksums: `release/SHA256SUMS.txt` (portable) and
  `%USERPROFILE%\Desktop\CEMS\SHA256SUMS.txt` (installer).

## Screenshot inventory

Final production captures in `store/screenshots/`:

| Screen | Phone (1290×2796) | Tablet / iPad (2064×2752) |
| --- | --- | --- |
| Dashboard | `phone-01-dashboard.png` | `tablet-01-dashboard.png` |
| Contracts | `phone-02-contracts.png` | `tablet-02-contracts.png` |
| Expiry Center | `phone-03-expiry-center.png` | `tablet-03-expiry-center.png` |
| Calendar | `phone-04-calendar.png` | — |
| Reports | `phone-05-reports.png` | — |
| Excel Import | `phone-06-excel-import.png` | — |

All captures are portrait. Phone images are 430×932 CSS px at 3× DPR; tablet images are 1032×1376
CSS px at 2× DPR (13-inch iPad canvas). Re-capture after any visible UI change, and confirm the
exact screenshot slots required by App Store Connect before uploading.

Before publishing:

- Replace the placeholder addresses and URLs (`privacy@cems.example`, `support@cems.example`,
  `https://cems.example`) in `public/privacy.html` and both listing files with monitored, public
  contacts and a hosted HTTPS site.
- Decide on the final application ID / bundle ID.
- Sign the Windows build if you want to avoid SmartScreen warnings.
- Review the privacy and data-safety answers with your legal/privacy owner.
