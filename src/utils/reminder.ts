/**
 * Reminder / expiry helpers for the Reminders queue and drafts.
 *
 * CEMS does not send email. These helpers build a queue of contracts that need
 * attention and prepare plain-text reminder drafts that the user copies and
 * sends from their own email client.
 */
import { Contract, EmailConfig } from '../types';
import { calculateDaysRemaining, getTodayDateStr } from './dateUtils';
import { getDesktopBridge } from './desktopBridge';

export type ReminderUrgency = 'overdue' | 'today' | 'upcoming';

export interface ReminderQueueItem {
  key: string;
  contract: Contract;
  daysRemaining: number;
  urgency: ReminderUrgency;
  /** Short human label, e.g. "Overdue by 8 days", "Due today", "12 days left". */
  urgencyLabel: string;
  /** The threshold that pulled this contract into the queue, if any. */
  matchedThreshold: number | null;
  /** Recipient used to prefill the draft: contract manager email, else default recipient. */
  recipient: string;
}

export interface ReminderDraft {
  recipient: string;
  subject: string;
  body: string;
  /** Ready-to-paste text: To / Subject headers followed by the body. */
  text: string;
}

const NON_ACTIONABLE_STATUSES: ReadonlyArray<Contract['status']> = ['Archived', 'Terminated'];

function pluralDays(count: number): string {
  return `${count} ${Math.abs(count) === 1 ? 'day' : 'days'}`;
}

export function describeDaysRemaining(daysRemaining: number): string {
  if (daysRemaining < 0) return `Overdue by ${pluralDays(daysRemaining)}`;
  if (daysRemaining === 0) return 'Due today';
  return `${pluralDays(daysRemaining)} left`;
}

export function resolveReminderRecipient(contract: Contract, config: EmailConfig): string {
  const manager = typeof contract.managerEmail === 'string' ? contract.managerEmail.trim() : '';
  return manager || config.recipientEmail.trim();
}

/**
 * Builds the reminder queue from contracts + active thresholds.
 * - Overdue: end date already passed.
 * - Due today: end date is today.
 * - Upcoming: within any active threshold window.
 * Archived and terminated contracts are excluded. Sorted by urgency, then by
 * nearest expiry.
 */
export function buildReminderQueue(
  contracts: Contract[],
  activeThresholds: number[],
  config: EmailConfig,
  todayStr: string = getTodayDateStr(),
): ReminderQueueItem[] {
  const thresholds = Array.from(
    new Set(activeThresholds.filter((t) => Number.isFinite(t) && t > 0).map((t) => Math.round(t))),
  ).sort((a, b) => a - b);

  const items: ReminderQueueItem[] = [];

  for (const contract of contracts) {
    if (!contract || NON_ACTIONABLE_STATUSES.includes(contract.status)) continue;
    const daysRemaining = calculateDaysRemaining(contract.endDate, todayStr);

    let urgency: ReminderUrgency;
    let matchedThreshold: number | null = null;

    if (daysRemaining < 0) {
      urgency = 'overdue';
    } else if (daysRemaining === 0) {
      urgency = 'today';
    } else {
      const matched = thresholds.find((threshold) => daysRemaining <= threshold);
      if (matched === undefined) continue;
      urgency = 'upcoming';
      matchedThreshold = matched;
    }

    items.push({
      key: `${contract.id}:${contract.endDate}:${urgency}`,
      contract,
      daysRemaining,
      urgency,
      urgencyLabel: describeDaysRemaining(daysRemaining),
      matchedThreshold,
      recipient: resolveReminderRecipient(contract, config),
    });
  }

  const urgencyRank: Record<ReminderUrgency, number> = { overdue: 0, today: 1, upcoming: 2 };
  items.sort((a, b) => {
    const byUrgency = urgencyRank[a.urgency] - urgencyRank[b.urgency];
    if (byUrgency !== 0) return byUrgency;
    if (a.daysRemaining !== b.daysRemaining) return a.daysRemaining - b.daysRemaining;
    return a.contract.title.localeCompare(b.contract.title);
  });

  return items;
}

/**
 * Builds a plain-text renewal reminder draft. Nothing is transmitted; the
 * draft explicitly notes it was prepared locally and must be sent from the
 * user's own email client.
 */
export function buildReminderDraft(contract: Contract, config: EmailConfig): ReminderDraft {
  const todayStr = getTodayDateStr();
  const daysRemaining = calculateDaysRemaining(contract.endDate, todayStr);
  const recipient = resolveReminderRecipient(contract, config);
  const appName = config.appName.trim() || 'CEMS';
  const sender = config.senderEmail.trim();

  const subject = `Contract renewal reminder: ${contract.referenceNumber} — ${contract.title}`;

  const timeLine =
    daysRemaining < 0
      ? `Expired ${pluralDays(daysRemaining)} ago`
      : daysRemaining === 0
        ? 'Expires today'
        : `Expires in ${pluralDays(daysRemaining)}`;

  const lines: string[] = [
    'Hello,',
    '',
    'This is a reminder that the following contract is approaching its expiry date.',
    '',
    `Contract: ${contract.title}`,
    `Reference: ${contract.referenceNumber}`,
    `Partner: ${contract.vendorName || '—'}`,
    `Department: ${contract.department || '—'}`,
    `Expiry date: ${contract.endDate}`,
    `Time remaining: ${timeLine}`,
    '',
    'Please review the renewal status and coordinate next steps with the contract manager.',
    '',
    'Regards,',
    appName,
    sender ? `Reminder prepared for: ${sender}` : '',
    '',
    'Prepared locally by CEMS — send from your own email client.',
  ];

  const body = lines.filter((line, index) => !(line === '' && lines[index - 1] === '')).join('\n');
  const text = `To: ${recipient || '(recipient)'}\nSubject: ${subject}\n\n${body}`;

  return { recipient, subject, body, text };
}

/**
 * Copies text to the clipboard. Uses the Electron clipboard bridge on desktop
 * (reliable without focus/permission prompts) and falls back to the async
 * Clipboard API plus a legacy `execCommand` path on web/mobile.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  const bridge = getDesktopBridge();
  if (bridge?.copyText) {
    try {
      const ok = await bridge.copyText(text);
      if (ok) return true;
    } catch {
      // Fall through to web clipboard paths.
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy path.
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
