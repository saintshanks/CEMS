const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = process.cwd();
const iconSvg = fs.readFileSync(path.join(root, 'build', 'icon.svg'));
const iconBase64 = fs.readFileSync(path.join(root, 'build', 'icon.png')).toString('base64');

const featureSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1024" y2="500" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#103a50"/>
      <stop offset="0.55" stop-color="#0a2a3c"/>
      <stop offset="1" stop-color="#061b26"/>
    </linearGradient>
    <linearGradient id="rule" x1="72" y1="0" x2="230" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#c5a059"/>
      <stop offset="1" stop-color="#c5a059" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="iconClip">
      <rect x="674" y="109" width="282" height="282" rx="62"/>
    </clipPath>
  </defs>

  <rect width="1024" height="500" fill="url(#bg)"/>
  <circle cx="884" cy="250" r="330" fill="none" stroke="#c5a059" stroke-opacity="0.14" stroke-width="2"/>
  <circle cx="884" cy="250" r="282" fill="none" stroke="#ffffff" stroke-opacity="0.05" stroke-width="2"/>

  <image href="data:image/png;base64,${iconBase64}" x="674" y="109" width="282" height="282" clip-path="url(#iconClip)"/>

  <rect x="72" y="112" width="190" height="4" rx="2" fill="url(#rule)"/>
  <text x="72" y="206" fill="#f2f0e9" font-family="Segoe UI, Arial, sans-serif" font-size="86" font-weight="600" letter-spacing="1">CEMS</text>
  <text x="74" y="259" fill="#f2f0e9" fill-opacity="0.72" font-family="Segoe UI, Arial, sans-serif" font-size="31" font-weight="400">Contract expiry, renewals</text>
  <text x="74" y="300" fill="#f2f0e9" fill-opacity="0.72" font-family="Segoe UI, Arial, sans-serif" font-size="31" font-weight="400">and audit-ready reporting.</text>
  <text x="74" y="380" fill="#c5a059" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="600" letter-spacing="3.4">CONTRACT INTELLIGENCE</text>
</svg>`;

async function main() {
  fs.mkdirSync(path.join(root, 'store', 'screenshots'), { recursive: true });

  await sharp(iconSvg, { density: 384 })
    .resize(512, 512)
    .png()
    .toFile(path.join(root, 'store', 'play-icon-512.png'));

  fs.copyFileSync(
    path.join(root, 'store', 'cems-icon-1024.png'),
    path.join(root, 'store', 'app-store-icon-1024.png'),
  );

  await sharp(Buffer.from(featureSvg, 'utf8'), { density: 144 })
    .png()
    .toFile(path.join(root, 'store', 'feature-graphic-1024x500.png'));

  console.log('wrote store icon and feature graphic');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
