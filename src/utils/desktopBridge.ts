/**
 * Typed access to the optional Electron preload bridge (`window.cems`).
 *
 * The bridge is provided by the desktop shell; every newer method is optional
 * here so the web/mobile builds (where `window.cems` is undefined) and older
 * preload bundles keep compiling and degrade gracefully.
 */

export interface LockStatus {
  pinEnabled: boolean;
  locked: boolean;
  autoLockMinutes: number;
  remainingAttempts?: number;
  lockedUntil?: number | null;
}

export interface StorageInfo {
  userDataPath: string;
  vaultPath: string;
  encryptionAvailable: boolean;
  encryptionBackend: string;
  appVersion: string;
  isPackaged: boolean;
}

export interface PinResult {
  ok: boolean;
  error?: string;
  remainingAttempts?: number;
  lockedUntil?: number | null;
}

export interface OperationResult {
  ok: boolean;
  error?: string;
}

export interface ExportResult {
  ok: boolean;
  path?: string;
  canceled?: boolean;
  error?: string;
}

export interface OpenGuideResult {
  ok: boolean;
  path?: string;
  error?: string;
}

export interface CemsVaultApi {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<boolean>;
  remove(key: string): Promise<boolean>;
  clear(): Promise<boolean>;
}

export interface CemsDesktopBridge {
  isDesktop: true;
  platform?: string;
  version?: string;
  minimize?: () => void;
  toggleMaximize?: () => void;
  close?: () => void;
  quit?: () => void;
  notify?: (payload: { title: string; body: string }) => Promise<boolean>;
  requestNotificationPermission?: () => Promise<boolean>;
  getNotificationPermission?: () => Promise<'granted' | 'denied' | 'default' | 'unsupported'>;

  vault?: CemsVaultApi;
  getStorageInfo?: () => Promise<StorageInfo>;
  getLockStatus?: () => Promise<LockStatus>;
  configurePin?: (pin: string) => Promise<PinResult>;
  verifyPin?: (pin: string) => Promise<PinResult>;
  changePin?: (currentPin: string, newPin: string) => Promise<PinResult>;
  disablePin?: (currentPin: string) => Promise<PinResult>;
  setAutoLock?: (minutes: number) => Promise<OperationResult>;
  lock?: () => Promise<OperationResult>;
  openUserGuide?: () => Promise<OpenGuideResult>;
  exportData?: (fileName: string, content: string) => Promise<ExportResult>;
  copyText?: (text: string) => Promise<boolean>;
}

/** Detects Electron's default user-agent marker in a renderer process. */
export function isElectronUserAgent(userAgent: string): boolean {
  return typeof userAgent === 'string' && /(?:^|[\s(])Electron\/\d+/i.test(userAgent);
}

/** True when the current page is an Electron renderer (bridge present or not). */
export function isElectronRenderer(): boolean {
  try {
    return typeof navigator !== 'undefined' && isElectronUserAgent(navigator.userAgent || '');
  } catch {
    return false;
  }
}

/** Returns the desktop bridge when running inside the Electron shell. */
export function getDesktopBridge(): CemsDesktopBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  const candidate = (window as unknown as { cems?: CemsDesktopBridge }).cems;
  return candidate && candidate.isDesktop === true ? candidate : undefined;
}

export function isDesktopRuntime(): boolean {
  return Boolean(getDesktopBridge()?.isDesktop);
}

/**
 * True when the page is Electron but the preload bridge failed to load.
 * Desktop must fail closed in this state rather than falling back to plaintext
 * browser storage or disabling the app lock.
 */
export function isDesktopBridgeMissing(): boolean {
  return isElectronRenderer() && !isDesktopRuntime();
}

export function getDesktopVersion(): string | undefined {
  const version = getDesktopBridge()?.version;
  return typeof version === 'string' && version.trim() ? version.trim() : undefined;
}

export async function getStorageInfoSafe(): Promise<StorageInfo | null> {
  const bridge = getDesktopBridge();
  if (!bridge?.getStorageInfo) return null;
  try {
    return await bridge.getStorageInfo();
  } catch {
    return null;
  }
}

export async function getLockStatusSafe(): Promise<LockStatus | null> {
  const bridge = getDesktopBridge();
  if (!bridge?.getLockStatus) return null;
  try {
    return await bridge.getLockStatus();
  } catch {
    return null;
  }
}
