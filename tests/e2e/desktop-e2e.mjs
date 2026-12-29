import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import readXlsxFile from 'read-excel-file/node';
import { launchCems, sleep, assert, assertEqual } from './cdp.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tempRoot = path.join(os.tmpdir(), `cems-e2e-${Date.now()}`);
fs.mkdirSync(tempRoot, { recursive: true });

const vaultFileName = 'cems-vault.json';
const appDataKeys = [
  'cems_contracts_registry_v1',
  'cems_reminder_thresholds_v1',
  'cems_email_config',
];
const sampleTitle = 'Drilling Rig Services - Qadirpur Gas Field (Rig-85)';
const damagedLockMessage =
  'App lock configuration is damaged. Reset local CEMS data to continue: close CEMS and delete cems-vault.json from the CEMS app-data folder.';

const passed = [];
const failed = [];
let activeApp = null;

function record(name) {
  passed.push(name);
  console.log(`  PASS  ${name}`);
}

async function step(name, fn) {
  console.log(`\nSTEP  ${name}`);
  try {
    await fn();
    record(name);
  } catch (error) {
    failed.push({ name, error });
    console.error(`  FAIL  ${name}`);
    throw error;
  }
}

function profileDir(name) {
  const dir = path.join(tempRoot, `${name}-profile`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function exportDir(name) {
  const dir = path.join(tempRoot, `${name}-export`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function downloadDir(name) {
  const dir = path.join(tempRoot, `${name}-downloads`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function vaultPath(profile) {
  return path.join(profile, vaultFileName);
}

function readVaultRaw(profile) {
  return fs.readFileSync(vaultPath(profile), 'utf8');
}

function readVault(profile) {
  return JSON.parse(readVaultRaw(profile));
}

async function waitForNodeFile(filePath, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.isFile() && stat.size > 0) return stat;
    } catch {
      // Not written yet.
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for file: ${filePath}`);
}

async function waitForVault(profile, keys, { timeout = 15000 } = {}) {
  const start = Date.now();
  let lastError = null;
  while (Date.now() - start < timeout) {
    try {
      if (fs.existsSync(vaultPath(profile))) {
        const vault = readVault(profile);
        if (keys.every((key) => Object.prototype.hasOwnProperty.call(vault.items || {}, key))) {
          return vault;
        }
      }
    } catch (error) {
      lastError = error;
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for vault keys ${keys.join(', ')}${lastError ? ` (${lastError.message})` : ''}`);
}

async function openApp({ profile, exports, downloads, extraEnv } = {}) {
  const app = await launchCems({
    profileDir: profile,
    exportDir: exports || profile,
    extraEnv: { ...(extraEnv || {}) },
  });
  activeApp = app;
  return { app, cdp: app.cdp, downloads };
}

async function closeApp(app, expectedCode = 0) {
  try {
    await app.cdp.evaluate('window.cems.quit(); true').catch(() => {});
    const result = await app.waitExit(10000);
    if (result.code !== expectedCode) {
      const logs = app.getLogs();
      throw new Error(`Unexpected exit ${JSON.stringify(result)}\nSTDOUT:\n${logs.stdout.slice(-2000)}\nSTDERR:\n${logs.stderr.slice(-2000)}`);
    }
    return result;
  } finally {
    if (activeApp === app) activeApp = null;
    await app.close();
  }
}

async function waitBoot(cdp, timeout = 30000) {
  await cdp.waitFor(
    "Boolean(window.cems && (document.querySelector('#desktop-shell') || document.querySelector('#app-lock-screen')))",
    { timeout, label: 'desktop boot screen' },
  );
}

async function waitShell(cdp, timeout = 30000) {
  await cdp.waitFor("Boolean(document.querySelector('#desktop-shell'))", { timeout, label: '#desktop-shell' });
}

async function waitLockScreen(cdp, timeout = 30000) {
  await cdp.waitFor("Boolean(document.querySelector('#app-lock-screen'))", { timeout, label: '#app-lock-screen' });
}

async function clickButton(cdp, text, { exact = true, timeout = 12000, selector = 'button' } = {}) {
  const expr = `(() => {
    const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
    const wanted = ${JSON.stringify(text)};
    const buttons = [...document.querySelectorAll(${JSON.stringify(selector)})];
    const match = buttons.find((b) => {
      const t = norm(b.innerText || b.textContent);
      return ${exact ? 't === wanted' : 't.includes(wanted)'};
    });
    if (!match || match.disabled) return false;
    match.click();
    return true;
  })()`;
  await cdp.waitFor(expr, { timeout, label: `enabled button "${text}"` });
}

async function clickNav(cdp, label) {
  const expr = `(() => {
    const nav = [...document.querySelectorAll('#sidebar nav button')];
    const match = nav.find((b) => [...b.querySelectorAll('span')].some((s) => (s.textContent || '').trim() === ${JSON.stringify(label)}));
    if (!match || match.disabled) return false;
    match.click();
    return true;
  })()`;
  await cdp.waitFor(expr, { timeout: 8000, label: `sidebar nav "${label}"` });
}

async function waitView(cdp, selector) {
  await cdp.waitFor(`Boolean(document.querySelector(${JSON.stringify(selector)}))`, { timeout: 10000, label: selector });
}

async function waitText(cdp, text, { timeout = 12000, selector = 'body' } = {}) {
  const expr = `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    return Boolean(el && (el.innerText || el.textContent || '').includes(${JSON.stringify(text)}));
  })()`;
  await cdp.waitFor(expr, { timeout, label: `text "${text}" in ${selector}` });
}

async function waitErrorText(cdp, text, timeout = 12000) {
  const expr = `(() => {
    const el = document.querySelector('#cems-lock-error');
    return Boolean(el && (el.innerText || el.textContent || '').includes(${JSON.stringify(text)}));
  })()`;
  await cdp.waitFor(expr, { timeout, label: `lock error "${text}"` });
}

async function setInputValue(cdp, selector, value) {
  const result = await cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return 'missing';
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, ${JSON.stringify(String(value))});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return 'ok';
  })()`);
  assertEqual(result, 'ok', `set input ${selector}`);
}

async function setSelectValue(cdp, selector, value) {
  const result = await cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return 'missing';
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(String(value))});
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  })()`);
  assertEqual(result, 'ok', `set select ${selector}`);
}

