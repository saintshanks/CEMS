import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';

interface DesktopSplashProps {
  onSplashComplete: () => void;
}

export default function DesktopSplash({ onSplashComplete }: DesktopSplashProps) {
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    'Loading contract registry',
    'Restoring workspace preferences',
    'Preparing expiry monitor',
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep(prev => {
        if (prev >= steps.length - 1) {
          clearInterval(timer);
          setTimeout(() => {
            onSplashComplete();
          }, 480);
          return prev;
        }
        return prev + 1;
      });
    }, 420);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="fixed inset-0 bg-[#061b26] text-white flex items-center justify-center z-50 select-none">
      <div className="max-w-sm w-full px-8">

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="flex flex-col items-center text-center"
        >
          <div className="h-16 w-16 rounded-xl bg-[#c5a059] flex items-center justify-center text-[#0a2a3c] font-semibold text-2xl tracking-tight shadow-lg relative">
            C
            <div className="absolute -bottom-1.5 -right-1.5 h-6 w-6 rounded-full bg-[#061b26] border border-white/15 flex items-center justify-center">
              <ShieldCheck className="h-3.5 w-3.5 text-[#c5a059]" />
            </div>
          </div>

          <h1 className="text-[17.5px] font-medium tracking-[-0.01em] text-white mt-6 leading-tight">
            CEMS
          </h1>
          <p className="text-[13.5px] text-white/40 mt-1.5">
            Contract Expiry Monitoring System
          </p>
        </motion.div>

        <div className="mt-10 space-y-3">
          <div className="h-[2px] w-full bg-white/[0.08] rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-[#c5a059]"
              initial={{ width: 0 }}
              animate={{ width: `${((activeStep + 1) / steps.length) * 100}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>

          <div className="flex items-center justify-between text-[12.5px] text-white/35">
            <span className="truncate">{steps[activeStep]}</span>
            <span className="tabular text-white/25">
              {Math.round(((activeStep + 1) / steps.length) * 100)}%
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
