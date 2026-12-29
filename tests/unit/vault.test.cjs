'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vault = require('../../electron/vault.cjs');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

/**
 * Small reversible fake of Electron safeStorage. It deliberately produces
 * ciphertext that does not contain plaintext, so tests can assert the vault
 * never writes plaintext app data to disk.
 */
function createFakeSafeStorage(options = {}) {
  let available = options.available !== false;
  const encrypt = (plain) => {
    if (!available) throw new Error('safeStorage unavailable');
    const bytes = Buffer.from(String(plain), 'utf8');
    const out = Buffer.alloc(bytes.length + 4);
    out.write('ENC:', 0, 'ascii');
    for (let i = 0; i < bytes.length; i += 1) out[i + 4] = bytes[i] ^ 0x5a;
    return out;
  };
  const decrypt = (buffer) => {
    if (!available) throw new Error('safeStorage unavailable');
    if (!Buffer.isBuffer(buffer) || buffer.length < 4 || buffer.subarray(0, 4).toString('ascii') !== 'ENC:') {
      throw new Error('bad ciphertext');
    }
    const out = Buffer.alloc(buffer.length - 4);
    for (let i = 4; i < buffer.length; i += 1) out[i - 4] = buffer[i] ^ 0x5a;
    return out.toString('utf8');
  };
  return {
    isEncryptionAvailable: () => available,
    encryptString: encrypt,
    decryptString: decrypt,
    setAvailable(next) {
      available = Boolean(next);
    },
  };
}

function initVault(dir, safeStorage) {
  return vault.init({ userDataPath: dir, safeStorage });
}

test('vault encrypts values on disk, round-trips, and uses reserved lock key', () => {
  const dir = makeTempDir('cems-vault-');
  const storage = createFakeSafeStorage();
  const initResult = initVault(dir, storage);
  assert.equal(initResult.encryptionAvailable, true);
  assert.equal(vault.isEncryptionAvailable(), true);

  const payload = JSON.stringify([{ id: 'c-1', title: 'Secret Contract', secret: 'TOPSECRET-123' }]);
  assert.equal(vault.set('cems_contracts_registry_v1', payload), true);
  const vaultPath = path.join(dir, vault.VAULT_FILE_NAME);
  const raw = fs.readFileSync(vaultPath, 'utf8');
  assert.equal(raw.includes('TOPSECRET-123'), false);
  assert.equal(raw.includes('Secret Contract'), false);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.version, 1);
  assert.equal(parsed.cipher, 'safeStorage');
  assert.ok(parsed.items.cems_contracts_registry_v1);

  // Reserved key must not be reachable through the renderer-facing API.
  assert.throws(() => vault.get(vault.LOCK_KEY), (error) => error.code === 'VAULT_RESERVED_KEY');
  assert.throws(() => vault.set(vault.LOCK_KEY, 'x'), (error) => error.code === 'VAULT_RESERVED_KEY');
  assert.throws(() => vault.remove(vault.LOCK_KEY), (error) => error.code === 'VAULT_RESERVED_KEY');
  assert.throws(() => vault.get('__proto__'), (error) => error.code === 'VAULT_INVALID_KEY');
  assert.throws(() => vault.set('bad key', 'x'), (error) => error.code === 'VAULT_INVALID_KEY');
  assert.throws(() => vault.set('valid', 42), (error) => error.code === 'VAULT_INVALID_VALUE');

  assert.equal(vault.setInternal(vault.LOCK_KEY, JSON.stringify({ enabled: false })), true);
  assert.equal(vault.getInternal(vault.LOCK_KEY), JSON.stringify({ enabled: false }));

  // clear() removes app data but preserves the reserved lock entry.
  vault.set('temp-key', 'temp-value');
  vault.clear();
  assert.equal(vault.get('temp-key'), null);
  assert.equal(vault.get('cems_contracts_registry_v1'), null);
  assert.equal(vault.getInternal(vault.LOCK_KEY), JSON.stringify({ enabled: false }));

  // Re-init loads persisted entries.
  vault.set('persisted', 'value-1');
  initVault(dir, storage);
  assert.equal(vault.get('persisted'), 'value-1');
  assert.equal(vault.getInternal(vault.LOCK_KEY), JSON.stringify({ enabled: false }));

  // Removing via renderer-facing API works for normal keys.
  vault.remove('persisted');
  assert.equal(vault.get('persisted'), null);
});

