import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchCems } from './cdp.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const releaseDir = path.join(repoRoot, 'release');
const guideSource = path.join(repoRoot, 'docs', 'USER-GUIDE.md');
const mode = process.argv[2] || 'both';
const modes = mode === 'both' ? ['unpacked', 'portable'] : [mode];
if (!modes.every((m) => m === 'unpacked' || m === 'portable')) {
  throw new Error('Usage: node tests/e2e/packaged-smoke.mjs [unpacked|portable|both]');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function smoke(label, executable) {
  console.log(`\n=== Packaged smoke: ${label} ===`);
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), `cems-packaged-${label}-`));
  const profile = path.join(tempRoot, 'profile');
  const exportsDir = path.join(tempRoot, 'exports');
  fs.mkdirSync(profile, { recursive: true });
  fs.mkdirSync(exportsDir, { recursive: true });

  let app = null;
  try {
    app = await launchCems({
      executable,
      appArgs: [],
      cwd: path.dirname(executable),
      profileDir: profile,
      exportDir: exportsDir,
      // The portable NSIS launcher must extract the bundled Electron runtime
      // to a temp directory before the app can expose its CDP endpoint.
      launchTimeoutMs: 120000,
    });
    const { cdp } = app;
    await cdp.waitFor("Boolean(document.querySelector('#desktop-shell'))", {
      timeout: 30000,
      label: 'packaged desktop shell',
    });

    const sentinel = `CEMS-PACKAGED-SMOKE-${crypto.randomBytes(8).toString('hex')}`;
    const result = await cdp.evaluate(`(async () => {
      const bridge = window.cems;
      const info = await bridge.getStorageInfo();
      const lock = await bridge.getLockStatus();
      await bridge.vault.set('cems_packaged_smoke', ${JSON.stringify(sentinel)});
      const readBack = await bridge.vault.get('cems_packaged_smoke');
      await bridge.vault.remove('cems_packaged_smoke');
      const readAfterRemove = await bridge.vault.get('cems_packaged_smoke');
      const guide = await bridge.openUserGuide();
      const cspMeta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
      return {
        bridgeVersion: bridge.version,
        isDesktop: bridge.isDesktop,
        info,
        lock,
        readBack,
        readAfterRemove,
        guide,
        csp: cspMeta ? cspMeta.content : null,
        location: { protocol: window.location.protocol, href: window.location.href },
      };
    })()`);

    assert.equal(result.bridgeVersion, '1.0.1', 'bridge version');
    assert.equal(result.isDesktop, true, 'desktop bridge');
    assert.equal(result.info.appVersion, '1.0.1', 'app version from Electron');
    assert.equal(result.info.isPackaged, true, 'app.isPackaged');
    assert.equal(result.info.encryptionAvailable, true, 'safeStorage/DPAPI available');
    assert.equal(result.info.vaultPath, path.join(profile, 'cems-vault.json'), 'isolated vault path');
    assert.equal(result.lock.pinEnabled, false, 'lock off by default');
    assert.equal(result.readBack, sentinel, 'vault round-trip');
    assert.equal(result.readAfterRemove, null, 'vault key removed');
    assert.equal(result.location.protocol, 'file:', 'packaged renderer uses file protocol');
    assert.match(result.csp || '', /default-src 'self'/, 'strict CSP present');
    assert.doesNotMatch(result.csp || '', /frame-ancestors/, 'meta CSP excludes ignored frame-ancestors');
    assert.equal(result.guide?.ok, true, 'guide handler result');
    assert.ok(result.guide?.path && fs.existsSync(result.guide.path), 'guide file exists');
    assert.equal(sha256(result.guide.path), sha256(guideSource), 'packaged guide matches source guide');

    const vaultRaw = fs.readFileSync(result.info.vaultPath, 'utf8');
    assert.ok(vaultRaw.length > 20, 'vault file written');
    assert.ok(!vaultRaw.includes(sentinel), 'vault value not stored in plaintext');
    assert.ok(!vaultRaw.includes('cems_packaged_smoke'), 'vault key not stored in plaintext');

    console.log(JSON.stringify({
      label,
      version: result.bridgeVersion,
      isPackaged: result.info.isPackaged,
      encryptionBackend: result.info.encryptionBackend,
      vaultPath: result.info.vaultPath,
      guidePath: result.guide.path,
      csp: result.csp,
      exceptions: cdp.exceptions,
      consoleErrors: cdp.consoleErrors,
    }, null, 2));
    assert.equal(cdp.exceptions.length, 0, 'no renderer exceptions');
    assert.equal(cdp.consoleErrors.length, 0, 'no renderer console errors');

    await cdp.evaluate('window.cems.quit()').catch(() => {});
    const exitInfo = await app.waitExit(30000);
    assert.equal(exitInfo?.code, 0, 'packaged app exited cleanly');
    app = null;
  } catch (error) {
    if (app) {
      try {
        await app.cdp.evaluate('window.cems.quit()').catch(() => {});
        await app.waitExit(10000);
      } catch {}
      const logs = app.getLogs();
      console.error('--- stdout tail ---\n', logs.stdout.slice(-3000));
      console.error('--- stderr tail ---\n', logs.stderr.slice(-5000));
      await app.close().catch(() => {});
    }
    throw error;
  } finally {
    // Give portable wrapper a brief moment to remove its extraction directory.
    await sleep(300);
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
  console.log(`PASS  ${label}`);
}

const executables = {
  unpacked: path.join(releaseDir, 'win-unpacked', 'CEMS.exe'),
  portable: path.join(releaseDir, 'CEMS-Portable-1.0.1.exe'),
};
for (const m of modes) {
  if (!fs.existsSync(executables[m])) throw new Error(`Missing artifact: ${executables[m]}`);
  await smoke(m, executables[m]);
}
