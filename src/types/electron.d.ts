interface CemsNotificationPayload {
  title: string;
  body: string;
}

interface CemsVaultBridge {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<boolean>;
  remove: (key: string) => Promise<boolean>;
  clear: () => Promise<boolean>;
}

interface CemsStorageInfo {
  userDataPath: string;
  vaultPath: string;
  encryptionAvailable: boolean;
  encryptionBackend: string;
  appVersion: string;
  isPackaged: boolean;
}

interface CemsLockStatus {
  pinEnabled: boolean;
  locked: boolean;
  autoLockMinutes: number;
  remainingAttempts: number;
  /** Epoch milliseconds when the cooldown ends, or null when not locked out. */
  lockedUntil: number | null;
}

interface CemsPinResult {
  ok: boolean;
  error?: string;
  remainingAttempts?: number;
  /** Epoch milliseconds when the cooldown ends, or null when not locked out. */
  lockedUntil?: number | null;
}

interface CemsOkResult {
  ok: boolean;
  error?: string;
}

interface CemsLockResult {
  ok: boolean;
}

interface CemsOpenGuideResult {
  ok: boolean;
  path?: string;
  error?: string;
}

interface CemsExportResult {
  ok: boolean;
  path?: string;
  canceled?: boolean;
  error?: string;
}

interface CemsDesktopBridge {
  isDesktop: true;
  platform: string;
  version: string;
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
  quit: () => void;
  notify: (payload: CemsNotificationPayload) => Promise<boolean>;
  requestNotificationPermission: () => Promise<boolean>;
  getNotificationPermission: () => Promise<'granted' | 'denied' | 'default' | 'unsupported'>;
  vault: CemsVaultBridge;
  getStorageInfo: () => Promise<CemsStorageInfo>;
  getLockStatus: () => Promise<CemsLockStatus>;
  configurePin: (pin: string) => Promise<CemsPinResult>;
  verifyPin: (pin: string) => Promise<CemsPinResult>;
  changePin: (currentPin: string, newPin: string) => Promise<CemsPinResult>;
  disablePin: (currentPin: string) => Promise<CemsPinResult>;
  setAutoLock: (minutes: number) => Promise<CemsOkResult>;
  lock: () => Promise<CemsLockResult>;
  openUserGuide: () => Promise<CemsOpenGuideResult>;
  exportData: (fileName: string, content: string) => Promise<CemsExportResult>;
  copyText: (text: string) => Promise<boolean>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: Record<string, unknown>;
}

interface Window {
  cems?: CemsDesktopBridge;
  Capacitor?: CapacitorGlobal;
}
