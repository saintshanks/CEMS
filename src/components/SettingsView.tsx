import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  HardDrive,
  Info,
  KeyRound,
  Lock,
  Mail,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { EmailConfig } from '../types';
import { ComputerNotificationPermission } from '../utils/notificationService';
import type { LockStatus, OperationResult, OpenGuideResult, PinResult, StorageInfo, ExportResult } from '../utils/desktopBridge';

interface SettingsViewProps {
  onRestoreMockData: () => void;
  emailConfig: EmailConfig;
  setEmailConfig: React.Dispatch<React.SetStateAction<EmailConfig>>;
  activeThresholds: number[];
  setActiveThresholds: React.Dispatch<React.SetStateAction<number[]>>;
  notificationPermission?: ComputerNotificationPermission;
  swActive: boolean;
  isDesktop: boolean;
  lockStatus: LockStatus | null;
  storageInfo: StorageInfo | null;
  onRequestComputerPermission?: () => Promise<void>;
  onTestComputerNotification?: () => Promise<{ ok: boolean; message: string }>;
  onConfigurePin: (pin: string) => Promise<PinResult>;
  onChangePin: (currentPin: string, newPin: string) => Promise<PinResult>;
  onDisablePin: (currentPin: string) => Promise<PinResult>;
  onSetAutoLock: (minutes: number) => Promise<OperationResult>;
  onLockNow: () => Promise<OperationResult>;
  onOpenUserGuide: () => Promise<OpenGuideResult>;
  onExportData: (fileName?: string) => Promise<ExportResult>;
}

