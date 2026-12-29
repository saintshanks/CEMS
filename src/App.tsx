import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  LayoutDashboard, FileSpreadsheet, Calendar as CalendarIcon,
  FileText, Clock, Files, Mail, Table2,
  Settings, Search, Bell, ChevronLeft, ChevronRight, BellRing, X, FolderOpen, Menu,
  AlertTriangle, ShieldCheck
} from 'lucide-react';

// Core imports
import {
  Contract, Vendor, AuditTrailEntry, SystemLogEntry, EmailConfig
} from './types';
import {
  INITIAL_CONTRACTS, INITIAL_VENDORS, INITIAL_AUDIT_TRAIL,
  INITIAL_SYSTEM_LOGS
} from './data/mockData';
import { calculateDaysRemaining } from './utils/dateUtils';
import {
  ComputerNotificationPermission,
  evaluateAndDispatchComputerNotifications,
  getComputerNotificationPermission,
  registerNotificationServiceWorker,
  requestComputerNotificationPermission,
  sendTestComputerNotification,
  syncContractsToBackgroundWorker
} from './utils/notificationService';
import {
  NOTIFICATION_ONBOARDED_KEY,
  getAppNotificationPermission,
  markLaunchNotificationShown,
  shouldShowLaunchNotification,
  showLaunchNotification,
} from './utils/appNotifications';
import {
  getDesktopBridge,
  getDesktopVersion,
  getLockStatusSafe,
  getStorageInfoSafe,
  isDesktopBridgeMissing,
  isDesktopRuntime,
  type ExportResult,
  type LockStatus,
  type OpenGuideResult,
  type OperationResult,
  type PinResult,
  type StorageInfo,
} from './utils/desktopBridge';
import {
  DEFAULT_EMAIL_CONFIG,
  DEFAULT_THRESHOLDS,
  deleteLegacyNotificationDb,
  loadAppData,
  saveAppDataValue,
  scrubLegacySecretsOnDesktop,
} from './utils/secureStorage';
import { buildReminderDraft, copyToClipboard } from './utils/reminder';
import { buildExportFileName, buildExportPayload, downloadJsonInBrowser } from './utils/dataExport';

// Component imports
import DashboardView from './components/DashboardView';
import ContractsView from './components/ContractsView';
import ContractDetailsView from './components/ContractDetailsView';
import ImportExcelView from './components/ImportExcelView';
import ExcelTemplateView from './components/ExcelTemplateView';
import ExpiryCenterView from './components/ExpiryCenterView';
import CalendarView from './components/CalendarView';
import ReportsView from './components/ReportsView';
import NotificationsView from './components/NotificationsView';
import SettingsView from './components/SettingsView';

// Desktop Shell Component Imports
import DesktopInstaller from './components/DesktopInstaller';
import DesktopSplash from './components/DesktopSplash';
import DesktopTitleBar from './components/DesktopTitleBar';
import DesktopFileExplorer from './components/DesktopFileExplorer';
import NotificationAccessPrompt from './components/NotificationAccessPrompt';
import AppLockScreen from './components/AppLockScreen';

type PageID =
  | 'Dashboard'
  | 'Import'
  | 'Contracts'
  | 'ExpiryCenter'
  | 'Calendar'
  | 'Notifications'
  | 'Reports'
  | 'ExcelTemplate'
  | 'Settings'
  | 'ContractDetails';

const START_TABS: PageID[] = [
  'Dashboard',
  'Import',
  'Contracts',
  'ExpiryCenter',
  'Calendar',
  'Notifications',
  'Reports',
  'ExcelTemplate',
  'Settings',
];

function resolveInitialTab(): PageID {
  if (typeof window === 'undefined') return 'Dashboard';
  const requested = new URLSearchParams(window.location.search).get('page');
  if (requested && (START_TABS as string[]).includes(requested)) return requested as PageID;
  return 'Dashboard';
}

const IS_DESKTOP_RUNTIME = isDesktopRuntime();
const IS_DESKTOP_BRIDGE_MISSING = isDesktopBridgeMissing();
const IS_NATIVE_MOBILE_RUNTIME =
  typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
const IS_INSTALLED_RUNTIME = IS_DESKTOP_RUNTIME || IS_NATIVE_MOBILE_RUNTIME;

