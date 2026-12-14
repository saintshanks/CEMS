import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail, Send, AlertTriangle, CheckCircle, RefreshCw,
  Search, Clock, Play, AlertOctagon, RotateCw, Settings,
  Save, AlertCircle, Eye, EyeOff, Lock, BellRing, Monitor, ChevronDown
} from 'lucide-react';
import { EmailNotificationLog, EmailConfig } from '../types';
import { ComputerNotificationPermission } from '../utils/notificationService';

interface NotificationsViewProps {
  emailLogs: EmailNotificationLog[];
  emailConfig: EmailConfig;
  setEmailConfig: React.Dispatch<React.SetStateAction<EmailConfig>>;
  onTriggerSMTPTest: (
    recipient: string,
    subject: string,
    contractId: string,
    contractTitle: string,
    sender?: string,
    status?: 'Sent' | 'Failed' | 'Queued',
    errorMessage?: string
  ) => void;
  onRetryEmail?: (id: string, customStatus?: 'Sent' | 'Failed', customErrorMessage?: string) => void;
  notificationPermission?: ComputerNotificationPermission;
  swActive?: boolean;
  onRequestComputerPermission?: () => Promise<void>;
  onTestComputerNotification?: () => Promise<{ ok: boolean; message: string }>;
  onScanExpiriesNow?: () => Promise<void>;
}

const statusDot: Record<string, string> = {
  Sent: 'bg-emerald-500',
  Queued: 'bg-amber-500',
  Failed: 'bg-rose-500',
};

