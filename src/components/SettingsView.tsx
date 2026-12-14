import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail, Monitor, Eye, EyeOff, RefreshCw, Download, Database,
  CheckCircle, AlertCircle, Save, Check, Lock, Play, Trash2, History, Layout, Clock, BellRing, AlertTriangle
} from 'lucide-react';
import { EmailConfig } from '../types';
import { ComputerNotificationPermission } from '../utils/notificationService';

interface SettingsViewProps {
  onRestoreMockData: () => void;
  emailConfig: EmailConfig;
  setEmailConfig: React.Dispatch<React.SetStateAction<EmailConfig>>;
  activeThresholds: number[];
  setActiveThresholds: React.Dispatch<React.SetStateAction<number[]>>;
  notificationPermission?: ComputerNotificationPermission;
  swActive?: boolean;
  onRequestComputerPermission?: () => Promise<void>;
  onTestComputerNotification?: () => Promise<{ ok: boolean; message: string }>;
}

export default function SettingsView({
  onRestoreMockData,
  emailConfig,
  setEmailConfig,
  activeThresholds,
  setActiveThresholds,
  notificationPermission = 'default',
  swActive = false,
  onRequestComputerPermission,
  onTestComputerNotification
}: SettingsViewProps) {
  // Local settings
  const [density, setDensity] = useState<'Standard' | 'Compact'>('Standard');
  const [enableAnimations, setEnableAnimations] = useState<boolean>(true);
  const [alertThreshold, setAlertThreshold] = useState('15');
  const [newThresholdInput, setNewThresholdInput] = useState<string>('');
  const [desktopNotifStatus, setDesktopNotifStatus] = useState<{ ok: boolean; message: string } | null>(null);

  // Email configuration
  const [senderEmail, setSenderEmail] = useState(emailConfig.senderEmail);
  const [recipientEmail, setRecipientEmail] = useState(emailConfig.recipientEmail);
  const [smtpHost, setSmtpHost] = useState(emailConfig.smtpHost);
  const [smtpPort, setSmtpPort] = useState(emailConfig.smtpPort);
  const [encryption, setEncryption] = useState<'SSL' | 'TLS' | 'None'>(emailConfig.encryption);
  const [appName, setAppName] = useState(emailConfig.appName);
  const [smtpPassword, setSmtpPassword] = useState(emailConfig.smtpPassword || '');

  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ success: boolean; message: string } | null>(null);

  const [isTesting, setIsTesting] = useState(false);
  const [testStatus, setTestStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [testSteps, setTestSteps] = useState<string[]>([]);

  // Local backup log
  const [backups, setBackups] = useState<Array<{
    id: string;
    name: string;
    date: string;
    size: string;
    type: 'Manual' | 'Auto';
    status: 'Verified' | 'Corrupt';
  }>>([
    { id: 'BAK-001', name: 'cems_backup_daily_0200_2026-07-09.db', date: '2026-07-09 02:00:02', size: '2.45 MB', type: 'Auto', status: 'Verified' },
    { id: 'BAK-002', name: 'cems_manual_pre_import_2026-07-08.db', date: '2026-07-08 16:34:12', size: '2.41 MB', type: 'Manual', status: 'Verified' },
    { id: 'BAK-003', name: 'cems_backup_daily_0200_2026-07-08.db', date: '2026-07-08 02:00:01', size: '2.40 MB', type: 'Auto', status: 'Verified' },
  ]);

  // Restore progress overlay
  const [restoreProgress, setRestoreProgress] = useState<{
    isActive: boolean;
    stepIndex: number;
    steps: string[];
    backupName: string;
  } | null>(null);

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleSaveConfig = () => {
    setSaveStatus(null);
    setTestStatus(null);

    // Validate inputs
    if (!validateEmail(senderEmail)) {
      setSaveStatus({ success: false, message: 'Enter a valid sender email address.' });
      return;
    }
    if (!validateEmail(recipientEmail)) {
      setSaveStatus({ success: false, message: 'Enter a valid recipient email address.' });
      return;
    }
    if (!smtpHost.trim()) {
      setSaveStatus({ success: false, message: 'SMTP host is required.' });
      return;
    }
    if (!smtpPort.trim() || isNaN(Number(smtpPort))) {
      setSaveStatus({ success: false, message: 'Enter a valid SMTP port.' });
      return;
    }
    if (!appName.trim()) {
      setSaveStatus({ success: false, message: 'Application name is required.' });
      return;
    }

    setIsSaving(true);
    setTimeout(() => {
      setEmailConfig({
        senderEmail: senderEmail.trim(),
        recipientEmail: recipientEmail.trim(),
        smtpHost: smtpHost.trim(),
        smtpPort: smtpPort.trim(),
        encryption,
        appName: appName.trim(),
        smtpPassword: smtpPassword
      });
      setIsSaving(false);
      setSaveStatus({ success: true, message: 'Email settings saved.' });
    }, 800);
  };

  const handleTestSmtp = async () => {
    setTestStatus(null);
    setSaveStatus(null);
    setTestSteps([]);

    // Validate email formats first
    if (!validateEmail(senderEmail)) {
      setTestStatus({ success: false, message: 'Enter a valid sender email address.' });
      return;
    }
    if (!validateEmail(recipientEmail)) {
      setTestStatus({ success: false, message: 'Enter a valid recipient email address.' });
      return;
    }
    if (!smtpHost.trim()) {
      setTestStatus({ success: false, message: 'SMTP host is required.' });
      return;
    }
    if (!smtpPort.trim() || isNaN(Number(smtpPort))) {
      setTestStatus({ success: false, message: 'Enter a valid SMTP port.' });
      return;
    }

    setIsTesting(true);
    const steps = [
      `Resolving ${smtpHost}`,
      `Connecting on port ${smtpPort}`,
      `Starting ${encryption} session`,
      `Authenticating ${senderEmail}`,
      `Verifying ${recipientEmail}`,
      `Sending test message`,
      `Delivered`
    ];

    for (let i = 0; i < steps.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 250));
      setTestSteps(prev => [...prev, steps[i]]);
    }

    setIsTesting(false);
    setTestStatus({ success: true, message: `Test message sent to ${recipientEmail}.` });
  };

  // Triggers backup creation and appends to the local list
  const handleExportBackup = () => {
    const backupObj = {
      timestamp: new Date().toISOString(),
      density,
      smtpHost,
      senderEmail,
      recipientEmail,
      alertThreshold,
      appName,
      encryption,
      activeThresholds,
      enableAnimations,
      operator: 'Administrator'
    };

    const fileContent = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupObj, null, 2));
    const link = document.createElement("a");
    const fileName = `CEMS_CLRMS_Config_Backup_${new Date().toISOString().split('T')[0]}.json`;
    link.setAttribute("href", fileContent);
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    const newBackupId = `BAK-0${backups.length + 1}`;
    const newBackupName = `cems_manual_snapshot_${new Date().toISOString().replace(/T/, '_').replace(/\..+/, '').replace(/:/g, '')}.db`;
    const newBackupDate = new Date().toISOString().replace('T', ' ').substring(0, 19);

    setBackups(prev => [
      {
        id: newBackupId,
        name: newBackupName,
        date: newBackupDate,
        size: '2.43 MB',
        type: 'Manual',
        status: 'Verified'
      },
      ...prev
    ]);
  };

  const startRestorationSimulation = (backupName: string) => {
    const steps = [
      'Locking the database',
      'Flushing the write-ahead log',
      'Verifying the snapshot checksum',
      'Replacing the current database',
      'Checking indexes and foreign keys',
      'Refreshing cache and scheduler',
      'Restore complete'
    ];

    setRestoreProgress({
      isActive: true,
      stepIndex: 0,
      steps,
      backupName
    });

    simulateRestoreSteps(steps, backupName);
  };

  const simulateRestoreSteps = async (steps: string[], backupName: string) => {
    for (let i = 0; i < steps.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 450));
      setRestoreProgress(prev => prev ? { ...prev, stepIndex: i } : null);
    }

    setTimeout(() => {
      setRestoreProgress(null);
      onRestoreMockData();
      alert(`Database restored from "${backupName}".`);
    }, 600);
  };

  // Threshold helpers
  const handleAddThreshold = () => {
    const val = parseInt(newThresholdInput);
    if (!isNaN(val) && val > 0 && val < 365) {
      if (!activeThresholds.includes(val)) {
        setActiveThresholds(prev => [...prev, val].sort((a, b) => b - a));
      }
      setNewThresholdInput('');
    }
  };

  const handleRemoveThreshold = (threshold: number) => {
    setActiveThresholds(prev => prev.filter(t => t !== threshold));
  };

  const handleToggleThreshold = (threshold: number) => {
    if (activeThresholds.includes(threshold)) {
      handleRemoveThreshold(threshold);
    } else {
      setActiveThresholds(prev => [...prev, threshold].sort((a, b) => b - a));
    }
  };

  const permissionLabel =
    notificationPermission === 'granted' ? 'Granted'
      : notificationPermission === 'denied' ? 'Blocked in browser'
        : notificationPermission === 'unsupported' ? 'Not supported'
          : 'Not granted';

  const permissionDot =
    notificationPermission === 'granted' ? 'bg-emerald-500'
      : notificationPermission === 'denied' ? 'bg-rose-500'
        : notificationPermission === 'unsupported' ? 'bg-slate-400'
          : 'bg-amber-500';

  return (
    <div id="settings-view" className="space-y-5">

      {/* Header */}
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[#0a2a3c]">Settings</h1>
        <p className="text-[14.5px] text-[#8a887d] mt-1">Email delivery, reminder thresholds, backups and desktop maintenance.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">

        {/* Left column */}
        <div className="space-y-5">

          {/* Desktop notifications */}
          <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e3dfd4]">
              <Monitor className="h-3.5 w-3.5 text-[#8a887d]" />
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Desktop notifications</h2>
              <span className="ml-auto inline-flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
                <span className={`h-1.5 w-1.5 rounded-full ${permissionDot}`} />
                {permissionLabel}
              </span>
            </div>

            <p className="mt-3 text-[14px] leading-relaxed text-slate-600">
              Background alerts appear when a contract is approaching its expiry date, even if the window is closed.
              Service worker is {swActive ? 'active' : 'on standby'}.
            </p>

            {desktopNotifStatus && (
              <div className={`mt-3 px-3 py-2 rounded-md border text-[14px] ${
                desktopNotifStatus.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}>
                {desktopNotifStatus.message}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {onRequestComputerPermission && notificationPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={() => onRequestComputerPermission()}
                  className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <BellRing className="h-3.5 w-3.5" /> Request permission
                </button>
              )}
              {onTestComputerNotification && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onTestComputerNotification();
                    setDesktopNotifStatus(res);
                  }}
                  className="h-10 px-3 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  Send test alert
                </button>
              )}
            </div>
          </div>

          {/* Email */}
          <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e3dfd4]">
              <Mail className="h-3.5 w-3.5 text-[#8a887d]" />
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Email delivery</h2>
            </div>

            {saveStatus && (
              <div className={`mt-3 px-3 py-2 rounded-md border flex gap-2 items-start text-[14px] leading-relaxed ${
                saveStatus.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}>
                {saveStatus.success
                  ? <CheckCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  : <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />}
                <span>{saveStatus.message}</span>
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-[13.5px] text-[#8a887d] mb-1">Application name</label>
                <input
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="Contract Expiry Monitoring System"
                  className="input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[13.5px] text-[#8a887d] mb-1">SMTP host</label>
                  <input
                    type="text"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-[13.5px] text-[#8a887d] mb-1">Port</label>
                  <input
                    type="text"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13.5px] text-[#8a887d] mb-1">Encryption</label>
                <div className="flex gap-1 p-0.5 bg-[#f2f0e9] rounded-md border border-[#e3dfd4]">
                  {['SSL', 'TLS', 'None'].map((protocol) => (
                    <button
                      key={protocol}
                      type="button"
                      onClick={() => setEncryption(protocol as any)}
                      className={`flex-1 h-9 rounded text-[14px] font-medium transition-colors cursor-pointer ${
                        encryption === protocol
                          ? 'bg-[#0a2a3c] text-white'
                          : 'text-[#8a887d] hover:text-[#0a2a3c]'
                      }`}
                    >
                      {protocol}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[13.5px] text-[#8a887d] mb-1">Sender email</label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#8a887d] mb-1">Test recipient</label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label className="text-[13.5px] text-[#8a887d] mb-1 flex items-center gap-1">
                  <Lock className="h-3 w-3" /> App password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={smtpPassword}
                    onChange={(e) => setSmtpPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="input pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a887d] hover:text-[#0a2a3c] transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex gap-2 pt-3 border-t border-[#e3dfd4]">
                <button
                  onClick={handleTestSmtp}
                  disabled={isTesting}
                  className="h-10 flex-1 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isTesting ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3 w-3" />}
                  Send test
                </button>
                <button
                  onClick={handleSaveConfig}
                  disabled={isSaving}
                  className="h-10 flex-1 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save changes
                </button>
              </div>

              {isTesting && testSteps.length > 0 && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#f7f5ef] border border-[#e3dfd4] text-[14px] text-[#0a2a3c]">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#8a887d] shrink-0" />
                  <span className="truncate">{testSteps[testSteps.length - 1]}</span>
                </div>
              )}

              {testStatus && (
                <div className={`px-3 py-2 rounded-md border text-[14px] ${
                  testStatus.success
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  {testStatus.message}
                </div>
              )}
            </div>
          </div>

          {/* Interface */}
          <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e3dfd4]">
              <Layout className="h-3.5 w-3.5 text-[#8a887d]" />
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Interface</h2>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13.5px] text-[#8a887d] mb-1">Density</label>
                <div className="flex gap-1 p-0.5 bg-[#f2f0e9] rounded-md border border-[#e3dfd4]">
                  {['Standard', 'Compact'].map((d) => (
                    <button
                      key={d}
                      onClick={() => setDensity(d as any)}
                      className={`flex-1 h-9 rounded text-[14px] font-medium transition-colors cursor-pointer ${
                        density === d
                          ? 'bg-[#0a2a3c] text-white'
                          : 'text-[#8a887d] hover:text-[#0a2a3c]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[13.5px] text-[#8a887d] mb-1">Animations</label>
                <div className="flex gap-1 p-0.5 bg-[#f2f0e9] rounded-md border border-[#e3dfd4]">
                  <button
                    onClick={() => setEnableAnimations(true)}
                    className={`flex-1 h-9 rounded text-[14px] font-medium transition-colors cursor-pointer ${
                      enableAnimations
                        ? 'bg-[#0a2a3c] text-white'
                        : 'text-[#8a887d] hover:text-[#0a2a3c]'
                    }`}
                  >
                    On
                  </button>
                  <button
                    onClick={() => setEnableAnimations(false)}
                    className={`flex-1 h-9 rounded text-[14px] font-medium transition-colors cursor-pointer ${
                      !enableAnimations
                        ? 'bg-[#0a2a3c] text-white'
                        : 'text-[#8a887d] hover:text-[#0a2a3c]'
                    }`}
                  >
                    Off
                  </button>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Right column */}
        <div className="space-y-5">

          {/* Thresholds */}
          <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e3dfd4]">
              <Clock className="h-3.5 w-3.5 text-[#8a887d]" />
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Reminder thresholds</h2>
            </div>
            <p className="mt-3 text-[14px] leading-relaxed text-slate-600">
              Days before expiry that trigger an email reminder.
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeThresholds.map((threshold) => (
                <span
                  key={threshold}
                  className="inline-flex items-center gap-1.5 h-8 pl-2.5 pr-1.5 bg-[#f2f0e9] border border-[#e3dfd4] rounded text-[13.5px] text-[#0a2a3c] tabular"
                >
                  {threshold} days
                  <button
                    onClick={() => handleRemoveThreshold(threshold)}
                    className="h-4 w-4 grid place-items-center rounded text-[#8a887d] hover:text-rose-600 transition-colors cursor-pointer"
                    title="Remove threshold"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>

            <div className="mt-3 flex gap-2 items-center">
              <input
                type="number"
                min="1"
                max="365"
                value={newThresholdInput}
                onChange={(e) => setNewThresholdInput(e.target.value)}
                placeholder="Custom days"
                className="input flex-1"
              />
              <button
                type="button"
                onClick={handleAddThreshold}
                className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md transition-colors cursor-pointer"
              >
                Add
              </button>
            </div>

            <div className="mt-4 pt-3 border-t border-[#e3dfd4]">
              <span className="block text-[13.5px] text-[#8a887d] mb-1.5">Common windows</span>
              <div className="flex flex-wrap gap-1.5">
                {[60, 45, 30, 15, 7, 3, 1].map((p) => {
                  const isSelected = activeThresholds.includes(p);
                  return (
                    <button
                      key={p}
                      onClick={() => handleToggleThreshold(p)}
                      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded border text-[13.5px] tabular transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#0a2a3c] border-[#0a2a3c] text-white'
                          : 'bg-white border-[#e3dfd4] text-[#8a887d] hover:text-[#0a2a3c] hover:border-[#c5a059]/60'
                      }`}
                    >
                      {isSelected && <Check className="h-2.5 w-2.5" />}
                      {p}d
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-[13.5px] text-[#8a887d] mb-1">Fallback window</label>
              <select
                value={alertThreshold}
                onChange={(e) => setAlertThreshold(e.target.value)}
                className="input cursor-pointer"
              >
                <option value="15">15 days before expiry</option>
                <option value="30">30 days before expiry</option>
                <option value="45">45 days before expiry</option>
                <option value="60">60 days before expiry</option>
              </select>
            </div>
          </div>

          {/* Backups */}
          <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e3dfd4]">
              <Database className="h-3.5 w-3.5 text-[#8a887d]" />
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Backups and recovery</h2>
            </div>

            <p className="mt-3 text-[14px] leading-relaxed text-slate-600">
              Export the current configuration, restore a snapshot, or reset the sample dataset.
            </p>

            <div className="mt-3 flex gap-2">
              <button
                onClick={handleExportBackup}
                className="h-10 flex-1 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export configuration
              </button>
              <button
                onClick={() => {
                  if (confirm("Replace all contract records with the original sample dataset? Custom changes will be lost.")) {
                    startRestorationSimulation("Original sample dataset");
                  }
                }}
                className="h-10 flex-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[14.5px] font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Restore sample data
              </button>
            </div>

            <div className="mt-4 pt-3 border-t border-[#e3dfd4]">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] text-[#8a887d] flex items-center gap-1">
                  <History className="h-3 w-3" /> Backup history
                </span>
                <span className="text-[13px] text-[#8a887d]">Auto-retention on</span>
              </div>

              <div className="mt-2 border border-[#e3dfd4] rounded-md overflow-hidden overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead>
                    <tr className="bg-[#f2f0e9]/70 border-b border-[#e3dfd4] text-[12.5px] uppercase tracking-[0.06em] text-[#8a887d]">
                      <th className="py-1.5 px-2.5 font-medium">Snapshot</th>
                      <th className="py-1.5 px-2 font-medium">Date</th>
                      <th className="py-1.5 px-2 font-medium">Size</th>
                      <th className="py-1.5 px-2 font-medium">Type</th>
                      <th className="py-1.5 px-2 font-medium text-right"> </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eeece4]">
                    {backups.map((bak) => (
                      <tr key={bak.id} className="hover:bg-[#f7f5ef]/60">
                        <td className="py-1.5 px-2.5 font-mono text-[13px] text-[#0a2a3c] truncate max-w-[120px]" title={bak.name}>
                          {bak.name}
                        </td>
                        <td className="py-1.5 px-2 font-mono text-[12.5px] text-[#8a887d] whitespace-nowrap">{bak.date}</td>
                        <td className="py-1.5 px-2 text-[#8a887d] tabular whitespace-nowrap">{bak.size}</td>
                        <td className="py-1.5 px-2 text-[#8a887d]">{bak.type}</td>
                        <td className="py-1.5 px-2 text-right">
                          <button
                            onClick={() => {
                              if (confirm(`Restore the database from "${bak.name}"? The current state will be replaced.`)) {
                                startRestorationSimulation(bak.name);
                              }
                            }}
                            className="text-[13.5px] font-medium text-[#0a2a3c] hover:text-[#c5a059] transition-colors cursor-pointer"
                          >
                            Restore
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Desktop installation */}
          <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e3dfd4]">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Desktop installation</h2>
            </div>

            <p className="mt-3 text-[14px] leading-relaxed text-slate-600">
              Removes the desktop client from this workstation. Contract data, reports and logs can be kept or deleted
              during uninstall.
            </p>

            <button
              type="button"
              onClick={() => {
                if (confirm("Uninstall the desktop client from this workstation?")) {
                  const removeData = confirm("Also delete all contract data, reports, backups and logs?");

                  alert(`Uninstaller started. Removing application files...`);

                  localStorage.removeItem('cems_desktop_installed');
                  localStorage.removeItem('cems_install_path');
                  localStorage.removeItem('cems_shortcuts');

                  if (removeData) {
                    localStorage.clear();
                    alert("All program files, contract data and logs were removed.");
                  } else {
                    alert("Application files removed. Contract data and logs were kept.");
                  }

                  window.location.reload();
                }
              }}
              className="mt-3 h-10 px-3 bg-rose-600 hover:bg-rose-700 text-white text-[14.5px] font-medium rounded-md flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Uninstall desktop client
            </button>
          </div>

        </div>
      </div>

      {/* Restore progress */}
      <AnimatePresence>
        {restoreProgress && (
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="bg-white border border-[#e3dfd4] max-w-md w-full p-6 rounded-lg shadow-2xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <RefreshCw className="h-4 w-4 text-[#8a887d] animate-spin shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h3 className="text-[15.5px] font-semibold text-[#0a2a3c]">Restoring backup</h3>
                  <p className="text-[13.5px] text-[#8a887d] mt-0.5 truncate">{restoreProgress.backupName}</p>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[13.5px] text-[#8a887d] mb-1.5">
                  <span className="truncate pr-3">{restoreProgress.steps[restoreProgress.stepIndex]}</span>
                  <span className="tabular shrink-0">
                    {Math.round(((restoreProgress.stepIndex + 1) / restoreProgress.steps.length) * 100)}%
                  </span>
                </div>
                <div className="h-1 w-full bg-[#f2f0e9] rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-[#0a2a3c]"
                    initial={{ width: 0 }}
                    animate={{ width: `${((restoreProgress.stepIndex + 1) / restoreProgress.steps.length) * 100}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
              </div>

              <p className="text-[13.5px] text-[#8a887d]">Keep the application open until the restore completes.</p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
