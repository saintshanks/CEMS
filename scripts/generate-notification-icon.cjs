const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <circle cx="512" cy="500" r="248" fill="none" stroke="#FFFFFF" stroke-width="62"
    stroke-linecap="round" stroke-dasharray="1298 260" transform="rotate(-38 512 500)"/>
  <rect x="424" y="406" width="176" height="24" rx="12" fill="#FFFFFF"/>
  <rect x="424" y="462" width="130" height="20" rx="10" fill="#FFFFFF"/>
  <rect x="424" y="512" width="158" height="20" rx="10" fill="#FFFFFF"/>
  <rect x="424" y="562" width="104" height="20" rx="10" fill="#FFFFFF"/>
</svg>`;

const outDir = path.join('android', 'app', 'src', 'main', 'res', 'drawable-xxxhdpi');
fs.mkdirSync(outDir, { recursive: true });

sharp(Buffer.from(svg), { density: 384 })
  .resize(96, 96)
  .png()
  .toFile(path.join(outDir, 'ic_stat_cems.png'))
  .then(() => console.log('wrote notification status icon'))
  .catch(error => {
    console.error(error);
    process.exit(1);
  });
