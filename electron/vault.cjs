'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const VAULT_FILE_NAME = 'cems-vault.json';
const VAULT_VERSION = 1;
const VAULT_CIPHER = 'safeStorage';
const MAX_KEY_LENGTH = 80;
const KEY_PATTERN = /^[A-Za-z0-9_.:-]+$/;
const MAX_VALUE_BYTES = 128 * 1024 * 1024;
const LOCK_KEY = 'cems_app_lock_v1';
const RESERVED_KEYS = new Set([LOCK_KEY]);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const PIN_REGEX = /^\d{4,12}$/;
const PIN_SALT_BYTES = 16;
const PIN_HASH_BYTES = 32;
const LOCK_ITERATIONS = 210000;
const AUTO_LOCK_OPTIONS = Object.freeze([0, 1, 5, 15, 30]);
const DEFAULT_AUTO_LOCK_MINUTES = 5;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30 * 1000;

class VaultError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'VaultError';
    this.code = code || 'VAULT_ERROR';
  }
}

let initialized = false;
let userDataPath = null;
let vaultFilePath = null;
let safeStorageImpl = null;
let encryptionAvailable = false;
let items = createItems();

function createItems() {
  return Object.create(null);
}

function cloneItems(source) {
  const copy = createItems();
  for (const key of Object.keys(source)) copy[key] = source[key];
  return copy;
}

function getElectronSafeStorage() {
  try {
    // Required lazily so pure helpers can be unit-tested outside Electron.
    // eslint-disable-next-line global-require
    const electron = require('electron');
    if (electron && typeof electron === 'object' && electron.safeStorage) return electron.safeStorage;
  } catch {
    // Ignore: handled by caller as unavailable.
  }
  return null;
}

function getElectronUserDataPath() {
  try {
    // eslint-disable-next-line global-require
    const electron = require('electron');
    if (electron && typeof electron === 'object' && electron.app) return electron.app.getPath('userData');
  } catch {
    // Ignore.
  }
  return null;
}

function checkSafeStorageAvailable() {
  if (!safeStorageImpl) return false;
  try {
    return Boolean(safeStorageImpl.isEncryptionAvailable());
  } catch {
    return false;
  }
}

function isEncryptionAvailable() {
  return Boolean(initialized && encryptionAvailable && checkSafeStorageAvailable());
}

function assertEncryptionAvailable() {
  if (!initialized) {
    throw new VaultError('Encrypted vault has not been initialized.', 'VAULT_NOT_INITIALIZED');
  }
  if (!encryptionAvailable || !checkSafeStorageAvailable()) {
    throw new VaultError(
      'Encrypted vault is unavailable on this system (Electron safeStorage encryption is not available).',
      'VAULT_UNAVAILABLE',
    );
  }
}

function validateKey(key, options = {}) {
  if (typeof key !== 'string') {
    throw new VaultError('Invalid vault key: must be a string.', 'VAULT_INVALID_KEY');
  }
  if (key.length < 1 || key.length > MAX_KEY_LENGTH || !KEY_PATTERN.test(key)) {
    throw new VaultError(
      `Invalid vault key: must be 1-${MAX_KEY_LENGTH} characters matching /^[A-Za-z0-9_.:-]+$/.`,
      'VAULT_INVALID_KEY',
    );
  }
  const lower = key.toLowerCase();
  if (FORBIDDEN_KEYS.has(key) || FORBIDDEN_KEYS.has(lower)) {
    throw new VaultError('Invalid vault key: reserved property name.', 'VAULT_INVALID_KEY');
  }
  if (!options.allowReserved && RESERVED_KEYS.has(key)) {
    throw new VaultError(`Vault key is reserved: ${key}`, 'VAULT_RESERVED_KEY');
  }
  return key;
}

function validateValue(value) {
  if (typeof value !== 'string') {
    throw new VaultError('Invalid vault value: must be a string.', 'VAULT_INVALID_VALUE');
  }
  if (Buffer.byteLength(value, 'utf8') > MAX_VALUE_BYTES) {
    throw new VaultError('Invalid vault value: exceeds 128 MB limit.', 'VAULT_VALUE_TOO_LARGE');
  }
  return value;
}

