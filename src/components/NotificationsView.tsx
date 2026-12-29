import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle,
  Clock,
  Copy,
  Eye,
  Mail,
  Monitor,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Contract, EmailConfig } from '../types';
import { ComputerNotificationPermission } from '../utils/notificationService';
import {
  ReminderQueueItem,
  ReminderUrgency,
  buildReminderDraft,
  buildReminderQueue,
} from '../utils/reminder';

interface NotificationsViewProps {
  contracts: Contract[];
  activeThresholds: number[];
  emailConfig: EmailConfig;
  notificationPermission?: ComputerNotificationPermission;
  swActive?: boolean;
  isDesktop?: boolean;
  onRequestComputerPermission?: () => Promise<void>;
  onTestComputerNotification?: () => Promise<{ ok: boolean; message: string }>;
  onScanExpiriesNow?: () => Promise<void>;
  onPrepareReminder: (contract: Contract) => Promise<boolean>;
  onNavigate: (page: string, selectedContractId?: string) => void;
}

type UrgencyFilter = 'all' | ReminderUrgency;

const URGENCY_META: Record<
  ReminderUrgency,
  { label: string; badge: string; dot: string; tone: string; icon: typeof AlertTriangle }
> = {
  overdue: {
    label: 'Overdue',
    badge: 'border-rose-200 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
    tone: 'text-rose-600',
    icon: AlertTriangle,
  },
  today: {
    label: 'Due today',
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
    tone: 'text-amber-700',
    icon: Clock,
  },
  upcoming: {
    label: 'Upcoming',
    badge: 'border-[#e3dfd4] bg-[#f2f0e9] text-[#0a2a3c]',
    dot: 'bg-[#c5a059]',
    tone: 'text-[#0a2a3c]',
    icon: Clock,
  },
};

const PERMISSION_META: Record<
  ComputerNotificationPermission,
  { label: string; dot: string; badge: string }
