import { useState } from 'react';
import { motion } from 'motion/react';
import { BellRing, Check, Loader2, ShieldCheck } from 'lucide-react';
import {
  NOTIFICATION_ONBOARDED_KEY,
  requestAppNotificationPermission,
  showLaunchNotification,
} from '../utils/appNotifications';

interface NotificationAccessPromptProps {
  contractCount: number;
  expiringCount: number;
  onDone: () => void;
}

const benefits = [
  'Renewal reminders before a contract lapses',
  'A launch summary every time CEMS opens',
  'Critical alerts for contracts inside 30 days',
];

export default function NotificationAccessPrompt({
  contractCount,
  expiringCount,
  onDone,
}: NotificationAccessPromptProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleAllow = async () => {
    setBusy(true);
    setError('');
    const permission = await requestAppNotificationPermission();
    if (permission === 'granted') {
      localStorage.setItem(NOTIFICATION_ONBOARDED_KEY, 'true');
      sessionStorage.setItem('cems_launch_notification_shown_v1', '1');
      await showLaunchNotification(contractCount, expiringCount);
      setBusy(false);
      onDone();
      return;
    }

    setBusy(false);
    setError(
      permission === 'unsupported'
        ? 'This device does not support system notifications.'
        : 'Notifications were not enabled. You can turn them on later in Settings.',
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#061b26]/72 p-4 backdrop-blur-sm select-none">
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="w-full max-w-md overflow-hidden rounded-xl border border-[#e3dfd4] bg-white text-[#0a2a3c] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-access-title"
      >
        <div className="px-6 pt-6">
          <div className="flex items-center gap-3">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0a2a3c] text-[15.5px] font-semibold text-[#c5a059]">
              C
              <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#e3dfd4] bg-white text-[#0a2a3c]">
                <BellRing className="h-3 w-3" />
              </span>
            </div>
            <div>
              <p className="text-[12.5px] font-medium uppercase tracking-[0.1em] text-[#8a887d]">CEMS</p>
              <h2 id="notification-access-title" className="text-[19px] font-semibold leading-tight tracking-[-0.01em]">
                Turn on contract alerts
              </h2>
            </div>
          </div>

          <p className="mt-4 text-[14.5px] leading-relaxed text-[#4d4b45]">
            Allow CEMS to notify this device about renewals and expiries. The first alert appears as soon as
            access is granted.
          </p>

          <div className="mt-4 space-y-2.5 rounded-lg border border-[#e3dfd4] bg-[#faf9f5] p-4">
            {benefits.map(benefit => (
              <div key={benefit} className="flex items-start gap-2.5 text-[13.5px] leading-snug text-[#0a2a3c]/80">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3f6b4a]" />
                {benefit}
              </div>
            ))}
          </div>

          {error && (
            <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-relaxed text-amber-900">
              {error}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 border-t border-[#e3dfd4] bg-[#faf9f5] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onDone}
            disabled={busy}
            className="h-10 rounded-md px-3 text-[13.5px] font-medium text-[#8a887d] transition-colors hover:text-[#0a2a3c] disabled:opacity-50 cursor-pointer"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={handleAllow}
            disabled={busy}
            className="flex h-10 items-center justify-center gap-2 rounded-md bg-[#0a2a3c] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#061b26] disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4 text-[#c5a059]" />}
            {busy ? 'Requesting access' : 'Allow notifications'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