const DEFAULT_THRESHOLDS = [30, 15, 7, 3, 1];
const AUTO_LOCK_OPTIONS = [
  { value: 0, label: 'Never (manual lock and cold start only)' },
  { value: 1, label: '1 minute' },
  { value: 5, label: '5 minutes (default)' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
];
const PIN_PATTERN = /^\d{4,12}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Card({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white border border-[#e3dfd4] rounded-lg p-5">
      <div className="flex items-start gap-3">
        <div className="h-8 w-8 rounded-md bg-[#0a2a3c]/5 text-[#0a2a3c] flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">{title}</h2>
          {description && <p className="text-[13.5px] text-[#8a887d] mt-0.5 leading-relaxed">{description}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Notice({
  tone,
  children,
}: {
  tone: 'ok' | 'warn' | 'info';
  children: React.ReactNode;
}) {
  const cls =
    tone === 'ok'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : tone === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-[#e3dfd4] bg-[#fbfaf6] text-[#5f5c52]';
  return (
    <p className={`mt-3 rounded-md border px-3 py-2 text-[13px] leading-relaxed flex items-start gap-2 ${cls}`}>
      {tone === 'ok' ? (
        <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
      ) : tone === 'warn' ? (
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
      ) : (
        <Info className="h-4 w-4 mt-0.5 shrink-0" />
      )}
      <span>{children}</span>
    </p>
  );
}

export default function SettingsView({
  onRestoreMockData,
  emailConfig,
  setEmailConfig,
  activeThresholds,
  setActiveThresholds,
  notificationPermission = 'default',
  swActive,
  isDesktop,
  lockStatus,
  storageInfo,
  onRequestComputerPermission,
  onTestComputerNotification,
  onConfigurePin,
  onChangePin,
  onDisablePin,
  onSetAutoLock,
  onLockNow,
  onOpenUserGuide,
  onExportData,
}: SettingsViewProps) {
  // Reminder preferences (draft-only; CEMS does not send email)
  const [senderEmail, setSenderEmail] = useState(emailConfig.senderEmail);
  const [recipientEmail, setRecipientEmail] = useState(emailConfig.recipientEmail);
  const [appName, setAppName] = useState(emailConfig.appName);
  const [prefStatus, setPrefStatus] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    setSenderEmail(emailConfig.senderEmail);
    setRecipientEmail(emailConfig.recipientEmail);
    setAppName(emailConfig.appName);
  }, [emailConfig]);

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    const sender = senderEmail.trim();
    const recipient = recipientEmail.trim();
    const name = appName.trim().replace(/\s+/g, ' ');
    if (!EMAIL_PATTERN.test(sender)) {
      setPrefStatus({ ok: false, message: 'Enter a valid sender display email address.' });
      return;
    }
    if (!EMAIL_PATTERN.test(recipient)) {
      setPrefStatus({ ok: false, message: 'Enter a valid default recipient email address.' });
      return;
    }
    if (!name) {
      setPrefStatus({ ok: false, message: 'App name cannot be empty.' });
      return;
    }
    setEmailConfig({
      senderEmail: sender.slice(0, 254),
      recipientEmail: recipient.slice(0, 254),
      appName: name.slice(0, 80),
    });
    setPrefStatus({ ok: true, message: 'Reminder preferences saved to local storage.' });
  };

  // Notification controls
  const [notifBusy, setNotifBusy] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const handleRequestPermission = async () => {
    if (!onRequestComputerPermission || notifBusy) return;
    setNotifBusy(true);
    try {
      await onRequestComputerPermission();
      setNotifFeedback(null);
    } finally {
      setNotifBusy(false);
    }
  };
  const handleTestNotification = async () => {
    if (!onTestComputerNotification || notifBusy) return;
    setNotifBusy(true);
    try {
      const result = await onTestComputerNotification();
      setNotifFeedback(result.message);
    } catch {
      setNotifFeedback('The test notification could not be sent.');
    } finally {
      setNotifBusy(false);
    }
  };

  // Thresholds
  const [newThreshold, setNewThreshold] = useState('');
  const [thresholdError, setThresholdError] = useState<string | null>(null);
  const addThreshold = () => {
    const parsed = Number(newThreshold.trim());
    if (!newThreshold.trim() || !Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
      setThresholdError('Enter a whole number of days between 1 and 365.');
      return;
    }
    if (activeThresholds.includes(parsed)) {
      setThresholdError('That threshold already exists.');
      return;
    }
    if (activeThresholds.length >= 5) {
      setThresholdError('You can keep up to five reminder thresholds.');
      return;
    }
    setActiveThresholds(prev => Array.from(new Set([...prev, parsed])).sort((a, b) => b - a));
    setNewThreshold('');
    setThresholdError(null);
  };
  const removeThreshold = (value: number) => {
    setActiveThresholds(prev => prev.filter(v => v !== value));
    setThresholdError(null);
  };
  const restoreDefaultThresholds = () => {
    setActiveThresholds([...DEFAULT_THRESHOLDS]);
    setThresholdError(null);
  };

  // Backup / guide / sample data
  const [exportStatus, setExportStatus] = useState<{ tone: 'ok' | 'warn' | 'info'; message: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setExportStatus(null);
    try {
      const result = await onExportData();
      if (result.ok) {
        setExportStatus({
          tone: 'ok',
          message: `Exported plaintext JSON to ${result.path || 'the selected file'}. Store it securely; the export contains contract data.`,
        });
      } else if (result.canceled) {
        setExportStatus({ tone: 'info', message: 'Export cancelled. No file was written.' });
      } else {
        setExportStatus({ tone: 'warn', message: result.error || 'Export failed.' });
      }
    } catch {
      setExportStatus({ tone: 'warn', message: 'Export failed.' });
    } finally {
      setExporting(false);
    }
  };

  const [confirmRestore, setConfirmRestore] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const handleRestoreSample = () => {
    onRestoreMockData();
    setConfirmRestore(false);
    setRestoreMessage('Sample contracts and default reminder thresholds were restored. Previous register state was overwritten.');
  };

  const [guideStatus, setGuideStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [guideBusy, setGuideBusy] = useState(false);
  const handleOpenGuide = async () => {
    if (guideBusy) return;
    setGuideBusy(true);
    setGuideStatus(null);
    try {
      const result = await onOpenUserGuide();
      if (result.ok) {
        setGuideStatus({ ok: true, message: `Opened the user guide${result.path ? `: ${result.path}` : '.'}` });
      } else {
        setGuideStatus({ ok: false, message: result.error || 'The user guide could not be opened.' });
      }
    } catch {
      setGuideStatus({ ok: false, message: 'The user guide could not be opened.' });
    } finally {
      setGuideBusy(false);
    }
  };

  // App lock (desktop)
  const pinEnabled = Boolean(lockStatus?.pinEnabled);
  const [pinBusy, setPinBusy] = useState(false);
  const [lockMessage, setLockMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [setupPin, setSetupPin] = useState('');
  const [setupPinConfirm, setSetupPinConfirm] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');
  const [disablePin, setDisablePin] = useState('');
  const [autoLockBusy, setAutoLockBusy] = useState(false);

  const runPinAction = async (
    action: () => Promise<PinResult>,
    successMessage: string,
    clear: () => void,
  ) => {
    if (pinBusy) return;
    setPinBusy(true);
    setLockMessage(null);
    try {
      const result = await action();
      if (result.ok) {
        clear();
        setLockMessage({ ok: true, message: successMessage });
      } else {
        setLockMessage({ ok: false, message: result.error || 'The PIN operation failed.' });
      }
    } catch {
      setLockMessage({ ok: false, message: 'The lock service did not respond. Try again.' });
    } finally {
      setPinBusy(false);
    }
  };

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!PIN_PATTERN.test(setupPin)) {
      setLockMessage({ ok: false, message: 'PIN must be 4 to 12 digits.' });
      return;
    }
    if (setupPin !== setupPinConfirm) {
      setLockMessage({ ok: false, message: 'PIN and confirmation do not match.' });
      return;
    }
    await runPinAction(
      () => onConfigurePin(setupPin),
      'App lock enabled. CEMS will ask for this PIN on the next launch, after Lock now, or after the auto-lock timeout.',
      () => {
        setSetupPin('');
        setSetupPinConfirm('');
      },
    );
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!PIN_PATTERN.test(currentPin)) {
      setLockMessage({ ok: false, message: 'Current PIN must be 4 to 12 digits.' });
      return;
    }
    if (!PIN_PATTERN.test(newPin)) {
      setLockMessage({ ok: false, message: 'New PIN must be 4 to 12 digits.' });
      return;
    }
    if (newPin !== newPinConfirm) {
      setLockMessage({ ok: false, message: 'New PIN and confirmation do not match.' });
      return;
    }
    await runPinAction(
      () => onChangePin(currentPin, newPin),
      'PIN changed. Use the new PIN next time CEMS locks.',
      () => {
        setCurrentPin('');
        setNewPin('');
        setNewPinConfirm('');
      },
    );
  };

  const handleDisablePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!PIN_PATTERN.test(disablePin)) {
      setLockMessage({ ok: false, message: 'Current PIN must be 4 to 12 digits.' });
      return;
    }
    await runPinAction(
      () => onDisablePin(disablePin),
      'App lock disabled for this profile.',
      () => setDisablePin(''),
    );
  };

  const handleAutoLockChange = async (minutes: number) => {
    if (autoLockBusy) return;
    setAutoLockBusy(true);
    setLockMessage(null);
    try {
      const result = await onSetAutoLock(minutes);
      if (result.ok) {
        setLockMessage({
          ok: true,
          message:
            minutes === 0
              ? 'Auto-lock disabled. CEMS still locks on cold start and when you choose Lock now.'
              : `Auto-lock set to ${minutes} minute${minutes === 1 ? '' : 's'} of inactivity.`,
        });
      } else {
        setLockMessage({ ok: false, message: result.error || 'Could not update auto-lock.' });
      }
    } catch {
      setLockMessage({ ok: false, message: 'The lock service did not respond. Try again.' });
    } finally {
      setAutoLockBusy(false);
    }
  };

  const handleLockNow = async () => {
    if (pinBusy) return;
    setPinBusy(true);
    try {
      const result = await onLockNow();
      if (!result.ok) setLockMessage({ ok: false, message: result.error || 'Could not lock CEMS.' });
    } catch {
      setLockMessage({ ok: false, message: 'The lock service did not respond. Try again.' });
    } finally {
      setPinBusy(false);
    }
  };

  const permissionLabel =
    notificationPermission === 'granted'
      ? 'Allowed'
      : notificationPermission === 'denied'
        ? 'Blocked'
        : notificationPermission === 'unsupported'
          ? 'Not supported'
          : 'Not requested yet';

  const cooldownSeconds =
    lockStatus?.lockedUntil && lockStatus.lockedUntil > Date.now()
      ? Math.ceil((lockStatus.lockedUntil - Date.now()) / 1000)
      : 0;

  const inputCls =
    'w-full h-10 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14px] text-[#0a2a3c] outline-none focus:border-[#c5a059] focus:ring-2 focus:ring-[#c5a059]/20 disabled:opacity-60';
  const labelCls = 'block text-[13px] font-medium text-[#4d4a42] mb-1.5';
  const primaryBtn =
    'h-10 rounded-md bg-[#0a2a3c] px-4 text-[14px] font-medium text-white hover:bg-[#061b26] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer inline-flex items-center justify-center gap-2';
  const secondaryBtn =
    'h-10 rounded-md border border-[#e3dfd4] bg-white px-3.5 text-[14px] font-medium text-[#0a2a3c] hover:bg-[#f7f5ef] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer inline-flex items-center justify-center gap-2';

  return (
    <div id="settings-view" className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[#0a2a3c]">Settings</h1>
        <p className="text-[14.5px] text-[#8a887d] mt-1">
          Local reminder preferences, notifications, security, export and user guide.
        </p>
      </div>

      {!isDesktop && (
        <Notice tone="info">
          This browser or mobile build stores app data in {`localStorage`}. The encrypted Windows vault and app lock are available
          in the Windows desktop build only.
        </Notice>
      )}

      {/* Security & App Lock */}
      <Card
        icon={<ShieldCheck className="h-4 w-4" />}
        title="Security & app lock"
        description="Windows desktop stores app data in an Electron safeStorage (Windows DPAPI) encrypted vault. App lock is optional."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-[#e3dfd4] bg-[#fbfaf6] p-3 text-[13px]">
            <p className="font-medium text-[#0a2a3c] mb-1">Encrypted storage</p>
            {isDesktop ? (
              <dl className="space-y-1 text-[#5f5c52]">
                <div className="flex gap-2">
                  <dt className="shrink-0 text-[#8a887d]">Status:</dt>
                  <dd className={storageInfo?.encryptionAvailable ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                    {storageInfo?.encryptionAvailable ? 'Available (fail-closed)' : 'Unavailable — session-only memory mode'}
                  </dd>
                </div>
                <div className="flex gap-2">
                  <dt className="shrink-0 text-[#8a887d]">Backend:</dt>
                  <dd className="break-words">{storageInfo?.encryptionBackend || 'Electron safeStorage'}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="shrink-0 text-[#8a887d]">Vault:</dt>
                  <dd className="break-all font-mono text-[12px]">{storageInfo?.vaultPath || 'Loading…'}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-[#5f5c52]">Browser/WebView localStorage (not encrypted by CEMS).</p>
            )}
          </div>
          <div className="rounded-md border border-[#e3dfd4] bg-[#fbfaf6] p-3 text-[13px]">
            <p className="font-medium text-[#0a2a3c] mb-1">App lock</p>
            {isDesktop ? (
              <dl className="space-y-1 text-[#5f5c52]">
                <div className="flex gap-2">
                  <dt className="shrink-0 text-[#8a887d]">PIN:</dt>
                  <dd className="font-medium text-[#0a2a3c]">{pinEnabled ? 'Enabled' : 'Not set (off)'}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="shrink-0 text-[#8a887d]">Auto-lock:</dt>
                  <dd>
                    {pinEnabled
                      ? `${lockStatus?.autoLockMinutes ?? 5} minute${(lockStatus?.autoLockMinutes ?? 5) === 1 ? '' : 's'} of inactivity`
                      : 'Takes effect after a PIN is set'}
                  </dd>
                </div>
                <p className="text-[12.5px] text-[#8a887d] leading-relaxed">
                  PIN is stored only as a salted PBKDF2-SHA256 hash inside the encrypted vault. There is no PIN recovery
                  or backdoor; if you forget it, local data must be reset.
                </p>
              </dl>
            ) : (
              <p className="text-[#5f5c52]">App lock requires the Windows desktop build.</p>
            )}
          </div>
        </div>

        {isDesktop && lockStatus && (
          <div className="mt-4 space-y-4">
            {!pinEnabled ? (
              <form onSubmit={handleSetupPin} className="rounded-md border border-[#e3dfd4] p-4">
                <h3 className="text-[14px] font-semibold text-[#0a2a3c] flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#c5a059]" /> Set up app lock PIN
                </h3>
                <p className="text-[13px] text-[#8a887d] mt-1">
                  Use 4 to 12 digits. Enabling the PIN keeps this session unlocked; it takes effect on the next launch, Lock now,
                  or idle timeout.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="setup-pin" className={labelCls}>New PIN</label>
                    <input
                      id="setup-pin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={12}
                      value={setupPin}
                      onChange={e => setSetupPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="4–12 digits"
                      className={inputCls}
                      disabled={pinBusy}
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-pin-confirm" className={labelCls}>Confirm PIN</label>
                    <input
                      id="setup-pin-confirm"
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={12}
                      value={setupPinConfirm}
                      onChange={e => setSetupPinConfirm(e.target.value.replace(/\D/g, ''))}
                      placeholder="Repeat PIN"
                      className={inputCls}
                      disabled={pinBusy}
                    />
                  </div>
                </div>
                <button type="submit" className={`${primaryBtn} mt-3`} disabled={pinBusy}>
                  <Lock className="h-4 w-4" /> {pinBusy ? 'Saving…' : 'Enable PIN'}
                </button>
              </form>
            ) : (
              <>
                <div className="rounded-md border border-[#e3dfd4] p-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                    <div>
                      <label htmlFor="auto-lock-select" className={labelCls}>Auto-lock after inactivity</label>
                      <select
                        id="auto-lock-select"
                        value={lockStatus.autoLockMinutes}
                        onChange={e => void handleAutoLockChange(Number(e.target.value))}
                        disabled={autoLockBusy}
                        className={inputCls}
                      >
                        {AUTO_LOCK_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                    <button type="button" onClick={() => void handleLockNow()} disabled={pinBusy} className={secondaryBtn}>
                      <Lock className="h-4 w-4" /> Lock now
                    </button>
                  </div>
                  <p className="text-[12.5px] text-[#8a887d]">
                    Lock now clears contract data from the interface and returns to the PIN screen.
                  </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <form onSubmit={handleChangePin} className="rounded-md border border-[#e3dfd4] p-4">
                    <h3 className="text-[14px] font-semibold text-[#0a2a3c]">Change PIN</h3>
                    <div className="mt-3 space-y-3">
                      <div>
                        <label htmlFor="change-current-pin" className={labelCls}>Current PIN</label>
                        <input
                          id="change-current-pin"
                          type="password"
                          inputMode="numeric"
                          autoComplete="current-password"
                          maxLength={12}
                          value={currentPin}
                          onChange={e => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                          className={inputCls}
                          disabled={pinBusy}
                        />
                      </div>
                      <div>
                        <label htmlFor="change-new-pin" className={labelCls}>New PIN</label>
                        <input
                          id="change-new-pin"
                          type="password"
                          inputMode="numeric"
                          autoComplete="new-password"
                          maxLength={12}
                          value={newPin}
                          onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))}
                          className={inputCls}
                          disabled={pinBusy}
                        />
                      </div>
                      <div>
                        <label htmlFor="change-new-pin-confirm" className={labelCls}>Confirm new PIN</label>
                        <input
                          id="change-new-pin-confirm"
                          type="password"
                          inputMode="numeric"
                          autoComplete="new-password"
                          maxLength={12}
                          value={newPinConfirm}
                          onChange={e => setNewPinConfirm(e.target.value.replace(/\D/g, ''))}
                          className={inputCls}
                          disabled={pinBusy}
                        />
                      </div>
                    </div>
                    <button type="submit" className={`${primaryBtn} mt-3`} disabled={pinBusy}>
                      Update PIN
                    </button>
                  </form>

                  <form onSubmit={handleDisablePin} className="rounded-md border border-[#e3dfd4] p-4">
                    <h3 className="text-[14px] font-semibold text-[#0a2a3c]">Disable app lock</h3>
                    <p className="text-[13px] text-[#8a887d] mt-1">
                      Requires your current PIN. CEMS stays unlocked after disabling.
                    </p>
                    <div className="mt-3">
                      <label htmlFor="disable-current-pin" className={labelCls}>Current PIN</label>
                      <input
                        id="disable-current-pin"
                        type="password"
                        inputMode="numeric"
                        autoComplete="current-password"
                        maxLength={12}
                        value={disablePin}
                        onChange={e => setDisablePin(e.target.value.replace(/\D/g, ''))}
                        className={inputCls}
                        disabled={pinBusy}
                      />
                    </div>
                    <button type="submit" className={`${secondaryBtn} mt-3`} disabled={pinBusy}>
                      Disable PIN
                    </button>
                  </form>
                </div>
              </>
            )}

            {lockStatus.remainingAttempts !== undefined && lockStatus.remainingAttempts < 5 && (
              <Notice tone="warn">
                Failed PIN attempts: {5 - lockStatus.remainingAttempts} of 5.
                {cooldownSeconds > 0
                  ? ` Try again in ${cooldownSeconds} second${cooldownSeconds === 1 ? '' : 's'}.`
                  : ` ${lockStatus.remainingAttempts} attempt${lockStatus.remainingAttempts === 1 ? '' : 's'} remaining before a 30-second cooldown.`}
              </Notice>
            )}
            {lockMessage && <Notice tone={lockMessage.ok ? 'ok' : 'warn'}>{lockMessage.message}</Notice>}
          </div>
        )}
      </Card>

      {/* Reminder preferences */}
      <Card
        icon={<Mail className="h-4 w-4" />}
        title="Reminder preferences"
        description="Used only to prefill plain-text reminder drafts that you copy and send from your own email client."
      >
        <form onSubmit={handleSavePreferences} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sender-email" className={labelCls}>Sender display email</label>
              <input
                id="sender-email"
                type="email"
                value={senderEmail}
                onChange={e => setSenderEmail(e.target.value)}
                className={inputCls}
                placeholder="notifications@cems.example"
              />
            </div>
            <div>
              <label htmlFor="recipient-email" className={labelCls}>Default recipient email</label>
              <input
                id="recipient-email"
                type="email"
                value={recipientEmail}
                onChange={e => setRecipientEmail(e.target.value)}
                className={inputCls}
                placeholder="contracts@cems.example"
              />
            </div>
          </div>
          <div className="max-w-sm">
            <label htmlFor="app-name" className={labelCls}>App display name</label>
            <input
              id="app-name"
              type="text"
              maxLength={80}
              value={appName}
              onChange={e => setAppName(e.target.value)}
              className={inputCls}
              placeholder="CEMS"
            />
          </div>
          <Notice tone="info">
            CEMS does not send email and does not connect to an SMTP server. There is no SMTP host, port, encryption mode or
            password in this release. Reminders builds a plain-text draft that you copy into your own email client.
          </Notice>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className={primaryBtn}>Save preferences</button>
            {prefStatus && (
              <span className={`text-[13px] ${prefStatus.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                {prefStatus.message}
              </span>
            )}
          </div>
        </form>
      </Card>

      {/* Notifications and thresholds */}
      <Card
        icon={<Bell className="h-4 w-4" />}
        title="Expiry alerts and reminder thresholds"
        description="System notifications are generated only while CEMS is running. There is no background service or email sender."
      >
        <div className="rounded-md border border-[#e3dfd4] bg-[#fbfaf6] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[#0a2a3c]">System notifications</p>
              <p className="text-[13px] text-[#5f5c52] mt-0.5">
                Permission: <span className="font-medium">{permissionLabel}</span>. CEMS checks expiring contracts on launch,
                hourly while open, and when you run a scan.
              </p>
              {!isDesktop && swActive && (
                <p className="text-[12.5px] text-[#8a887d] mt-1">Browser notification worker is registered.</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {onRequestComputerPermission && notificationPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void handleRequestPermission()}
                  disabled={notifBusy}
                  className={primaryBtn}
                >
                  <Bell className="h-4 w-4" /> {notifBusy ? 'Working…' : 'Allow alerts'}
                </button>
              )}
              {onTestComputerNotification && (
                <button
                  type="button"
                  onClick={() => void handleTestNotification()}
                  disabled={notifBusy}
                  className={secondaryBtn}
                >
                  Send test notification
                </button>
              )}
            </div>
          </div>
          {notifFeedback && <Notice tone="info">{notifFeedback}</Notice>}
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-medium text-[#0a2a3c]">Reminder thresholds (days before expiry)</h3>
              <p className="text-[13px] text-[#8a887d] mt-0.5">
                Up to five whole-number lead times between 1 and 365 days. Expiry day is always treated as due today.
              </p>
            </div>
            <button
              type="button"
              onClick={restoreDefaultThresholds}
              className="text-[13px] text-[#7d5d22] hover:underline shrink-0 cursor-pointer"
            >
              Reset defaults
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {activeThresholds.length === 0 ? (
              <p className="text-[13px] text-[#8a887d]">No lead-time thresholds set. Overdue and due-today items still appear in Reminders.</p>
            ) : (
              activeThresholds.map(value => (
                <span
                  key={value}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-[#fbfaf6] px-2.5 py-1.5 text-[13.5px] text-[#0a2a3c]"
                >
                  {value} day{value === 1 ? '' : 's'}
                  <button
                    type="button"
                    onClick={() => removeThreshold(value)}
                    aria-label={`Remove ${value}-day threshold`}
                    className="text-[#8a887d] hover:text-rose-600 cursor-pointer leading-none"
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
          <div className="mt-3 flex max-w-xs gap-2">
            <input
              type="number"
              min={1}
              max={365}
              step={1}
              value={newThreshold}
              onChange={e => setNewThreshold(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addThreshold();
                }
              }}
              placeholder="Days before expiry"
              aria-label="New reminder threshold in days"
              className={inputCls}
            />
            <button type="button" onClick={addThreshold} className={secondaryBtn}>Add</button>
          </div>
          {thresholdError && <p className="mt-2 text-[13px] text-amber-700">{thresholdError}</p>}
        </div>
      </Card>

      {/* Data & backup */}
      <Card
        icon={<HardDrive className="h-4 w-4" />}
        title="Data, export and restore"
        description="CEMS has no automatic backup, cloud sync or backup history. Export is a manual plaintext JSON snapshot."
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-[#e3dfd4] p-4">
            <h3 className="text-[14px] font-semibold text-[#0a2a3c] flex items-center gap-2">
              <Download className="h-4 w-4 text-[#c5a059]" /> Export data (JSON)
            </h3>
            <p className="text-[13px] text-[#8a887d] mt-1 leading-relaxed">
              Saves contracts, reminder thresholds and reminder preferences. The export is unencrypted and contains no PIN hash
              or vault keys. There is no JSON import/restore in this release.
            </p>
            <button type="button" onClick={() => void handleExport()} disabled={exporting} className={`${primaryBtn} mt-3`}>
              <Download className="h-4 w-4" /> {exporting ? 'Waiting for save dialog…' : 'Export data'}
            </button>
            {exportStatus && <Notice tone={exportStatus.tone}>{exportStatus.message}</Notice>}
          </div>

          <div className="rounded-md border border-[#e3dfd4] p-4">
            <h3 className="text-[14px] font-semibold text-[#0a2a3c] flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-[#c5a059]" /> Restore sample data
            </h3>
            <p className="text-[13px] text-[#8a887d] mt-1 leading-relaxed">
              Replaces the current contracts and reminder thresholds with the original illustrative sample dataset. This
              overwrites current register state; export first if you need to keep it.
            </p>
            {!confirmRestore ? (
              <button
                type="button"
                onClick={() => {
                  setRestoreMessage(null);
                  setConfirmRestore(true);
                }}
                className={`${secondaryBtn} mt-3`}
              >
                Restore sample data…
              </button>
            ) : (
              <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3">
                <p className="text-[13px] text-amber-800">Replace your current contracts and thresholds with sample data?</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleRestoreSample}
                    className="h-9 rounded-md bg-amber-700 px-3 text-[13.5px] font-medium text-white hover:bg-amber-800 cursor-pointer"
                  >
                    Yes, overwrite with samples
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRestore(false)}
                    className="h-9 rounded-md border border-[#e3dfd4] bg-white px-3 text-[13.5px] font-medium text-[#0a2a3c] hover:bg-[#f7f5ef] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {restoreMessage && <Notice tone="ok">{restoreMessage}</Notice>}
          </div>
        </div>

        <div className="mt-4 rounded-md border border-[#e3dfd4] bg-[#fbfaf6] p-4 text-[13px] text-[#5f5c52] leading-relaxed space-y-1.5">
          <p className="font-medium text-[#0a2a3c]">Uninstall and data deletion</p>
          <p>
            {isDesktop
              ? 'Uninstall CEMS from Windows Settings > Apps > Installed apps. On a normal uninstall, the installer removes the app and its %APPDATA%\\CEMS data folder, including the encrypted vault. Exported files you saved elsewhere are not deleted.'
              : 'To remove local data, clear this site’s browser storage or uninstall the mobile app.'}
          </p>
          <p>There is no simulated uninstall, fake backup history or SQLite database in this app.</p>
        </div>
      </Card>

      {/* Guide & version */}
      <Card
        icon={<FileText className="h-4 w-4" />}
        title="User guide and version"
        description="The installed Windows build packages this guide as README.md beside the application."
      >
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void handleOpenGuide()} disabled={guideBusy} className={secondaryBtn}>
            <FolderOpen className="h-4 w-4" /> {guideBusy ? 'Opening…' : 'Open user guide'}
          </button>
          <span className="text-[13px] text-[#5f5c52]">
            Version <span className="font-medium text-[#0a2a3c]">{storageInfo?.appVersion || '1.0.1'}</span>
            {isDesktop ? ' · Windows desktop' : ' · Browser/mobile build'}
          </span>
        </div>
        {guideStatus && <Notice tone={guideStatus.ok ? 'ok' : 'warn'}>{guideStatus.message}</Notice>}
        <p className="mt-3 text-[12.5px] text-[#8a887d] flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span>
            The build is unsigned, so Windows SmartScreen may warn. Verify the published SHA-256 checksum before running it.
            No release is “fully secure”; see the guide’s security limitations section.
          </span>
        </p>
      </Card>
    </div>
  );
}