function encryptValue(value) {
  assertEncryptionAvailable();
  let encrypted;
  try {
    encrypted = safeStorageImpl.encryptString(value);
  } catch (error) {
    throw new VaultError(
      `Failed to encrypt vault value: ${error && error.message ? error.message : 'unknown error'}`,
      'VAULT_ENCRYPT_FAILED',
    );
  }
  if (!encrypted || (typeof encrypted !== 'string' && !Buffer.isBuffer(encrypted) && !(encrypted instanceof Uint8Array))) {
    throw new VaultError('Failed to encrypt vault value: invalid ciphertext.', 'VAULT_ENCRYPT_FAILED');
  }
  const buffer = Buffer.isBuffer(encrypted) ? encrypted : Buffer.from(encrypted);
  if (buffer.length === 0) {
    throw new VaultError('Failed to encrypt vault value: empty ciphertext.', 'VAULT_ENCRYPT_FAILED');
  }
  return buffer.toString('base64');
}

function decryptValue(key, ciphertextBase64) {
  assertEncryptionAvailable();
  if (typeof ciphertextBase64 !== 'string' || ciphertextBase64.length === 0) {
    throw new VaultError(`Vault entry for "${key}" has invalid ciphertext.`, 'VAULT_DECRYPT_FAILED');
  }
  try {
    const cipherBuffer = Buffer.from(ciphertextBase64, 'base64');
    const plain = safeStorageImpl.decryptString(cipherBuffer);
    if (typeof plain !== 'string') {
      throw new Error('decrypted value was not a string');
    }
    return plain;
  } catch (error) {
    throw new VaultError(
      `Failed to decrypt vault value for "${key}": ${error && error.message ? error.message : 'unknown error'}`,
      'VAULT_DECRYPT_FAILED',
    );
  }
}

function isValidCiphertextString(value) {
  return typeof value === 'string' && value.length > 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function nextCorruptPath(basePath) {
  const stamp = Date.now();
  let candidate = `${basePath}.corrupt-${stamp}`;
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = `${basePath}.corrupt-${stamp}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function resetToEmpty() {
  items = createItems();
}

function quarantineCorruptVault(reason) {
  try {
    if (vaultFilePath && fs.existsSync(vaultFilePath)) {
      const corruptPath = nextCorruptPath(vaultFilePath);
      fs.renameSync(vaultFilePath, corruptPath);
      console.warn(`[CEMS][vault] Vault file was corrupt (${reason}); moved to ${corruptPath} and started with an empty vault.`);
      return;
    }
  } catch (error) {
    console.warn(
      `[CEMS][vault] Vault file was corrupt (${reason}) and could not be quarantined: ${
        error && error.message ? error.message : 'unknown error'
      }. Starting with an empty vault.`,
    );
    return;
  }
  console.warn(`[CEMS][vault] Vault file was corrupt (${reason}); started with an empty vault.`);
}

function loadStateFromDisk() {
  resetToEmpty();
  if (!vaultFilePath || !fs.existsSync(vaultFilePath)) return;

  let rawText;
  try {
    rawText = fs.readFileSync(vaultFilePath, 'utf8');
  } catch (error) {
    console.warn(
      `[CEMS][vault] Unable to read vault file: ${error && error.message ? error.message : 'unknown error'}. Starting with an empty vault.`,
    );
    return;
  }

  if (rawText.trim().length === 0) {
    quarantineCorruptVault('empty file');
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (error) {
    quarantineCorruptVault(`invalid JSON: ${error && error.message ? error.message : 'parse error'}`);
    return;
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    parsed.version !== VAULT_VERSION ||
    parsed.cipher !== VAULT_CIPHER ||
    !parsed.items ||
    typeof parsed.items !== 'object' ||
    Array.isArray(parsed.items)
  ) {
    quarantineCorruptVault('invalid vault structure');
    return;
  }

  const loaded = createItems();
  try {
    for (const key of Object.keys(parsed.items)) {
      validateKey(key, { allowReserved: true });
      const ciphertext = parsed.items[key];
      if (!isValidCiphertextString(ciphertext)) {
        throw new VaultError(`Vault entry for "${key}" has invalid ciphertext.`, 'VAULT_CORRUPT');
      }
      loaded[key] = ciphertext;
    }
  } catch (error) {
    quarantineCorruptVault(`invalid vault entry: ${error && error.message ? error.message : 'unknown error'}`);
    resetToEmpty();
    return;
  }
  items = loaded;
}

function writeFileAtomic(targetPath, content) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(targetPath)}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
  );

  fs.writeFileSync(tmpPath, content, { encoding: 'utf8', mode: 0o600 });
  try {
    fs.renameSync(tmpPath, targetPath);
  } catch (error) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup failures.
    }
    if (process.platform === 'win32' && error && ['EPERM', 'EACCES', 'EEXIST'].includes(error.code)) {
      // Windows can reject rename-over-existing when another process holds a handle.
      // Move the previous file aside first, then put the new file in place.
      const backupPath = path.join(
        dir,
        `.${path.basename(targetPath)}.bak-${process.pid}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      );
      let movedExisting = false;
      try {
        if (fs.existsSync(targetPath)) {
          fs.renameSync(targetPath, backupPath);
          movedExisting = true;
        }
        fs.renameSync(tmpPath, targetPath);
        if (movedExisting) {
          try {
            fs.unlinkSync(backupPath);
          } catch {
            // Ignore backup cleanup failures.
          }
        }
        return;
      } catch (fallbackError) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // Ignore.
        }
        if (movedExisting) {
          try {
            if (!fs.existsSync(targetPath)) fs.renameSync(backupPath, targetPath);
          } catch {
            // Ignore restore failures.
          }
        }
        throw fallbackError;
      }
    }
    throw error;
  }
}

