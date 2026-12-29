import React from 'react';
import { Check, Info, Monitor } from 'lucide-react';

interface DesktopInstallerProps {
  onInstallComplete: (installPath: string, shortcuts: { desktop: boolean; startMenu: boolean }) => void;
}

/**
 * First-run welcome for the browser/PWA preview only. Native Windows/mobile
 * builds are already installed by their packaging tooling and skip this screen.
 * It intentionally does not simulate file copies, shortcuts, a database or an
 * installer progress bar.
 */
export default function DesktopInstaller({ onInstallComplete }: DesktopInstallerProps) {
  const handleContinue = () => {
    onInstallComplete('browser-local-storage', { desktop: false, startMenu: false });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a2a3c]/60 p-4 select-none backdrop-blur-sm">
      <div className="w-full max-w-[600px] overflow-hidden rounded-lg border border-[#e3dfd4] bg-white text-[#0a2a3c] shadow-2xl">
        <div className="flex items-center gap-2 border-b border-white/10 bg-[#0a2a3c] px-4 py-3 text-white">
          <Monitor className="h-3.5 w-3.5 text-[#c5a059]" />
          <span className="text-[14.5px] font-medium">Contract Expiry Monitoring System &mdash; Welcome</span>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <h1 className="text-[21px] font-semibold tracking-[-0.01em]">Welcome to CEMS</h1>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#8a887d]">
              You are using the browser or installed-app build. There is nothing to download or copy here &mdash; the
              application is already loaded.
            </p>
          </div>

          <div className="space-y-2 rounded-md border border-[#e3dfd4] bg-[#faf9f5] p-4 text-[14px] text-[#0a2a3c]/85">
            {[
              'Contracts and reminder preferences are stored locally in this browser or app profile.',
              'CEMS does not create a SQLite database, send email or run a background service.',
              'On Windows, the standalone desktop build adds an encrypted vault and optional app lock.',
            ].map((line) => (
              <div key={line} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#385723]" />
                <span>{line}</span>
              </div>
            ))}
          </div>

          <p className="flex items-start gap-2 text-[13.5px] leading-relaxed text-[#8a887d]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Browser storage is not encrypted by CEMS. You can export a plaintext JSON snapshot from Settings at any time.
            </span>
          </p>

          <div className="flex justify-end border-t border-[#e3dfd4] pt-4">
            <button
              type="button"
              onClick={handleContinue}
              className="h-10 rounded-md bg-[#0a2a3c] px-4 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer"
            >
              Continue to CEMS
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
