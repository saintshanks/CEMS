import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'motion/react';
import {
  AlertCircle, Clock, Eye, EyeOff, Loader2, LockKeyhole, Minus, ShieldCheck, Unlock, X
} from 'lucide-react';
import { getDesktopBridge, type LockStatus, type PinResult } from '../utils/desktopBridge';

interface AppLockScreenProps {
  appName: string;
  version?: string;
  initialStatus?: LockStatus | null;
  /** Must resolve with the main-process PIN result (and refresh lock state). */
  onVerify: (pin: string) => Promise<PinResult>;
}

const PIN_MIN_LENGTH = 4;
const PIN_MAX_LENGTH = 12;

/**
 * Full-window lock screen shown on Windows desktop before any vault data is
 * loaded. Unlocking is verified by the Electron main process only; there is
 * intentionally no recovery backdoor in the UI.
 */
export default function AppLockScreen({ appName, version, initialStatus, onVerify }: AppLockScreenProps) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [remainingAttempts, setRemainingAttempts] = useState<number | undefined>(
    initialStatus?.remainingAttempts
  );
  const [lockedUntil, setLockedUntil] = useState<number | null>(
    initialStatus?.lockedUntil && initialStatus.lockedUntil > Date.now() ? initialStatus.lockedUntil : null
  );
  const [now, setNow] = useState<number>(() => Date.now());
  const [verifying, setVerifying] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const shakeControls = useAnimationControls();
  const prefersReducedMotion = useReducedMotion();

  const cooldownSeconds = lockedUntil && lockedUntil > now ? Math.max(1, Math.ceil((lockedUntil - now) / 1000)) : 0;
  const inputDisabled = verifying || cooldownSeconds > 0;

  useEffect(() => {
    if (!lockedUntil) return;
    setNow(Date.now());
    const intervalId = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= lockedUntil) {
        window.clearInterval(intervalId);
        setLockedUntil(null);
        setError('');
      }
    }, 500);
    return () => window.clearInterval(intervalId);
  }, [lockedUntil]);

  // Keep keyboard focus on the PIN field whenever the form is usable.
  useEffect(() => {
    if (!inputDisabled) inputRef.current?.focus();
  }, [inputDisabled]);

  const triggerShake = () => {
    if (prefersReducedMotion) return;
    void shakeControls.start({
      x: [0, -7, 7, -4, 4, 0],
      transition: { duration: 0.3, ease: 'easeInOut' },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;

    if (cooldownSeconds > 0) {
      setError('Too many failed PIN attempts.');
      return;
    }

    if (pin.length < PIN_MIN_LENGTH || pin.length > PIN_MAX_LENGTH) {
      setError('Enter your 4 to 12 digit PIN.');
      triggerShake();
      inputRef.current?.focus();
      return;
    }

    setVerifying(true);
    setError('');
    try {
      const result = await onVerify(pin);
      if (result.ok) {
        // The parent swaps to the boot/workspace view once verified.
        return;
      }
      const message = result.error || 'Incorrect PIN.';
      setError(message);
      setRemainingAttempts(result.remainingAttempts);
      setPin('');
      if (result.lockedUntil && result.lockedUntil > Date.now()) {
        const until = result.lockedUntil;
        setLockedUntil(until);
        setNow(Date.now());
      } else {
        setLockedUntil(null);
      }
      triggerShake();
      window.setTimeout(() => inputRef.current?.focus(), 0);
    } catch {
      setError('The lock service did not respond. Try again.');
      setPin('');
      triggerShake();
    } finally {
      setVerifying(false);
    }
  };

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D+/g, '').slice(0, PIN_MAX_LENGTH);
    setPin(digitsOnly);
    if (error && cooldownSeconds === 0) setError('');
  };

  const showAttemptsHint =
    cooldownSeconds === 0 &&
    typeof remainingAttempts === 'number' &&
    remainingAttempts > 0 &&
    remainingAttempts <= 3;

  return (
    <div
      id="app-lock-screen"
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#061b26] text-white select-none"
    >
      {/* Ambient brass wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_0%,rgba(197,160,89,0.16),transparent_70%)]"
      />

      {/* Frameless window controls */}
      <div
        className="app-drag relative z-10 flex h-10 shrink-0 items-center justify-between border-b border-white/[0.06] bg-[#061b26]/80 pl-4"
        onDoubleClick={() => getDesktopBridge()?.toggleMaximize?.()}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[3px] bg-[#c5a059] text-[11px] font-semibold tracking-tight text-[#0a2a3c]">
            C
          </div>
          <span className="truncate text-[13.5px] font-medium tracking-[-0.01em] text-white/85">{appName}</span>
          <span className="hidden text-[12.5px] text-white/35 sm:inline">&middot; Locked</span>
        </div>

        <div className="app-no-drag flex h-full items-center">
          <button
            type="button"
            onClick={() => getDesktopBridge()?.minimize?.()}
            className="flex h-full cursor-pointer items-center justify-center px-3.5 text-white/45 transition-colors hover:bg-white/10 hover:text-white"
            title="Minimize window"
            aria-label="Minimize window"
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => getDesktopBridge()?.close?.()}
            className="flex h-full cursor-pointer items-center justify-center px-3.5 text-white/45 transition-colors hover:bg-rose-600 hover:text-white"
            title="Close application"
            aria-label="Close application"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Lock card */}
      <main className="relative z-10 flex flex-1 items-center justify-center overflow-y-auto px-4 py-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="w-full max-w-[404px]"
        >
          <motion.div
            animate={shakeControls}
            className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#fbfaf6] text-[#0a2a3c] shadow-[0_24px_70px_-20px_rgba(0,0,0,0.65)]"
          >
            {/* Navy header */}
            <div className="bg-[#0a2a3c] px-6 pb-6 pt-7 text-center">
              <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-[#c5a059] text-[24px] font-semibold tracking-tight text-[#0a2a3c] shadow-lg">
                C
                <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#061b26]">
                  <LockKeyhole className="h-3.5 w-3.5 text-[#c5a059]" />
                </span>
              </div>
              <p className="mt-5 text-[12px] font-medium uppercase tracking-[0.14em] text-[#c5a059]">
                {appName}
              </p>
              <h1 className="mt-1.5 text-[21px] font-semibold leading-tight tracking-[-0.02em] text-white">
                App locked
              </h1>
              <p className="mx-auto mt-1.5 max-w-[270px] text-[13.5px] leading-relaxed text-white/50">
                Enter your PIN to unlock the CEMS workspace.
              </p>
            </div>

            {/* PIN form */}
            <form onSubmit={handleSubmit} className="px-6 pb-5 pt-5" noValidate>
              <label htmlFor="cems-lock-pin" className="mb-1.5 block text-[13.5px] font-medium text-[#0a2a3c]">
                PIN
              </label>
              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a887d]"
                  aria-hidden="true"
                />
                <input
                  id="cems-lock-pin"
                  ref={inputRef}
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  autoFocus
                  maxLength={PIN_MAX_LENGTH}
                  placeholder="4 to 12 digits"
                  value={pin}
                  onChange={handlePinChange}
                  disabled={inputDisabled}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'cems-lock-error' : 'cems-lock-hint'}
                  className="input h-11 w-full pl-9 pr-11 font-mono text-[17px] tracking-[0.22em] tabular placeholder:font-sans placeholder:text-[14.5px] placeholder:tracking-normal disabled:cursor-not-allowed disabled:bg-[#f2f0e9] disabled:text-[#8a887d]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowPin(prev => !prev);
                    inputRef.current?.focus();
                  }}
                  disabled={verifying}
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#8a887d] transition-colors hover:bg-[#f2f0e9] hover:text-[#0a2a3c] disabled:opacity-40"
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  title={showPin ? 'Hide PIN' : 'Show PIN'}
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* Error / cooldown */}
              <div aria-live="assertive" className="min-h-[1px]">
                {(error || cooldownSeconds > 0) && (
                  <div
                    id="cems-lock-error"
                    role="alert"
                    className={`mt-3 flex items-start gap-2 rounded-md border px-3 py-2 text-[13.5px] leading-snug ${
                      cooldownSeconds > 0
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    {cooldownSeconds > 0 ? (
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      {cooldownSeconds > 0 ? (
                        <>
                          <p className="font-medium">
                            Too many failed attempts. Try again in {cooldownSeconds}s.
                          </p>
                          {error && !/too many/i.test(error) && (
                            <p className="mt-0.5 text-amber-900/75">{error}</p>
                          )}
                        </>
                      ) : (
                        <p className="font-medium">{error}</p>
                      )}
                      {showAttemptsHint && (
                        <p className="mt-0.5 text-rose-700/80">
                          {remainingAttempts} {remainingAttempts === 1 ? 'attempt' : 'attempts'} remaining.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {showAttemptsHint && !error && cooldownSeconds === 0 && (
                <p className="mt-2 text-[13px] text-amber-700">
                  {remainingAttempts} {remainingAttempts === 1 ? 'attempt' : 'attempts'} remaining before a temporary
                  cooldown.
                </p>
              )}

              <button
                type="submit"
                disabled={inputDisabled || pin.length < PIN_MIN_LENGTH}
                className="mt-4 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#0a2a3c] text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#c5a059]" aria-hidden="true" />
                    Verifying…
                  </>
                ) : cooldownSeconds > 0 ? (
                  <>
                    <Clock className="h-4 w-4 text-[#c5a059]" aria-hidden="true" />
                    Try again in {cooldownSeconds}s
                  </>
                ) : (
                  <>
                    <Unlock className="h-4 w-4 text-[#c5a059]" aria-hidden="true" />
                    Unlock CEMS
                  </>
                )}
              </button>

              <p id="cems-lock-hint" className="mt-3 text-center text-[13px] text-[#8a887d]">
                Press Enter to unlock. Your PIN never leaves this computer.
              </p>
            </form>

            {/* Security notes */}
            <div className="space-y-2 border-t border-[#e3dfd4] bg-white px-6 py-4 text-[13px] leading-relaxed text-[#4d4b45]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3f6b4a]" aria-hidden="true" />
                <p>
                  The vault is encrypted with Windows DPAPI and tied to your Windows user account. This lock screen
                  is an additional local gate; keep your Windows account and disk protection in place.
                </p>
              </div>
              <p className="text-[12.5px] leading-relaxed text-[#8a887d]">
                There is no recovery code. If you forget your PIN, local CEMS data must be reset by uninstalling or
                deleting the app&rsquo;s data folder.
              </p>
            </div>
          </motion.div>

          <p className="mt-4 text-center text-[12.5px] text-white/35">
            CEMS{version ? ` v${version}` : ''} &middot; Windows desktop
          </p>
        </motion.div>
      </main>
    </div>
  );
}