> = {
  granted: {
    label: 'Active',
    dot: 'bg-emerald-500',
    badge: 'border-emerald-200 bg-emerald-50 text-[#385723]',
  },
  denied: {
    label: 'Blocked',
    dot: 'bg-rose-500',
    badge: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  default: {
    label: 'Not allowed',
    dot: 'bg-amber-500',
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  unsupported: {
    label: 'Unsupported',
    dot: 'bg-[#a9a69b]',
    badge: 'border-[#e3dfd4] bg-[#f2f0e9] text-[#8a887d]',
  },
};

export default function NotificationsView({
  contracts,
  activeThresholds,
  emailConfig,
  notificationPermission = 'default',
  isDesktop = false,
  onRequestComputerPermission,
  onTestComputerNotification,
  onScanExpiriesNow,
  onPrepareReminder,
  onNavigate,
}: NotificationsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('all');
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [copyingKey, setCopyingKey] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<{ key: string; ok: boolean } | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const permission = notificationPermission;
  const permissionMeta = PERMISSION_META[permission] || PERMISSION_META.default;
  const isGranted = permission === 'granted';

  const thresholds = useMemo(
    () =>
      Array.from(
        new Set(activeThresholds.filter((t) => Number.isFinite(t) && t > 0).map((t) => Math.round(t))),
      ).sort((a, b) => a - b),
    [activeThresholds],
  );

  const queue = useMemo(
    () => buildReminderQueue(contracts, activeThresholds, emailConfig),
    [contracts, activeThresholds, emailConfig],
  );

  const counts = useMemo(() => {
    const base = { overdue: 0, today: 0, upcoming: 0 };
    for (const item of queue) base[item.urgency] += 1;
    return base;
  }, [queue]);

  const filteredQueue = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return queue.filter((item) => {
      if (urgencyFilter !== 'all' && item.urgency !== urgencyFilter) return false;
      if (!needle) return true;
      const { contract } = item;
      return (
        contract.title.toLowerCase().includes(needle) ||
        contract.referenceNumber.toLowerCase().includes(needle) ||
        contract.vendorName.toLowerCase().includes(needle) ||
        contract.department.toLowerCase().includes(needle) ||
        item.recipient.toLowerCase().includes(needle)
      );
    });
  }, [queue, searchTerm, urgencyFilter]);

  const previewItem: ReminderQueueItem | null = useMemo(
    () => (previewKey ? queue.find((item) => item.key === previewKey) || null : null),
    [queue, previewKey],
  );

  const previewDraft = useMemo(
    () => (previewItem ? buildReminderDraft(previewItem.contract, emailConfig) : null),
    [previewItem, emailConfig],
  );

  // Auto-clear transient copy feedback.
  useEffect(() => {
    if (!copyFeedback) return;
    const timer = window.setTimeout(() => setCopyFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  // Auto-clear the local scan confirmation.
  useEffect(() => {
    if (!scanNotice) return;
    const timer = window.setTimeout(() => setScanNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [scanNotice]);

  // Close the draft preview on Escape.
  useEffect(() => {
    if (!previewKey) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewKey(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewKey]);

  const handleCopy = async (item: ReminderQueueItem) => {
    if (copyingKey) return;
    setCopyingKey(item.key);
    setCopyFeedback(null);
    try {
      const ok = await onPrepareReminder(item.contract);
      setCopyFeedback({ key: item.key, ok });
    } catch {
      setCopyFeedback({ key: item.key, ok: false });
    } finally {
      setCopyingKey(null);
    }
  };

  const handleRequestPermission = async () => {
    if (!onRequestComputerPermission || requesting) return;
    setRequesting(true);
    setTestFeedback(null);
    try {
      await onRequestComputerPermission();
    } finally {
      setRequesting(false);
    }
  };

  const handleTestAlert = async () => {
    if (!onTestComputerNotification || testing) return;
    setTesting(true);
    setTestFeedback(null);
    setScanNotice(null);
    try {
      const result = await onTestComputerNotification();
      setTestFeedback(result);
    } catch {
      setTestFeedback({ ok: false, message: 'The test notification could not be sent.' });
    } finally {
      setTesting(false);
    }
  };

  const handleScanNow = async () => {
    if (!onScanExpiriesNow || scanning) return;
    setScanning(true);
    setScanNotice(null);
    setTestFeedback(null);
    try {
      await onScanExpiriesNow();
      setScanNotice('Expiry scan finished. Matching contracts were sent to your system notification area.');
    } catch {
      setScanNotice('The expiry scan could not be completed. Try again.');
    } finally {
      setScanning(false);
    }
  };

  const clearFilters = () => {
    setSearchTerm('');
    setUrgencyFilter('all');
  };

  const isFiltering = searchTerm.trim().length > 0 || urgencyFilter !== 'all';

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const thresholdsSummary =
    thresholds.length > 0
      ? `Includes overdue and due-today contracts plus upcoming ones within ${thresholds.join(', ')} days of expiry.`
      : 'No reminder thresholds are set — only overdue and due-today contracts appear. Add thresholds in Settings.';

  const permissionMessage =
    permission === 'granted'
      ? isDesktop
        ? 'Windows notifications are allowed. Alerts are shown while CEMS is open.'
        : 'Browser notifications are allowed. Alerts are shown while CEMS is open.'
      : permission === 'denied'
        ? 'Notifications are blocked by the browser or system. Allow CEMS in your notification settings, then reopen CEMS.'
        : permission === 'unsupported'
          ? 'This system does not support system notifications. Use the reminder queue below and copy drafts manually.'
          : 'Notifications are not allowed yet. Allow alerts so CEMS can show expiry notifications while it is open.';

  const kpiCards: Array<{
    key: 'overdue' | 'today' | 'upcoming';
    label: string;
    value: number;
    hint: string;
    tone: string;
    dot: string;
    icon: typeof AlertTriangle;
  }> = [
    {
      key: 'overdue',
      label: 'Overdue',
      value: counts.overdue,
      hint: 'Past the expiry date',
      tone: 'text-rose-600',
      dot: 'bg-rose-500',
      icon: AlertTriangle,
    },
    {
      key: 'today',
      label: 'Due today',
      value: counts.today,
      hint: 'Expires today',
      tone: 'text-amber-700',
      dot: 'bg-amber-500',
      icon: Clock,
    },
    {
      key: 'upcoming',
      label: 'Upcoming',
      value: counts.upcoming,
      hint: thresholds.length > 0 ? `Within ${thresholds.join(', ')} days` : 'No thresholds configured',
      tone: 'text-[#0a2a3c]',
      dot: 'bg-[#c5a059]',
      icon: Clock,
    },
  ];

  return (
    <div id="notifications-view" className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-[#0a2a3c]">
            Reminders
          </h1>
          <p className="mt-1 max-w-2xl text-[14.5px] leading-relaxed text-[#8a887d]">
            Local reminder queue and system alerts. CEMS prepares reminder drafts for you to copy —
            it does not send email.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e3dfd4] bg-white px-2.5 py-1 text-[12.5px] font-medium text-[#8a887d]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c5a059]" />
            Local drafts only
          </span>
          <span className="hidden text-[13.5px] tabular-nums text-[#8a887d] md:inline">{todayLabel}</span>
        </div>
      </div>

      {/* Queue KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.key} className="rounded-lg border border-[#e3dfd4] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] text-[#8a887d]">{card.label}</span>
                <Icon className={`h-3.5 w-3.5 ${card.value > 0 ? card.tone : 'text-[#b9b5a8]'}`} />
              </div>
              <div className={`mt-2 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${card.value > 0 ? card.tone : 'text-[#0a2a3c]'}`}>
                {card.value}
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#8a887d]">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${card.dot}`} aria-hidden="true" />
                <span className="truncate">{card.hint}</span>
              </p>
            </div>
          );
        })}

        <div className="rounded-lg border border-[#e3dfd4] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] text-[#8a887d]">Desktop alerts</span>
            <Monitor className={`h-3.5 w-3.5 ${isGranted ? 'text-[#385723]' : 'text-[#b9b5a8]'}`} />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className={`h-2 w-2 shrink-0 rounded-full ${permissionMeta.dot}`} aria-hidden="true" />
            <span className={`text-[22px] font-semibold leading-none tracking-[-0.01em] ${isGranted ? 'text-[#0a2a3c]' : 'text-[#8a887d]'}`}>
              {permissionMeta.label}
            </span>
          </div>
          <p className="mt-1.5 truncate text-[13px] text-[#8a887d]">
            {isDesktop ? 'Windows notifications' : 'Browser notifications'}
          </p>
        </div>
      </div>

      {/* Desktop alerts control card */}
      <section className="rounded-lg border border-[#e3dfd4] bg-white p-4 sm:p-5" aria-labelledby="desktop-alerts-heading">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#f2f0e9] text-[#0a2a3c]">
              <BellRing className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="desktop-alerts-heading" className="text-[15.5px] font-semibold text-[#0a2a3c]">
                  Desktop alerts
                </h2>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[12px] font-medium ${permissionMeta.badge}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${permissionMeta.dot}`} aria-hidden="true" />
                  {permissionMeta.label}
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-[#8a887d]">
                {permissionMessage}
              </p>
              {isDesktop && (
                <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[#8a887d]">
                  Alerts are delivered while CEMS is open. Closing the window exits CEMS — it does not
                  keep running in the background.
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {permission === 'default' && onRequestComputerPermission && (
              <button
                type="button"
                onClick={() => void handleRequestPermission()}
                disabled={requesting}
                className="flex h-9 items-center gap-1.5 rounded-md bg-[#0a2a3c] px-3 text-[14px] font-medium text-white transition-colors hover:bg-[#061b26] disabled:cursor-default disabled:opacity-60 cursor-pointer"
              >
                {requesting ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BellRing className="h-3.5 w-3.5" />
                )}
                {requesting ? 'Requesting…' : 'Allow alerts'}
              </button>
            )}

            {onTestComputerNotification && (
              <button
                type="button"
                onClick={() => void handleTestAlert()}
                disabled={!isGranted || testing}
                title={!isGranted ? 'Allow alerts first' : undefined}
                className="flex h-9 items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                {testing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {testing ? 'Sending…' : 'Send test alert'}
              </button>
            )}

            {onScanExpiriesNow && (
              <button
                type="button"
                onClick={() => void handleScanNow()}
                disabled={!isGranted || scanning}
                title={!isGranted ? 'Allow alerts first' : undefined}
                className="flex h-9 items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
                {scanning ? 'Scanning…' : 'Scan now'}
              </button>
            )}
          </div>
        </div>

        {(testFeedback || scanNotice) && (
          <div role="status" aria-live="polite" className="mt-3 space-y-1.5 border-t border-[#f0ede4] pt-3">
            {testFeedback && (
              <p
                className={`flex items-start gap-2 text-[13.5px] leading-relaxed ${
                  testFeedback.ok ? 'text-[#385723]' : 'text-rose-700'
                }`}
              >
                {testFeedback.ok ? (
                  <CheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>{testFeedback.message}</span>
              </p>
            )}
            {scanNotice && (
              <p className="flex items-start gap-2 text-[13.5px] leading-relaxed text-[#8a887d]">
                <BellRing className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{scanNotice}</span>
              </p>
            )}
          </div>
        )}
      </section>

      {/* Reminder queue */}
      <section className="overflow-hidden rounded-lg border border-[#e3dfd4] bg-white" aria-labelledby="reminder-queue-heading">
        <div className="space-y-3 border-b border-[#e3dfd4] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <h2 id="reminder-queue-heading" className="text-[15.5px] font-semibold text-[#0a2a3c]">
                Reminder queue
                <span className="ml-2 text-[13.5px] font-normal tabular-nums text-[#8a887d]">
                  {queue.length} contract{queue.length === 1 ? '' : 's'}
                </span>
              </h2>
              <p className="mt-0.5 text-[13.5px] leading-relaxed text-[#8a887d]">{thresholdsSummary}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative w-full sm:flex-1">
              <Search className="absolute left-2.5 top-3 h-3.5 w-3.5 text-[#8a887d]" />
              <input
                type="text"
                placeholder="Search by contract, reference, partner, or recipient…"
                aria-label="Search reminders"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="h-10 w-full rounded-md border border-[#e3dfd4] bg-[#f2f0e9] pl-8 pr-3 text-[14.5px] text-[#0a2a3c] transition-colors placeholder:text-[#a9a69b] focus:border-[#c5a059] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#c5a059]"
              />
            </div>
            <div className="relative w-full sm:w-52">
              <select
                value={urgencyFilter}
                onChange={(event) => setUrgencyFilter(event.target.value as UrgencyFilter)}
                aria-label="Filter reminders by urgency"
                className="h-10 w-full cursor-pointer appearance-none rounded-md border border-[#e3dfd4] bg-[#f2f0e9] pl-3 pr-8 text-[14.5px] text-[#0a2a3c] focus:border-[#c5a059] focus:outline-hidden focus:ring-1 focus:ring-[#c5a059]"
              >
                <option value="all">All reminders ({queue.length})</option>
                <option value="overdue">Overdue ({counts.overdue})</option>
                <option value="today">Due today ({counts.today})</option>
                <option value="upcoming">Upcoming ({counts.upcoming})</option>
              </select>
              <SlidersHorizontal className="pointer-events-none absolute right-2.5 top-3 h-3.5 w-3.5 text-[#8a887d]" />
            </div>
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-[#385723]">
              <CheckCircle className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-[15.5px] font-semibold text-[#0a2a3c]">No reminders right now</h3>
            <p className="mt-1 max-w-md text-[14px] leading-relaxed text-[#8a887d]">
              No active contracts are overdue, due today, or inside your reminder thresholds. Archived
              and terminated contracts are excluded from the queue.
            </p>
          </div>
        ) : filteredQueue.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f2f0e9] text-[#8a887d]">
              <Search className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-[15.5px] font-semibold text-[#0a2a3c]">No reminders match your filters</h3>
            <p className="mt-1 max-w-md text-[14px] leading-relaxed text-[#8a887d]">
              Try a different search term or urgency filter.
            </p>
            {isFiltering && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 flex h-9 items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[#e3dfd4]/70">
            {filteredQueue.map((item) => {
              const meta = URGENCY_META[item.urgency];
              const isCopying = copyingKey === item.key;
              const feedback =
                copyFeedback && copyFeedback.key === item.key ? copyFeedback : null;
              const copied = Boolean(feedback?.ok);

              return (
                <li
                  key={item.key}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#fbfaf6] lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${meta.dot}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[12px] font-medium ${meta.badge}`}>
                          {meta.label}
                        </span>
                        <span className="font-mono text-[13px] text-[#8a887d]">
                          {item.contract.referenceNumber}
                        </span>
                        {item.matchedThreshold !== null && (
                          <span className="text-[13px] text-[#8a887d]">
                            Within {item.matchedThreshold}-day threshold
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onNavigate('ContractDetails', item.contract.id)}
                        className="block max-w-full cursor-pointer truncate text-left text-[15px] font-medium text-[#0a2a3c] underline-offset-2 hover:underline"
                      >
                        {item.contract.title}
                      </button>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#8a887d]">
                        <span>{item.contract.vendorName}</span>
                        <span>{item.contract.department}</span>
                        <span>
                          Expiry{' '}
                          <span className="tabular-nums text-[#0a2a3c]/70">{item.contract.endDate}</span>
                        </span>
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {item.recipient || 'No recipient — set a default in Settings'}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pl-5 lg:shrink-0 lg:justify-end lg:pl-0">
                    <span className={`mr-1 text-[14px] font-medium tabular-nums ${meta.tone}`}>
                      {item.urgencyLabel}
                    </span>

                    <button
                      type="button"
                      onClick={() => onNavigate('ContractDetails', item.contract.id)}
                      className="flex h-9 items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-white px-2.5 text-[14px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#8a887d]" />
                      View contract
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCopyFeedback(null);
                        setPreviewKey(item.key);
                      }}
                      className="flex h-9 items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-white px-2.5 text-[14px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#8a887d]" />
                      Preview
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopy(item)}
                      disabled={isCopying}
                      title={item.recipient ? `Copy a draft addressed to ${item.recipient}` : 'Copy a reminder draft'}
                      className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[14px] font-medium transition-colors cursor-pointer disabled:cursor-default ${
                        copied
                          ? 'border border-emerald-200 bg-emerald-50 text-[#385723]'
                          : feedback && !feedback.ok
                            ? 'border border-rose-200 bg-rose-50 text-rose-700'
                            : 'bg-[#0a2a3c] text-white hover:bg-[#061b26] disabled:opacity-60'
                      }`}
                    >
                      {isCopying ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : copied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : feedback && !feedback.ok ? (
                        <AlertCircle className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#c5a059]" />
                      )}
                      {isCopying ? 'Copying…' : copied ? 'Copied' : feedback && !feedback.ok ? 'Copy failed' : 'Copy reminder'}
                    </button>
                  </div>

                  {feedback && !feedback.ok && (
                    <p role="alert" className="pl-5 text-[13px] leading-relaxed text-rose-700 lg:hidden">
                      Could not copy automatically. Open Preview and copy the draft manually.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* How reminders work */}
        <div className="grid grid-cols-1 gap-3 border-t border-[#e3dfd4] bg-[#fbfaf6] px-4 py-4 text-[13px] leading-relaxed text-[#8a887d] sm:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a887d]" />
            <p>
              <span className="font-medium text-[#0a2a3c]">Computed locally.</span> The queue uses your
              contract expiry dates and active thresholds. Archived and terminated contracts are
              excluded.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <Copy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a887d]" />
            <p>
              <span className="font-medium text-[#0a2a3c]">Copy reminder.</span> Builds a plain-text draft
              addressed to the contract manager, or your default recipient when no manager email is set.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a887d]" />
            <p>
              <span className="font-medium text-[#0a2a3c]">No email is sent.</span> CEMS does not connect
              to a mail server. Paste the draft into your own email client to send it.
            </p>
          </div>
        </div>
      </section>

      {/* Draft preview modal */}
      <AnimatePresence>
        {previewItem && previewDraft && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#061b26]/60 p-4 backdrop-blur-[2px]"
            onClick={() => setPreviewKey(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              onClick={(event) => event.stopPropagation()}
              className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[#e3dfd4] bg-white shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="reminder-draft-title"
            >
              <div className="flex items-center justify-between gap-3 bg-[#0a2a3c] px-4 py-3 text-white">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] bg-[#c5a059] text-[#0a2a3c]">
                    <Mail className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 id="reminder-draft-title" className="text-[15px] font-medium leading-tight">
                      Reminder draft
                    </h3>
                    <p className="truncate text-[12.5px] text-white/60">
                      {previewItem.contract.referenceNumber} · {previewItem.contract.title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewKey(null)}
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Close reminder draft preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#fbfaf6] p-4">
                <div className="divide-y divide-[#f0ede4] rounded-md border border-[#e3dfd4] bg-white text-[14px]">
                  <div className="flex gap-3 px-3.5 py-2.5">
                    <span className="w-16 shrink-0 text-[13px] text-[#8a887d]">To</span>
                    <span className="break-all font-mono text-[13.5px] text-[#0a2a3c]">
                      {previewDraft.recipient || '(no recipient — set a default recipient in Settings)'}
                    </span>
                  </div>
                  <div className="flex gap-3 px-3.5 py-2.5">
                    <span className="w-16 shrink-0 text-[13px] text-[#8a887d]">Subject</span>
                    <span className="break-words text-[14px] text-[#0a2a3c]">{previewDraft.subject}</span>
                  </div>
                </div>

                <div className="rounded-md border border-[#e3dfd4] bg-white p-4">
                  <pre className="whitespace-pre-wrap break-words font-sans text-[14px] leading-relaxed text-[#0a2a3c]/85">
                    {previewDraft.body}
                  </pre>
                </div>

                <p className="flex items-start gap-2 text-[13px] leading-relaxed text-[#8a887d]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Nothing is sent from CEMS. Copy this draft and paste it into your own email client.
                </p>

                {copyFeedback && copyFeedback.key === previewItem.key && !copyFeedback.ok && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[13.5px] leading-relaxed text-rose-700"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Copy failed. Select the draft text above and copy it manually.
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-[#e3dfd4] bg-white px-4 py-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPreviewKey(null)}
                  className="h-10 cursor-pointer rounded-md border border-[#e3dfd4] bg-white px-3 text-[14.5px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9]"
                >
                  Close
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={() => void handleCopy(previewItem)}
                  disabled={copyingKey === previewItem.key}
                  className={`flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-[14.5px] font-medium transition-colors disabled:cursor-default disabled:opacity-60 ${
                    copyFeedback && copyFeedback.key === previewItem.key && copyFeedback.ok
                      ? 'bg-[#385723] text-white'
                      : 'bg-[#0a2a3c] text-white hover:bg-[#061b26]'
                  }`}
                >
                  {copyingKey === previewItem.key ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : copyFeedback && copyFeedback.key === previewItem.key && copyFeedback.ok ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#c5a059]" />
                  )}
                  {copyingKey === previewItem.key
                    ? 'Copying…'
                    : copyFeedback && copyFeedback.key === previewItem.key && copyFeedback.ok
                      ? `Copied draft for ${previewDraft.recipient || 'recipient'}`
                      : 'Copy reminder'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
