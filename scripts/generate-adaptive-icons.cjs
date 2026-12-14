const fs = require('fs');
const sharp = require('sharp');

const foreground = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="brass" x1="360" y1="260" x2="700" y2="760" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#e3c68a"/>
      <stop offset="0.48" stop-color="#c5a059"/>
      <stop offset="1" stop-color="#a9843f"/>
    </linearGradient>
  </defs>
  <circle
    cx="512" cy="500" r="248"
    fill="none" stroke="url(#brass)" stroke-width="62"
    stroke-linecap="round" stroke-dasharray="1298 260"
    transform="rotate(-38 512 500)"
  />
  <rect x="424" y="406" width="176" height="24" rx="12" fill="#c5a059" opacity="0.94"/>
  <rect x="424" y="462" width="130" height="20" rx="10" fill="#c5a059" opacity="0.58"/>
  <rect x="424" y="512" width="158" height="20" rx="10" fill="#c5a059" opacity="0.36"/>
  <rect x="424" y="562" width="104" height="20" rx="10" fill="#c5a059" opacity="0.22"/>
</svg>`;

const background = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="bg" x1="120" y1="80" x2="904" y2="944" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#103a50"/>
      <stop offset="0.52" stop-color="#0a2a3c"/>
      <stop offset="1" stop-color="#061b26"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
</svg>`;

async function main() {
  await sharp(Buffer.from(foreground, 'utf8'), { density: 384 })
    .resize(1024, 1024)
    .png()
    .toFile('assets/icon-foreground.png');
  await sharp(Buffer.from(background, 'utf8'), { density: 384 })
    .resize(1024, 1024)
    .png()
    .toFile('assets/icon-background.png');
  console.log('wrote adaptive icon layers');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