test('vault fails closed when safeStorage is unavailable and does not touch files', () => {
  const dir = makeTempDir('cems-vault-offline-');
  const storage = createFakeSafeStorage({ available: false });
  const result = initVault(dir, storage);
  assert.equal(result.encryptionAvailable, false);
  assert.equal(vault.isEncryptionAvailable(), false);
  assert.throws(() => vault.set('k', 'v'), (error) => error.code === 'VAULT_UNAVAILABLE');
  assert.throws(() => vault.get('k'), (error) => error.code === 'VAULT_UNAVAILABLE');
  assert.equal(fs.existsSync(path.join(dir, vault.VAULT_FILE_NAME)), false);

  // If the safeStorage backend becomes unavailable later, existing values also fail closed.
  const dir2 = makeTempDir('cems-vault-later-');
  const storage2 = createFakeSafeStorage();
  initVault(dir2, storage2);
  vault.set('k', 'v');
  storage2.setAvailable(false);
  assert.equal(vault.isEncryptionAvailable(), false);
  assert.throws(() => vault.get('k'), (error) => error.code === 'VAULT_UNAVAILABLE');
  storage2.setAvailable(true);
  assert.equal(vault.get('k'), 'v');
});

test('corrupt vault file is quarantined and app starts empty', () => {
  const dir = makeTempDir('cems-vault-corrupt-');
  const vaultPath = path.join(dir, vault.VAULT_FILE_NAME);
  const corruptContent = '{ this is not valid json';
  fs.writeFileSync(vaultPath, corruptContent, 'utf8');
  const storage = createFakeSafeStorage();

  const result = initVault(dir, storage);
  assert.equal(result.encryptionAvailable, true);
  assert.equal(fs.existsSync(vaultPath), false);
  const files = fs.readdirSync(dir);
  const quarantined = files.filter((name) => name.startsWith(`${vault.VAULT_FILE_NAME}.corrupt-`));
  assert.equal(quarantined.length, 1);
  assert.equal(fs.readFileSync(path.join(dir, quarantined[0]), 'utf8'), corruptContent);
  assert.equal(vault.get('anything'), null);

  // New writes work again and create a fresh valid vault file.
  assert.equal(vault.set('fresh', 'ok'), true);
  assert.equal(vault.get('fresh'), 'ok');
});

test('invalid vault structure or entry ciphertext is quarantined', () => {
  const cases = [
    '',
    '{"version":1,"cipher":"safeStorage","items":[]}',
    '{"version":2,"cipher":"safeStorage","items":{}}',
    '{"version":1,"cipher":"wrong","items":{}}',
    '{"version":1,"cipher":"safeStorage","items":{"key":"not base64!"}}',
    '{"version":1,"cipher":"safeStorage","items":{"__proto__":"QUJD"}}',
  ];
  for (const content of cases) {
    const dir = makeTempDir('cems-vault-structure-');
    const vaultPath = path.join(dir, vault.VAULT_FILE_NAME);
    fs.writeFileSync(vaultPath, content, 'utf8');
    initVault(dir, createFakeSafeStorage());
    assert.equal(fs.existsSync(vaultPath), false, `vault file should be quarantined for ${JSON.stringify(content)}`);
    const quarantined = fs.readdirSync(dir).filter((name) => name.startsWith(`${vault.VAULT_FILE_NAME}.corrupt-`));
    assert.equal(quarantined.length, 1, `expected quarantine for ${JSON.stringify(content)}`);
    assert.equal(vault.get('key'), null);
  }
});

test('quarantine naming avoids overwriting previous corrupt copies', () => {
  const dir = makeTempDir('cems-vault-quarantine-');
  const vaultPath = path.join(dir, vault.VAULT_FILE_NAME);
  fs.writeFileSync(vaultPath, 'bad-1', 'utf8');
  initVault(dir, createFakeSafeStorage());
  fs.writeFileSync(vaultPath, 'bad-2', 'utf8');
  initVault(dir, createFakeSafeStorage());
  const quarantined = fs.readdirSync(dir).filter((name) => name.startsWith(`${vault.VAULT_FILE_NAME}.corrupt-`));
  assert.equal(quarantined.length, 2);
});