async function submitForm(cdp, selector) {
  const result = await cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return 'missing';
    const form = el.closest('form');
    if (!form) return 'no-form';
    form.requestSubmit();
    return 'ok';
  })()`);
  assertEqual(result, 'ok', `submit form for ${selector}`);
}

async function setFileInput(cdp, selector, filePath) {
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: false });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  assert(nodeId, `file input not found: ${selector}`);
  await cdp.send('DOM.setFileInputFiles', { nodeId, files: [filePath] });
}

async function setDownloadBehavior(cdp, downloadPath) {
  let configured = false;
  try {
    await cdp.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath,
      eventsEnabled: true,
    });
    configured = true;
  } catch {
    try {
      await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath });
      configured = true;
    } catch {
      configured = false;
    }
  }
  assert(configured, 'download behavior could be configured');
}

async function dismissNotificationPrompt(cdp) {
  const hasPrompt = await cdp.evaluate("Boolean(document.querySelector('#notification-access-title'))");
  if (!hasPrompt) return false;
  await clickButton(cdp, 'Not now');
  await cdp.waitFor("!document.querySelector('#notification-access-title')", { label: 'notification prompt dismissed' });
  return true;
}

async function acceptNotificationPrompt(cdp) {
  await cdp.waitFor("Boolean(document.querySelector('#notification-access-title'))", { timeout: 8000, label: 'notification access prompt' });
  await clickButton(cdp, 'Allow notifications');
  await cdp.waitFor("!document.querySelector('#notification-access-title')", { timeout: 10000, label: 'notification prompt accepted' });
  const onboarded = await cdp.evaluate("localStorage.getItem('cems_notifications_onboarded_v1')");
  assertEqual(onboarded, 'true', 'notification onboarding flag persisted');
}

async function attemptLockPin(cdp, pin, expectedError) {
  await setInputValue(cdp, '#cems-lock-pin', pin);
  await submitForm(cdp, '#cems-lock-pin');
  await waitErrorText(cdp, expectedError);
  await cdp.waitFor(
    "(() => { const el = document.querySelector('#cems-lock-pin'); return Boolean(el && !el.disabled); })()",
    { timeout: 8000, label: 'lock PIN input re-enabled' },
  );
}

async function unlockWithPin(cdp, pin) {
  await setInputValue(cdp, '#cems-lock-pin', pin);
  await submitForm(cdp, '#cems-lock-pin');
  await waitShell(cdp, 20000);
}

async function captureFailureScreenshot(app, label) {
  if (!app) return;
  try {
    const result = await app.cdp.send('Page.captureScreenshot', { format: 'png' });
    const target = path.join(tempRoot, `failure-${label}.png`);
    fs.writeFileSync(target, Buffer.from(result.data, 'base64'));
    console.error(`Screenshot saved: ${target}`);
  } catch {
    // Screenshot is best-effort.
  }
}

async function freshProfileScenario() {
  console.log('\n=== SCENARIO 1: Fresh profile, vault, security, UI, export, import, reminders, app lock ===');
  const profile = profileDir('fresh');
  const exports = exportDir('fresh');
  const downloads = downloadDir('fresh');
  const xlsPath = path.join(downloads, 'legacy-sample.xls');
  fs.writeFileSync(xlsPath, 'legacy xls placeholder');
  const app = await launchCems({ profileDir: profile, exportDir: exports });
  activeApp = app;
  const { cdp } = app;

  try {
    await step('fresh desktop boots to unlocked shell and notification onboarding persists', async () => {
      await waitBoot(cdp);
      await waitShell(cdp);
      assertEqual(await cdp.evaluate("window.cems.version"), '1.0.1', 'preload version');
      await acceptNotificationPrompt(cdp);
    });

    await step('runtime security flags, bridge shape and default lock state', async () => {
      const state = await cdp.evaluate(`(async () => {
        const info = await window.cems.getStorageInfo();
        const lock = await window.cems.getLockStatus();
        return {
          info,
          lock,
          keys: Object.keys(window.cems).sort(),
          vaultKeys: Object.keys(window.cems.vault || {}).sort(),
          requireType: typeof window.require,
          processType: typeof window.process,
          moduleType: typeof window.module,
          electronType: typeof window.electron,
          cemsIsDesktop: window.cems.isDesktop,
          nodeIntegrationProbe: typeof window.process?.versions?.node,
        };
      })()`);
      assertEqual(state.info.appVersion, '1.0.1', 'app version');
      assertEqual(state.info.isPackaged, false, 'dev runtime is not packaged');
      assertEqual(state.info.encryptionAvailable, true, 'safeStorage encryption available');
      assert(state.info.encryptionBackend.includes('DPAPI'), 'DPAPI backend label');
      assertEqual(path.resolve(state.info.userDataPath).toLowerCase(), path.resolve(profile).toLowerCase(), 'isolated userData path');
      assertEqual(path.resolve(state.info.vaultPath).toLowerCase(), path.resolve(vaultPath(profile)).toLowerCase(), 'vault path');
      assertEqual(state.lock.pinEnabled, false, 'PIN disabled by default');
      assertEqual(state.lock.locked, false, 'unlocked by default');
      assertEqual(state.lock.autoLockMinutes, 5, 'default auto-lock 5 minutes');
      assertEqual(state.lock.remainingAttempts, 5, 'default attempts');
      assertEqual(state.cemsIsDesktop, true, 'desktop bridge present');
      assertEqual(state.requireType, 'undefined', 'window.require unavailable');
      assertEqual(state.processType, 'undefined', 'window.process unavailable');
      assertEqual(state.moduleType, 'undefined', 'window.module unavailable');
      assertEqual(state.electronType, 'undefined', 'window.electron unavailable');
      assertEqual(state.nodeIntegrationProbe, 'undefined', 'Node integration disabled');
      assertEqual(state.vaultKeys.join(','), 'clear,get,remove,set', 'vault bridge API');
      assert(state.keys.includes('exportData') && state.keys.includes('openUserGuide'), 'bridge exposes export/guide');
    });

    await step('production CSP is present on the loaded document', async () => {
      const csp = await cdp.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.getAttribute('content') || ''");
      for (const directive of [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'none'",
        "media-src 'none'",
        "object-src 'none'",
        "frame-src 'none'",
        "worker-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
      ]) {
        assert(csp.includes(directive), `CSP includes ${directive}`);
      }
    });

    await step('fresh profile persists app data only in encrypted vault; no plaintext localStorage/IndexedDB', async () => {
      const vault = await waitForVault(profile, appDataKeys, { timeout: 20000 });
      const raw = readVaultRaw(profile);
      assertEqual(vault.version, 1, 'vault version');
      assertEqual(vault.cipher, 'safeStorage', 'vault cipher');
      for (const key of appDataKeys) {
        assert(/^[A-Za-z0-9+/]+={0,2}$/.test(vault.items[key]), `${key} stored as ciphertext base64`);
      }
      assert(!raw.includes(sampleTitle), 'vault file does not contain plaintext contract title');
      assert(!raw.includes('notifications@cems.example'), 'vault file does not contain plaintext reminder email');
      const local = await cdp.evaluate(`(() => {
        const keys = Object.keys(localStorage);
        const values = {};
        for (const key of keys) values[key] = localStorage.getItem(key);
        return { keys: keys.sort(), values };
      })()`);
      for (const key of appDataKeys) {
        assert(!local.keys.includes(key), `no plaintext localStorage key ${key}`);
      }
      assert(!local.keys.includes('cems_dispatched_os_alerts_v1'), 'no legacy dispatched alerts key');
      assertEqual(local.keys.join(','), 'cems_notifications_onboarded_v1', 'only onboarding flag in localStorage');
      assertEqual(local.values.cems_notifications_onboarded_v1, 'true', 'onboarding flag value');
      const idbNames = await cdp.evaluate(`(async () => (await indexedDB.databases()).map((d) => d.name))()`);
      assert(!idbNames.includes('cems_notifications_db'), 'legacy notification IndexedDB absent');
      const decrypted = await cdp.evaluate(`(async () => ({
        contracts: JSON.parse(await window.cems.vault.get('cems_contracts_registry_v1')),
        thresholds: JSON.parse(await window.cems.vault.get('cems_reminder_thresholds_v1')),
        email: JSON.parse(await window.cems.vault.get('cems_email_config')),
      }))()`);
      assert(Array.isArray(decrypted.contracts) && decrypted.contracts.length > 0, 'contracts decrypted from vault');
      assertEqual(decrypted.contracts[0].title, sampleTitle, 'decrypted contract title matches UI dataset');
      assert(decrypted.thresholds.includes(30), 'thresholds decrypted from vault');
      assertEqual(JSON.stringify(Object.keys(decrypted.email).sort()), JSON.stringify(['appName', 'recipientEmail', 'senderEmail']), 'reminder prefs contain no SMTP fields');
    });

    await step('vault API validates keys/values and encrypts values at rest', async () => {
      const result = await cdp.evaluate(`(async () => {
        const out = {};
        const attempt = async (name, fn) => {
          try { out[name] = { ok: true, value: await fn() }; }
          catch (error) { out[name] = { ok: false, error: String(error && error.message || error) }; }
        };
        await attempt('badKey', () => window.cems.vault.set('bad key', 'x'));
        await attempt('reserved', () => window.cems.vault.set('cems_app_lock_v1', 'x'));
        await attempt('proto', () => window.cems.vault.set('__proto__', 'x'));
        await attempt('nonString', () => window.cems.vault.set('e2e.bad', 123));
        await attempt('getBadKey', () => window.cems.vault.get('bad key'));
        await attempt('setMarker', () => window.cems.vault.set('e2e.marker', 'secret-marker-12345'));
        out.marker = await window.cems.vault.get('e2e.marker');
        return out;
      })()`);
      assertEqual(result.badKey.ok, false, 'invalid key rejected');
      assert(result.badKey.error.includes('Invalid vault key'), 'invalid key error message');
      assertEqual(result.reserved.ok, false, 'reserved key rejected');
      assert(result.reserved.error.includes('reserved'), 'reserved key error message');
      assertEqual(result.proto.ok, false, 'prototype key rejected');
      assert(result.proto.error.includes('reserved'), 'prototype key error message');
      assertEqual(result.nonString.ok, false, 'non-string value rejected');
      assert(result.nonString.error.includes('must be a string'), 'non-string error message');
      assertEqual(result.getBadKey.ok, false, 'get invalid key rejected');
      assertEqual(result.setMarker.ok, true, 'marker set');
      assertEqual(result.marker, 'secret-marker-12345', 'marker decrypts');
      const raw = readVaultRaw(profile);
      const vault = JSON.parse(raw);
      assert(!raw.includes('secret-marker-12345'), 'vault file does not contain plaintext marker');
      assert(/^[A-Za-z0-9+/]+={0,2}$/.test(vault.items['e2e.marker']), 'marker stored encrypted');
      const removed = await cdp.evaluate("window.cems.vault.remove('e2e.marker')");
      assertEqual(removed, true, 'marker removed');
      await sleep(100);
      assert(!Object.prototype.hasOwnProperty.call(readVault(profile).items, 'e2e.marker'), 'marker removed from vault file');
    });

    await step('window.open, navigation, network fetch and inline script are blocked', async () => {
      const originalUrl = await cdp.evaluate('location.href');
      const opened = await cdp.evaluate("window.open('https://example.com/', '_blank')");
      assert(opened === null || opened === undefined, 'window.open denied');
      await cdp.evaluate(`(() => {
        const a = document.createElement('a');
        a.href = 'https://example.com/';
        a.target = '_self';
        a.id = 'e2e-nav-link';
        document.body.appendChild(a);
        a.click();
        a.remove();
        return true;
      })()`);
      await sleep(600);
      assertEqual(await cdp.evaluate('location.href'), originalUrl, 'external navigation blocked');
      const fetchResult = await cdp.evaluate(`(async () => {
        try {
          await Promise.race([
            fetch('https://example.com/'),
            new Promise((_, reject) => setTimeout(() => reject(new Error('probe-timeout')), 2500)),
          ]);
          return 'resolved';
        } catch (error) {
          return 'rejected:' + (error && error.name ? error.name : 'error') + ':' + (error && error.message ? error.message : '');
        }
      })()`);
      assert(fetchResult.startsWith('rejected:'), `network fetch rejected (${fetchResult})`);
      const inlineProbe = await cdp.evaluate(`(async () => {
        const s = document.createElement('script');
        s.textContent = 'window.__cemsCspProbe = 123;';
        document.head.appendChild(s);
        await new Promise((resolve) => setTimeout(resolve, 250));
        return window.__cemsCspProbe === undefined ? 'blocked' : 'executed';
      })()`);
      assertEqual(inlineProbe, 'blocked', 'inline script blocked by CSP');
      assertEqual(await cdp.evaluate("typeof window.__cemsCspProbe"), 'undefined', 'inline probe variable absent');
      // Expected CSP violation messages were deliberately generated above.
      cdp.consoleErrors.length = 0;
    });

    await step('all sidebar views render without crashing', async () => {
      const views = [
        ['Dashboard', '#dashboard-view'],
        ['Excel Import', '#import-excel-view'],
        ['Contracts', '#contracts-view'],
        ['Expiry Center', '#expiry-center-view'],
        ['Calendar', '#calendar-view'],
        ['Reminders', '#notifications-view'],
        ['Reports', '#reports-view'],
        ['Excel Template', '#excel-template-view'],
        ['Settings', '#settings-view'],
      ];
      for (const [label, selector] of views) {
        await clickNav(cdp, label);
        await waitView(cdp, selector);
        const bodyText = await cdp.evaluate('document.body.innerText');
        assert(bodyText.length > 100, `${label} view rendered content`);
      }
      await clickNav(cdp, 'Dashboard');
      await waitView(cdp, '#dashboard-view');
      await waitText(cdp, sampleTitle);
    });

    await step('Settings export writes plaintext JSON snapshot with expected shape and no secrets', async () => {
      await clickNav(cdp, 'Settings');
      await waitView(cdp, '#settings-view');
      const settingsText = await cdp.evaluate("document.querySelector('#settings-view').innerText");
      assert(settingsText.includes('CEMS does not send email'), 'Settings explains local-only reminders');
      assert(!settingsText.includes('Send test email'), 'Settings has no email-sending control');
      const smtpControls = await cdp.evaluate(`(() => {
        const root = document.querySelector('#settings-view');
        return [...root.querySelectorAll('input, select, textarea')].filter((el) =>
          /smtp|password|encryption/i.test([el.id, el.name, el.placeholder, el.getAttribute('aria-label')].join(' '))
        ).map((el) => el.id || el.name || el.placeholder).filter(Boolean);
      })()`);
      assertEqual(smtpControls.length, 0, `no SMTP/password controls in Settings (${smtpControls.join(', ')})`);
      await clickButton(cdp, 'Export data');
      await waitText(cdp, 'Exported plaintext JSON to');
      const files = fs.readdirSync(exports).filter((name) => /^CEMS-export-\d{4}-\d{2}-\d{2}\.json$/.test(name));
      assertEqual(files.length, 1, 'one export file written');
      const exportFile = path.join(exports, files[0]);
      const payload = JSON.parse(fs.readFileSync(exportFile, 'utf8'));
      assertEqual(payload.app, 'CEMS', 'export app');
      assertEqual(payload.exportFormatVersion, 1, 'export format version');
      assertEqual(payload.appVersion, '1.0.1', 'export app version');
      assert(Array.isArray(payload.contracts) && payload.contracts.length > 0, 'export contracts present');
      assertEqual(payload.contracts[0].title, sampleTitle, 'export contract matches dataset');
      assert(Array.isArray(payload.reminderThresholds), 'export thresholds present');
      assertEqual(JSON.stringify(Object.keys(payload.reminderPreferences).sort()), JSON.stringify(['appName', 'recipientEmail', 'senderEmail']), 'export preferences shape');
      assert(!/smtp|password|pin|hash/i.test(JSON.stringify(Object.keys(payload))), 'export top-level keys contain no secrets');
      assert(!JSON.stringify(payload).includes('smtpPassword'), 'export contains no SMTP password');
      const status = await cdp.evaluate("document.querySelector('#settings-view').innerText");
      assert(status.includes(exportFile), 'UI shows exported path');
    });

    await step('Open user guide hook resolves the packaged guide path via UI', async () => {
      await clickButton(cdp, 'Open user guide');
      await waitText(cdp, 'Opened the user guide');
      const result = await cdp.evaluate('window.cems.openUserGuide()');
      assertEqual(result.ok, true, 'openUserGuide ok');
      assert(fs.existsSync(result.path), `guide file exists: ${result.path}`);
      assertEqual(path.basename(result.path), 'USER-GUIDE.md', 'dev guide filename');
      const guideText = fs.readFileSync(result.path, 'utf8');
      assert(guideText.length > 1000, 'guide has substantial content');
    });

    await step('Excel template download produces a valid .xlsx', async () => {
      await setDownloadBehavior(cdp, downloads);
      await clickNav(cdp, 'Excel Template');
      await waitView(cdp, '#excel-template-view');
      await clickButton(cdp, 'Download .xlsx');
      const templatePath = path.join(downloads, 'CEMS_Contract_Expiry_Template.xlsx');
      await waitForNodeFile(templatePath, 15000);
      await waitText(cdp, 'Sample workbook CEMS_Contract_Expiry_Template.xlsx downloaded.');
      assertEqual(fs.readFileSync(templatePath).subarray(0, 2).toString('ascii'), 'PK', 'xlsx is ZIP container');
      const sheets = await readXlsxFile(templatePath, { worker: false });
      assertEqual(sheets.length, 1, 'one worksheet');
      assertEqual(sheets[0].sheet, 'Expiry_Tracking', 'worksheet name');
      const rows = sheets[0].data;
      assertEqual(rows.length, 6, 'header + five sample rows');
      assertEqual(rows[0].join(','), 'Reference_No,Contract_Title,Contractor_Partner,Operating_Department,Start_Date,Expiry_Date,Manager_Email', 'template headers');
      assertEqual(rows[1][0], 'CEMS/PROC/PROD-5102', 'first sample reference');
    });

    let contractsBeforeImport = 0;
    const templatePath = path.join(downloads, 'CEMS_Contract_Expiry_Template.xlsx');
    await step('browser .xlsx import adds 5 contracts and persists them encrypted', async () => {
      const before = JSON.parse(await cdp.evaluate("window.cems.vault.get('cems_contracts_registry_v1')"));
      contractsBeforeImport = before.length;
      await clickNav(cdp, 'Excel Import');
      await waitView(cdp, '#import-excel-view');
      await setFileInput(cdp, '#import-excel-view input[type="file"]', templatePath);
      await waitText(cdp, 'Map columns');
      await waitText(cdp, 'CEMS_Contract_Expiry_Template.xlsx');
      await clickButton(cdp, 'Review');
      await waitText(cdp, 'Import 5 contracts');
      await clickButton(cdp, 'Import 5 contracts');
      await waitText(cdp, 'Import complete');
      await waitText(cdp, '5 contracts added to monitoring');
      const start = Date.now();
      let after = before;
      while (Date.now() - start < 12000) {
        const raw = await cdp.evaluate("window.cems.vault.get('cems_contracts_registry_v1')");
        after = JSON.parse(raw);
        if (after.length === contractsBeforeImport + 5) break;
        await sleep(200);
      }
      assertEqual(after.length, contractsBeforeImport + 5, 'vault contract count increased by 5');
      assert(after.some((c) => c.referenceNumber === 'CEMS/PROC/PROD-5102' && c.title === 'Compressor Telemetry Support - Dakhni Plant'), 'imported reference persisted in vault');
      const rawVault = readVaultRaw(profile);
      assert(!rawVault.includes('Compressor Telemetry Support - Dakhni Plant'), 'imported contract title not plaintext in vault file');
    });

    await step('.xls legacy upload is rejected with exact guidance', async () => {
      await clickButton(cdp, 'Import another file');
      await waitText(cdp, 'Drop a spreadsheet here');
      await setFileInput(cdp, '#import-excel-view input[type="file"]', xlsPath);
      await waitText(cdp, 'Legacy .xls files are not supported for security reasons. Open the file in Excel and save it as .xlsx or .csv, then try again.');
      const hasMappingHeading = await cdp.evaluate(
        "[...document.querySelectorAll('#import-excel-view h2')].some((h) => (h.innerText || '').trim() === 'Map columns')",
      );
      assertEqual(hasMappingHeading, false, 'xls did not advance to mapping');
    });

    await step('Reminders view previews and copies local-only reminder drafts', async () => {
      await clickNav(cdp, 'Reminders');
      await waitView(cdp, '#notifications-view');
      const viewText = await cdp.evaluate("document.querySelector('#notifications-view').innerText");
      assert(viewText.includes('Reminders'), 'Reminders heading present');
      assert(viewText.includes('Local drafts only'), 'Reminders local-only badge');
      assert(!viewText.includes('Send test email'), 'no SMTP test email control');
      await clickButton(cdp, 'Preview');
      await cdp.waitFor("Boolean(document.querySelector('#reminder-draft-title'))", { timeout: 6000, label: 'draft preview dialog' });
      const dialogText = await cdp.evaluate("document.querySelector('[role=\"dialog\"]')?.innerText || ''");
      assert(dialogText.includes('Reminder draft'), 'preview dialog title');
      assert(dialogText.includes('Nothing is sent from CEMS.'), 'preview dialog clarifies nothing is sent');
      assert(dialogText.includes('Prepared locally by CEMS'), 'preview draft includes local-prepared footer');
      await clickButton(cdp, 'Close');
      await cdp.waitFor("!document.querySelector('#reminder-draft-title')", { label: 'draft preview closed' });
      await clickButton(cdp, 'Copy reminder');
      await cdp.waitFor(
        "[...document.querySelectorAll('#notifications-view button')].some((b) => (b.innerText || '').replace(/\\s+/g, ' ').trim() === 'Copied')",
        { timeout: 6000, label: 'copy reminder feedback' },
      );
    });

    await step('PIN setup, change and auto-lock setting persist via main process', async () => {
      await clickNav(cdp, 'Settings');
      await waitView(cdp, '#settings-view');
      await setInputValue(cdp, '#setup-pin', '1234');
      await setInputValue(cdp, '#setup-pin-confirm', '1234');
      await clickButton(cdp, 'Enable PIN');
      await waitText(cdp, 'App lock enabled.');
      let lock = await cdp.evaluate('window.cems.getLockStatus()');
      assertEqual(lock.pinEnabled, true, 'PIN enabled');
      assertEqual(lock.locked, false, 'session stays unlocked after enabling PIN');
      await cdp.waitFor("Boolean(document.querySelector('#change-current-pin'))", { label: 'change PIN form visible' });
      await setInputValue(cdp, '#change-current-pin', '1234');
      await setInputValue(cdp, '#change-new-pin', '5678');
      await setInputValue(cdp, '#change-new-pin-confirm', '5678');
      await clickButton(cdp, 'Update PIN');
      await waitText(cdp, 'PIN changed.');
      await setSelectValue(cdp, '#auto-lock-select', '1');
      await waitText(cdp, 'Auto-lock set to 1 minute');
      lock = await cdp.evaluate('window.cems.getLockStatus()');
      assertEqual(lock.pinEnabled, true, 'PIN still enabled');
      assertEqual(lock.autoLockMinutes, 1, 'auto-lock updated to 1 minute');
      const raw = readVaultRaw(profile);
      assert(!raw.includes('1234') && !raw.includes('5678'), 'PIN digits not stored plaintext in vault file');
      const vault = JSON.parse(raw);
      const lockEntry = vault.items.cems_app_lock_v1;
      assert(typeof lockEntry === 'string' && lockEntry.length > 20, 'lock entry stored encrypted');
    });

    await step('Lock now clears UI, reloads into lock screen and blocks vault IPC', async () => {
      await clickButton(cdp, 'Lock now');
      await waitLockScreen(cdp, 15000);
      const state = await cdp.evaluate(`(async () => {
        const body = document.body.innerText;
        const status = await window.cems.getLockStatus();
        let vaultError = '';
        try { await window.cems.vault.get('cems_contracts_registry_v1'); }
        catch (error) { vaultError = String(error && error.message || error); }
        return { body, status, vaultError, shell: Boolean(document.querySelector('#desktop-shell')) };
      })()`);
      assertEqual(state.shell, false, 'desktop shell removed from DOM');
      assert(!state.body.includes(sampleTitle), 'contract data not shown on lock screen');
      assert(!state.body.includes('Compressor Telemetry Support'), 'imported contract data not shown on lock screen');
      assertEqual(state.status.pinEnabled, true, 'PIN enabled after lock');
      assertEqual(state.status.locked, true, 'locked status true');
      assert(state.vaultError.includes('App is locked'), `vault IPC blocked while locked (${state.vaultError})`);
    });

    await step('wrong PIN attempts trigger 30-second cooldown; correct PIN rejected during cooldown', async () => {
      await attemptLockPin(cdp, '0000', 'Incorrect PIN.');
      const afterFirst = await cdp.evaluate('window.cems.getLockStatus()');
      assertEqual(afterFirst.remainingAttempts, 4, 'one failed attempt recorded (4 remaining)');
      await attemptLockPin(cdp, '0000', 'Incorrect PIN.');
      await waitErrorText(cdp, '3 attempts remaining.');
      await attemptLockPin(cdp, '0000', 'Incorrect PIN.');
      await waitErrorText(cdp, '2 attempts remaining.');
      await attemptLockPin(cdp, '0000', 'Incorrect PIN.');
      await waitErrorText(cdp, '1 attempt remaining.');
      await setInputValue(cdp, '#cems-lock-pin', '0000');
      await submitForm(cdp, '#cems-lock-pin');
      await waitErrorText(cdp, 'Too many failed attempts. Try again in');
      await cdp.waitFor(
        "(() => { const el = document.querySelector('#cems-lock-pin'); return Boolean(el && el.disabled); })()",
        { timeout: 8000, label: 'lock PIN input disabled during cooldown' },
      );
      const duringCooldown = await cdp.evaluate(`(async () => {
        const result = await window.cems.verifyPin('5678');
        const status = await window.cems.getLockStatus();
        return { result, status };
      })()`);
      assertEqual(duringCooldown.result.ok, false, 'correct PIN rejected during cooldown');
      assert(duringCooldown.result.error.includes('Too many failed PIN attempts'), 'cooldown error returned');
      assert(duringCooldown.result.lockedUntil > Date.now(), 'lockedUntil in future');
      assertEqual(duringCooldown.status.remainingAttempts, 0, 'zero attempts remaining');
      assertEqual(duringCooldown.status.locked, true, 'still locked');
    });

    await step('correct new PIN unlocks after cooldown and restores encrypted contracts', async () => {
      // Cooldown is 30 seconds in the main process; wait it out for the real unlock path.
      await sleep(31500);
      await cdp.waitFor(
        "(() => { const el = document.querySelector('#cems-lock-pin'); const btn = document.querySelector('#app-lock-screen button[type=\"submit\"]'); return Boolean(el && !el.disabled && btn && (btn.innerText || '').includes('Unlock CEMS')); })()",
        { timeout: 12000, label: 'lock screen ready after cooldown' },
      );
      await unlockWithPin(cdp, '5678');
      await waitText(cdp, sampleTitle);
      const contracts = JSON.parse(await cdp.evaluate("window.cems.vault.get('cems_contracts_registry_v1')"));
      assert(contracts.length >= contractsBeforeImport + 5, 'contracts still available after unlock');
      const local = await cdp.evaluate('Object.keys(localStorage).sort()');
      for (const key of appDataKeys) assert(!local.includes(key), `no plaintext localStorage after unlock: ${key}`);
    });

    await step('idle auto-lock locks after fake-clock inactivity and clears UI', async () => {
      // Auto-lock remains 1 minute from earlier setting.
      await cdp.evaluate(`(() => {
        const realNow = Date.now;
        const shifted = realNow() + 2 * 60 * 1000;
        Date.now = () => shifted;
        document.dispatchEvent(new Event('visibilitychange'));
        return true;
      })()`);
      await waitLockScreen(cdp, 12000);
      const state = await cdp.evaluate(`(async () => ({
        body: document.body.innerText,
        status: await window.cems.getLockStatus(),
        shell: Boolean(document.querySelector('#desktop-shell')),
      }))()`);
      assertEqual(state.shell, false, 'shell cleared after idle lock');
      assert(!state.body.includes(sampleTitle), 'contract title absent after idle lock');
      assertEqual(state.status.locked, true, 'locked after idle timeout');
      assertEqual(state.status.autoLockMinutes, 1, 'auto-lock setting retained');
    });

    await step('cold start stays locked until PIN is entered', async () => {
      await closeApp(app, 0);
      const relaunched = await launchCems({ profileDir: profile, exportDir: exports });
      activeApp = relaunched;
      const cdp2 = relaunched.cdp;
      try {
        await waitBoot(cdp2);
        await waitLockScreen(cdp2);
        const lockedState = await cdp2.evaluate(`(async () => ({
          shell: Boolean(document.querySelector('#desktop-shell')),
          body: document.body.innerText,
          status: await window.cems.getLockStatus(),
          onboarding: localStorage.getItem('cems_notifications_onboarded_v1'),
        }))()`);
        assertEqual(lockedState.shell, false, 'no shell before PIN on cold start');
        assert(!lockedState.body.includes(sampleTitle), 'no contract data before PIN on cold start');
        assertEqual(lockedState.status.pinEnabled, true, 'PIN enabled after cold start');
        assertEqual(lockedState.status.locked, true, 'locked after cold start');
        assertEqual(lockedState.status.autoLockMinutes, 1, 'auto-lock persisted across restart');
        assertEqual(lockedState.onboarding, 'true', 'onboarding flag persisted');
        await unlockWithPin(cdp2, '5678');
        await waitText(cdp2, sampleTitle);
        assertEqual(await cdp2.evaluate("Boolean(document.querySelector('#notification-access-title'))"), false, 'notification prompt not shown again after onboarding');
        const contracts = JSON.parse(await cdp2.evaluate("window.cems.vault.get('cems_contracts_registry_v1')"));
        assert(contracts.length >= contractsBeforeImport + 5, 'contracts restored on cold-start unlock');
        await closeApp(relaunched, 0);
      } catch (error) {
        await relaunched.close();
        throw error;
      }
    });

    await step('no unexpected renderer exceptions or console errors in fresh scenario', async () => {
      // Active app is closed at this point; inspect logs from the first app object.
      assertEqual(cdp.exceptions.length, 0, `no uncaught exceptions (${cdp.exceptions.join('; ')})`);
      assertEqual(cdp.consoleErrors.length, 0, `no unexpected console errors (${cdp.consoleErrors.join('; ')})`);
    });
  } catch (error) {
    await captureFailureScreenshot(app, 'fresh');
    console.error('--- fresh cdp exceptions ---\n', JSON.stringify(cdp.exceptions, null, 2));
    console.error('--- fresh cdp console errors ---\n', JSON.stringify(cdp.consoleErrors, null, 2));
    try {
      const domState = await cdp.evaluate(`(async () => {
        const main = document.querySelector('#main-scroller');
        const firstChild = main ? main.firstElementChild : null;
        const raf = await new Promise((resolve) => {
          let fired = false;
          requestAnimationFrame(() => { fired = true; });
          setTimeout(() => resolve(fired), 400);
        });
        return {
          visibilityState: document.visibilityState,
          hidden: document.hidden,
          hasFocus: document.hasFocus(),
          raf,
          mainChildren: main ? main.children.length : -1,
          mainHtml: main ? main.innerHTML.slice(0, 2000) : null,
          mainText: main ? main.innerText.slice(0, 500) : null,
          firstChildTag: firstChild ? firstChild.tagName : null,
          firstChildStyle: firstChild ? firstChild.getAttribute('style') : null,
          firstChildClass: firstChild ? firstChild.getAttribute('class') : null,
          animations: document.getAnimations().map((a) => ({
            playState: a.playState,
            currentTime: a.currentTime,
            target: a.effect && a.effect.target ? a.effect.target.tagName + '#' + (a.effect.target.id || '') : null,
          })),
          navActive: [...document.querySelectorAll('#sidebar nav button')]
            .filter((b) => (b.className || '').includes('bg-['))
            .map((b) => (b.innerText || '').trim()),
        };
      })()`);
      console.error('--- fresh DOM state ---\n', JSON.stringify(domState, null, 2));
    } catch (domError) {
      console.error('--- fresh DOM state unavailable ---\n', domError);
    }
    const logs = app.getLogs();
    console.error('--- fresh app stderr tail ---\n', logs.stderr.slice(-4000));
    console.error('--- fresh app stdout tail ---\n', logs.stdout.slice(-2000));
    if (activeApp === app && !app.exited) await app.close();
    throw error;
  }
}

async function tamperedLockScenario() {
  console.log('\n=== SCENARIO 2: Corrupt/tampered lock entry fails closed, recovery by vault reset ===');
  const profile = profileDir('tampered-lock');
  const exports = exportDir('tampered-lock');

  await step('seed profile with configured PIN and valid vault', async () => {
    const app = await launchCems({ profileDir: profile, exportDir: exports });
    activeApp = app;
    try {
      await waitBoot(app.cdp);
      await waitShell(app.cdp);
      await dismissNotificationPrompt(app.cdp);
      const result = await app.cdp.evaluate("window.cems.configurePin('2468')");
      assertEqual(result.ok, true, 'seed configurePin succeeded');
      await closeApp(app, 0);
    } catch (error) {
      await captureFailureScreenshot(app, 'tampered-seed');
      if (!app.exited) await app.close();
      throw error;
    }
  });

  await step('tampered lock ciphertext yields exact fail-closed message and blocks vault', async () => {
    const vault = readVault(profile);
    const cipher = vault.items.cems_app_lock_v1;
    assert(typeof cipher === 'string' && cipher.length > 20, 'lock entry present before tamper');
    vault.items.cems_app_lock_v1 = `${cipher[0] === 'A' ? 'B' : 'A'}${cipher.slice(1)}`;
    fs.writeFileSync(vaultPath(profile), `${JSON.stringify(vault, null, 2)}\n`, 'utf8');

    const app = await launchCemSWithCapture(profile, exports, 'tampered-lock');
    activeApp = app;
    try {
      const cdp = app.cdp;
      await waitBoot(cdp);
      await waitLockScreen(cdp);
      const direct = await cdp.evaluate("window.cems.verifyPin('2468')");
      assertEqual(direct.ok, false, 'verifyPin fails on damaged lock config');
      assertEqual(direct.error, damagedLockMessage, 'exact damaged config error from IPC');
      const state = await cdp.evaluate(`(async () => {
        let vaultError = '';
        try { await window.cems.vault.get('cems_contracts_registry_v1'); }
        catch (error) { vaultError = String(error && error.message || error); }
        return {
          status: await window.cems.getLockStatus(),
          shell: Boolean(document.querySelector('#desktop-shell')),
          body: document.body.innerText,
          vaultError,
        };
      })()`);
      assertEqual(state.status.pinEnabled, true, 'tampered lock still reports enabled');
      assertEqual(state.status.locked, true, 'tampered lock stays locked');
      assertEqual(state.shell, false, 'no shell rendered');
      assert(!state.body.includes(sampleTitle), 'no contract data displayed');
      assert(state.vaultError.includes('App is locked'), 'vault remains blocked');
      // Exercise UI error display too.
      await setInputValue(cdp, '#cems-lock-pin', '2468');
      await submitForm(cdp, '#cems-lock-pin');
      await waitErrorText(cdp, 'App lock configuration is damaged.', 8000);
      const uiError = await cdp.evaluate("document.querySelector('#cems-lock-error')?.innerText || ''");
      assert(uiError.includes(damagedLockMessage), 'UI shows exact damaged lock message');
      await closeApp(app, 0);
    } catch (error) {
      await captureFailureScreenshot(app, 'tampered-lock');
      const logs = app.getLogs();
      console.error('--- tampered stderr tail ---\n', logs.stderr.slice(-3000));
      if (!app.exited) await app.close();
      throw error;
    }
  });

  await step('deleting cems-vault.json while closed resets lock and starts empty/unlocked', async () => {
    fs.unlinkSync(vaultPath(profile));
    const app = await launchCems({ profileDir: profile, exportDir: exports });
    activeApp = app;
    try {
      await waitBoot(app.cdp);
      await waitShell(app.cdp);
      await dismissNotificationPrompt(app.cdp);
      const status = await app.cdp.evaluate('window.cems.getLockStatus()');
      assertEqual(status.pinEnabled, false, 'lock reset after vault deletion');
      assertEqual(status.locked, false, 'unlocked after vault deletion');
      await waitForVault(profile, appDataKeys, { timeout: 15000 });
      await closeApp(app, 0);
    } catch (error) {
      await captureFailureScreenshot(app, 'tampered-recovery');
      if (!app.exited) await app.close();
      throw error;
    }
  });
}

async function launchCemSWithCapture(profile, exports, label) {
  const app = await launchCems({ profileDir: profile, exportDir: exports });
  activeApp = app;
  return app;
}

async function corruptVaultScenario() {
  console.log('\n=== SCENARIO 3: Structurally corrupt vault is quarantined and app starts fresh ===');
  const profile = profileDir('corrupt-vault');
  const exports = exportDir('corrupt-vault');
  const corruptContent = '{"version":1,"cipher":"safeStorage","items":{broken-json';
  fs.writeFileSync(vaultPath(profile), corruptContent, 'utf8');

  const app = await launchCems({ profileDir: profile, exportDir: exports });
  activeApp = app;
  try {
    await step('invalid vault JSON is moved aside and fresh vault starts unlocked', async () => {
      const cdp = app.cdp;
      await waitBoot(cdp);
      await waitShell(cdp);
      await dismissNotificationPrompt(cdp);
      const quarantineFiles = fs.readdirSync(profile).filter((name) => name.startsWith(`${vaultFileName}.corrupt-`));
      assert(quarantineFiles.length >= 1, 'corrupt vault quarantine file created');
      const quarantinePath = path.join(profile, quarantineFiles[0]);
      assertEqual(fs.readFileSync(quarantinePath, 'utf8'), corruptContent, 'quarantine preserves original bytes');
      const vault = await waitForVault(profile, appDataKeys, { timeout: 20000 });
      assertEqual(vault.version, 1, 'fresh valid vault created');
      assertEqual(vault.cipher, 'safeStorage', 'fresh vault cipher');
      const status = await cdp.evaluate('window.cems.getLockStatus()');
      assertEqual(status.pinEnabled, false, 'lock off on fresh vault');
      assertEqual(status.locked, false, 'unlocked on fresh vault');
      const marker = await cdp.evaluate("(async () => { await window.cems.vault.set('e2e.afterQuarantine', 'ok'); return window.cems.vault.get('e2e.afterQuarantine'); })()");
      assertEqual(marker, 'ok', 'recovered vault accepts writes');
      const stderr = app.getLogs().stderr;
      assert(stderr.includes('Vault file was corrupt') || stderr.includes('invalid JSON'), 'main log notes corrupt vault quarantine');
      cdp.consoleErrors.length = 0;
      await closeApp(app, 0);
    });
  } catch (error) {
    await captureFailureScreenshot(app, 'corrupt-vault');
    const logs = app.getLogs();
    console.error('--- corrupt vault stderr tail ---\n', logs.stderr.slice(-3000));
    if (!app.exited) await app.close();
    throw error;
  }
}

async function legacyMigrationScenario() {
  console.log('\n=== SCENARIO 4: Legacy v1.0.0 plaintext migration and secret/IndexedDB scrub ===');
  const profile = profileDir('legacy');
  const exports = exportDir('legacy');
  const legacyEnd = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 20);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  })();
  let legacyContract = null;
  const legacyEmail = {
    senderEmail: 'legacy-sender@cems.example',
    recipientEmail: 'legacy-recipient@cems.example',
    appName: 'CEMS Legacy',
    smtpHost: 'smtp.legacy.invalid',
    smtpPort: 587,
    encryption: 'TLS',
    smtpPassword: 'plaintext-password-123',
  };

  await step('seed legacy localStorage, IndexedDB and SMTP secrets in isolated profile', async () => {
    const app = await launchCems({ profileDir: profile, exportDir: exports });
    activeApp = app;
    try {
      const cdp = app.cdp;
      await waitBoot(cdp);
      await waitShell(cdp);
      await dismissNotificationPrompt(cdp);
      await waitForVault(profile, appDataKeys, { timeout: 15000 });
      const templateContract = await cdp.evaluate(`(async () => {
        const contracts = JSON.parse(await window.cems.vault.get('cems_contracts_registry_v1'));
        return contracts[0];
      })()`);
      legacyContract = {
        ...templateContract,
        id: 'C-LEGACY-1',
        referenceNumber: 'LEGACY/PROC/001',
        title: 'Legacy Migration Contract',
        vendorName: 'Legacy Vendor Ltd',
        department: 'Drilling',
        startDate: '2026-01-01',
        endDate: legacyEnd,
        managerEmail: 'legacy.manager@cems.example',
        status: 'Active',
        category: 'Legacy Agreement',
        description: 'Plaintext record created for migration testing.',
        riskLevel: 'Medium',
        reminderSchedule: [],
        documents: [],
        notes: [],
        milestones: [],
        auditLogs: [],
      };
      const seeded = await cdp.evaluate(`(async () => {
        localStorage.setItem('cems_contracts_registry_v1', ${JSON.stringify(JSON.stringify([legacyContract]))});
        localStorage.setItem('cems_reminder_thresholds_v1', ${JSON.stringify(JSON.stringify([45, 20, 5]))});
        localStorage.setItem('cems_email_config', ${JSON.stringify(JSON.stringify(legacyEmail))});
        localStorage.setItem('cems_smtp_config', JSON.stringify({ password: 'super-secret-smtp', host: 'smtp.legacy.invalid' }));
        localStorage.setItem('cems_mail_password_backup', 'mail-secret-value');
        localStorage.setItem('cems_nested_secret', JSON.stringify({ smtpPassword: 'nested-secret', note: 'must be scrubbed' }));
        localStorage.setItem('cems_dispatched_os_alerts_v1', JSON.stringify({ 'C-LEGACY-1': '2026-12-01' }));
        localStorage.setItem('cems_theme_pref', 'dark');
        await new Promise((resolve, reject) => {
          const request = indexedDB.open('cems_notifications_db', 1);
          request.onupgradeneeded = () => {
            const db = request.result;
            const store = db.createObjectStore('alerts');
            store.put({ contractId: 'C-LEGACY-1', title: 'Legacy Migration Contract' }, 'legacy-key');
          };
          request.onsuccess = () => {
            request.result.close();
            resolve(true);
          };
          request.onerror = () => reject(request.error);
        });
        return {
          keys: Object.keys(localStorage).sort(),
          idb: (await indexedDB.databases()).map((d) => d.name).sort(),
        };
      })()`);
      assert(seeded.keys.includes('cems_smtp_config'), 'legacy smtp key seeded');
      assert(seeded.idb.includes('cems_notifications_db'), 'legacy IDB seeded');
      await closeApp(app, 0);
    } catch (error) {
      await captureFailureScreenshot(app, 'legacy-seed');
      if (!app.exited) await app.close();
      throw error;
    }
  });

  await step('next boot migrates legacy values into vault, scrubs plaintext secrets and deletes legacy IDB', async () => {
    // Remove the vault created during seeding so the legacy localStorage data is the only source.
    if (fs.existsSync(vaultPath(profile))) fs.unlinkSync(vaultPath(profile));
    const app = await launchCems({ profileDir: profile, exportDir: exports });
    activeApp = app;
    try {
      const cdp = app.cdp;
      await waitBoot(cdp);
      await waitShell(cdp);
      await dismissNotificationPrompt(cdp);
      await waitForVault(profile, appDataKeys, { timeout: 20000 });
      await cdp.waitFor(
        `(() => {
          const keys = Object.keys(localStorage);
          return ${JSON.stringify(appDataKeys)}.every((key) => !keys.includes(key));
        })()`,
        { timeout: 15000, label: 'legacy app-data keys removed from localStorage' },
      );

      const state = await cdp.evaluate(`(async () => {
        const keys = Object.keys(localStorage).sort();
        const values = {};
        for (const key of keys) values[key] = localStorage.getItem(key);
        const vaultGet = async (key) => JSON.parse(await window.cems.vault.get(key));
        return {
          keys,
          values,
          idb: (await indexedDB.databases()).map((d) => d.name).sort(),
          contracts: await vaultGet('cems_contracts_registry_v1'),
          thresholds: await vaultGet('cems_reminder_thresholds_v1'),
          email: await vaultGet('cems_email_config'),
        };
      })()`);

      assertEqual(state.keys.join(','), 'cems_theme_pref', 'only benign non-secret preference remains in localStorage');
      assertEqual(state.values.cems_theme_pref, 'dark', 'benign preference preserved');
      for (const key of [
        'cems_smtp_config',
        'cems_mail_password_backup',
        'cems_nested_secret',
        'cems_dispatched_os_alerts_v1',
        ...appDataKeys,
      ]) {
        assert(!state.keys.includes(key), `legacy key removed: ${key}`);
      }
      assert(!state.idb.includes('cems_notifications_db'), 'legacy IndexedDB deleted');
      assertEqual(state.contracts.length, 1, 'legacy contract migrated');
      assertEqual(state.contracts[0].id, 'C-LEGACY-1', 'legacy contract id');
      assertEqual(state.contracts[0].title, 'Legacy Migration Contract', 'legacy contract title');
      assertEqual(state.contracts[0].endDate, legacyEnd, 'legacy contract end date');
      assertEqual(JSON.stringify(state.thresholds), JSON.stringify([45, 20, 5]), 'legacy thresholds migrated and sorted');
      assertEqual(JSON.stringify(Object.keys(state.email).sort()), JSON.stringify(['appName', 'recipientEmail', 'senderEmail']), 'legacy SMTP fields stripped from migrated preferences');
      assertEqual(state.email.senderEmail, 'legacy-sender@cems.example', 'legacy sender preserved');
      assertEqual(state.email.recipientEmail, 'legacy-recipient@cems.example', 'legacy recipient preserved');
      assertEqual(state.email.appName, 'CEMS Legacy', 'legacy app name preserved');

      const rawVault = readVaultRaw(profile);
      assert(!rawVault.includes('Legacy Migration Contract'), 'vault file has no plaintext contract title');
      assert(!rawVault.includes('plaintext-password-123'), 'vault file has no plaintext SMTP password');
      assert(!rawVault.includes('legacy-sender@cems.example'), 'vault file has no plaintext email preference');
      assert(!rawVault.includes('super-secret-smtp'), 'vault file has no plaintext secret');

      await clickNav(cdp, 'Contracts');
      await waitView(cdp, '#contracts-view');
      await waitText(cdp, 'Legacy Migration Contract');
      cdp.consoleErrors.length = 0;
      await closeApp(app, 0);
    } catch (error) {
      await captureFailureScreenshot(app, 'legacy-migration');
      const logs = app.getLogs();
      console.error('--- legacy stderr tail ---\n', logs.stderr.slice(-4000));
      if (!app.exited) await app.close();
      throw error;
    }
  });
}

async function main() {
  const start = Date.now();
  try {
    await freshProfileScenario();
    await tamperedLockScenario();
    await corruptVaultScenario();
    await legacyMigrationScenario();
    console.log(`\nALL E2E SCENARIOS PASSED (${passed.length} steps) in ${((Date.now() - start) / 1000).toFixed(1)}s`);
    console.log(`Artifacts: ${tempRoot}`);
    // Keep temp artifacts on success? They are isolated test data; clean up to avoid clutter.
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    } catch {
      // Cleanup best-effort.
    }
  } catch (error) {
    console.error('\nE2E FAILURE:', error && error.stack ? error.stack : error);
    console.error(`Artifacts kept: ${tempRoot}`);
    process.exitCode = 1;
  } finally {
    if (activeApp && !activeApp.exited) {
      await activeApp.close().catch(() => {});
    }
  }
}

await main();
