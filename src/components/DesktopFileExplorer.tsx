import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FolderOpen,
  HardDrive,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { LockStatus, OpenGuideResult, StorageInfo } from '../utils/desktopBridge';

interface DesktopFileExplorerProps {
  contractsCount: number;
  thresholdsCount: number;
  isDesktop: boolean;
  storageInfo: StorageInfo | null;
  lockStatus: LockStatus | null;
  onOpenUserGuide: () => Promise<OpenGuideResult>;
  onClose: () => void;
}

export default function DesktopFileExplorer({
  contractsCount,
  thresholdsCount,
  isDesktop,
  storageInfo,
  lockStatus,
  onOpenUserGuide,
  onClose,
}: DesktopFileExplorerProps) {
  const [guideState, setGuideState] = useState<{ ok: boolean; message: string } | null>(null);
  const [guideBusy, setGuideBusy] = useState(false);

  const openGuide = async () => {
    if (guideBusy) return;
    setGuideBusy(true);
    setGuideState(null);
    try {
      const result = await onOpenUserGuide();
      if (result.ok) {
        setGuideState({ ok: true, message: `Opened user guide${result.path ? `: ${result.path}` : '.'}` });
      } else {
        setGuideState({ ok: false, message: result.error || 'Could not open the user guide.' });
      }
    } catch {
      setGuideState({ ok: false, message: 'Could not open the user guide.' });
    } finally {
      setGuideBusy(false);
    }
  };

  return (
    <div id="local-data-panel" className="space-y-4">
      <div className="rounded-md border border-[#e3dfd4] bg-white p-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-md bg-[#0a2a3c] text-white flex items-center justify-center shrink-0">
            <HardDrive className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-[14.5px] font-semibold text-[#0a2a3c]">Local data &amp; security</h4>
            <p className="text-[13px] text-[#8a887d] mt-0.5 leading-relaxed">
              This panel shows real local state only. CEMS has no SQLite database, no fake backups and no remote storage.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-[#e3dfd4] bg-[#fbfaf6] p-3 text-[13px]">
            <p className="font-medium text-[#0a2a3c] mb-1.5">Encrypted vault</p>
            {isDesktop ? (
              <dl className="space-y-1.5 text-[#5f5c52]">
                <div className="flex gap-2">
                  <dt className="w-24 shrink-0 text-[#8a887d]">Status</dt>
                  <dd className={storageInfo?.encryptionAvailable ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                    {storageInfo?.encryptionAvailable ? 'Encryption available' : 'Unavailable — session-only memory mode'}
                  </dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-24 shrink-0 text-[#8a887d]">Backend</dt>
                  <dd className="break-words">{storageInfo?.encryptionBackend || 'Electron safeStorage'}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-24 shrink-0 text-[#8a887d]">Vault file</dt>
                  <dd className="break-all font-mono text-[11.5px]">{storageInfo?.vaultPath || 'Loading…'}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-24 shrink-0 text-[#8a887d]">Data folder</dt>
                  <dd className="break-all font-mono text-[11.5px]">{storageInfo?.userDataPath || 'Loading…'}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-[#5f5c52] leading-relaxed">
                Browser/WebView build: contracts, thresholds and reminder preferences use unencrypted localStorage.
              </p>
            )}
          </div>

          <div className="rounded-md border border-[#e3dfd4] bg-[#fbfaf6] p-3 text-[13px]">
            <p className="font-medium text-[#0a2a3c] mb-1.5">App lock and data counts</p>
            <dl className="space-y-1.5 text-[#5f5c52]">
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#8a887d]">PIN lock</dt>
                <dd className="flex items-center gap-1.5">
                  {isDesktop && lockStatus?.pinEnabled ? (
                    <>
                      <Lock className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Enabled · auto-lock {lockStatus.autoLockMinutes} min</span>
                    </>
                  ) : (
                    <span>{isDesktop ? 'Off (optional)' : 'Desktop only'}</span>
                  )}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#8a887d]">Contracts</dt>
                <dd className="tabular-nums">{contractsCount.toLocaleString()} in memory</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#8a887d]">Thresholds</dt>
                <dd className="tabular-nums">{thresholdsCount} active lead time{thresholdsCount === 1 ? '' : 's'}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#8a887d]">Documents</dt>
                <dd>Metadata records only; files are not stored</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-3 rounded-md border border-[#e3dfd4] bg-[#fbfaf6] p-3 text-[12.5px] text-[#5f5c52] leading-relaxed space-y-1.5">
          <p className="flex items-start gap-2">
            <ShieldCheck className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#c5a059]" />
            <span>
              On Windows desktop, app data values are encrypted with Electron safeStorage (Windows DPAPI). If encryption is
              unavailable, CEMS fails closed and keeps changes in memory only; it does not write plaintext app data.
            </span>
          </p>
          <p className="flex items-start gap-2">
            {storageInfo?.encryptionAvailable || !isDesktop ? (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-600" />
            )}
            <span>
              DPAPI protects the vault against other Windows users and offline copying, not against malware or processes running
              as your Windows user. Chromium cache folders may remain under the app-data folder; JSON exports and reports are
              plaintext files.
            </span>
          </p>
          <p>
            SMTP credentials and simulated backup/uninstall/SQLite surfaces were removed in 1.0.1. Use Settings &gt; Export data
            for a real plaintext JSON export, and the uninstaller for removal.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void openGuide()}
            disabled={guideBusy}
            className="h-9 rounded-md border border-[#e3dfd4] bg-white px-3 text-[13.5px] font-medium text-[#0a2a3c] hover:bg-[#f7f5ef] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {guideBusy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
            {guideBusy ? 'Opening…' : 'Open user guide'}
          </button>
          <span className="text-[12.5px] text-[#8a887d] inline-flex items-center gap-1.5">
            <FolderOpen className="h-3.5 w-3.5" />
            {isDesktop
              ? (storageInfo?.vaultPath ? storageInfo.vaultPath.replace(/[\\/][^\\/]+$/, '') : '%APPDATA%\\CEMS')
              : 'Browser storage'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-md bg-[#0a2a3c] px-3.5 text-[13.5px] font-medium text-white hover:bg-[#061b26] cursor-pointer"
        >
          Close
        </button>
      </div>
      {guideState && (
        <p className={`text-[13px] ${guideState.ok ? 'text-emerald-700' : 'text-amber-700'}`}>{guideState.message}</p>
      )}
    </div>
  );
}