test('lock helpers validate PIN, hash with PBKDF2, and parse config safely', () => {
  assert.equal(vault.validatePinFormat('1234'), true);
  assert.equal(vault.validatePinFormat('123456789012'), true);
  assert.equal(vault.validatePinFormat('123'), false);
  assert.equal(vault.validatePinFormat('1234567890123'), false);
  assert.equal(vault.validatePinFormat('12a4'), false);
  assert.equal(vault.validatePinFormat(1234), false);
  assert.equal(vault.validatePinFormat(' 1234 '), false);

  const creds = vault.createPinCredentials('482913');
  assert.equal(Buffer.from(creds.salt, 'base64').length, 16);
  assert.equal(Buffer.from(creds.hash, 'base64').length, 32);
  assert.equal(creds.iterations, 210000);
  assert.notEqual(creds.salt, '482913');
  assert.equal(creds.hash.includes('482913'), false);

  const config = {
    version: 1,
    enabled: true,
    salt: creds.salt,
    hash: creds.hash,
    iterations: vault.LOCK_ITERATIONS,
    autoLockMinutes: 5,
  };
  assert.equal(vault.verifyPinAgainstConfig('482913', config), true);
  assert.equal(vault.verifyPinAgainstConfig('482914', config), false);
  assert.equal(vault.verifyPinAgainstConfig('482913', { ...config, enabled: false }), false);
  assert.equal(vault.verifyPinAgainstConfig('482913', { ...config, hash: '' }), false);

  const parsed = vault.parseLockConfig(JSON.stringify(config));
  assert.deepEqual(parsed, config);
  const disabled = vault.parseLockConfig(
    JSON.stringify({ ...config, enabled: false, salt: null, hash: null })
  );
  assert.equal(disabled.enabled, false);
  assert.equal(disabled.salt, null);
  assert.equal(disabled.autoLockMinutes, 5);

  assert.equal(vault.parseLockConfig(null), null);
  assert.equal(vault.parseLockConfig('not json'), null);
  assert.equal(vault.parseLockConfig([]), null);
  assert.equal(vault.parseLockConfig(JSON.stringify({ ...config, enabled: true, salt: null })), null);
  assert.equal(vault.parseLockConfig(JSON.stringify({ ...config, enabled: true, hash: 'abc' })), null);
  assert.equal(vault.parseLockConfig(JSON.stringify({ ...config, iterations: 1 })), null);
  assert.equal(vault.parseLockConfig(JSON.stringify({ ...config, version: 2 })), null);
  assert.equal(vault.parseLockConfig(JSON.stringify({ ...config, autoLockMinutes: 7 })), null);
  assert.equal(vault.parseLockConfig(JSON.stringify({ ...config, enabled: 'yes' })), null);

  assert.deepEqual(vault.AUTO_LOCK_OPTIONS, [0, 1, 5, 15, 30]);
  assert.equal(vault.DEFAULT_AUTO_LOCK_MINUTES, 5);
  assert.equal(vault.normalizeAutoLockMinutes(0), 0);
  assert.equal(vault.normalizeAutoLockMinutes('15'), 15);
  assert.equal(vault.normalizeAutoLockMinutes(5), 5);
  assert.equal(vault.normalizeAutoLockMinutes(7), null);
  assert.equal(vault.normalizeAutoLockMinutes(-1), null);
  assert.equal(vault.normalizeAutoLockMinutes(NaN), null);
  assert.equal(vault.createDefaultLockConfig().enabled, false);
  assert.equal(vault.createDefaultLockConfig(0).autoLockMinutes, 0);
  assert.equal(vault.createDefaultLockConfig(999).autoLockMinutes, 5);
});

test('vault value limit is 128 MB and oversized values are rejected before writing', () => {
  const dir = makeTempDir('cems-vault-size-');
  initVault(dir, createFakeSafeStorage());
  const tooLarge = 'x'.repeat(vault.MAX_VALUE_BYTES + 1);
  assert.throws(() => vault.set('big', tooLarge), (error) => error.code === 'VAULT_VALUE_TOO_LARGE');
  assert.equal(vault.get('big'), null);
  assert.equal(fs.existsSync(path.join(dir, vault.VAULT_FILE_NAME)), false);
});