function saveState(nextItems) {
  assertEncryptionAvailable();
  const payload = {
    version: VAULT_VERSION,
    cipher: VAULT_CIPHER,
    items: {},
  };
  for (const key of Object.keys(nextItems).sort()) {
    payload.items[key] = nextItems[key];
  }
  writeFileAtomic(vaultFilePath, `${JSON.stringify(payload, null, 2)}\n`);
}

function commitItems(nextItems) {
  const previous = items;
  items = nextItems;
  try {
    saveState(nextItems);
  } catch (error) {
    items = previous;
    throw error;
  }
}

function init(options = {}) {
  const resolvedUserDataPath =
    typeof options.userDataPath === 'string' && options.userDataPath.trim()
      ? path.resolve(options.userDataPath)
      : getElectronUserDataPath();

  if (!resolvedUserDataPath) {
    throw new VaultError('Unable to resolve userData directory for vault.', 'VAULT_NOT_INITIALIZED');
  }

  userDataPath = resolvedUserDataPath;
  vaultFilePath = path.join(userDataPath, VAULT_FILE_NAME);
  safeStorageImpl = options.safeStorage || getElectronSafeStorage();
  encryptionAvailable = checkSafeStorageAvailable();
  initialized = true;

  if (!encryptionAvailable) {
    // Fail closed: never read/write plaintext and never touch the encrypted file.
    resetToEmpty();
    console.warn('[CEMS][vault] Electron safeStorage encryption is unavailable; encrypted vault is disabled.');
    return { vaultPath: vaultFilePath, encryptionAvailable: false };
  }

  loadStateFromDisk();
  return { vaultPath: vaultFilePath, encryptionAvailable: true };
}

function getInternal(key) {
  validateKey(key, { allowReserved: true });
  assertEncryptionAvailable();
  if (!Object.prototype.hasOwnProperty.call(items, key)) return null;
  return decryptValue(key, items[key]);
}

function setInternal(key, value) {
  validateKey(key, { allowReserved: true });
  validateValue(value);
  assertEncryptionAvailable();
  const ciphertext = encryptValue(value);
  const nextItems = cloneItems(items);
  nextItems[key] = ciphertext;
  commitItems(nextItems);
  return true;
}

function removeInternal(key) {
  validateKey(key, { allowReserved: true });
  assertEncryptionAvailable();
  if (!Object.prototype.hasOwnProperty.call(items, key)) return true;
  const nextItems = cloneItems(items);
  delete nextItems[key];
  commitItems(nextItems);
  return true;
}

function get(key) {
  validateKey(key);
  return getInternal(key);
}

function set(key, value) {
  validateKey(key);
  validateValue(value);
  return setInternal(key, value);
}

function remove(key) {
  validateKey(key);
  return removeInternal(key);
}

function clear() {
  assertEncryptionAvailable();
  const nextItems = createItems();
  const keys = Object.keys(items);
  let changed = false;
  for (const key of keys) {
    if (RESERVED_KEYS.has(key)) {
      nextItems[key] = items[key];
    } else {
      changed = true;
    }
  }
  if (changed) commitItems(nextItems);
  return true;
}

function getVaultPath() {
  return vaultFilePath;
}

function getUserDataPath() {
  return userDataPath;
}

// ---------------------------------------------------------------------------
// App lock pure helpers (node:crypto only; used by main.cjs and unit tests)
// ---------------------------------------------------------------------------

