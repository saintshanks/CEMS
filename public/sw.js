const DB_NAME = 'cems_notifications_db';
const DB_VERSION = 1;
const STATE_STORE = 'contracts_state';
const SENT_STORE = 'sent_alerts';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(SENT_STORE)) {
        db.createObjectStore(SENT_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getStateValue(db, key) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STATE_STORE, 'readonly');
      const req = tx.objectStore(STATE_STORE).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function setStateValue(db, key, value) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STATE_STORE, 'readwrite');
      tx.objectStore(STATE_STORE).put({ key, value });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function hasAlertBeenSent(db, alertId) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SENT_STORE, 'readonly');
      const req = tx.objectStore(SENT_STORE).get(alertId);
      req.onsuccess = () => resolve(!!req.result);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function markAlertSent(db, alertId) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SENT_STORE, 'readwrite');
      tx.objectStore(SENT_STORE).put({ id: alertId, sentAt: new Date().toISOString() });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function calcDaysRemaining(endDateStr, todayStr) {
  if (!endDateStr) return 9999;
  const endParts = endDateStr.split('-').map(Number);
  const startParts = todayStr.split('-').map(Number);
  if (endParts.length !== 3 || startParts.length !== 3) return 9999;
  const utcEnd = Date.UTC(endParts[0], endParts[1] - 1, endParts[2]);
  const utcStart = Date.UTC(startParts[0], startParts[1] - 1, startParts[2]);
  return Math.round((utcEnd - utcStart) / 86400000);
}

async function checkContractsAndNotify() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return;
  }

  let db;
  try {
    db = await openDB();
  } catch {
    return;
  }

  const contracts = (await getStateValue(db, 'contracts')) || [];
  const thresholds = (await getStateValue(db, 'thresholds')) || [30, 15, 7, 3, 1, 0];
  const todayStr = getTodayStr();

  const sortedThresholds = [...thresholds].sort((a, b) => a - b);

  for (const contract of contracts) {
    if (!contract || contract.status === 'Archived' || contract.status === 'Terminated') continue;
    const daysLeft = calcDaysRemaining(contract.endDate, todayStr);

    let stageKey = null;
    let urgencyLabel = '';

    if (daysLeft < 0) {
      stageKey = `overdue_${todayStr}`;
      urgencyLabel = `EXPIRED (${Math.abs(daysLeft)} days overdue)`;
    } else if (daysLeft === 0) {
      stageKey = 'day_0';
      urgencyLabel = 'EXPIRES TODAY';
    } else {
      // Find lowest active threshold >= daysLeft
      const matched = sortedThresholds.find((t) => daysLeft <= t);
      if (matched !== undefined) {
        stageKey = `day_${matched}_${todayStr}`;
        urgencyLabel = `Expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
      }
    }

    if (!stageKey) continue;

    const alertId = `${contract.id}_${contract.endDate}_${stageKey}`;
    const alreadySent = await hasAlertBeenSent(db, alertId);
    if (alreadySent) continue;

    try {
      await self.registration.showNotification(`Contract Expiry Alert: ${urgencyLabel}`, {
        body: `${contract.title} (${contract.referenceNumber}) — Partner: ${contract.vendorName}. Expiry: ${contract.endDate}`,
        icon: '/icon.svg',
        badge: '/icon.svg',
        tag: `cems-contract-${contract.id}`,
        requireInteraction: daysLeft <= 7,
        data: {
          contractId: contract.id,
          url: '/?view=ExpiryCenter'
        }
      });
      await markAlertSent(db, alertId);
    } catch {
      // Ignore display errors if permission revoked
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'cems-expiry-check') {
    event.waitUntil(checkContractsAndNotify());
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'cems-expiry-sync') {
    event.waitUntil(checkContractsAndNotify());
  }
});

self.addEventListener('message', (event) => {
  const payload = event.data || {};
  if (payload.type === 'SYNC_CONTRACTS') {
    event.waitUntil(
      (async () => {
        const db = await openDB();
        await setStateValue(db, 'contracts', payload.contracts || []);
        await setStateValue(db, 'thresholds', payload.thresholds || [30, 15, 7, 3, 1, 0]);
        if (payload.checkNow) {
          await checkContractsAndNotify();
        }
      })()
    );
  } else if (payload.type === 'CHECK_EXPIRY_NOTIFICATIONS') {
    event.waitUntil(checkContractsAndNotify());
  } else if (payload.type === 'SHOW_TEST_NOTIFICATION') {
    event.waitUntil(
      self.registration.showNotification('CEMS Computer Notifications Active', {
        body: payload.message || 'Background contract expiry monitoring is enabled. You will receive automatic desktop reminders before contracts expire.',
        icon: '/icon.svg',
        badge: '/icon.svg',
        tag: 'cems-test-notification'
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
