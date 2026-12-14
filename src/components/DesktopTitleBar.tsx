import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Square, Minus, X, RefreshCw, LogOut, ArrowRight, ShieldCheck
} from 'lucide-react';

interface DesktopTitleBarProps {
  appName: string;
  onExitConfirm: () => void;
  onTriggerBackup: () => void;
}

export default function DesktopTitleBar({ appName, onExitConfirm, onTriggerBackup }: DesktopTitleBarProps) {
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showMinimizeToast, setShowMinimizeToast] = useState(false);
  const [isBackupAndExiting, setIsBackupAndExiting] = useState(false);

  const handleMinimize = () => {
    if (window.cems?.isDesktop) {
      window.cems.minimize();
      return;
    }
    setShowMinimizeToast(true);
    setTimeout(() => {
      setShowMinimizeToast(false);
    }, 4000);
  };

  const handleMaximize = () => {
    if (window.cems?.isDesktop) {
      window.cems.toggleMaximize();
      return;
    }
    alert('Window already fills the available display.');
  };

  const handleBackupAndExit = () => {
    setIsBackupAndExiting(true);
    onTriggerBackup();

    setTimeout(() => {
      setIsBackupAndExiting(false);
      setShowExitDialog(false);
      onExitConfirm();
    }, 1500);
  };

  return (
    <>
      {/* Window title bar */}
      <div
        className="app-drag h-10 bg-[#061b26] text-white flex justify-between items-center pl-4 border-b border-white/[0.06] select-none shrink-0 z-50"
        onDoubleClick={() => {
          if (window.cems?.isDesktop) window.cems.toggleMaximize();
        }}
      >

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-[18px] w-[18px] rounded-[3px] bg-[#c5a059] flex items-center justify-center text-[#0a2a3c] font-semibold text-[11px] tracking-tight shrink-0">
            C
          </div>
          <span className="text-[13.5px] font-medium tracking-[-0.01em] text-white/85 truncate">
            {appName}
          </span>
        </div>

        {/* Drag region */}
        <div className="flex-1 h-full" />

        <div className="app-no-drag flex items-center h-full">
          <button
            type="button"
            onClick={handleMinimize}
            className="h-full px-3.5 hover:bg-white/10 flex items-center justify-center text-white/45 hover:text-white transition-colors cursor-pointer"
            title="Minimize window"
            aria-label="Minimize window"
          >
            <Minus className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={handleMaximize}
            className="h-full px-3.5 hover:bg-white/10 flex items-center justify-center text-white/45 hover:text-white transition-colors cursor-pointer"
            title="Maximize or restore window"
            aria-label="Maximize or restore window"
          >
            <Square className="h-2.5 w-2.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowExitDialog(true)}
            className="h-full px-3.5 hover:bg-rose-600 flex items-center justify-center text-white/45 hover:text-white transition-colors cursor-pointer"
            title="Close application"
            aria-label="Close application"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

      </div>

      {/* Minimized notice */}
      <AnimatePresence>
        {showMinimizeToast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="fixed bottom-12 right-4 left-4 sm:left-auto sm:right-6 bg-[#0a2a3c] border border-white/10 text-white p-3.5 rounded-lg shadow-xl flex gap-3 items-start max-w-sm sm:ml-auto z-50"
          >
            <div className="p-1.5 bg-white/[0.07] rounded-md shrink-0">
              <ShieldCheck className="h-4 w-4 text-[#c5a059]" />
            </div>
            <div className="space-y-1 text-left text-[14.5px]">
              <h4 className="font-semibold text-white text-[13.5px] leading-none">Window controls</h4>
              <p className="text-white/55 leading-relaxed">
                Use your browser or device controls to minimize CEMS.
              </p>
            </div>
            <button
              onClick={() => setShowMinimizeToast(false)}
              className="text-white/40 hover:text-white font-medium text-[15.5px] leading-none ml-1"
              aria-label="Dismiss"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Exit confirmation */}
      <AnimatePresence>
        {showExitDialog && (
          <div className="fixed inset-0 bg-[#061b26]/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4 select-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="bg-white rounded-lg border border-[#e3dfd4] max-w-md w-full p-6 shadow-2xl text-[14.5px] text-[#0a2a3c]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cems-exit-title"
            >

              <div className="flex items-start gap-3 pb-4 border-b border-[#f0ede4]">
                <div className="p-1.5 bg-rose-50 rounded-md text-rose-600 shrink-0">
                  <LogOut className="h-4 w-4" />
                </div>
                <div>
                  <h3 id="cems-exit-title" className="font-semibold text-[15.5px] text-[#0a2a3c] leading-tight">Exit application</h3>
                  <p className="text-[13.5px] text-[#8a887d] mt-1 leading-relaxed">
                    Choose how to close the window.
                  </p>
                </div>
              </div>

              {isBackupAndExiting ? (
                <div className="py-8 text-center space-y-3">
                  <RefreshCw className="h-5 w-5 text-[#c5a059] animate-spin mx-auto" />
                  <p className="text-[13.5px] text-[#8a887d]">
                    Saving a database snapshot before closing…
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2 py-4">
                    <button
                      type="button"
                      onClick={handleBackupAndExit}
                      className="w-full p-3 bg-[#fbfaf6] hover:bg-[#f2f0e9] border border-[#e3dfd4] rounded-md text-left transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <span className="font-semibold block text-[14.5px] text-[#0a2a3c]">Back up, then exit</span>
                        <span className="text-[13.5px] text-[#8a887d] block mt-0.5">Writes a snapshot and closes the window</span>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#8a887d] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowExitDialog(false);
                        handleMinimize();
                      }}
                      className="w-full p-3 bg-white hover:bg-[#fbfaf6] border border-[#e3dfd4] rounded-md text-left transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <span className="font-semibold block text-[14.5px] text-[#0a2a3c]">Minimize window</span>
                        <span className="text-[13.5px] text-[#8a887d] block mt-0.5">Keeps reminders running while minimized</span>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#8a887d] shrink-0" />
                    </button>
                  </div>

                  <div className="flex justify-end gap-2 pt-4 border-t border-[#f0ede4]">
                    <button
                      type="button"
                      onClick={() => setShowExitDialog(false)}
                      className="px-3.5 py-2 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] rounded-md font-medium transition-colors cursor-pointer text-[#0a2a3c]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={onExitConfirm}
                      className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-md font-medium transition-colors cursor-pointer"
                    >
                      Exit without backup
                    </button>
                  </div>
                </>
              )}

            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
