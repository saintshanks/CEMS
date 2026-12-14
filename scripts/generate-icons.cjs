const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const pngToIcoModule = require('png-to-ico');
const pngToIco = pngToIcoModule.default || pngToIcoModule;

const root = process.cwd();
const svg = fs.readFileSync(path.join(root, 'build', 'icon.svg'));

async function png(size, out) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await sharp(svg, { density: 384 })
    .resize(size, size, { fit: 'cover' })
    .png()
    .toFile(out);
  console.log('wrote', out);
}

async function main() {
  await png(1024, path.join(root, 'build', 'icon.png'));
  await png(512, path.join(root, 'public', 'icons', 'icon-512.png'));
  await png(192, path.join(root, 'public', 'icons', 'icon-192.png'));
  await png(512, path.join(root, 'public', 'icons', 'maskable-512.png'));
  await png(180, path.join(root, 'public', 'icons', 'apple-touch-icon.png'));
  await png(1024, path.join(root, 'assets', 'icon-only.png'));
  await png(1024, path.join(root, 'store', 'cems-icon-1024.png'));

  // Full-bleed, store-safe icon: same artwork resized, no transparency.
  await sharp(svg, { density: 384 }).resize(2880, 2880, { fit: 'cover' }).png()
    .toFile(path.join(root, 'assets', 'splash.png'));
  console.log('wrote splash');

  const icoBuffers = [];
  for (const size of [16, 24, 32, 48, 64, 128, 256]) {
    icoBuffers.push(await sharp(svg, { density: 384 }).resize(size, size).png().toBuffer());
  }
  const ico = await pngToIco(icoBuffers);
  fs.writeFileSync(path.join(root, 'build', 'icon.ico'), ico);
  fs.writeFileSync(path.join(root, 'public', 'favicon.ico'), ico);
  console.log('wrote ico');

  fs.copyFileSync(path.join(root, 'build', 'icon.svg'), path.join(root, 'public', 'icon.svg'));
  console.log('copied svg');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
