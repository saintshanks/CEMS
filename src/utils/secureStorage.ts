/**
 * Storage client for CEMS app data.
 *
 * - Windows desktop (Electron): every persisted value goes through the
 *   encrypted vault exposed by the preload bridge (`window.cems.vault`), which
 *   encrypts values with Electron `safeStorage` (Windows DPAPI). The renderer
 *   never writes app data to plaintext `localStorage` when the desktop bridge
 *   is present; if the vault is unavailable the app keeps changes in memory
 *   for the session and shows a visible warning. If the preload bridge is
 *   missing in an Electron renderer, storage fails closed (no browser fallback).
 * - Web / mobile builds: falls back to `localStorage` (documented limitation:
 *   browser storage is not encrypted by CEMS).
 *
 * Legacy `localStorage` keys from v1.0.0 keep their names so existing installs
 * migrate in place: values are read, sanitized, written to the vault first and
 * only then removed from `localStorage`.
 */
import { Contract, EmailConfig } from '../types';
import { getDesktopBridge, isDesktopBridgeMissing, isDesktopRuntime } from './desktopBridge';

export const STORAGE_KEYS = {
  contracts: 'cems_contracts_registry_v1',
  thresholds: 'cems_reminder_thresholds_v1',
  emailConfig: 'cems_email_config',
} as const;

export type AppDataKey = keyof typeof STORAGE_KEYS;

const APP_DATA_KEYS: AppDataKey[] = ['contracts', 'thresholds', 'emailConfig'];

export const LEGACY_NOTIFICATION_DB_NAME = 'cems_notifications_db';
const LEGACY_DISPATCHED_ALERTS_KEY = 'cems_dispatched_os_alerts_v1';
const LEGACY_DISPATCHED_ALERTS_DB = 'cems_notifications_db';

export const DEFAULT_THRESHOLDS: ReadonlyArray<number> = [30, 15, 7, 3, 1];

export const DEFAULT_EMAIL_CONFIG: EmailConfig = {
  senderEmail: 'notifications@cems.example',
  recipientEmail: 'contracts@cems.example',
  appName: 'CEMS',
};

export interface AppDataLoadResult {
  contracts: Contract[] | null;
  thresholds: number[] | null;
  emailConfig: EmailConfig | null;
  /** Keys that were migrated from legacy localStorage into the encrypted vault. */
  migrated: string[];
  /** Human-readable, non-fatal problems to surface in the UI. */
  warnings: string[];
  /** False when desktop vault reads/writes are unavailable (in-memory session only). */
  persistenceAvailable: boolean;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanEmail(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().slice(0, 254);
  return EMAIL_PATTERN.test(trimmed) ? trimmed : fallback;
}

function cleanAppName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().replace(/\s+/g, ' ').slice(0, 80);
  return trimmed || fallback;
}

/**
 * Normalizes any stored/legacy reminder configuration into the trimmed shape.
 * Legacy SMTP fields (`smtpHost`, `smtpPort`, `encryption`, `smtpPassword`) and
 * any unknown keys are always dropped.
 */
export function sanitizeEmailConfig(input: unknown): EmailConfig {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  return {
    senderEmail: cleanEmail(source.senderEmail, DEFAULT_EMAIL_CONFIG.senderEmail),
    recipientEmail: cleanEmail(source.recipientEmail, DEFAULT_EMAIL_CONFIG.recipientEmail),
    appName: cleanAppName(source.appName, DEFAULT_EMAIL_CONFIG.appName),
  };
}