export default function NotificationsView({
  emailLogs,
  emailConfig,
  setEmailConfig,
  onTriggerSMTPTest,
  onRetryEmail,
  notificationPermission = 'default',
  swActive = false,
  onRequestComputerPermission,
  onTestComputerNotification,
  onScanExpiriesNow
}: NotificationsViewProps) {
  // Search & filter
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Editable configuration
  const [senderEmail, setSenderEmail] = useState(emailConfig.senderEmail);
  const [recipientEmail, setRecipientEmail] = useState(emailConfig.recipientEmail);
  const [smtpHost, setSmtpHost] = useState(emailConfig.smtpHost);
  const [smtpPort, setSmtpPort] = useState(emailConfig.smtpPort);
  const [encryption, setEncryption] = useState<'SSL' | 'TLS' | 'None'>(emailConfig.encryption);
  const [appName, setAppName] = useState(emailConfig.appName);
  const [smtpPassword, setSmtpPassword] = useState(emailConfig.smtpPassword || '');

  const [showConfigSection, setShowConfigSection] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ success: boolean; message: string } | null>(null);

  // SMTP test state
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [simulationMode, setSimulationMode] = useState<'Success' | 'Failed'>('Success');
  const [failureReason, setFailureReason] = useState('Connection closed by remote mail host.');
  const [testSteps, setTestSteps] = useState<string[]>([]);
  const [testProgressMsg, setTestProgressMsg] = useState('');
  const [retryingIds, setRetryingIds] = useState<string[]>([]);
  const [computerNotifNotice, setComputerNotifNotice] = useState<{ ok: boolean; message: string } | null>(null);

  // Derived statistics
  const sentCount = emailLogs.filter(log => log.status === 'Sent').length;
  const queuedCount = emailLogs.filter(log => log.status === 'Queued').length;
  const failedCount = emailLogs.filter(log => log.status === 'Failed').length;
  const retryQueueCount = emailLogs.filter(log => log.status === 'Failed' && log.retryCount > 0).length;

  const testEmailLogs = emailLogs.filter(log =>
    log.contractId === 'C-TEST' ||
    log.subject === 'Contract Expiry Monitoring System - Test Email' ||
    log.subject.includes('Test Email')
  );

  const lastTestEmail = testEmailLogs[0] || null;
  const lastFailedTest = testEmailLogs.find(log => log.status === 'Failed') || null;

  const filteredLogs = emailLogs.filter(log => {
    const senderMatch = (log.sender || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSearch = log.recipient.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.contractTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      senderMatch;

    const matchesStatus = statusFilter === 'all' || log.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleSaveConfig = () => {
    setSaveStatus(null);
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
        smtpPassword
      });
      setIsSaving(false);
      setSaveStatus({ success: true, message: 'Email settings saved.' });
    }, 650);
  };

  const triggerTestEmailSend = async (
    customSender: string,
    customRecipient: string,
    mode: 'Success' | 'Failed',
    reason: string
  ) => {
    // 1. Validation checks
    if (!customSender.trim() || !validateEmail(customSender)) {
      alert('Sender email is invalid.');
      return;
    }
    if (!customRecipient.trim() || !validateEmail(customRecipient)) {
      alert('Recipient email is invalid.');
      return;
    }
    if (!smtpHost.trim() || !smtpPort.trim()) {
      alert('SMTP host and port are required.');
      return;
    }

    setIsSendingTest(true);
    setTestSteps([]);
    setTestProgressMsg('Connecting to mail server…');

    const steps = [
      `Connecting to ${smtpHost}:${smtpPort}`,
      `Connection established`,
      `Starting ${encryption} session`,
      `Authenticating ${customSender}`,
      `Recipient ${customRecipient} accepted`,
      mode === 'Success'
        ? `Sending test message`
        : `Delivery rejected by remote host`,
      mode === 'Success'
        ? `Message accepted`
        : `554 ${reason}`
    ];

    for (let i = 0; i < steps.length; i++) {
      setTestProgressMsg(steps[i]);
      setTestSteps(prev => [...prev, steps[i]]);
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    // Trigger state save in App
    onTriggerSMTPTest(
      customRecipient.trim(),
      `${appName} - Test email`,
      'C-TEST',
      'SMTP test',
      customSender.trim(),
      mode === 'Success' ? 'Sent' : 'Failed',
      mode === 'Success' ? undefined : reason
    );

    setIsSendingTest(false);
  };

  const handleRetryDispatch = async (id: string, logItem: EmailNotificationLog) => {
    if (retryingIds.includes(id)) return;
    setRetryingIds(prev => [...prev, id]);

    await new Promise(resolve => setTimeout(resolve, 800));

    if (onRetryEmail) {
      onRetryEmail(id, 'Sent');
    }

    setRetryingIds(prev => prev.filter(item => item !== id));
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
    <div id="notifications-view" className="space-y-5">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[#0a2a3c]">Email reminders</h1>
          <p className="text-[14.5px] text-[#8a887d] mt-1">Delivery log, SMTP configuration and test messages.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowConfigSection(!showConfigSection)}
            className={`h-10 px-3 text-[14.5px] font-medium rounded-md flex items-center gap-1.5 transition-colors border cursor-pointer ${
              showConfigSection
                ? 'bg-[#f2f0e9] text-[#0a2a3c] border-[#e3dfd4]'
                : 'bg-white hover:bg-[#f2f0e9] text-[#0a2a3c] border-[#e3dfd4]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            SMTP settings
          </button>
          <button
            onClick={() => triggerTestEmailSend(senderEmail, recipientEmail, simulationMode, failureReason)}
            disabled={isSendingTest}
            className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" /> Send test email
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-lg border border-[#e3dfd4]">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
            <Clock className="h-3.5 w-3.5" /> Queued
          </div>
          <div className="mt-3 text-[28px] font-semibold tracking-[-0.02em] leading-none tabular text-[#0a2a3c]">{queuedCount}</div>
          <div className="mt-2 text-[13.5px] text-[#8a887d]">Waiting for a scan</div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#e3dfd4]">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
            <CheckCircle className="h-3.5 w-3.5" /> Sent
          </div>
          <div className="mt-3 text-[28px] font-semibold tracking-[-0.02em] leading-none tabular text-[#0a2a3c]">{sentCount}</div>
          <div className="mt-2 text-[13.5px] text-[#8a887d]">Delivered by SMTP</div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#e3dfd4]">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
            <AlertOctagon className="h-3.5 w-3.5" /> Failed
          </div>
          <div className={`mt-3 text-[28px] font-semibold tracking-[-0.02em] leading-none tabular ${failedCount > 0 ? 'text-rose-600' : 'text-[#0a2a3c]'}`}>
            {failedCount}
          </div>
          <div className="mt-2 text-[13.5px] text-[#8a887d]">Delivery errors</div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#e3dfd4]">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
            <RefreshCw className="h-3.5 w-3.5" /> Retries
          </div>
          <div className="mt-3 text-[28px] font-semibold tracking-[-0.02em] leading-none tabular text-[#0a2a3c]">{retryQueueCount}</div>
          <div className="mt-2 text-[13.5px] text-[#8a887d]">Failed with retry history</div>
        </div>
      </div>

      {/* Desktop notifications */}
      <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Monitor className="h-4 w-4 text-[#8a887d] mt-0.5 shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Desktop notifications</h2>
                <span className="inline-flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
                  <span className={`h-1.5 w-1.5 rounded-full ${permissionDot}`} />
                  {permissionLabel}
                </span>
              </div>
              <p className="mt-1 text-[14px] leading-relaxed text-slate-600 max-w-xl">
                Background alerts fire when a contract approaches expiry, even if this window is closed.
                Service worker is {swActive ? 'active' : 'on standby'}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {notificationPermission !== 'granted' && onRequestComputerPermission && (
              <button
                onClick={async () => {
                  await onRequestComputerPermission();
                }}
                className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <BellRing className="h-3.5 w-3.5" /> Allow alerts
              </button>
            )}
            {onTestComputerNotification && (
              <button
                onClick={async () => {
                  const res = await onTestComputerNotification();
                  setComputerNotifNotice(res);
                }}
                className="h-10 px-3 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                Send test alert
              </button>
            )}
            {onScanExpiriesNow && (
              <button
                onClick={() => onScanExpiriesNow()}
                className="h-10 px-3 bg-[#c5a059] hover:bg-[#b3904d] text-[#0a2a3c] text-[14.5px] font-medium rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Play className="h-3 w-3" /> Run expiry scan
              </button>
            )}
          </div>
        </div>

        {computerNotifNotice && (
          <div className={`mt-3 px-3 py-2 rounded-md border text-[14px] flex items-center gap-2 ${
            computerNotifNotice.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}>
            {computerNotifNotice.ok ? <CheckCircle className="h-3.5 w-3.5 shrink-0" /> : <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
            <span>{computerNotifNotice.message}</span>
          </div>
        )}
      </div>

      {/* SMTP configuration */}
      <AnimatePresence>
        {showConfigSection && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
              <div className="flex items-center gap-2 pb-3 border-b border-[#e3dfd4]">
                <Mail className="h-3.5 w-3.5 text-[#8a887d]" />
                <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">SMTP configuration</h2>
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

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-[13.5px] text-[#8a887d] mb-1">Application name</label>
                    <input
                      type="text"
                      value={appName}
                      onChange={(e) => setAppName(e.target.value)}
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
                      {['SSL', 'TLS', 'None'].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setEncryption(p as any)}
                          className={`flex-1 h-9 rounded text-[14px] font-medium transition-colors cursor-pointer ${
                            encryption === p
                              ? 'bg-[#0a2a3c] text-white'
                              : 'text-[#8a887d] hover:text-[#0a2a3c]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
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
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#e3dfd4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] text-[#8a887d]">Test result</span>
                  <div className="inline-flex p-0.5 bg-[#f2f0e9] rounded-md border border-[#e3dfd4]">
                    <button
                      type="button"
                      onClick={() => setSimulationMode('Success')}
                      className={`h-8 px-3 rounded text-[13.5px] font-medium transition-colors cursor-pointer ${
                        simulationMode === 'Success' ? 'bg-white text-[#0a2a3c] shadow-xs' : 'text-[#8a887d]'
                      }`}
                    >
                      Deliver
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimulationMode('Failed')}
                      className={`h-8 px-3 rounded text-[13.5px] font-medium transition-colors cursor-pointer ${
                        simulationMode === 'Failed' ? 'bg-white text-rose-700 shadow-xs' : 'text-[#8a887d]'
                      }`}
                    >
                      Fail
                    </button>
                  </div>
                  {simulationMode === 'Failed' && (
                    <input
                      type="text"
                      value={failureReason}
                      onChange={(e) => setFailureReason(e.target.value)}
                      placeholder="Failure reason"
                      className="input h-9 w-full sm:w-64"
                    />
                  )}
                </div>

                <button
                  onClick={handleSaveConfig}
                  disabled={isSaving}
                  className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {isSaving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save settings
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Test progress / result */}
      {isSendingTest && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#f7f5ef] border border-[#e3dfd4] text-[14px] text-[#0a2a3c]">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#8a887d] shrink-0" />
          <span className="truncate">{testProgressMsg}</span>
        </div>
      )}

      {!isSendingTest && testSteps.length > 0 && lastTestEmail && (
        <div className={`flex items-center justify-between gap-3 px-3 py-2 rounded-md border text-[14px] ${
          lastTestEmail.status === 'Sent'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          <span className="truncate">
            {lastTestEmail.status === 'Sent'
              ? `Test email sent to ${lastTestEmail.recipient}.`
              : `Test email failed: ${lastTestEmail.errorMessage || failureReason}`}
          </span>
          <button
            onClick={() => setTestSteps([])}
            className="text-[13.5px] font-medium opacity-60 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Test history */}
      <div className="bg-white rounded-lg border border-[#e3dfd4]">
        <div className="px-5 pt-4 pb-3 flex items-center justify-between">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Test delivery</h2>
          {lastTestEmail && (
            <span className="text-[13.5px] text-[#8a887d]">{lastTestEmail.date} {lastTestEmail.time || ''}</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#e3dfd4] border-t border-[#e3dfd4]">
          <div className="p-5">
            <span className="block text-[12.5px] uppercase tracking-[0.08em] text-[#8a887d]">Last test email</span>
            {lastTestEmail ? (
              <div className="mt-2">
                <div className="flex items-center gap-2">
                  <span className={`h-1.5 w-1.5 rounded-full ${statusDot[lastTestEmail.status]}`} />
                  <span className="text-[14.5px] font-medium text-[#0a2a3c]">{lastTestEmail.status}</span>
                  <span className="font-mono text-[13px] text-[#8a887d]">{lastTestEmail.id}</span>
                </div>
                <p className="mt-1.5 text-[14.5px] font-medium text-[#0a2a3c] truncate" title={lastTestEmail.subject}>
                  {lastTestEmail.subject}
                </p>
                <p className="mt-1 text-[13.5px] text-[#8a887d] truncate">To {lastTestEmail.recipient}</p>

                <button
                  onClick={() => triggerTestEmailSend(
                    lastTestEmail.sender || emailConfig.senderEmail,
                    lastTestEmail.recipient,
                    lastTestEmail.status === 'Sent' ? 'Success' : 'Failed',
                    lastTestEmail.errorMessage || failureReason
                  )}
                  disabled={isSendingTest}
                  className="mt-3 h-9 px-2.5 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14px] font-medium rounded-md inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCw className={`h-3 w-3 ${isSendingTest ? 'animate-spin' : ''}`} />
                  Send again
                </button>
              </div>
            ) : (
              <p className="mt-2 text-[14px] text-[#8a887d]">No test email sent yet.</p>
            )}
          </div>

          <div className="p-5">
            <span className="block text-[12.5px] uppercase tracking-[0.08em] text-[#8a887d]">Last failure</span>
            {lastFailedTest ? (
              <div className="mt-2">
                <div className="flex items-center gap-1.5 text-[14.5px] font-medium text-rose-700">
                  <AlertOctagon className="h-3.5 w-3.5" /> Delivery failed
                </div>
                <p className="mt-1.5 text-[13.5px] text-[#8a887d] truncate">To {lastFailedTest.recipient}</p>
                <p className="mt-1 text-[13.5px] text-rose-700 line-clamp-2" title={lastFailedTest.errorMessage}>
                  {lastFailedTest.errorMessage || 'Unknown SMTP error'}
                </p>

                <button
                  onClick={() => handleRetryDispatch(lastFailedTest.id, lastFailedTest)}
                  disabled={retryingIds.includes(lastFailedTest.id)}
                  className="mt-3 h-9 px-2.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[14px] font-medium rounded-md inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCw className={`h-3 w-3 ${retryingIds.includes(lastFailedTest.id) ? 'animate-spin' : ''}`} />
                  Retry delivery
                </button>
              </div>
            ) : (
              <p className="mt-2 text-[14px] text-[#8a887d]">No delivery failures recorded.</p>
            )}
          </div>
        </div>
      </div>

      {/* Outbox */}
      <div className="bg-white rounded-lg border border-[#e3dfd4] overflow-hidden">
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Outbox</h2>
            <p className="text-[14px] text-[#8a887d] mt-0.5">Reminder deliveries</p>
          </div>
          <span className="text-[13.5px] text-[#8a887d] tabular">Showing {filteredLogs.length}</span>
        </div>

        <div className="px-5 pb-4 flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8a887d]" />
            <input
              type="text"
              placeholder="Search recipient, subject or contract"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-8"
            />
          </div>

          <div className="relative sm:w-44">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input appearance-none pr-8 cursor-pointer"
            >
              <option value="all">All statuses</option>
              <option value="Sent">Sent</option>
              <option value="Queued">Queued</option>
              <option value="Failed">Failed</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-2 h-3.5 w-3.5 text-[#8a887d] pointer-events-none" />
          </div>
        </div>

        <div className="overflow-x-auto border-t border-[#e3dfd4]">
          <table className="w-full text-left border-collapse text-[14px]">
            <thead>
              <tr className="bg-[#f2f0e9]/70 border-b border-[#e3dfd4] text-[12.5px] uppercase tracking-[0.06em] text-[#8a887d]">
                <th className="py-2 px-4 font-medium">Date</th>
                <th className="py-2 px-4 font-medium">Recipient</th>
                <th className="py-2 px-4 font-medium">Subject</th>
                <th className="py-2 px-4 font-medium">Contract</th>
                <th className="py-2 px-4 font-medium text-center">Retries</th>
                <th className="py-2 px-4 font-medium">Status</th>
                <th className="py-2 px-4 font-medium text-right"> </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eeece4]">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#f7f5ef]/60 transition-colors">
                  <td className="py-2.5 px-4 font-mono text-[13px] text-[#8a887d] whitespace-nowrap">
                    {log.date} {log.time && <span className="text-[#a9a69b]">{log.time}</span>}
                  </td>
                  <td className="py-2.5 px-4 text-[#0a2a3c] whitespace-nowrap">{log.recipient}</td>
                  <td className="py-2.5 px-4 text-[#0a2a3c] max-w-sm" title={log.subject}>
                    <div className="truncate">{log.subject}</div>
                    {log.errorMessage && (
                      <div className="text-rose-600 text-[13px] mt-0.5 whitespace-normal break-words leading-relaxed">
                        {log.errorMessage}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-[#8a887d] truncate max-w-[180px]">{log.contractTitle}</td>
                  <td className="py-2.5 px-4 text-center tabular text-[#8a887d]">
                    {log.retryCount > 0 ? <span className="text-amber-700">{log.retryCount}</span> : '0'}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="inline-flex items-center gap-1.5 text-[#0a2a3c] whitespace-nowrap">
                      <span className={`h-1.5 w-1.5 rounded-full ${statusDot[log.status] ?? 'bg-slate-400'}`} />
                      {log.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {log.status === 'Failed' && (
                      <button
                        onClick={() => handleRetryDispatch(log.id, log)}
                        disabled={retryingIds.includes(log.id)}
                        className="text-[13.5px] font-medium text-[#0a2a3c] hover:text-[#c5a059] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {retryingIds.includes(log.id) ? 'Retrying…' : 'Retry'}
                      </button>
                    )}
                    {log.status === 'Queued' && (
                      <span className="text-[13.5px] text-[#8a887d]">Pending</span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <AlertTriangle className="h-5 w-5 text-[#e3dfd4] mx-auto mb-2" />
                    <p className="text-[14px] text-[#8a887d]">No emails match these filters.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