/** Branded loading screen shown while the encrypted vault is opened/decrypted. */
function BootLoadingScreen({ version }: { version?: string }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#061b26] px-6 text-white select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_0%,rgba(197,160,89,0.14),transparent_70%)]"
      />
      <div className="relative w-full max-w-xs text-center">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="flex flex-col items-center"
        >
          <div className="relative flex h-16 w-16 items-center justify-center rounded-xl bg-[#c5a059] text-2xl font-semibold tracking-tight text-[#0a2a3c] shadow-lg">
            C
            <div className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#061b26]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
            </div>
          </div>
          <h1 className="mt-6 text-[17.5px] font-medium leading-tight tracking-[-0.01em] text-white">CEMS</h1>
          <p className="mt-1.5 text-[13.5px] text-white/40">Contract Expiry Monitoring System</p>
        </motion.div>

        <div className="mt-10 space-y-3" role="status" aria-live="polite">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/[0.08]">
            {prefersReducedMotion ? (
              <motion.div
                className="h-full w-full rounded-full bg-[#c5a059]/70"
                animate={{ opacity: [0.35, 0.9, 0.35] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              />
            ) : (
              <motion.div
                className="h-full w-1/3 rounded-full bg-[#c5a059]"
                animate={{ x: ['-120%', '320%'] }}
                transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
          </div>
          <div className="flex items-center justify-between text-[12.5px] text-white/35">
            <span>Opening encrypted workspace…</span>
            {version && <span className="tabular text-white/25">v{version}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  // ---------------------------------------------------------------------------
  // Bootstrap / storage / lock state
  // ---------------------------------------------------------------------------
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [storageReady, setStorageReady] = useState(false);
  const [persistenceBlocked, setPersistenceBlocked] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [lockStatus, setLockStatus] = useState<LockStatus | null>(null);
  const lockedRef = useRef(false);
  const lastActivityRef = useRef<number>(Date.now());

  // Global States (desktop: encrypted vault via window.cems.vault; web/mobile: localStorage)
  const [activeTab, setActiveTab] = useState<PageID>(resolveInitialTab);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>(INITIAL_VENDORS);
  const [auditTrail, setAuditTrail] = useState<AuditTrailEntry[]>(INITIAL_AUDIT_TRAIL);
  const [systemLogs, setSystemLogs] = useState<SystemLogEntry[]>(INITIAL_SYSTEM_LOGS);
  const [activeThresholds, setActiveThresholds] = useState<number[]>([...DEFAULT_THRESHOLDS]);
  const [emailConfig, setEmailConfig] = useState<EmailConfig>({ ...DEFAULT_EMAIL_CONFIG });

  // Computer / desktop notification states
  const [notificationPermission, setNotificationPermission] = useState<ComputerNotificationPermission>(() =>
    IS_DESKTOP_RUNTIME || IS_DESKTOP_BRIDGE_MISSING ? 'default' : getComputerNotificationPermission()
  );
  const [swActive, setSwActive] = useState<boolean>(false);
  const [dismissedNotifPrompt, setDismissedNotifPrompt] = useState<boolean>(false);

  // Desktop shell states
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (IS_DESKTOP_BRIDGE_MISSING) return false;
    return IS_INSTALLED_RUNTIME || localStorage.getItem('cems_desktop_installed') === 'true';
  });
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (IS_DESKTOP_BRIDGE_MISSING) return false;
    return !IS_INSTALLED_RUNTIME && localStorage.getItem('cems_desktop_installed') === 'true';
  });
  const [showNotificationPrompt, setShowNotificationPrompt] = useState<boolean>(() => {
    if (IS_DESKTOP_BRIDGE_MISSING) return false;
    if (!IS_INSTALLED_RUNTIME && localStorage.getItem('cems_desktop_installed') !== 'true') return false;
    return localStorage.getItem(NOTIFICATION_ONBOARDED_KEY) !== 'true';
  });
  const [showFileExplorer, setShowFileExplorer] = useState<boolean>(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const [desktopToasts, setDesktopToasts] = useState<Array<{ id: string; title: string; message: string; type: 'info' | 'success' | 'warn' | 'error' }>>([]);

  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);

  // Sidebar options
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');

  // Native-feeling notification toast trigger
  const triggerDesktopToast = useCallback((title: string, message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDesktopToasts(prev => [...prev, { id, title, message, type }]);

    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.35);
      osc.stop(audioCtx.currentTime + 0.4);
    } catch {}

    setTimeout(() => {
      setDesktopToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  }, []);

  // System helpers
  const appendSystemLog = useCallback((level: 'info' | 'success' | 'warn' | 'error', module: string, message: string) => {
    const newLog: SystemLogEntry = {
      id: `L-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      level,
      module,
      message
    };
    setSystemLogs(prev => [newLog, ...prev]);

    triggerDesktopToast(module, message, level);
  }, [triggerDesktopToast]);

  const appendAuditTrail = useCallback((action: string, category: string, operator: string, targetId?: string, targetName?: string, prevValues?: string, newValues?: string) => {
    const newEntry: AuditTrailEntry = {
      id: `AT-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      action,
      category,
      operator,
      targetId,
      targetName,
      prevValues,
      newValues
    };
    setAuditTrail(prev => [newEntry, ...prev]);
  }, []);

  // ---------------------------------------------------------------------------
  // Data hydration (reads only from the encrypted desktop vault / browser storage)
  // ---------------------------------------------------------------------------
  const hydrateData = useCallback(async () => {
    const loaded = await loadAppData();
    setContracts(loaded.contracts ?? INITIAL_CONTRACTS);
    setActiveThresholds(loaded.thresholds ?? [...DEFAULT_THRESHOLDS]);
    setEmailConfig(loaded.emailConfig ?? { ...DEFAULT_EMAIL_CONFIG });
    setStorageWarning(loaded.warnings.length > 0 ? loaded.warnings.join(' ') : null);
    setPersistenceBlocked(!loaded.persistenceAvailable);
    setSelectedContractId(null);
    setStorageReady(true);
    setIsBootstrapping(false);

    if (IS_DESKTOP_RUNTIME) {
      const [info, status, permission] = await Promise.all([
        getStorageInfoSafe(),
        getLockStatusSafe(),
        getAppNotificationPermission(),
      ]);
      setStorageInfo(info);
      if (status) setLockStatus(status);
      setNotificationPermission(permission);
    } else {
      setNotificationPermission(getComputerNotificationPermission());
    }
  }, []);

  // Cold start: purge legacy notification stores, check lock state first (desktop),
  // then hydrate app data. Never reads the vault while locked.
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      if (IS_DESKTOP_BRIDGE_MISSING) {
        // Fail closed: never fall back to plaintext browser storage when the
        // Electron preload bridge is missing.
        setStorageReady(false);
        setPersistenceBlocked(true);
        setStorageWarning(
          'The secure desktop bridge failed to load. CEMS will not read or write plaintext browser storage; restart the app or reinstall it.',
        );
        setIsBootstrapping(false);
        return;
      }
      if (IS_DESKTOP_RUNTIME) {
        await deleteLegacyNotificationDb();
        scrubLegacySecretsOnDesktop();
        const status = await getLockStatusSafe();
        if (cancelled) return;
        setLockStatus(status);
        if (status?.pinEnabled && status.locked) {
          lockedRef.current = true;
          setStorageReady(false);
          setIsBootstrapping(false);
          return;
        }
      }
      lockedRef.current = false;
      if (cancelled) return;
      await hydrateData();
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, [hydrateData]);

  // Unlock handler passed to AppLockScreen. Verification happens in the main process.
  const handleUnlock = useCallback(async (pin: string): Promise<PinResult> => {
    const bridge = getDesktopBridge();
    if (!IS_DESKTOP_RUNTIME || !bridge?.verifyPin) {
      return { ok: false, error: 'The lock service is unavailable.' };
    }

    let result: PinResult;
    try {
      result = await bridge.verifyPin(pin);
    } catch {
      return { ok: false, error: 'The lock service did not respond. Try again.' };
    }

    if (result.ok) {
      lockedRef.current = false;
      lastActivityRef.current = Date.now();
      setIsBootstrapping(true);
      await hydrateData();
    } else {
      const status = await getLockStatusSafe();
      if (status) setLockStatus(status);
    }
    return result;
  }, [hydrateData]);

  // ---------------------------------------------------------------------------
  // App lock: manual lock + idle auto-lock (desktop only)
  // ---------------------------------------------------------------------------
  const lockApplication = useCallback(async (): Promise<OperationResult> => {
    const bridge = getDesktopBridge();
    if (!IS_DESKTOP_RUNTIME || !bridge?.lock) {
      return { ok: false, error: 'App lock is only available in the Windows desktop app.' };
    }
    if (lockedRef.current) return { ok: true };

    let result: OperationResult;
    try {
      result = await bridge.lock();
    } catch {
      return { ok: false, error: 'The lock service did not respond. Try again.' };
    }
    if (!result || result.ok !== true) {
      return { ok: false, error: result?.error || 'Set up app lock first, then you can lock CEMS.' };
    }

    lockedRef.current = true;
    setStorageReady(false);
    setIsBootstrapping(true);

    // Clear sensitive data from React state only after the main process confirms the lock.
    setContracts([]);
    setActiveThresholds([]);
    setEmailConfig({ ...DEFAULT_EMAIL_CONFIG });
    setSelectedContractId(null);
    setShowFileExplorer(false);
    setShowCommandPalette(false);
    setDesktopToasts([]);

    window.location.reload();
    return { ok: true };
  }, []);

  useEffect(() => {
    if (!IS_DESKTOP_RUNTIME) return;
    if (isBootstrapping || !storageReady) return;
    if (!lockStatus?.pinEnabled || lockStatus.locked) return;
    const minutes = lockStatus.autoLockMinutes;
    if (!Number.isFinite(minutes) || minutes <= 0) return;

    const timeoutMs = minutes * 60 * 1000;
    lastActivityRef.current = Date.now();

    const activityEvents: Array<'mousedown' | 'keydown' | 'touchstart' | 'scroll' | 'wheel' | 'pointerdown'> = [
      'mousedown', 'keydown', 'touchstart', 'scroll', 'wheel', 'pointerdown',
    ];
    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };
    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, markActivity, { capture: true, passive: true });
    });

    const checkIdle = () => {
      if (lockedRef.current) return;
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        void lockApplication();
      }
    };
    const intervalId = window.setInterval(checkIdle, 15000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkIdle();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, markActivity, { capture: true });
      });
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isBootstrapping, storageReady, lockStatus?.pinEnabled, lockStatus?.locked, lockStatus?.autoLockMinutes, lockApplication]);

  // ---------------------------------------------------------------------------
  // Persistence (vault on desktop, localStorage on web/mobile). Runs only once
  // hydrated, unlocked, and not blocked. Desktop never writes plaintext fallback.
  // ---------------------------------------------------------------------------
  const reportPersistenceFailure = useCallback(() => {
    setPersistenceBlocked(true);
    setStorageWarning(
      IS_DESKTOP_RUNTIME
        ? 'The encrypted vault could not save your latest changes. They remain in memory for this session only.'
        : 'Browser storage could not save your latest changes. They remain in memory for this session only.'
    );
  }, []);

  const persistenceAllowed =
    !isBootstrapping &&
    storageReady &&
    !persistenceBlocked &&
    !(IS_DESKTOP_RUNTIME && (lockedRef.current || Boolean(lockStatus?.locked)));

  useEffect(() => {
    if (!persistenceAllowed) return;
    void saveAppDataValue('contracts', contracts).then(ok => {
      if (!ok) reportPersistenceFailure();
    });
  }, [contracts, persistenceAllowed, reportPersistenceFailure]);

  useEffect(() => {
    if (!persistenceAllowed) return;
    void saveAppDataValue('thresholds', activeThresholds).then(ok => {
      if (!ok) reportPersistenceFailure();
    });
  }, [activeThresholds, persistenceAllowed, reportPersistenceFailure]);

  useEffect(() => {
    if (!persistenceAllowed) return;
    void saveAppDataValue('emailConfig', emailConfig).then(ok => {
      if (!ok) reportPersistenceFailure();
    });
  }, [emailConfig, persistenceAllowed, reportPersistenceFailure]);

  // ---------------------------------------------------------------------------
  // Notifications: service worker registration, background sync, expiry scans
  // ---------------------------------------------------------------------------
  const notificationsEnabled = isInstalled && !showSplash && storageReady && !isBootstrapping &&
    !(IS_DESKTOP_RUNTIME && (lockedRef.current || Boolean(lockStatus?.locked)));

  useEffect(() => {
    if (!notificationsEnabled) return;
    let cancelled = false;
    registerNotificationServiceWorker().then(({ registration }) => {
      if (!cancelled) setSwActive(Boolean(registration));
    });
    return () => {
      cancelled = true;
    };
  }, [notificationsEnabled]);

  useEffect(() => {
    if (!notificationsEnabled) return;
    const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
    void syncContractsToBackgroundWorker(contracts, thresholdsWithExpiry, false);
  }, [contracts, activeThresholds, notificationsEnabled]);

  const runComputerExpiryScan = useCallback(async (forceAll = false) => {
    if (isBootstrapping || !storageReady) return;
    if (IS_DESKTOP_RUNTIME && lockedRef.current) return;

    const permission = await getAppNotificationPermission();
    if (permission !== 'granted') {
      if (forceAll) {
        triggerDesktopToast(
          'Expiry scan',
          IS_DESKTOP_RUNTIME
            ? 'Desktop notifications are not available on this system.'
            : 'Desktop alerts are not allowed yet. Use “Allow alerts” first, then run the scan.',
          'warn'
        );
      }
      return;
    }

    const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
    const fired = await evaluateAndDispatchComputerNotifications(contracts, thresholdsWithExpiry, forceAll);
    if (fired.length > 0) {
      appendSystemLog(
        'warn',
        'Expiry alerts',
        `Dispatched ${fired.length} desktop expiry notification${fired.length === 1 ? '' : 's'} (${fired[0].title}: ${fired[0].urgencyLabel}).`
      );
    } else if (forceAll) {
      triggerDesktopToast(
        'Expiry scan',
        'No contracts matched the current reminder thresholds.',
        'info'
      );
    }
  }, [contracts, activeThresholds, isBootstrapping, storageReady, appendSystemLog, triggerDesktopToast]);

  useEffect(() => {
    if (!notificationsEnabled) return;
    if (notificationPermission !== 'granted') return;
    void runComputerExpiryScan(false);
    const intervalId = window.setInterval(() => {
      void runComputerExpiryScan(false);
    }, 60 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [notificationsEnabled, notificationPermission, runComputerExpiryScan]);

  const handleRequestComputerPermission = async () => {
    const result = await requestComputerNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      const { registration } = await registerNotificationServiceWorker();
      setSwActive(Boolean(registration));
      const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
      await syncContractsToBackgroundWorker(contracts, thresholdsWithExpiry, false);
      await runComputerExpiryScan(true);
      appendSystemLog(
        'success',
        'Expiry alerts',
        IS_DESKTOP_RUNTIME
          ? 'Desktop notifications allowed. Expiry alerts will appear as Windows notifications while CEMS is running.'
          : 'Desktop notification permission granted. Expiry alerts are active.'
      );
    } else if (result === 'denied') {
      appendSystemLog('warn', 'Expiry alerts', 'Desktop notifications were blocked by browser or system permissions.');
    }
  };

  // Setup keyboard shortcuts for desktop shell
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (((e.ctrlKey || e.metaKey) && e.key === 'k') || ((e.ctrlKey || e.metaKey) && e.key === 'f')) {
        e.preventDefault();
        setShowCommandPalette(prev => !prev);
      }

      if (e.ctrlKey && e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'd') {
          e.preventDefault();
          setActiveTab('Dashboard');
          triggerDesktopToast('Shortcut', 'Dashboard opened.', 'info');
        } else if (k === 'i') {
          e.preventDefault();
          setActiveTab('Import');
          triggerDesktopToast('Shortcut', 'Excel import opened.', 'info');
        } else if (k === 'c') {
          e.preventDefault();
          setActiveTab('Contracts');
          triggerDesktopToast('Shortcut', 'Contracts opened.', 'info');
        } else if (k === 's') {
          e.preventDefault();
          setActiveTab('Settings');
          triggerDesktopToast('Shortcut', 'Settings opened.', 'info');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerDesktopToast]);

  // ---------------------------------------------------------------------------
  // Security / data handlers (Settings, Reminders, Lock screen)
  // ---------------------------------------------------------------------------
  const handleConfigurePin = useCallback((pin: string): Promise<PinResult> => {
    const bridge = getDesktopBridge();
    if (!IS_DESKTOP_RUNTIME || !bridge?.configurePin) {
      return Promise.resolve({ ok: false, error: 'App lock is only available in the Windows desktop app.' });
    }
    return bridge.configurePin(pin)
      .then(async (result) => {
        const status = await getLockStatusSafe();
        if (status) setLockStatus(status);
        return result;
      })
      .catch(() => ({ ok: false, error: 'The lock service did not respond. Try again.' }));
  }, []);

  const handleChangePin = useCallback((currentPin: string, newPin: string): Promise<PinResult> => {
    const bridge = getDesktopBridge();
    if (!IS_DESKTOP_RUNTIME || !bridge?.changePin) {
      return Promise.resolve({ ok: false, error: 'App lock is only available in the Windows desktop app.' });
    }
    return bridge.changePin(currentPin, newPin)
      .then(async (result) => {
        const status = await getLockStatusSafe();
        if (status) setLockStatus(status);
        return result;
      })
      .catch(() => ({ ok: false, error: 'The lock service did not respond. Try again.' }));
  }, []);

  const handleDisablePin = useCallback((currentPin: string): Promise<PinResult> => {
    const bridge = getDesktopBridge();
    if (!IS_DESKTOP_RUNTIME || !bridge?.disablePin) {
      return Promise.resolve({ ok: false, error: 'App lock is only available in the Windows desktop app.' });
    }
    return bridge.disablePin(currentPin)
      .then(async (result) => {
        const status = await getLockStatusSafe();
        if (status) setLockStatus(status);
        return result;
      })
      .catch(() => ({ ok: false, error: 'The lock service did not respond. Try again.' }));
  }, []);

  const handleSetAutoLock = useCallback(async (minutes: number): Promise<OperationResult> => {
    const bridge = getDesktopBridge();
    if (!IS_DESKTOP_RUNTIME || !bridge?.setAutoLock) {
      return { ok: false, error: 'App lock is only available in the Windows desktop app.' };
    }
    try {
      const result = await bridge.setAutoLock(minutes);
      const status = await getLockStatusSafe();
      if (status) setLockStatus(status);
      if (result.ok) {
        appendSystemLog(
          'success',
          'App Lock',
          minutes === 0
            ? 'Auto-lock set to never (CEMS still locks on launch and when you lock it manually).'
            : `Auto-lock set to ${minutes} minute${minutes === 1 ? '' : 's'} of inactivity.`
        );
      }
      return result;
    } catch {
      return { ok: false, error: 'The lock service did not respond. Try again.' };
    }
  }, [appendSystemLog]);

  const handleLockNow = useCallback(async (): Promise<OperationResult> => {
    const bridge = getDesktopBridge();
    if (!IS_DESKTOP_RUNTIME || !bridge?.lock) {
      return { ok: false, error: 'App lock is only available in the Windows desktop app.' };
    }
    if (!lockStatus?.pinEnabled) {
      return { ok: false, error: 'Set up app lock first, then you can lock CEMS.' };
    }
    return lockApplication();
  }, [lockStatus?.pinEnabled, lockApplication]);

  const handleOpenUserGuide = useCallback(async (): Promise<OpenGuideResult> => {
    const bridge = getDesktopBridge();
    if (!IS_DESKTOP_RUNTIME || !bridge?.openUserGuide) {
      return { ok: false, error: 'The user guide opens from the installed desktop app (README.md next to the application).' };
    }
    try {
      const result = await bridge.openUserGuide();
      if (result.ok) {
        appendSystemLog('info', 'User Guide', `Opened the CEMS user guide${result.path ? ` (${result.path})` : ''}.`);
      }
      return result;
    } catch {
      return { ok: false, error: 'The user guide could not be opened.' };
    }
  }, [appendSystemLog]);

  const handleExportData = useCallback(async (fileName?: string): Promise<ExportResult> => {
    try {
      const payload = buildExportPayload({
        contracts,
        thresholds: activeThresholds,
        emailConfig,
        appVersion: storageInfo?.appVersion || getDesktopVersion(),
      });
      const content = JSON.stringify(payload, null, 2);
      const targetName = fileName?.trim() || buildExportFileName();
      const bridge = getDesktopBridge();

      if (IS_DESKTOP_RUNTIME && bridge?.exportData) {
        const result = await bridge.exportData(targetName, content);
        if (result.ok) {
          appendSystemLog('success', 'Data Export', `Exported contracts, thresholds and reminder preferences to ${result.path || targetName}.`);
          appendAuditTrail('Data Exported', 'System Configuration', 'Admin Operator', undefined, result.path || targetName, undefined, 'Exported plaintext JSON snapshot of contracts, thresholds and reminder preferences. No secrets are included.');
        }
        return result;
      }

      downloadJsonInBrowser(targetName, content);
      appendSystemLog('success', 'Data Export', `Downloaded ${targetName} (contracts, thresholds, reminder preferences).`);
      appendAuditTrail('Data Exported', 'System Configuration', 'Admin Operator', undefined, targetName, undefined, 'Downloaded JSON export from browser storage. No secrets are included.');
      return { ok: true, path: targetName };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Export failed.' };
    }
  }, [contracts, activeThresholds, emailConfig, storageInfo?.appVersion, appendSystemLog, appendAuditTrail]);

  const handlePrepareReminder = useCallback(async (contract: Contract): Promise<boolean> => {
    const draft = buildReminderDraft(contract, emailConfig);
    const copied = await copyToClipboard(draft.text);
    if (copied) {
      appendSystemLog(
        'success',
        'Reminders',
        `Reminder draft copied for ${contract.referenceNumber}. Paste it into your own email client to send - CEMS does not send email.`
      );
      appendAuditTrail(
        'Reminder Draft Copied',
        'Reminders',
        'Admin Operator',
        contract.id,
        contract.title,
        undefined,
        `Copied local reminder draft for ${draft.recipient}. No email was sent by CEMS.`
      );
    } else {
      appendSystemLog(
        'warn',
        'Reminders',
        `Could not copy the reminder draft for ${contract.referenceNumber}. Open the preview and copy the text manually.`
      );
    }
    return copied;
  }, [emailConfig, appendSystemLog, appendAuditTrail]);

  const handleRestoreMockData = () => {
    setContracts(INITIAL_CONTRACTS);
    setActiveThresholds([...DEFAULT_THRESHOLDS]);
    setVendors(INITIAL_VENDORS);
    setAuditTrail(INITIAL_AUDIT_TRAIL);
    setSystemLogs(INITIAL_SYSTEM_LOGS);
    setSelectedContractId(null);
    appendSystemLog('success', 'Sample Data', 'Restored the original sample contracts and default reminder thresholds.');
    appendAuditTrail('Sample Data Restored', 'System Configuration', 'Admin Operator', undefined, undefined, undefined, 'Replaced contracts and reminder thresholds with the original sample dataset.');
  };

  // ---------------------------------------------------------------------------
  // Contract handlers
  // ---------------------------------------------------------------------------
  const handleUpdateContract = (updatedContract: Contract) => {
    setContracts(prev => prev.map(c => c.id === updatedContract.id ? updatedContract : c));
    appendSystemLog('success', 'Registry', `Updated contract record: ${updatedContract.title}`);
    appendAuditTrail('Contract Updated', 'Contracts', 'Admin Operator', updatedContract.id, updatedContract.title, undefined, 'Contract details updated in the local registry.');
  };

  const handleImportSuccess = async (importedContracts: Contract[], fileName: string) => {
    const mergedContracts = [...importedContracts, ...contracts];
    setContracts(mergedContracts);
    appendSystemLog('success', 'Importer Service', `Evaluated "${fileName}" and added ${importedContracts.length} contract${importedContracts.length === 1 ? '' : 's'} to the register.`);
    appendAuditTrail('Spreadsheet Ingestion', 'Contracts', 'Admin Operator', undefined, fileName, undefined, `Imported ${importedContracts.length} contracts from spreadsheet.`);

    // Sync to service worker (web only) & dispatch desktop alerts if allowed
    const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
    await syncContractsToBackgroundWorker(mergedContracts, thresholdsWithExpiry, false);
    const permission = await getAppNotificationPermission();
    if (permission === 'granted') {
      await evaluateAndDispatchComputerNotifications(importedContracts, thresholdsWithExpiry, true);
    }
  };

  const handleAddContract = async (c: Contract) => {
    const nextContracts = [c, ...contracts];
    setContracts(nextContracts);
    appendSystemLog('success', 'Registry', `Added new contract record: ${c.title}`);
    appendAuditTrail('Contract Created', 'Contracts', 'Admin Operator', c.id, c.title, undefined, 'Created manual contract entry in the registry.');
    const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
    await syncContractsToBackgroundWorker(nextContracts, thresholdsWithExpiry, false);
    const permission = await getAppNotificationPermission();
    if (permission === 'granted') {
      await evaluateAndDispatchComputerNotifications([c], thresholdsWithExpiry, true);
    }
  };

  const handleUpdateContractStatus = (id: string, status: Contract['status']) => {
    setContracts(prev => prev.map(c => c.id === id ? { ...c, status } : c));
    const title = contracts.find(c => c.id === id)?.title || 'Unknown';
    appendSystemLog('info', 'Registry', `Updated contract status to [${status}]: ${title}`);
    appendAuditTrail('Status Manual Change', 'Contracts', 'Admin Operator', id, title, undefined, `Status changed manually to: ${status}`);
  };

  const handleDeleteContract = (id: string) => {
    const title = contracts.find(c => c.id === id)?.title || 'Unknown';
    setContracts(prev => prev.filter(c => c.id !== id));
    appendSystemLog('warn', 'Registry', `Removed contract record: ${title}`);
    appendAuditTrail('Contract Deleted', 'Contracts', 'Admin Operator', id, title, undefined, 'Removed record from the local registry.');
  };

  const handleNavigate = (page: string, targetContractId?: string) => {
    setActiveTab(page as PageID);
    setIsMobileNavOpen(false);
    if (targetContractId) {
      setSelectedContractId(targetContractId);
    }
  };

  const commandPaletteResults = useMemo(() => {
    if (!commandQuery) return [];
    const q = commandQuery.toLowerCase();
    const results: { type: 'contract' | 'page'; title: string; subtitle: string; action: () => void }[] = [];

    const pages: { name: PageID; title: string }[] = [
      { name: 'Dashboard', title: 'Executive Dashboard & KPI Panel' },
      { name: 'Import', title: 'Excel Expiry Evaluator & Import Console' },
      { name: 'ExcelTemplate', title: 'Excel Format Guide & Downloadable Sample' },
      { name: 'Contracts', title: 'Contract Registry' },
      { name: 'ExpiryCenter', title: 'Urgency Expiry Center Monitor' },
      { name: 'Calendar', title: 'Master Expiry Calendar' },
      { name: 'Notifications', title: 'Reminders - Desktop Alerts & Reminder Drafts' },
      { name: 'Reports', title: 'Analytical Expiry Reports' },
      { name: 'Settings', title: 'Settings, Reminder Preferences & Security' }
    ];

    pages.forEach(p => {
      if (p.title.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)) {
        results.push({
          type: 'page',
          title: p.name,
          subtitle: p.title,
          action: () => {
            setActiveTab(p.name);
            setShowCommandPalette(false);
          }
        });
      }
    });

    contracts.forEach(c => {
      if (c.title.toLowerCase().includes(q) || c.referenceNumber.toLowerCase().includes(q) || c.vendorName.toLowerCase().includes(q)) {
        results.push({
          type: 'contract',
          title: c.title,
          subtitle: `${c.referenceNumber} | Partner: ${c.vendorName}`,
          action: () => {
            handleNavigate('ContractDetails', c.id);
            setShowCommandPalette(false);
          }
        });
      }
    });

    return results;
  }, [commandQuery, contracts]);

  const expiringBadgeCount = contracts.filter(c => {
    const days = calculateDaysRemaining(c.endDate);
    return (c.status === 'Expiring' || c.status === 'Active') && days <= 30;
  }).length;

  // Launch summary notification, sent only after notifications are enabled.
  useEffect(() => {
    if (!isInstalled || showSplash || showNotificationPrompt) return;
    if (isBootstrapping || !storageReady) return;
    if (IS_DESKTOP_RUNTIME && (lockedRef.current || lockStatus?.locked)) return;
    if (!shouldShowLaunchNotification()) return;

    const timer = window.setTimeout(async () => {
      const permission = await getAppNotificationPermission();
      if (permission !== 'granted') return;
      markLaunchNotificationShown();
      await showLaunchNotification(contracts.length, expiringBadgeCount);
    }, 1600);

    return () => window.clearTimeout(timer);
  }, [isInstalled, showSplash, showNotificationPrompt, contracts.length, expiringBadgeCount, isBootstrapping, storageReady, lockStatus?.locked]);

  // ---------------------------------------------------------------------------
  // Early screens: boot loader → desktop lock screen → installer → splash
  // ---------------------------------------------------------------------------
  const desktopVersion = storageInfo?.appVersion || getDesktopVersion();

  if (isBootstrapping) {
    return <BootLoadingScreen version={desktopVersion} />;
  }

  if (IS_DESKTOP_BRIDGE_MISSING) {
    return (
      <div
        id="desktop-bridge-error"
        role="alert"
        className="h-[100dvh] w-full bg-[#061b26] text-white flex items-center justify-center p-6"
      >
        <div className="max-w-lg w-full bg-white/[0.04] border border-white/10 rounded-xl p-6">
          <div className="flex items-center gap-2 text-[#c5a059] text-[12px] font-semibold uppercase tracking-[0.08em]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Security notice
          </div>
          <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.01em]">
            CEMS could not start its secure desktop bridge
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-white/70">
            The secure preload bridge failed to load, so CEMS will not read or save your data in
            plaintext browser storage and will not disable the app lock.
          </p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">
            Close and restart CEMS. If this message continues to appear, reinstall CEMS from the
            official release.
          </p>
        </div>
      </div>
    );
  }

  if (IS_DESKTOP_RUNTIME && lockStatus?.pinEnabled && lockStatus.locked) {
    return (
      <AppLockScreen
        appName={emailConfig.appName || 'CEMS'}
        version={desktopVersion}
        initialStatus={lockStatus}
        onVerify={handleUnlock}
      />
    );
  }

  if (!isInstalled) {
    return (
      <DesktopInstaller
        onInstallComplete={(installPath, shortcuts) => {
          localStorage.setItem('cems_desktop_installed', 'true');
          localStorage.setItem('cems_install_path', installPath);
          localStorage.setItem('cems_shortcuts', JSON.stringify(shortcuts));
          setIsInstalled(true);
          setShowSplash(true);
          appendSystemLog('info', 'Welcome', `Continued to the local workspace (${installPath}).`);
        }}
      />
    );
  }

  if (showSplash) {
    return (
      <DesktopSplash onSplashComplete={() => setShowSplash(false)} />
    );
  }

  const navItems: Array<{ id: PageID; label: string; icon: typeof LayoutDashboard; matches?: PageID[] }> = [
    { id: 'Dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'Import', label: 'Excel Import', icon: FileSpreadsheet },
    { id: 'Contracts', label: 'Contracts', icon: Files, matches: ['ContractDetails'] },
    { id: 'ExpiryCenter', label: 'Expiry Center', icon: Clock },
    { id: 'Calendar', label: 'Calendar', icon: CalendarIcon },
    { id: 'Notifications', label: 'Reminders', icon: Mail },
    { id: 'Reports', label: 'Reports', icon: FileText },
    { id: 'ExcelTemplate', label: 'Excel Template', icon: Table2 },
    { id: 'Settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div id="desktop-shell" className="flex flex-col h-[100dvh] bg-[#061b26] overflow-hidden select-none">

      {/* 1. NATIVE WINDOW SHELL TITLE BAR */}
      {!IS_NATIVE_MOBILE_RUNTIME && (
        <DesktopTitleBar
          appName={emailConfig.appName || 'CEMS'}
          onExitConfirm={() => {
            const bridge = getDesktopBridge();
            if (IS_DESKTOP_RUNTIME && bridge) {
              bridge.quit?.();
              return;
            }
            triggerDesktopToast('Exit CEMS', 'Close this browser tab or window to exit CEMS.', 'info');
          }}
        />
      )}

      {/* 2. CORE APPS CONTAINER */}
      <div id="application-shell" className="flex-1 flex min-h-0 bg-[#fbfaf6] text-[#0a2a3c] font-sans antialiased overflow-hidden select-none relative">

      {/* Mobile sidebar backdrop */}
      {isMobileNavOpen && (
        <div
          className="absolute inset-0 z-30 bg-[#061b26]/55 backdrop-blur-[1px] xl:hidden"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="sidebar"
        className={`absolute inset-y-0 left-0 z-40 bg-[#0a2a3c] text-white flex flex-col justify-between transition-[transform,width] duration-200 ease-out shrink-0 select-none xl:static xl:translate-x-0 ${
          isSidebarCollapsed ? 'w-[68px]' : 'w-[268px]'
        } ${isMobileNavOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}
      >
        <div className="flex flex-col min-h-0">
          <div className="h-[68px] px-4 border-b border-white/[0.07] flex items-center gap-3 shrink-0">
            <div className="h-9 w-9 rounded-md bg-[#c5a059] flex items-center justify-center text-[#0a2a3c] font-semibold text-[13.5px] tracking-tight shrink-0">
              C
            </div>
            {!isSidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-[15.5px] font-semibold tracking-[-0.01em] text-white leading-none">CEMS</div>
                <div className="text-[13px] text-white/45 mt-1.5 leading-none truncate">Contract Lifecycle</div>
              </div>
            )}
          </div>

          <nav className="p-2.5 space-y-1 overflow-y-auto">
            {navItems.map(item => {
              const isActive = activeTab === item.id || (item.matches?.includes(activeTab) ?? false);
              const Icon = item.icon;
              const badge = item.id === 'ExpiryCenter' ? expiringBadgeCount : 0;

              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  title={isSidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3 h-11 px-3 rounded-md text-[15px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white/[0.08] text-white shadow-[inset_2px_0_0_0_#c5a059]'
                      : 'text-white/55 hover:text-white hover:bg-white/[0.04]'
                  } ${isSidebarCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon className={`h-[17px] w-[17px] shrink-0 ${isActive ? 'text-[#c5a059]' : 'text-white/40'}`} />
                  {!isSidebarCollapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
                  {!isSidebarCollapsed && badge > 0 && (
                    <span className="tabular text-[13px] font-medium text-[#c5a059] leading-none">{badge}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden p-2.5 border-t border-white/[0.07] xl:block">
          <button
            onClick={() => setIsSidebarCollapsed(prev => !prev)}
            className="w-full h-10 rounded-md text-white/40 hover:text-white hover:bg-white/[0.05] flex items-center justify-center transition-colors cursor-pointer"
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      {/* 2. MAIN APPLICATION CONTENT AREA */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">

        {/* Top bar */}
        <header id="topbar" className="h-[68px] bg-white border-b border-[#e3dfd4] shrink-0 px-3 sm:px-5 flex justify-between items-center gap-3 select-none z-10">

          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              onClick={() => {
                setIsSidebarCollapsed(false);
                setIsMobileNavOpen(true);
              }}
              title="Open navigation"
              aria-label="Open navigation"
              className="xl:hidden h-10 w-10 shrink-0 flex items-center justify-center rounded-md text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              onClick={() => setShowCommandPalette(true)}
              aria-label="Search contracts and pages"
              className="flex items-center gap-2.5 justify-center sm:justify-start px-0 sm:px-3.5 h-10 bg-[#f7f5ef] border border-[#e8e5dc] rounded-md text-[14.5px] text-[#8a887d] w-10 sm:w-72 xl:w-80 hover:bg-[#f2f0e9] hover:border-[#ddd8cb] transition-colors text-left cursor-pointer shrink-0"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden sm:block flex-1 truncate">Search contracts and pages</span>
              <kbd className="hidden xl:block text-[12px] bg-white px-1.5 py-0.5 border border-[#e3dfd4] rounded font-medium text-[#8a887d]">Ctrl K</kbd>
            </button>
          </div>

          <div className="flex items-center gap-1.5">

            {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
              <button
                onClick={handleRequestComputerPermission}
                className="hidden md:flex items-center gap-1.5 h-10 px-3 mr-1 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-900 rounded-md text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <BellRing className="h-4 w-4 text-amber-600" />
                Enable alerts
              </button>
            )}

            <button
              onClick={() => setShowFileExplorer(true)}
              title="Local data & security"
              aria-label="Local data and security"
              className="h-10 w-10 flex items-center justify-center rounded-md text-[#8a887d] hover:text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
            >
              <FolderOpen className="h-[18px] w-[18px]" />
            </button>

            <button
              onClick={() => handleNavigate('Notifications')}
              title="Reminders"
              aria-label="Open Reminders"
              className="relative h-10 w-10 flex items-center justify-center rounded-md text-[#8a887d] hover:text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
            >
              <Bell className="h-[18px] w-[18px]" />
              {expiringBadgeCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 bg-[#c5a059] text-[#0a2a3c] text-[11.5px] font-semibold rounded-full flex items-center justify-center leading-none">
                  {expiringBadgeCount}
                </span>
              )}
            </button>

            <div className="h-6 w-px bg-[#e3dfd4] mx-1.5" />

            <div className="flex items-center gap-2.5 pl-0.5">
              <div className="h-9 w-9 rounded-full bg-[#0a2a3c] text-white flex items-center justify-center font-medium text-[13.5px] tracking-wide">
                AD
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-[14px] font-medium text-[#0a2a3c]">Admin Operator</div>
                <div className="text-[13px] text-[#8a887d] mt-0.5">Administrator</div>
              </div>
            </div>

          </div>

        </header>

        {/* Storage / encryption warning (non-blocking) */}
        {storageWarning && (
          <div
            role="status"
            className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 sm:px-5 py-2.5 flex items-start gap-2.5 text-[13.5px] shrink-0"
          >
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-snug flex-1">
              <span className="font-medium">Storage notice:</span> {storageWarning}
            </p>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              className="shrink-0 p-1 -m-1 rounded text-amber-700/70 hover:text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer"
              title="Dismiss storage notice"
              aria-label="Dismiss storage notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Desktop notification permission prompt */}
        {notificationPermission === 'default' && !dismissedNotifPrompt && (
          <div className="bg-[#0a2a3c] text-white px-4 sm:px-5 py-3 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[14px] shrink-0">
            <div className="flex items-center gap-2.5">
              <BellRing className="h-3.5 w-3.5 text-[#c5a059] shrink-0" />
              <p className="leading-snug text-white/75">
                <span className="font-medium text-white">Turn on desktop alerts</span>
                <span className="text-white/50"> — see expiry notifications from CEMS on this device.</span>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleRequestComputerPermission}
                className="px-3 py-1.5 bg-[#c5a059] hover:bg-[#b3904d] text-[#0a2a3c] font-medium rounded-md text-[14px] transition-colors cursor-pointer whitespace-nowrap"
              >
                Enable alerts
              </button>
              <button
                onClick={() => setDismissedNotifPrompt(true)}
                className="p-1 hover:bg-white/10 rounded text-white/50 hover:text-white transition-colors cursor-pointer"
                title="Dismiss"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable primary router container viewport */}
        <main id="main-scroller" className="flex-1 p-4 sm:p-6 xl:p-8 overflow-y-auto bg-[#fbfaf6]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              {(() => {
                switch (activeTab) {
                  case 'Dashboard':
                    return (
                      <DashboardView
                        contracts={contracts}
                        vendors={vendors}
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'Import':
                    return (
                      <ImportExcelView
                        onImportCompleted={handleImportSuccess}
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'ExcelTemplate':
                    return (
                      <ExcelTemplateView
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'Contracts':
                    return (
                      <ContractsView
                        contracts={contracts}
                        onAddContract={handleAddContract}
                        onUpdateContractStatus={handleUpdateContractStatus}
                        onDeleteContract={handleDeleteContract}
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'ContractDetails':
                    return (
                      <ContractDetailsView
                        contractId={selectedContractId || contracts[0]?.id || 'C-2026-091'}
                        contracts={contracts}
                        onUpdateContract={handleUpdateContract}
                        onBack={() => handleNavigate('Contracts')}
                      />
                    );
                  case 'ExpiryCenter':
                    return (
                      <ExpiryCenterView
                        contracts={contracts}
                        onNavigate={handleNavigate}
                        onPrepareReminder={handlePrepareReminder}
                      />
                    );
                  case 'Calendar':
                    return (
                      <CalendarView
                        contracts={contracts}
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'Notifications':
                    return (
                      <NotificationsView
                        contracts={contracts}
                        activeThresholds={activeThresholds}
                        emailConfig={emailConfig}
                        notificationPermission={notificationPermission}
                        swActive={swActive}
                        isDesktop={IS_DESKTOP_RUNTIME}
                        onRequestComputerPermission={handleRequestComputerPermission}
                        onTestComputerNotification={sendTestComputerNotification}
                        onScanExpiriesNow={() => runComputerExpiryScan(true)}
                        onPrepareReminder={handlePrepareReminder}
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'Reports':
                    return <ReportsView contracts={contracts} />;
                  case 'Settings':
                    return (
                      <SettingsView
                        onRestoreMockData={handleRestoreMockData}
                        emailConfig={emailConfig}
                        setEmailConfig={setEmailConfig}
                        activeThresholds={activeThresholds}
                        setActiveThresholds={setActiveThresholds}
                        notificationPermission={notificationPermission}
                        swActive={swActive}
                        isDesktop={IS_DESKTOP_RUNTIME}
                        lockStatus={lockStatus}
                        storageInfo={storageInfo}
                        onRequestComputerPermission={handleRequestComputerPermission}
                        onTestComputerNotification={sendTestComputerNotification}
                        onConfigurePin={handleConfigurePin}
                        onChangePin={handleChangePin}
                        onDisablePin={handleDisablePin}
                        onSetAutoLock={handleSetAutoLock}
                        onLockNow={handleLockNow}
                        onOpenUserGuide={handleOpenUserGuide}
                        onExportData={handleExportData}
                      />
                    );
                  default:
                    return (
                      <div className="flex flex-col items-center justify-center h-full text-center py-20 text-xs">
                        <p className="text-[14.5px] text-[#8a887d]">This page could not be loaded.</p>
                      </div>
                    );
                }
              })()}
            </motion.div>
          </AnimatePresence>
        </main>

      </div>

      {/* Command palette */}
      <AnimatePresence>
        {showCommandPalette && (
          <div
            className="fixed inset-0 bg-[#061b26]/40 backdrop-blur-[2px] flex items-start justify-center z-50 p-4 pt-[12vh] select-none"
            onClick={() => setShowCommandPalette(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.99 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white max-w-lg w-full rounded-lg border border-[#e3dfd4] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="h-12 px-4 border-b border-[#f0ede4] flex items-center gap-3">
                <Search className="h-4 w-4 text-[#8a887d] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search contracts, vendors, or pages"
                  value={commandQuery}
                  onChange={(e) => setCommandQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowCommandPalette(false);
                  }}
                  className="w-full bg-transparent text-[15.5px] border-0 outline-hidden focus:ring-0 text-[#0a2a3c] placeholder:text-[#a9a69b]"
                />
                <kbd className="text-[12px] text-[#8a887d] border border-[#e3dfd4] rounded px-1.5 py-0.5">Esc</kbd>
              </div>

              <div className="max-h-[340px] overflow-y-auto p-1.5">
                {commandPaletteResults.length > 0 ? (
                  commandPaletteResults.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={item.action}
                      className="w-full text-left px-3 py-2.5 rounded-md hover:bg-[#f7f5ef] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-[#0a2a3c] truncate leading-tight">{item.title}</p>
                        <p className="text-[13.5px] text-[#8a887d] truncate mt-0.5">{item.subtitle}</p>
                      </div>
                      <span className="text-[12.5px] text-[#a9a69b] shrink-0 capitalize">{item.type}</span>
                    </button>
                  ))
                ) : commandQuery ? (
                  <div className="py-10 text-center text-[14px] text-[#8a887d]">
                    No results for &ldquo;{commandQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="p-2">
                    <p className="px-2 py-1.5 text-[12.5px] font-medium text-[#a9a69b]">Jump to</p>
                    <div className="grid grid-cols-2 gap-1">
                      <button onClick={() => { setActiveTab('Dashboard'); setShowCommandPalette(false); }} className="px-2.5 py-2 text-left text-[14.5px] text-[#0a2a3c] rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer">Dashboard</button>
                      <button onClick={() => { setActiveTab('Import'); setShowCommandPalette(false); }} className="px-2.5 py-2 text-left text-[14.5px] text-[#0a2a3c] rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer">Excel Import</button>
                      <button onClick={() => { setActiveTab('ExpiryCenter'); setShowCommandPalette(false); }} className="px-2.5 py-2 text-left text-[14.5px] text-[#0a2a3c] rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer">Expiry Center</button>
                      <button onClick={() => { setActiveTab('ExcelTemplate'); setShowCommandPalette(false); }} className="px-2.5 py-2 text-left text-[14.5px] text-[#0a2a3c] rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer">Excel Template</button>
                    </div>
                  </div>
                )}
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast notifications */}
      <div className="fixed bottom-6 right-6 space-y-2 z-50 pointer-events-none max-w-sm w-full font-sans">
        <AnimatePresence>
          {desktopToasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pointer-events-auto bg-white border border-[#e3dfd4] p-3 pr-2.5 rounded-lg shadow-lg flex gap-2.5 items-start relative cursor-pointer"
              onClick={() => {
                setDesktopToasts(prev => prev.filter(t => t.id !== toast.id));
              }}
            >
              <span className={`shrink-0 mt-1.5 h-1.5 w-1.5 rounded-full block ${
                toast.type === 'success' ? 'bg-emerald-500'
                  : toast.type === 'warn' ? 'bg-amber-500'
                  : toast.type === 'error' ? 'bg-rose-500'
                  : 'bg-slate-400'
              }`} />
              <div className="min-w-0 text-left">
                <h4 className="font-medium text-[14px] leading-tight text-[#0a2a3c]">{toast.title}</h4>
                <p className="text-[13.5px] text-[#8a887d] leading-relaxed mt-0.5">{toast.message}</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDesktopToasts(prev => prev.filter(t => t.id !== toast.id));
                }}
                className="text-[#c2bfb3] hover:text-[#8a887d] ml-auto text-[13.5px] leading-none shrink-0"
                aria-label="Dismiss"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Local data & security modal */}
      <AnimatePresence>
        {showFileExplorer && (
          <div className="fixed inset-0 bg-[#061b26]/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4 select-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="bg-white rounded-lg border border-[#e3dfd4] shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col"
              role="dialog"
              aria-modal="true"
              aria-labelledby="local-data-panel-title"
            >
              <div className="bg-[#0a2a3c] text-white px-4 py-2.5 flex justify-between items-center">
                <div className="flex items-center gap-2.5">
                  <div className="h-5 w-5 bg-[#c5a059] text-[#0a2a3c] flex items-center justify-center rounded-[3px] font-semibold text-[11px]">
                    C
                  </div>
                  <h3 id="local-data-panel-title" className="font-medium text-[15px]">Local data &amp; security</h3>
                </div>
                <button
                  onClick={() => setShowFileExplorer(false)}
                  className="h-9 w-9 flex items-center justify-center hover:bg-white/10 rounded-md text-white/60 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close local data and security panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4 bg-[#fbfaf6]">
                <DesktopFileExplorer
                  contractsCount={contracts.length}
                  thresholdsCount={activeThresholds.length}
                  isDesktop={IS_DESKTOP_RUNTIME}
                  storageInfo={storageInfo}
                  lockStatus={lockStatus}
                  onOpenUserGuide={handleOpenUserGuide}
                  onClose={() => setShowFileExplorer(false)}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showNotificationPrompt && (
        <NotificationAccessPrompt
          contractCount={contracts.length}
          expiringCount={expiringBadgeCount}
          onDone={() => {
            setShowNotificationPrompt(false);
            void getAppNotificationPermission().then(permission => setNotificationPermission(permission));
          }}
        />
      )}

    </div>
    </div>
  );
}
