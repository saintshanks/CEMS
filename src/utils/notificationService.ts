import { Contract } from '../types';
import { calculateDaysRemaining, getTodayDateStr } from './dateUtils';

export type ComputerNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

const DB_NAME = 'cems_notifications_db';
const DB_VERSION = 1;
const STATE_STORE = 'contracts_state';
const SENT_STORE = 'sent_alerts';
const LOCAL_SENT_KEY = 'cems_dispatched_os_alerts_v1';

export interface NotificationStatusSummary {
  supported: boolean;
  permission: ComputerNotificationPermission;
  serviceWorkerReady: boolean;
  periodicSyncRegistered: boolean;
}

export interface FiredComputerAlert {
  contractId: string;
  referenceNumber: string;
  title: string;
  daysRemaining: number;
  urgencyLabel: string;
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getComputerNotificationPermission(): ComputerNotificationPermission {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission as ComputerNotificationPermission;
}

function openNotificationsDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STATE_STORE)) {
          db.createObjectStore(STATE_STORE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(SENT_STORE)) {
          db.createObjectStore(SENT_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToStateStore(key: string, value: unknown): Promise<void> {
  const db = await openNotificationsDB();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STATE_STORE, 'readwrite');
      tx.objectStore(STATE_STORE).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function registerNotificationServiceWorker(): Promise<{
  registration: ServiceWorkerRegistration | null;
  periodicSyncRegistered: boolean;
}> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { registration: null, periodicSyncRegistered: false };
  }

  // Electron loads the app from file:// and delivers notifications through the
  // native preload bridge. Service workers are unavailable there, so skip the
  // registration instead of emitting a failed request.
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return { registration: null, periodicSyncRegistered: false };
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    let periodicSyncRegistered = false;

    try {
      const regWithSync = registration as ServiceWorkerRegistration & {
        periodicSync?: {
          register: (tag: string, options?: { minInterval: number }) => Promise<void>;
        };
      };
      if (regWithSync.periodicSync) {
        await regWithSync.periodicSync.register('cems-expiry-check', {
          minInterval: 12 * 60 * 60 * 1000
        });
        periodicSyncRegistered = true;
      }
    } catch {
      // Periodic Background Sync requires installed PWA or Chromium permission; handled gracefully
    }

    return { registration, periodicSyncRegistered };
  } catch {
    return { registration: null, periodicSyncRegistered: false };
  }
}

export async function syncContractsToBackgroundWorker(
  contracts: Contract[],
  thresholds: number[] = [30, 15, 7, 3, 1, 0],
  checkNow: boolean = false
): Promise<void> {
  const minimalContracts = contracts.map(c => ({
    id: c.id,
    referenceNumber: c.referenceNumber,
    title: c.title,
    vendorName: c.vendorName,
    department: c.department,
    endDate: c.endDate,
    status: c.status,
    managerEmail: c.managerEmail
  }));

  await writeToStateStore('contracts', minimalContracts);
  await writeToStateStore('thresholds', thresholds);

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const target = reg?.active || navigator.serviceWorker.controller;
      if (target) {
        target.postMessage({
          type: 'SYNC_CONTRACTS',
          contracts: minimalContracts,
          thresholds,
          checkNow
        });
      }
    } catch {
      // Non-fatal
    }
  }
}

export async function requestComputerNotificationPermission(): Promise<ComputerNotificationPermission> {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      await registerNotificationServiceWorker();
    }
    return result as ComputerNotificationPermission;
  } catch {
    return getComputerNotificationPermission();
  }
}

function getSentAlertsCache(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_SENT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function markAlertSentCache(alertId: string): void {
  try {
    const cache = getSentAlertsCache();
    cache[alertId] = new Date().toISOString();
    localStorage.setItem(LOCAL_SENT_KEY, JSON.stringify(cache));
  } catch {
    // Non-fatal
  }
}

async function displayOSNotification(title: string, body: string, tag: string, requireInteraction: boolean, contractId?: string): Promise<boolean> {
  if (getComputerNotificationPermission() !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: './icon.svg',
          badge: './icon.svg',
          tag,
          requireInteraction,
          data: { contractId, url: './?view=ExpiryCenter' }
        });
        return true;
      }
    }
  } catch {
    // Fallback to window.Notification
  }

  try {
    new Notification(title, {
      body,
      icon: './icon.svg',
      tag,
      requireInteraction
    });
    return true;
  } catch {
    return false;
  }
}

export async function evaluateAndDispatchComputerNotifications(
  contracts: Contract[],
  thresholds: number[] = [30, 15, 7, 3, 1, 0],
  forceEvenIfAlreadySentToday: boolean = false
): Promise<FiredComputerAlert[]> {
  if (getComputerNotificationPermission() !== 'granted') {
    return [];
  }

  const todayStr = getTodayDateStr();
  const sortedThresholds = [...thresholds].sort((a, b) => a - b);
  const sentCache = getSentAlertsCache();
  const fired: FiredComputerAlert[] = [];

  for (const contract of contracts) {
    if (contract.status === 'Archived' || contract.status === 'Terminated') continue;
    const daysRemaining = calculateDaysRemaining(contract.endDate, todayStr);

    let stageKey: string | null = null;
    let urgencyLabel = '';

    if (daysRemaining < 0) {
      stageKey = `overdue_${todayStr}`;
      urgencyLabel = `EXPIRED (${Math.abs(daysRemaining)}d overdue)`;
    } else if (daysRemaining === 0) {
      stageKey = 'day_0';
      urgencyLabel = 'EXPIRES TODAY';
    } else {
      const matched = sortedThresholds.find(t => daysRemaining <= t);
      if (matched !== undefined) {
        stageKey = `day_${matched}_${todayStr}`;
        urgencyLabel = `Expires in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}`;
      }
    }

    if (!stageKey) continue;

    const alertId = `${contract.id}_${contract.endDate}_${stageKey}`;
    if (!forceEvenIfAlreadySentToday && sentCache[alertId]) continue;

    const shown = await displayOSNotification(
      `Contract Expiry Alert: ${urgencyLabel}`,
      `${contract.title} (${contract.referenceNumber}) — Partner: ${contract.vendorName}. Expiry Date: ${contract.endDate}`,
      `cems-contract-${contract.id}`,
      daysRemaining <= 7,
      contract.id
    );

    if (shown) {
      markAlertSentCache(alertId);
      fired.push({
        contractId: contract.id,
        referenceNumber: contract.referenceNumber,
        title: contract.title,
        daysRemaining,
        urgencyLabel
      });
    }
  }

  return fired;
}

export async function sendTestComputerNotification(): Promise<{ ok: boolean; message: string }> {
  if (!isNotificationSupported()) {
    return {
      ok: false,
      message: 'This browser environment does not expose the Desktop Notification API.'
    };
  }

  let perm = getComputerNotificationPermission();
  if (perm === 'default') {
    perm = await requestComputerNotificationPermission();
  }

  if (perm !== 'granted') {
    return {
      ok: false,
      message: 'Notification permission is blocked or not granted. Allow notifications in your browser site settings to receive desktop alerts.'
    };
  }

  const shown = await displayOSNotification(
    'CEMS Computer Notifications Active',
    'Desktop expiry monitoring is active. You will receive automatic computer alerts when contracts approach expiration, even when the app is minimized or closed.',
    'cems-test-notification',
    false
  );

  if (shown) {
    return {
      ok: true,
      message: 'Test desktop notification dispatched to your computer.'
    };
  }

  return {
    ok: false,
    message: 'Could not dispatch OS notification in this embedded preview context. Open the app in a standalone tab or install it to receive native OS alerts.'
  };
}