/** Normalizes reminder thresholds to unique integers between 1 and 365, sorted descending. */
export function sanitizeThresholds(input: unknown): number[] | null {
  if (!Array.isArray(input)) return null;
  const cleaned = new Set<number>();
  for (const raw of input) {
    const value = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
    if (Number.isFinite(value) && value >= 1 && value <= 365) {
      cleaned.add(Math.round(value));
    }
  }
  if (input.length > 0 && cleaned.size === 0) return null;
  return Array.from(cleaned).sort((a, b) => b - a);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

/** Validates stored contracts record by record, filling safe defaults for missing collections. */
export function sanitizeContracts(input: unknown): Contract[] | null {
  if (!Array.isArray(input)) return null;
  const contracts: Contract[] = [];

  for (const item of input) {
    if (!isRecord(item)) continue;
    const id = asString(item.id).trim();
    const title = asString(item.title).trim();
    const endDate = asString(item.endDate).trim();
    if (!id || !endDate) continue;

    const status = asString(item.status, 'Active') as Contract['status'];
    const riskLevel: Contract['riskLevel'] =
      item.riskLevel === 'Low' || item.riskLevel === 'High' ? item.riskLevel : 'Medium';

    contracts.push({
      ...(item as unknown as Contract),
      id,
      referenceNumber: asString(item.referenceNumber, id),
      title: title || 'Untitled contract',
      vendorName: asString(item.vendorName),
      department: asString(item.department),
      startDate: asString(item.startDate),
      endDate,
      managerEmail: typeof item.managerEmail === 'string' && item.managerEmail.trim() ? item.managerEmail.trim() : undefined,
      status: status || 'Active',
      category: asString(item.category, 'General'),
      description: asString(item.description),
      riskLevel,
      reminderSchedule: Array.isArray(item.reminderSchedule) ? (item.reminderSchedule as Contract['reminderSchedule']) : [],
      documents: Array.isArray(item.documents) ? (item.documents as Contract['documents']) : [],
      notes: Array.isArray(item.notes) ? (item.notes as Contract['notes']) : [],
      milestones: Array.isArray(item.milestones) ? (item.milestones as Contract['milestones']) : [],
      auditLogs: Array.isArray(item.auditLogs) ? (item.auditLogs as Contract['auditLogs']) : [],
    });
  }

  return contracts;
}

function parseStoredValue(key: AppDataKey, raw: string): { ok: true; value: Contract[] | number[] | EmailConfig } | { ok: false } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (key === 'contracts') {
      const contracts = sanitizeContracts(parsed);
      return contracts ? { ok: true, value: contracts } : { ok: false };
    }
    if (key === 'thresholds') {
      const thresholds = sanitizeThresholds(parsed);
      return thresholds ? { ok: true, value: thresholds } : { ok: false };
    }
    return { ok: true, value: sanitizeEmailConfig(parsed) };
  } catch {
    return { ok: false };
  }
}

function assignLoaded(result: AppDataLoadResult, key: AppDataKey, value: Contract[] | number[] | EmailConfig): void {
  if (key === 'contracts') result.contracts = value as Contract[];
  else if (key === 'thresholds') result.thresholds = value as number[];
  else result.emailConfig = value as EmailConfig;
}

function keyLabel(key: AppDataKey): string {
  return key === 'emailConfig' ? 'reminder preferences' : key;
}

function addWarning(result: AppDataLoadResult, message: string): void {
  if (!result.warnings.includes(message)) result.warnings.push(message);
}

function safeLocalGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeLocalRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    // Storage may be disabled; nothing else to clean.
  }
}

async function loadFromDesktopVault(result: AppDataLoadResult): Promise<void> {
  const vault = getDesktopBridge()?.vault;
  if (!vault) {
    result.persistenceAvailable = false;
    addWarning(
      result,
      'Encrypted desktop storage is not available in this build. Changes made now stay in memory for this session only.',
    );
    return;
  }

  for (const key of APP_DATA_KEYS) {
    const storageKey = STORAGE_KEYS[key];

    let vaultRaw: string | null = null;
    try {
      vaultRaw = await vault.get(storageKey);
    } catch {
      result.persistenceAvailable = false;
      addWarning(
        result,
        'The encrypted vault could not be read. Changes made now stay in memory for this session only.',
      );
      return;
    }

    if (typeof vaultRaw === 'string' && vaultRaw.length > 0) {
      const parsed = parseStoredValue(key, vaultRaw);
      if (parsed.ok) {
        assignLoaded(result, key, parsed.value);
        // Vault already holds the canonical copy; remove any lingering plaintext copy.
        if (safeLocalGet(storageKey) !== null) safeLocalRemove(storageKey);
        // Re-write when sanitizing changed the record (e.g. legacy SMTP fields inside the vault).
        const normalized = JSON.stringify(parsed.value);
        if (normalized !== vaultRaw) {
          try {
            await vault.set(storageKey, normalized);
          } catch {
            // Non-fatal: the sanitized value is already in memory.
          }
        }
        continue;
      }
      addWarning(result, `Stored ${keyLabel(key)} data in the encrypted vault could not be read and was skipped.`);
    }

    // Vault has no usable value for this key: migrate the legacy localStorage value (v1.0.0).
    const legacyRaw = safeLocalGet(storageKey);
    if (legacyRaw === null) continue;

    const parsedLegacy = parseStoredValue(key, legacyRaw);
    if (!parsedLegacy.ok) {
      // Unusable legacy payload; drop it rather than leaving it in plaintext.
      safeLocalRemove(storageKey);
      continue;
    }

    let wrote = false;
    try {
      wrote = Boolean(await vault.set(storageKey, JSON.stringify(parsedLegacy.value)));
    } catch {
      wrote = false;
    }

    if (wrote) {
      assignLoaded(result, key, parsedLegacy.value);
      result.migrated.push(storageKey);
      safeLocalRemove(storageKey);
    } else {
      result.persistenceAvailable = false;
      assignLoaded(result, key, parsedLegacy.value);
      addWarning(
        result,
        'Existing plaintext data could not be moved into the encrypted vault, so it was left untouched and is shown in memory only.',
      );
    }
  }
}

