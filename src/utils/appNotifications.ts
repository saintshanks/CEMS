import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export type AppNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export const NOTIFICATION_ONBOARDED_KEY = 'cems_notifications_onboarded_v1';
const LAUNCH_NOTICE_KEY = 'cems_launch_notification_shown_v1';
const NATIVE_CHANNEL_ID = 'cems-expiry-alerts';

const desktopBridge = () => (typeof window !== 'undefined' ? window.cems : undefined);

export function isNativeMobileApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.Capacitor?.isNativePlatform?.()) return true;
  return Boolean(Capacitor.isNativePlatform?.());
}

export function isDesktopApp(): boolean {
  return Boolean(desktopBridge()?.isDesktop);
}

export async function getAppNotificationPermission(): Promise<AppNotificationPermission> {
  const bridge = desktopBridge();
  if (bridge) {
    try {
      return await bridge.getNotificationPermission();
    } catch {
      return 'default';
    }
  }

  if (isNativeMobileApp()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'default';
    }
  }

  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission as AppNotificationPermission;
}

export async function requestAppNotificationPermission(): Promise<AppNotificationPermission> {
  const bridge = desktopBridge();
  if (bridge) {
    try {
      const granted = await bridge.requestNotificationPermission();
      return granted ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }

  if (isNativeMobileApp()) {
    try {
      const status = await LocalNotifications.requestPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'denied';
    }
  }

  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return (await Notification.requestPermission()) as AppNotificationPermission;
  } catch {
    return 'denied';
  }
}

async function ensureNativeChannel() {
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') return;
    await LocalNotifications.createChannel({
      id: NATIVE_CHANNEL_ID,
      name: 'Contract expiry alerts',
      description: 'Renewal and expiry reminders from CEMS',
      importance: 5,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Channel creation is only supported on Android; other platforms can ignore it.
  }
}

export async function showAppNotification(title: string, body: string): Promise<boolean> {
  const bridge = desktopBridge();
  if (bridge) {
    try {
      return await bridge.notify({ title, body });
    } catch {
      return false;
    }
  }

  if (isNativeMobileApp()) {
    try {
      await ensureNativeChannel();
      const permission = await LocalNotifications.checkPermissions();
      if (permission.display !== 'granted') return false;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2147483647),
            title,
            body,
            channelId: NATIVE_CHANNEL_ID,
            smallIcon: 'ic_stat_cems',
            iconColor: '#C5A059',
            schedule: { at: new Date(Date.now() + 400) },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;
  new Notification(title, {
    body,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
  });
  return true;
}

export async function showLaunchNotification(contractCount: number, expiringCount: number): Promise<boolean> {
  const body =
    expiringCount > 0
      ? `${contractCount} contracts monitored. ${expiringCount} ${
          expiringCount === 1 ? 'contract needs' : 'contracts need'
        } attention within 30 days.`
      : `${contractCount} contracts monitored. Nothing is due in the next 30 days.`;

  return showAppNotification('CEMS is monitoring your contracts', body);
}

export function shouldShowLaunchNotification(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  if (localStorage.getItem(NOTIFICATION_ONBOARDED_KEY) !== 'true') return false;
  return sessionStorage.getItem(LAUNCH_NOTICE_KEY) !== '1';
}

export function markLaunchNotificationShown() {
  sessionStorage.setItem(LAUNCH_NOTICE_KEY, '1');
}
