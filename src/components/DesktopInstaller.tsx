import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Folder, Monitor, ArrowRight, ArrowLeft, Check, Play, HardDrive
} from 'lucide-react';

interface DesktopInstallerProps {
  onInstallComplete: (installPath: string, shortcuts: { desktop: boolean; startMenu: boolean }) => void;
}

export default function DesktopInstaller({ onInstallComplete }: DesktopInstallerProps) {
  const [step, setStep] = useState(1);
  const [installPath, setInstallPath] = useState('C:\\Program Files\\ContractExpiryMonitoring');
  const [createDesktopShortcut, setCreateDesktopShortcut] = useState(true);
  const [createStartMenuShortcut, setCreateStartMenuShortcut] = useState(true);
  const [launchOnFinish, setLaunchOnFinish] = useState(true);

  // Progress states
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('Creating the installation folder');

  // Simulated folder browsing
  const [showFolderBrowser, setShowFolderBrowser] = useState(false);
  const [selectedBrowsePath, setSelectedBrowsePath] = useState('C:\\Program Files');

  // Simulate installation operations
  useEffect(() => {
    if (step === 5) {
      setProgress(0);
      const operations = [
        { threshold: 10, text: 'Creating the installation folder' },
        { threshold: 25, text: 'Preparing application data' },
        { threshold: 40, text: 'Copying application files' },
        { threshold: 55, text: 'Preparing the local database' },
        { threshold: 70, text: 'Securing email credentials' },
        { threshold: 85, text: 'Creating shortcuts' },
        { threshold: 95, text: 'Registering scheduled reminders' },
        { threshold: 100, text: 'Finishing setup' }
      ];

      const interval = setInterval(() => {
        setProgress(prev => {
          const next = prev + 1;
          const matchedOp = operations.find(op => next <= op.threshold);
          if (matchedOp) {
            setProgressText(matchedOp.text);
          }
          if (next >= 100) {
            clearInterval(interval);
            setTimeout(() => {
              setStep(6);
            }, 500);
            return 100;
          }
          return next;
        });
      }, 50);

      return () => clearInterval(interval);
    }
  }, [step]);

  const handleNext = () => {
    if (step < 4) {
      setStep(step + 1);
    } else if (step === 4) {
      setStep(5); // Start progress bar
    }
  };

  const handleBack = () => {
    if (step > 1 && step !== 5) {
      setStep(step - 1);
    }
  };

  const handleFinish = () => {
    if (launchOnFinish) {
      onInstallComplete(installPath, { desktop: createDesktopShortcut, startMenu: createStartMenuShortcut });
    } else {
      alert("CEMS is installed. You can launch it later from the desktop shortcut.");
      onInstallComplete(installPath, { desktop: createDesktopShortcut, startMenu: createStartMenuShortcut });
    }
  };

  const stepsList = [
    { num: 1, label: 'Welcome' },
    { num: 2, label: 'Installation folder' },
    { num: 3, label: 'Shortcuts' },
    { num: 4, label: 'Ready to install' },
    { num: 5, label: 'Installing' },
    { num: 6, label: 'Complete' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a2a3c]/60 p-4 select-none backdrop-blur-sm">

      {/* Installer shell */}
      <div className="flex h-[450px] max-h-[92dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-lg border border-[#e3dfd4] bg-white text-[14.5px] text-[#0a2a3c] shadow-2xl">

        {/* Title bar */}
        <div className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#0a2a3c] px-4 py-2.5 text-white">
          <Monitor className="h-3.5 w-3.5 text-[#c5a059]" />
          <span className="text-[14.5px] font-medium">Contract Expiry Monitoring System &mdash; Setup</span>
        </div>

        <div className="flex min-h-0 flex-1 overflow-hidden">

          {/* Steps */}
          <div className="hidden w-48 shrink-0 flex-col justify-between border-r border-[#e3dfd4] bg-[#faf9f5] p-4 sm:flex">
            <div className="space-y-3">
              <div className="border-b border-[#e3dfd4] pb-2.5 text-[13.5px] font-medium text-[#8a887d]">
                Installation
              </div>
              <div className="space-y-2.5">
                {stepsList.map(s => {
                  const isActive = step === s.num;
                  const isDone = step > s.num;
                  return (
                    <div key={s.num} className="flex items-center gap-2.5 text-[14px]">
                      <div className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-[12px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#0a2a3c] text-white'
                          : isDone
                            ? 'bg-[#e3dfd4] text-[#0a2a3c]'
                            : 'border border-[#e3dfd4] text-[#8a887d]'
                      }`}>
                        {isDone ? <Check className="h-2.5 w-2.5" /> : s.num}
                      </div>
                      <span className={isActive ? 'font-medium text-[#0a2a3c]' : isDone ? 'text-[#0a2a3c]/60' : 'text-[#8a887d]'}>
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Wizard body */}
          <div className="flex flex-1 flex-col justify-between overflow-y-auto bg-white p-6">

            <div className="min-h-0 flex-1">

              {/* Step 1 */}
              {step === 1 && (
                <div className="animate-fade-in space-y-4">
                  <div>
                    <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Welcome</h2>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#8a887d]">
                      This wizard installs CEMS on this computer and configures its local database.
                    </p>
                  </div>

                  <div className="space-y-2 rounded-md border border-[#e3dfd4] bg-[#faf9f5] p-3.5">
                    {[
                      'Application files and a local SQLite database',
                      'Email reminder settings, stored on this machine',
                      'Desktop and Start Menu shortcuts, if selected',
                    ].map(item => (
                      <div key={item} className="flex items-center gap-2 text-[14px] text-[#0a2a3c]/80">
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#385723]" /> {item}
                      </div>
                    ))}
                  </div>

                  <p className="text-[13.5px] leading-relaxed text-[#8a887d]">
                    Close any other program using the CEMS database before continuing.
                  </p>
                </div>
              )}

              {/* Step 2 */}
              {step === 2 && (
                <div className="animate-fade-in space-y-4">
                  <div>
                    <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Installation folder</h2>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#8a887d]">
                      Choose where CEMS should be installed.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[13.5px] text-[#8a887d]">Destination folder</label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Folder className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8a887d]" />
                        <input
                          type="text"
                          value={installPath}
                          onChange={(e) => setInstallPath(e.target.value)}
                          className="input pl-8 font-mono text-[14px]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowFolderBrowser(true)}
                        className="h-10 shrink-0 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14.5px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
                      >
                        Browse
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-md border border-[#e3dfd4] bg-[#faf9f5] p-3">
                    <div className="flex items-center gap-2.5">
                      <HardDrive className="h-4 w-4 shrink-0 text-[#8a887d]" />
                      <div>
                        <div className="text-[13px] text-[#8a887d]">Space required</div>
                        <div className="text-[14.5px] font-medium tabular text-[#0a2a3c]">120.4 MB</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <HardDrive className="h-4 w-4 shrink-0 text-[#8a887d]" />
                      <div>
                        <div className="text-[13px] text-[#8a887d]">Space available</div>
                        <div className="text-[14.5px] font-medium tabular text-[#0a2a3c]">85.4 GB</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3 */}
              {step === 3 && (
                <div className="animate-fade-in space-y-4">
                  <div>
                    <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Shortcuts</h2>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#8a887d]">
                      Choose where the CEMS launcher should appear.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="flex cursor-pointer items-start gap-3 rounded-md border border-[#e3dfd4] p-3 transition-colors hover:bg-[#faf9f5]">
                      <input
                        type="checkbox"
                        checked={createDesktopShortcut}
                        onChange={(e) => setCreateDesktopShortcut(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 cursor-pointer accent-[#0a2a3c]"
                      />
                      <span>
                        <span className="block text-[14.5px] font-medium text-[#0a2a3c]">Desktop shortcut</span>
                        <span className="mt-0.5 block text-[13.5px] text-[#8a887d]">Adds a CEMS icon to the desktop.</span>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-md border border-[#e3dfd4] p-3 transition-colors hover:bg-[#faf9f5]">
                      <input
                        type="checkbox"
                        checked={createStartMenuShortcut}
                        onChange={(e) => setCreateStartMenuShortcut(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 cursor-pointer accent-[#0a2a3c]"
                      />
                      <span>
                        <span className="block text-[14.5px] font-medium text-[#0a2a3c]">Start Menu entry</span>
                        <span className="mt-0.5 block text-[13.5px] text-[#8a887d]">Adds CEMS to the Start Menu.</span>
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Step 4 */}
              {step === 4 && (
                <div className="animate-fade-in space-y-4">
                  <div>
                    <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Ready to install</h2>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#8a887d]">
                      Review the settings below, then start the installation.
                    </p>
                  </div>

                  <div className="divide-y divide-[#e3dfd4] rounded-md border border-[#e3dfd4]">
                    <div className="flex items-baseline justify-between gap-4 px-3.5 py-2.5">
                      <span className="text-[13.5px] text-[#8a887d]">Folder</span>
                      <span className="break-all text-right font-mono text-[13.5px] text-[#0a2a3c]">{installPath}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 px-3.5 py-2.5">
                      <span className="text-[13.5px] text-[#8a887d]">Desktop shortcut</span>
                      <span className="text-[14px] text-[#0a2a3c]">{createDesktopShortcut ? 'Yes' : 'No'}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 px-3.5 py-2.5">
                      <span className="text-[13.5px] text-[#8a887d]">Start Menu entry</span>
                      <span className="text-[14px] text-[#0a2a3c]">{createStartMenuShortcut ? 'Yes' : 'No'}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 px-3.5 py-2.5">
                      <span className="text-[13.5px] text-[#8a887d]">Database</span>
                      <span className="text-[14px] text-[#0a2a3c]">SQLite, local</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 5 */}
              {step === 5 && (
                <div className="animate-fade-in space-y-5 pt-8">
                  <div>
                    <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Installing CEMS</h2>
                    <p className="mt-1.5 text-[14.5px] text-[#8a887d]">This usually takes a few seconds.</p>
                  </div>

                  <div className="space-y-2">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e3dfd4]">
                      <div
                        className="h-full rounded-full bg-[#0a2a3c] transition-all duration-100"
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-[13.5px] text-[#8a887d]">
                      <span>{progressText}</span>
                      <span className="tabular">{progress}%</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 6 */}
              {step === 6 && (
                <div className="animate-fade-in space-y-4">
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[13.5px] text-[#385723]">
                      <Check className="h-3.5 w-3.5" /> Installation complete
                    </div>
                    <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">CEMS is ready</h2>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#8a887d]">
                      The application, database, and reminder settings are in place.
                    </p>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-md border border-[#e3dfd4] p-3 transition-colors hover:bg-[#faf9f5]">
                    <input
                      type="checkbox"
                      checked={launchOnFinish}
                      onChange={(e) => setLaunchOnFinish(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 cursor-pointer accent-[#0a2a3c]"
                    />
                    <span>
                      <span className="block text-[14.5px] font-medium text-[#0a2a3c]">Launch CEMS now</span>
                      <span className="mt-0.5 block text-[13.5px] text-[#8a887d]">Opens the application when you click Finish.</span>
                    </span>
                  </label>
                </div>
              )}

            </div>

            {/* Actions */}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#e3dfd4] pt-4">
              <button
                type="button"
                onClick={handleBack}
                disabled={step === 1 || step === 5 || step === 6}
                className="h-10 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14.5px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] disabled:cursor-default disabled:opacity-40 cursor-pointer"
              >
                Back
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="flex h-10 items-center gap-1.5 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer"
                >
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : step === 4 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="flex h-10 items-center gap-1.5 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer"
                >
                  <Play className="h-3 w-3 fill-current" /> Install
                </button>
              ) : step === 5 ? (
                <button
                  type="button"
                  disabled
                  className="h-10 rounded-md bg-[#e3dfd4] px-3 text-[14.5px] font-medium text-[#8a887d]"
                >
                  Installing
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinish}
                  className="h-10 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer"
                >
                  Finish
                </button>
              )}
            </div>

          </div>

        </div>

      </div>

      {/* Folder picker */}
      <AnimatePresence>
        {showFolderBrowser && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0a2a3c]/50 p-4 select-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-80 space-y-4 rounded-lg border border-[#e3dfd4] bg-white p-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#e3dfd4] pb-2">
                <span className="flex items-center gap-1.5 text-[14.5px] font-medium text-[#0a2a3c]">
                  <Folder className="h-3.5 w-3.5 text-[#8a887d]" /> Choose a folder
                </span>
                <button
                  onClick={() => setShowFolderBrowser(false)}
                  className="text-[#8a887d] hover:text-[#0a2a3c] cursor-pointer"
                  aria-label="Close"
                >
                  &times;
                </button>
              </div>

              <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-[#e3dfd4] bg-[#faf9f5] p-1.5">
                {[
                  'C:\\Program Files\\',
                  'C:\\Program Files (x86)\\',
                  'C:\\Users\\Admin\\AppData\\Local\\',
                  'D:\\CEMS_Applications\\',
                  'E:\\Enterprise_Data\\'
                ].map(p => (
                  <button
                    key={p}
                    onClick={() => setSelectedBrowsePath(p)}
                    className={`flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left font-mono text-[13px] transition-colors cursor-pointer ${
                      selectedBrowsePath === p ? 'bg-[#0a2a3c] text-white' : 'text-[#0a2a3c]/70 hover:bg-[#f2f0e9]'
                    }`}
                  >
                    <Folder className="h-3.5 w-3.5 shrink-0" /> {p}
                  </button>
                ))}
              </div>

              <div className="text-[13px] leading-relaxed text-[#8a887d]">
                Install to
                <div className="mt-0.5 break-all font-mono text-[#0a2a3c]">{selectedBrowsePath}ContractExpiryMonitoring</div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#e3dfd4] pt-3">
                <button
                  onClick={() => setShowFolderBrowser(false)}
                  className="h-10 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14.5px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setInstallPath(`${selectedBrowsePath}ContractExpiryMonitoring`);
                    setShowFolderBrowser(false);
                  }}
                  className="h-10 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer"
                >
                  Select
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