function validatePinFormat(pin) {
  return typeof pin === 'string' && PIN_REGEX.test(pin);
}

function normalizeAutoLockMinutes(minutes) {
  let numeric = minutes;
  if (typeof minutes === 'string' && /^\d+$/.test(minutes.trim())) {
    numeric = Number(minutes.trim());
  }
  if (typeof numeric !== 'number' || !Number.isInteger(numeric) || !AUTO_LOCK_OPTIONS.includes(numeric)) {
    return null;
  }
  return numeric;
}

function createDefaultLockConfig(autoLockMinutes = DEFAULT_AUTO_LOCK_MINUTES) {
  const normalizedMinutes = normalizeAutoLockMinutes(autoLockMinutes);
  return {
    version: 1,
    enabled: false,
    salt: null,
    hash: null,
    iterations: LOCK_ITERATIONS,
    autoLockMinutes: normalizedMinutes === null ? DEFAULT_AUTO_LOCK_MINUTES : normalizedMinutes,
  };
}

function derivePinHash(pin, saltBuffer) {
  return crypto.pbkdf2Sync(pin, saltBuffer, LOCK_ITERATIONS, PIN_HASH_BYTES, 'sha256');
}

function createPinCredentials(pin) {
  if (!validatePinFormat(pin)) {
    throw new VaultError('PIN must be 4 to 12 digits.', 'PIN_INVALID');
  }
  const salt = crypto.randomBytes(PIN_SALT_BYTES);
  const hash = derivePinHash(pin, salt);
  return {
    salt: salt.toString('base64'),
    hash: hash.toString('base64'),
    iterations: LOCK_ITERATIONS,
  };
}

function decodeStrictBase64(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  try {
    return Buffer.from(value, 'base64');
  } catch {
    return null;
  }
}

function verifyPinAgainstConfig(pin, config) {
  if (!validatePinFormat(pin) || !config || config.enabled !== true) return false;
  try {
    const salt = decodeStrictBase64(config.salt);
    const expectedHash = decodeStrictBase64(config.hash);
    if (!salt || !expectedHash) return false;
    if (salt.length !== PIN_SALT_BYTES || expectedHash.length !== PIN_HASH_BYTES) return false;
    const actualHash = derivePinHash(pin, salt);
    if (actualHash.length !== expectedHash.length) return false;
    return crypto.timingSafeEqual(actualHash, expectedHash);
  } catch {
    return false;
  }
}

function parseLockConfig(raw) {
  if (raw === null || raw === undefined) return null;
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.version !== 1) return null;
  if (typeof parsed.enabled !== 'boolean') return null;
  if (parsed.iterations !== LOCK_ITERATIONS) return null;

  const minutes = normalizeAutoLockMinutes(parsed.autoLockMinutes);
  if (minutes === null) return null;

  if (parsed.enabled) {
    const salt = decodeStrictBase64(parsed.salt);
    const hash = decodeStrictBase64(parsed.hash);
    if (!salt || !hash) return null;
    if (salt.length !== PIN_SALT_BYTES || hash.length !== PIN_HASH_BYTES) return null;
    return {
      version: 1,
      enabled: true,
      salt: parsed.salt,
      hash: parsed.hash,
      iterations: LOCK_ITERATIONS,
      autoLockMinutes: minutes,
    };
  }

  return {
    version: 1,
    enabled: false,
    salt: null,
    hash: null,
    iterations: LOCK_ITERATIONS,
    autoLockMinutes: minutes,
  };
}

module.exports = {
  // Vault IPC-facing API
  init,
  get,
  set,
  remove,
  clear,
  getInternal,
  setInternal,
  removeInternal,
  getVaultPath,
  getUserDataPath,
  isEncryptionAvailable,
  // Constants / helpers
  VAULT_FILE_NAME,
  LOCK_KEY,
  RESERVED_KEYS,
  MAX_VALUE_BYTES,
  MAX_KEY_LENGTH,
  PIN_REGEX,
  PIN_SALT_BYTES,
  PIN_HASH_BYTES,
  LOCK_ITERATIONS,
  AUTO_LOCK_OPTIONS,
  DEFAULT_AUTO_LOCK_MINUTES,
  MAX_FAILED_ATTEMPTS,
  LOCKOUT_MS,
  VaultError,
  validateKey,
  validateValue,
  validatePinFormat,
  normalizeAutoLockMinutes,
  createDefaultLockConfig,
  derivePinHash,
  createPinCredentials,
  verifyPinAgainstConfig,
  parseLockConfig,
};