function loadFromBrowserStorage(result: AppDataLoadResult): void {
  for (const key of APP_DATA_KEYS) {
    const storageKey = STORAGE_KEYS[key];
    const raw = safeLocalGet(storageKey);
    if (raw === null) continue;

    const parsed = parseStoredValue(key, raw);
    if (!parsed.ok) continue;
    assignLoaded(result, key, parsed.value);

    // Drop legacy SMTP fields/passwords from browser storage too.
    const normalized = JSON.stringify(parsed.value);
    if (key === 'emailConfig' && normalized !== raw) {
      try {
        localStorage.setItem(storageKey, normalized);
      } catch {
        // Ignore quota/privacy-mode failures.
      }
    }
  }
}

/**
 * Loads persisted app data. On desktop this migrates legacy plaintext
 * localStorage entries into the encrypted vault (write -> verify -> remove).
 * Never throws; failures are reported through `warnings` and
 * `persistenceAvailable`.
 */
export async function loadAppData(): Promise<AppDataLoadResult> {
  const result: AppDataLoadResult = {
    contracts: null,
    thresholds: null,
    emailConfig: null,
    migrated: [],
    warnings: [],
    persistenceAvailable: true,
  };

  if (isDesktopRuntime()) {
    await loadFromDesktopVault(result);
    if (result.persistenceAvailable && result.migrated.length > 0) {
      // Migration is complete; belt-and-braces scrub of legacy keys.
      safeLocalRemove(LEGACY_DISPATCHED_ALERTS_KEY);
    }
    return result;
  }

  if (isDesktopBridgeMissing()) {
    result.persistenceAvailable = false;
    addWarning(
      result,
      'The secure desktop bridge failed to load. CEMS will not read or write plaintext browser storage; restart the app or reinstall it.',
    );
    return result;
  }

  loadFromBrowserStorage(result);
  return result;
}

/**
 * Persists one app-data value. Desktop writes ONLY to the encrypted vault and
 * returns false if the vault refuses the write (never falls back to plaintext
 * localStorage). Browser/mobile writes to localStorage.
 */
export async function saveAppDataValue(key: AppDataKey, value: unknown): Promise<boolean> {
  let payload: unknown = value;
  if (key === 'emailConfig') payload = sanitizeEmailConfig(value);
  if (key === 'thresholds') payload = Array.isArray(value) ? value : DEFAULT_THRESHOLDS;

  let serialized: string;
  try {
    serialized = JSON.stringify(payload);
  } catch {
    return false;
  }

  if (isDesktopRuntime()) {
    const vault = getDesktopBridge()?.vault;
    if (!vault) return false;
    try {
      return Boolean(await vault.set(STORAGE_KEYS[key], serialized));
    } catch {
      return false;
    }
  }

  // Electron with a missing preload bridge must never fall back to plaintext
  // browser storage. Only web/mobile builds take the localStorage path.
  if (isDesktopBridgeMissing()) return false;

  try {
    localStorage.setItem(STORAGE_KEYS[key], serialized);
    return true;
  } catch {
    return false;
  }
}

/** Deletes the legacy notification IndexedDB database (desktop bootstrap cleanup). */
export function deleteLegacyNotificationDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    try {
      const request = indexedDB.deleteDatabase(LEGACY_DISPATCHED_ALERTS_DB);
      request.onsuccess = finish;
      request.onerror = finish;
      request.onblocked = finish;
      // Never let cleanup hang the app if another context keeps the DB open.
      setTimeout(finish, 1200);
    } catch {
      finish();
    }
  });
}

/**
 * Removes legacy plaintext notification/SMTP leftovers from localStorage on
 * desktop. Migrated app-data keys are handled by `loadAppData` (only removed
 * after the vault write succeeds).
 */
export function scrubLegacySecretsOnDesktop(): void {
  if (!isDesktopRuntime()) return;
  safeLocalRemove(LEGACY_DISPATCHED_ALERTS_KEY);

  const appDataKeys = new Set<string>(APP_DATA_KEYS.map((key) => STORAGE_KEYS[key]));
  let keys: string[] = [];
  try {
    keys = Object.keys(localStorage);
  } catch {
    return;
  }

  for (const key of keys) {
    if (appDataKeys.has(key)) continue;
    const lower = key.toLowerCase();
    let looksLikeSecret = lower.includes('smtp') || lower.includes('mail_password') || lower.includes('email_password');
    if (!looksLikeSecret) {
      const raw = safeLocalGet(key);
      if (raw && (raw.includes('smtpPassword') || raw.includes('smtpHost'))) looksLikeSecret = true;
    }
    if (looksLikeSecret) safeLocalRemove(key);
  }
}
