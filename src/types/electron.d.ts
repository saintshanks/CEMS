interface CemsNotificationPayload {
  title: string;
  body: string;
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
