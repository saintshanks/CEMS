import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayoutDashboard, FileSpreadsheet, Calendar as CalendarIcon, 
  FileText, Clock, Files, Mail, Table2,
  Settings, Search, Bell, ChevronLeft, ChevronRight, BellRing, X, FolderOpen, Menu
} from 'lucide-react';

// Core imports
import { 
  Contract, Vendor, AuditTrailEntry, SystemLogEntry, EmailNotificationLog, EmailConfig 
} from './types';
import { 
  INITIAL_CONTRACTS, INITIAL_VENDORS, INITIAL_AUDIT_TRAIL, 
  INITIAL_SYSTEM_LOGS, INITIAL_EMAIL_LOGS 
} from './data/mockData';
import { calculateDaysRemaining, getTodayDateStr } from './utils/dateUtils';
import {
  ComputerNotificationPermission,
  evaluateAndDispatchComputerNotifications,
  getComputerNotificationPermission,
  registerNotificationServiceWorker,
  requestComputerNotificationPermission,
  sendTestComputerNotification,
  syncContractsToBackgroundWorker
} from './utils/notificationService';
import {
  NOTIFICATION_ONBOARDED_KEY,
  getAppNotificationPermission,
  markLaunchNotificationShown,
  shouldShowLaunchNotification,
  showLaunchNotification,
} from './utils/appNotifications';

// Component imports
import DashboardView from './components/DashboardView';
import ContractsView from './components/ContractsView';
import ContractDetailsView from './components/ContractDetailsView';
import ImportExcelView from './components/ImportExcelView';
import ExcelTemplateView from './components/ExcelTemplateView';
import ExpiryCenterView from './components/ExpiryCenterView';
import CalendarView from './components/CalendarView';
import ReportsView from './components/ReportsView';
import NotificationsView from './components/NotificationsView';
import SettingsView from './components/SettingsView';

// Desktop Shell Component Imports
import DesktopInstaller from './components/DesktopInstaller';
import DesktopSplash from './components/DesktopSplash';
import DesktopTitleBar from './components/DesktopTitleBar';
import DesktopFileExplorer from './components/DesktopFileExplorer';
import NotificationAccessPrompt from './components/NotificationAccessPrompt';

type PageID = 
  | 'Dashboard' 
  | 'Import'
  | 'Contracts' 
  | 'ExpiryCenter' 
  | 'Calendar' 
  | 'Notifications' 
  | 'Reports' 
  | 'ExcelTemplate'
  | 'Settings'
  | 'ContractDetails';

const CONTRACTS_STORAGE_KEY = 'cems_contracts_registry_v1';
const THRESHOLDS_STORAGE_KEY = 'cems_reminder_thresholds_v1';

const START_TABS: PageID[] = [
  'Dashboard',
  'Import',
  'Contracts',
  'ExpiryCenter',
  'Calendar',
  'Notifications',
  'Reports',
  'ExcelTemplate',
  'Settings',
];

function resolveInitialTab(): PageID {
  if (typeof window === 'undefined') return 'Dashboard';
  const requested = new URLSearchParams(window.location.search).get('page');
  if (requested && (START_TABS as string[]).includes(requested)) return requested as PageID;
  return 'Dashboard';
}

const IS_DESKTOP_RUNTIME = typeof window !== 'undefined' && Boolean(window.cems?.isDesktop);
const IS_NATIVE_MOBILE_RUNTIME =
  typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
const IS_INSTALLED_RUNTIME = IS_DESKTOP_RUNTIME || IS_NATIVE_MOBILE_RUNTIME;

export default function App() {
  // Global States (persisted in localStorage so imported contracts survive reloads & sync with SW)
  const [activeTab, setActiveTab] = useState<PageID>(resolveInitialTab);
  const [contracts, setContracts] = useState<Contract[]>(() => {
    try {
      const saved = localStorage.getItem(CONTRACTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_CONTRACTS;
  });
  const [vendors, setVendors] = useState<Vendor[]>(INITIAL_VENDORS);
  const [auditTrail, setAuditTrail] = useState<AuditTrailEntry[]>(INITIAL_AUDIT_TRAIL);
  const [systemLogs, setSystemLogs] = useState<SystemLogEntry[]>(INITIAL_SYSTEM_LOGS);
  const [emailLogs, setEmailLogs] = useState<EmailNotificationLog[]>(INITIAL_EMAIL_LOGS);

  const [activeThresholds, setActiveThresholds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(THRESHOLDS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [30, 15, 7, 3, 1];
  });

  // Computer / Background Notification States
  const [notificationPermission, setNotificationPermission] = useState<ComputerNotificationPermission>(() =>
    getComputerNotificationPermission()
  );
  const [swActive, setSwActive] = useState<boolean>(false);
  const [dismissedNotifPrompt, setDismissedNotifPrompt] = useState<boolean>(false);

  // Desktop Shell States
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    return IS_INSTALLED_RUNTIME || localStorage.getItem('cems_desktop_installed') === 'true';
  });
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    return !IS_INSTALLED_RUNTIME && localStorage.getItem('cems_desktop_installed') === 'true';
  });
  const [showNotificationPrompt, setShowNotificationPrompt] = useState<boolean>(() => {
    if (!IS_INSTALLED_RUNTIME && localStorage.getItem('cems_desktop_installed') !== 'true') return false;
    return localStorage.getItem(NOTIFICATION_ONBOARDED_KEY) !== 'true';
  });
  const [showFileExplorer, setShowFileExplorer] = useState<boolean>(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const [desktopToasts, setDesktopToasts] = useState<Array<{ id: string; title: string; message: string; type: 'info' | 'success' | 'warn' | 'error' }>>([]);

  const [emailConfig, setEmailConfig] = useState<EmailConfig>(() => {
    const cached = localStorage.getItem('cems_email_config');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {}
    }
    return {
      senderEmail: 'notifications@cems.example',
      recipientEmail: 'contracts@cems.example',
      smtpHost: 'mail.cems.example',
      smtpPort: '587',
      encryption: 'TLS',
      appName: 'CEMS',
      smtpPassword: ''
    };
  });

  useEffect(() => {
    localStorage.setItem('cems_email_config', JSON.stringify(emailConfig));
  }, [emailConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(CONTRACTS_STORAGE_KEY, JSON.stringify(contracts));
    } catch {}
  }, [contracts]);

  useEffect(() => {
    try {
      localStorage.setItem(THRESHOLDS_STORAGE_KEY, JSON.stringify(activeThresholds));
    } catch {}
  }, [activeThresholds]);

  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  
  // Sidebar options
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');

  // Native-Feeling Sliding Desktop Notification Toast Trigger
  const triggerDesktopToast = useCallback((title: string, message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDesktopToasts(prev => [...prev, { id, title, message, type }]);
    
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.35);
      osc.stop(audioCtx.currentTime + 0.4);
    } catch {}

    setTimeout(() => {
      setDesktopToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  }, []);

  // System Helpers
  const appendSystemLog = useCallback((level: 'info' | 'success' | 'warn' | 'error', module: string, message: string) => {
    const newLog: SystemLogEntry = {
      id: `L-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      level,
      module,
      message
    };
    setSystemLogs(prev => [newLog, ...prev]);

    triggerDesktopToast(module, message, level);
  }, [triggerDesktopToast]);

  const appendAuditTrail = useCallback((action: string, category: string, operator: string, targetId?: string, targetName?: string, prevValues?: string, newValues?: string) => {
    const newEntry: AuditTrailEntry = {
      id: `AT-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      action,
      category,
      operator,
      targetId,
      targetName,
      prevValues,
      newValues
    };
    setAuditTrail(prev => [newEntry, ...prev]);
  }, []);

  // Register Service Worker & sync contracts for offline/background computer alerts
  useEffect(() => {
    registerNotificationServiceWorker().then(({ registration }) => {
      setSwActive(!!registration);
    });
  }, []);

  useEffect(() => {
    const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
    syncContractsToBackgroundWorker(contracts, thresholdsWithExpiry, false);
  }, [contracts, activeThresholds]);

  // Automatic periodic check while app is open + initial check when granted
  const runComputerExpiryScan = useCallback(async (forceAll = false) => {
    const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
    const fired = await evaluateAndDispatchComputerNotifications(contracts, thresholdsWithExpiry, forceAll);
    if (fired.length > 0) {
      appendSystemLog(
        'warn',
        'Desktop Alerter',
        `Dispatched ${fired.length} computer expiry notification(s) (${fired[0].title}: ${fired[0].urgencyLabel}).`
      );
    } else if (forceAll) {
      triggerDesktopToast(
        'Expiry scan',
        'No contracts matched the current reminder thresholds.',
        'info'
      );
    }
  }, [contracts, activeThresholds, appendSystemLog, triggerDesktopToast]);

  useEffect(() => {
    if (!isInstalled || showSplash || notificationPermission !== 'granted') return;
    runComputerExpiryScan(false);
    const intervalId = window.setInterval(() => {
      runComputerExpiryScan(false);
    }, 60 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [isInstalled, showSplash, notificationPermission, runComputerExpiryScan]);

  const handleRequestComputerPermission = async () => {
    const result = await requestComputerNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      const { registration } = await registerNotificationServiceWorker();
      setSwActive(!!registration);
      const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
      await syncContractsToBackgroundWorker(contracts, thresholdsWithExpiry, false);
      await runComputerExpiryScan(true);
      appendSystemLog('success', 'Desktop Alerter', 'Computer notification permission granted. Background expiry monitor is active.');
    } else if (result === 'denied') {
      appendSystemLog('warn', 'Desktop Alerter', 'Computer notifications were blocked by browser permissions.');
    }
  };

  // SQLite Manual Snapshot Backup Handler
  const handleTriggerManualBackup = useCallback(() => {
    appendSystemLog('success', 'Database Sync', 'Manual database snapshot saved: backups/cems_manual_pre_import_' + new Date().toISOString().split('T')[0] + '.db');
    appendAuditTrail('Backup Created', 'System Configuration', 'Admin Operator', undefined, 'CEMS.db', undefined, 'Manual sqlite snapshot written successfully to AppData Local directory.');
  }, [appendSystemLog, appendAuditTrail]);

  // Setup Keyboard shortcuts for Desktop shell
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (((e.ctrlKey || e.metaKey) && e.key === 'k') || ((e.ctrlKey || e.metaKey) && e.key === 'f')) {
        e.preventDefault();
        setShowCommandPalette(prev => !prev);
      }

      if (e.ctrlKey && e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'd') {
          e.preventDefault();
          setActiveTab('Dashboard');
          triggerDesktopToast('Shortcut', 'Dashboard opened.', 'info');
        } else if (k === 'i') {
          e.preventDefault();
          setActiveTab('Import');
          triggerDesktopToast('Shortcut', 'Excel import opened.', 'info');
        } else if (k === 'c') {
          e.preventDefault();
          setActiveTab('Contracts');
          triggerDesktopToast('Shortcut', 'Contracts opened.', 'info');
        } else if (k === 's') {
          e.preventDefault();
          setActiveTab('Settings');
          triggerDesktopToast('Shortcut', 'Settings opened.', 'info');
        } else if (k === 'b') {
          e.preventDefault();
          handleTriggerManualBackup();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerDesktopToast, handleTriggerManualBackup]);

  // State handlers passed to views
  const handleTriggerSMTPTest = (
    recipient: string, 
    subject: string, 
    contractId: string, 
    contractTitle: string,
    sender?: string,
    status: 'Sent' | 'Failed' | 'Queued' = 'Sent',
    errorMessage?: string
  ) => {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0];
    
    const newLog: EmailNotificationLog = {
      id: `EM-${Date.now().toString().slice(-4)}`,
      date: dateStr,
      time: timeStr,
      sender: sender || emailConfig.senderEmail,
      recipient,
      subject,
      status,
      contractId,
      contractTitle,
      retryCount: 0,
      errorMessage
    };
    setEmailLogs(prev => [newLog, ...prev]);
    
    if (status === 'Sent') {
      appendSystemLog('success', 'SMTP Transporter', `SMTP outbox transmission completed to: ${recipient}`);
      appendAuditTrail('SMTP Dispatch Success', 'Notifications', 'Admin Operator', contractId, contractTitle, undefined, `Dispatched SMTP outbox signal to: ${recipient}`);
    } else {
      appendSystemLog('error', 'SMTP Transporter', `SMTP outbox transmission failed to: ${recipient}. Error: ${errorMessage}`);
      appendAuditTrail('SMTP Dispatch Failure', 'Notifications', 'Admin Operator', contractId, contractTitle, undefined, `Failed SMTP outbox signal to: ${recipient}. Error: ${errorMessage}`);
    }
  };

  const handleRetryEmail = (id: string, customStatus?: 'Sent' | 'Failed', customErrorMessage?: string) => {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0];

    setEmailLogs(prev => prev.map(log => {
      if (log.id === id) {
        const isSuccess = customStatus ? customStatus === 'Sent' : true;
        return {
          ...log,
          status: isSuccess ? 'Sent' : 'Failed',
          date: dateStr,
          time: timeStr,
          retryCount: log.retryCount + 1,
          errorMessage: isSuccess ? undefined : (customErrorMessage || log.errorMessage)
        };
      }
      return log;
    }));
    
    const isSuccess = customStatus ? customStatus === 'Sent' : true;
    if (isSuccess) {
      appendSystemLog('success', 'SMTP Transporter', `Manually retried outbox delivery for log ID ${id}. Delivery success.`);
      appendAuditTrail('Email Retry Triggered', 'Notifications', 'Admin Operator', undefined, undefined, undefined, `Manually retried outbox message ID ${id}. Result: Sent.`);
    } else {
      appendSystemLog('error', 'SMTP Transporter', `Manually retried outbox delivery for log ID ${id}. Delivery failed: ${customErrorMessage}`);
      appendAuditTrail('Email Retry Triggered', 'Notifications', 'Admin Operator', undefined, undefined, undefined, `Manually retried outbox message ID ${id}. Result: Failed - ${customErrorMessage}`);
    }
  };

  const handleRestoreMockData = () => {
    setContracts(INITIAL_CONTRACTS);
    setVendors(INITIAL_VENDORS);
    setAuditTrail(INITIAL_AUDIT_TRAIL);
    setSystemLogs(INITIAL_SYSTEM_LOGS);
    setEmailLogs(INITIAL_EMAIL_LOGS);
    setSelectedContractId(null);
    appendSystemLog('success', 'Database Sync', 'Reverted local caches back to original baseline datasets.');
    appendAuditTrail('Database Restore', 'System Configuration', 'Admin Operator', undefined, undefined, undefined, 'Restored initial sample contract monitoring records.');
  };

  const handleUpdateContract = (updatedContract: Contract) => {
    setContracts(prev => prev.map(c => c.id === updatedContract.id ? updatedContract : c));
    appendSystemLog('success', 'Ledger Editor', `Updated contract file metrics: ${updatedContract.title}`);
    appendAuditTrail('Contract Updated', 'Contracts', 'Admin Operator', updatedContract.id, updatedContract.title, undefined, `Metrics updated in central database registry.`);
  };

  const handleImportSuccess = async (importedContracts: Contract[], fileName: string) => {
    const mergedContracts = [...importedContracts, ...contracts];
    setContracts(mergedContracts);
    appendSystemLog('success', 'Importer Service', `Evaluated "${fileName}" and armed ${importedContracts.length} contract expiry monitors.`);
    appendAuditTrail('Spreadsheet Ingestion', 'Contracts', 'Admin Operator', undefined, fileName, undefined, `Ingested ${importedContracts.length} contracts with 30/15/7/3/1-day reminder schedules.`);

    // Queue reminder emails for newly imported contracts expiring within 30 days
    const today = getTodayDateStr();
    const urgentImports = importedContracts.filter(c => calculateDaysRemaining(c.endDate, today) <= 30);
    if (urgentImports.length > 0) {
      const nowTime = new Date().toTimeString().split(' ')[0];
      const queuedEmails: EmailNotificationLog[] = urgentImports.map((c, idx) => {
        const dLeft = calculateDaysRemaining(c.endDate, today);
        return {
          id: `EM-IMP-${Date.now().toString().slice(-4)}-${idx + 1}`,
          date: today,
          time: nowTime,
          sender: emailConfig.senderEmail,
          recipient: c.managerEmail || emailConfig.recipientEmail,
          subject: dLeft < 0
            ? `EXPIRED ALERT: ${c.referenceNumber} (${c.title}) expired ${Math.abs(dLeft)}d ago`
            : `EXPIRY REMINDER (${dLeft}d remaining): ${c.referenceNumber} - ${c.title}`,
          status: 'Queued',
          contractId: c.id,
          contractTitle: c.title,
          retryCount: 0
        };
      });
      setEmailLogs(prev => [...queuedEmails, ...prev]);
    }

    // Sync to Service Worker & immediately dispatch OS computer alerts if permitted
    const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
    await syncContractsToBackgroundWorker(mergedContracts, thresholdsWithExpiry, false);
    if (getComputerNotificationPermission() === 'granted') {
      await evaluateAndDispatchComputerNotifications(importedContracts, thresholdsWithExpiry, true);
    }
  };

  const handleAddContract = async (c: Contract) => {
    const nextContracts = [c, ...contracts];
    setContracts(nextContracts);
    appendSystemLog('success', 'Registry', `Added new contract record: ${c.title}`);
    appendAuditTrail('Contract Created', 'Contracts', 'Admin Operator', c.id, c.title, undefined, `Created manual contract entry in central registry.`);
    const thresholdsWithExpiry = Array.from(new Set([...activeThresholds, 0]));
    await syncContractsToBackgroundWorker(nextContracts, thresholdsWithExpiry, false);
    if (getComputerNotificationPermission() === 'granted') {
      await evaluateAndDispatchComputerNotifications([c], thresholdsWithExpiry, true);
    }
  };

  const handleUpdateContractStatus = (id: string, status: Contract['status']) => {
    setContracts(prev => prev.map(c => c.id === id ? { ...c, status } : c));
    const title = contracts.find(c => c.id === id)?.title || 'Unknown';
    appendSystemLog('info', 'Registry', `Updated contract status to [${status}]: ${title}`);
    appendAuditTrail('Status Manual Change', 'Contracts', 'Admin Operator', id, title, undefined, `Status shifted manually to: ${status}`);
  };

  const handleDeleteContract = (id: string) => {
    const title = contracts.find(c => c.id === id)?.title || 'Unknown';
    setContracts(prev => prev.filter(c => c.id !== id));
    appendSystemLog('warn', 'Registry', `Removed contract registry file: ${title}`);
    appendAuditTrail('Contract Deleted', 'Contracts', 'Admin Operator', id, title, undefined, `Manually removed record from ledger archives.`);
  };

  const handleNavigate = (page: string, targetContractId?: string) => {
    setActiveTab(page as PageID);
    setIsMobileNavOpen(false);
    if (targetContractId) {
      setSelectedContractId(targetContractId);
    }
  };

  const commandPaletteResults = useMemo(() => {
    if (!commandQuery) return [];
    const q = commandQuery.toLowerCase();
    const results: { type: 'contract' | 'page'; title: string; subtitle: string; action: () => void }[] = [];

    const pages: { name: PageID; title: string }[] = [
      { name: 'Dashboard', title: 'Executive Dashboard & KPI Panel' },
      { name: 'Import', title: 'Excel Expiry Evaluator & Import Console' },
      { name: 'ExcelTemplate', title: 'Excel Format Guide & Downloadable Sample' },
      { name: 'Contracts', title: 'Contract Registry Database' },
      { name: 'ExpiryCenter', title: 'Urgency Expiry Center Monitor' },
      { name: 'Calendar', title: 'Master Expiry Calendar' },
      { name: 'Notifications', title: 'Email & Computer Reminder Center' },
      { name: 'Reports', title: 'Analytical Expiry Reports' },
      { name: 'Settings', title: 'System & Computer Notification Settings' }
    ];

    pages.forEach(p => {
      if (p.title.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)) {
        results.push({
          type: 'page',
          title: p.name,
          subtitle: p.title,
          action: () => {
            setActiveTab(p.name);
            setShowCommandPalette(false);
          }
        });
      }
    });

    contracts.forEach(c => {
      if (c.title.toLowerCase().includes(q) || c.referenceNumber.toLowerCase().includes(q) || c.vendorName.toLowerCase().includes(q)) {
        results.push({
          type: 'contract',
          title: c.title,
          subtitle: `${c.referenceNumber} | Partner: ${c.vendorName}`,
          action: () => {
            handleNavigate('ContractDetails', c.id);
            setShowCommandPalette(false);
          }
        });
      }
    });

    return results;
  }, [commandQuery, contracts]);

  const expiringBadgeCount = contracts.filter(c => {
    const days = calculateDaysRemaining(c.endDate);
    return (c.status === 'Expiring' || c.status === 'Active') && days <= 30;
  }).length;

  // First thing after the workspace loads: a native summary notification.
  // It is only sent after the user has explicitly enabled notifications.
  useEffect(() => {
    if (!isInstalled || showSplash || showNotificationPrompt) return;
    if (!shouldShowLaunchNotification()) return;

    const timer = window.setTimeout(async () => {
      const permission = await getAppNotificationPermission();
      if (permission !== 'granted') return;
      markLaunchNotificationShown();
      await showLaunchNotification(contracts.length, expiringBadgeCount);
    }, 1600);

    return () => window.clearTimeout(timer);
  }, [isInstalled, showSplash, showNotificationPrompt, contracts.length, expiringBadgeCount]);

  if (!isInstalled) {
    return (
      <DesktopInstaller 
        onInstallComplete={(installPath, shortcuts) => {
          localStorage.setItem('cems_desktop_installed', 'true');
          localStorage.setItem('cems_install_path', installPath);
          localStorage.setItem('cems_shortcuts', JSON.stringify(shortcuts));
          setIsInstalled(true);
          setShowSplash(true);
          appendSystemLog('success', 'Installation', `CEMS installed to ${installPath}`);
        }}
      />
    );
  }

  if (showSplash) {
    return (
      <DesktopSplash onSplashComplete={() => setShowSplash(false)} />
    );
  }

  const navItems: Array<{ id: PageID; label: string; icon: typeof LayoutDashboard; matches?: PageID[] }> = [
    { id: 'Dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'Import', label: 'Excel Import', icon: FileSpreadsheet },
    { id: 'Contracts', label: 'Contracts', icon: Files, matches: ['ContractDetails'] },
    { id: 'ExpiryCenter', label: 'Expiry Center', icon: Clock },
    { id: 'Calendar', label: 'Calendar', icon: CalendarIcon },
    { id: 'Notifications', label: 'Reminders', icon: Mail },
    { id: 'Reports', label: 'Reports', icon: FileText },
    { id: 'ExcelTemplate', label: 'Excel Template', icon: Table2 },
    { id: 'Settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div id="desktop-shell" className="flex flex-col h-[100dvh] bg-[#061b26] overflow-hidden select-none">
      
      {/* 1. NATIVE WINDOW SHELL TITLE BAR */}
      {!IS_NATIVE_MOBILE_RUNTIME && (
        <DesktopTitleBar 
          appName={emailConfig.appName}
          onExitConfirm={() => {
            if (IS_DESKTOP_RUNTIME) {
              window.cems?.quit();
              return;
            }
            localStorage.removeItem('cems_desktop_installed');
            setIsInstalled(false);
            setShowSplash(true);
          }}
          onTriggerBackup={handleTriggerManualBackup}
        />
      )}

      {/* 2. CORE APPS CONTAINER */}
      <div id="application-shell" className="flex-1 flex min-h-0 bg-[#fbfaf6] text-[#0a2a3c] font-sans antialiased overflow-hidden select-none relative">
      
      {/* Mobile sidebar backdrop */}
      {isMobileNavOpen && (
        <div
          className="absolute inset-0 z-30 bg-[#061b26]/55 backdrop-blur-[1px] xl:hidden"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="sidebar"
        className={`absolute inset-y-0 left-0 z-40 bg-[#0a2a3c] text-white flex flex-col justify-between transition-[transform,width] duration-200 ease-out shrink-0 select-none xl:static xl:translate-x-0 ${
          isSidebarCollapsed ? 'w-[68px]' : 'w-[268px]'
        } ${isMobileNavOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}
      >
        <div className="flex flex-col min-h-0">
          <div className="h-[68px] px-4 border-b border-white/[0.07] flex items-center gap-3 shrink-0">
            <div className="h-9 w-9 rounded-md bg-[#c5a059] flex items-center justify-center text-[#0a2a3c] font-semibold text-[13.5px] tracking-tight shrink-0">
              C
            </div>
            {!isSidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-[15.5px] font-semibold tracking-[-0.01em] text-white leading-none">CEMS</div>
                <div className="text-[13px] text-white/45 mt-1.5 leading-none truncate">Contract Lifecycle</div>
              </div>
            )}
          </div>

          <nav className="p-2.5 space-y-1 overflow-y-auto">
            {navItems.map(item => {
              const isActive = activeTab === item.id || (item.matches?.includes(activeTab) ?? false);
              const Icon = item.icon;
              const badge = item.id === 'ExpiryCenter' ? expiringBadgeCount : 0;

              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  title={isSidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3 h-11 px-3 rounded-md text-[15px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white/[0.08] text-white shadow-[inset_2px_0_0_0_#c5a059]'
                      : 'text-white/55 hover:text-white hover:bg-white/[0.04]'
                  } ${isSidebarCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon className={`h-[17px] w-[17px] shrink-0 ${isActive ? 'text-[#c5a059]' : 'text-white/40'}`} />
                  {!isSidebarCollapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
                  {!isSidebarCollapsed && badge > 0 && (
                    <span className="tabular text-[13px] font-medium text-[#c5a059] leading-none">{badge}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden p-2.5 border-t border-white/[0.07] xl:block">
          <button
            onClick={() => setIsSidebarCollapsed(prev => !prev)}
            className="w-full h-10 rounded-md text-white/40 hover:text-white hover:bg-white/[0.05] flex items-center justify-center transition-colors cursor-pointer"
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      {/* 2. MAIN APPLICATION CONTENT AREA */}
      <div className="flex-1 flex flex-col overflow-hidden">
        
        {/* Top bar */}
        <header id="topbar" className="h-[68px] bg-white border-b border-[#e3dfd4] shrink-0 px-3 sm:px-5 flex justify-between items-center gap-3 select-none z-10">

          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              onClick={() => {
                setIsSidebarCollapsed(false);
                setIsMobileNavOpen(true);
              }}
              title="Open navigation"
              aria-label="Open navigation"
              className="xl:hidden h-10 w-10 shrink-0 flex items-center justify-center rounded-md text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              onClick={() => setShowCommandPalette(true)}
              aria-label="Search contracts and pages"
              className="flex items-center gap-2.5 justify-center sm:justify-start px-0 sm:px-3.5 h-10 bg-[#f7f5ef] border border-[#e8e5dc] rounded-md text-[14.5px] text-[#8a887d] w-10 sm:w-72 xl:w-80 hover:bg-[#f2f0e9] hover:border-[#ddd8cb] transition-colors text-left cursor-pointer shrink-0"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden sm:block flex-1 truncate">Search contracts and pages</span>
              <kbd className="hidden xl:block text-[12px] bg-white px-1.5 py-0.5 border border-[#e3dfd4] rounded font-medium text-[#8a887d]">Ctrl K</kbd>
            </button>
          </div>

          <div className="flex items-center gap-1.5">

            {notificationPermission !== 'granted' && (
              <button
                onClick={handleRequestComputerPermission}
                className="hidden md:flex items-center gap-1.5 h-10 px-3 mr-1 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-900 rounded-md text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <BellRing className="h-4 w-4 text-amber-600" />
                Enable alerts
              </button>
            )}

            <button
              onClick={() => setShowFileExplorer(true)}
              title="AppData files"
              className="h-10 w-10 flex items-center justify-center rounded-md text-[#8a887d] hover:text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
            >
              <FolderOpen className="h-[18px] w-[18px]" />
            </button>

            <button
              onClick={() => handleNavigate('Notifications')}
              title="Reminders"
              className="relative h-10 w-10 flex items-center justify-center rounded-md text-[#8a887d] hover:text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
            >
              <Bell className="h-[18px] w-[18px]" />
              {expiringBadgeCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 bg-[#c5a059] text-[#0a2a3c] text-[11.5px] font-semibold rounded-full flex items-center justify-center leading-none">
                  {expiringBadgeCount}
                </span>
              )}
            </button>

            <div className="h-6 w-px bg-[#e3dfd4] mx-1.5" />

            <div className="flex items-center gap-2.5 pl-0.5">
              <div className="h-9 w-9 rounded-full bg-[#0a2a3c] text-white flex items-center justify-center font-medium text-[13.5px] tracking-wide">
                AD
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-[14px] font-medium text-[#0a2a3c]">Admin Operator</div>
                <div className="text-[13px] text-[#8a887d] mt-0.5">Administrator</div>
              </div>
            </div>

          </div>

        </header>

        {/* Desktop notification permission prompt */}
        {notificationPermission === 'default' && !dismissedNotifPrompt && (
          <div className="bg-[#0a2a3c] text-white px-4 sm:px-5 py-3 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[14px] shrink-0">
            <div className="flex items-center gap-2.5">
              <BellRing className="h-3.5 w-3.5 text-[#c5a059] shrink-0" />
              <p className="leading-snug text-white/75">
                <span className="font-medium text-white">Turn on desktop alerts</span>
                <span className="text-white/50"> — get notified about expiring contracts even when this window is closed.</span>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleRequestComputerPermission}
                className="px-3 py-1.5 bg-[#c5a059] hover:bg-[#b3904d] text-[#0a2a3c] font-medium rounded-md text-[14px] transition-colors cursor-pointer whitespace-nowrap"
              >
                Enable alerts
              </button>
              <button
                onClick={() => setDismissedNotifPrompt(true)}
                className="p-1 hover:bg-white/10 rounded text-white/50 hover:text-white transition-colors cursor-pointer"
                title="Dismiss"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable primary router container viewport */}
        <main id="main-scroller" className="flex-1 p-4 sm:p-6 xl:p-8 overflow-y-auto bg-[#fbfaf6]">
          <AnimatePresence mode="wait">
            <motion.div 
              key={activeTab}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              {(() => {
                switch(activeTab) {
                  case 'Dashboard':
                    return (
                      <DashboardView 
                        contracts={contracts} 
                        vendors={vendors} 
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'Import':
                    return (
                      <ImportExcelView 
                        onImportCompleted={handleImportSuccess}
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'ExcelTemplate':
                    return (
                      <ExcelTemplateView 
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'Contracts':
                    return (
                      <ContractsView 
                        contracts={contracts} 
                        onAddContract={handleAddContract}
                        onUpdateContractStatus={handleUpdateContractStatus}
                        onDeleteContract={handleDeleteContract}
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'ContractDetails':
                    return (
                      <ContractDetailsView 
                        contractId={selectedContractId || contracts[0]?.id || 'C-2026-091'}
                        contracts={contracts}
                        onUpdateContract={handleUpdateContract}
                        onBack={() => handleNavigate('Contracts')}
                      />
                    );
                  case 'ExpiryCenter':
                    return (
                      <ExpiryCenterView 
                        contracts={contracts}
                        onNavigate={handleNavigate}
                        onTriggerEmail={handleTriggerSMTPTest}
                      />
                    );
                  case 'Calendar':
                    return (
                      <CalendarView 
                        contracts={contracts} 
                        onNavigate={handleNavigate}
                      />
                    );
                  case 'Notifications':
                    return (
                      <NotificationsView 
                        emailLogs={emailLogs} 
                        emailConfig={emailConfig}
                        setEmailConfig={setEmailConfig}
                        onTriggerSMTPTest={handleTriggerSMTPTest}
                        onRetryEmail={handleRetryEmail}
                        notificationPermission={notificationPermission}
                        swActive={swActive}
                        onRequestComputerPermission={handleRequestComputerPermission}
                        onTestComputerNotification={sendTestComputerNotification}
                        onScanExpiriesNow={() => runComputerExpiryScan(true)}
                      />
                    );
                  case 'Reports':
                    return <ReportsView contracts={contracts} />;
                  case 'Settings':
                    return (
                      <SettingsView 
                        onRestoreMockData={handleRestoreMockData} 
                        emailConfig={emailConfig}
                        setEmailConfig={setEmailConfig}
                        activeThresholds={activeThresholds}
                        setActiveThresholds={setActiveThresholds}
                        notificationPermission={notificationPermission}
                        swActive={swActive}
                        onRequestComputerPermission={handleRequestComputerPermission}
                        onTestComputerNotification={sendTestComputerNotification}
                      />
                    );
                  default:
                    return (
                      <div className="flex flex-col items-center justify-center h-full text-center py-20 text-xs">
                        <p className="text-[14.5px] text-[#8a887d]">This page could not be loaded.</p>
                      </div>
                    );
                }
              })()}
            </motion.div>
          </AnimatePresence>
        </main>

      </div>

      {/* Command palette */}
      <AnimatePresence>
        {showCommandPalette && (
          <div
            className="fixed inset-0 bg-[#061b26]/40 backdrop-blur-[2px] flex items-start justify-center z-50 p-4 pt-[12vh] select-none"
            onClick={() => setShowCommandPalette(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.99 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white max-w-lg w-full rounded-lg border border-[#e3dfd4] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="h-12 px-4 border-b border-[#f0ede4] flex items-center gap-3">
                <Search className="h-4 w-4 text-[#8a887d] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search contracts, vendors, or pages"
                  value={commandQuery}
                  onChange={(e) => setCommandQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowCommandPalette(false);
                  }}
                  className="w-full bg-transparent text-[15.5px] border-0 outline-hidden focus:ring-0 text-[#0a2a3c] placeholder:text-[#a9a69b]"
                />
                <kbd className="text-[12px] text-[#8a887d] border border-[#e3dfd4] rounded px-1.5 py-0.5">Esc</kbd>
              </div>

              <div className="max-h-[340px] overflow-y-auto p-1.5">
                {commandPaletteResults.length > 0 ? (
                  commandPaletteResults.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={item.action}
                      className="w-full text-left px-3 py-2.5 rounded-md hover:bg-[#f7f5ef] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-[#0a2a3c] truncate leading-tight">{item.title}</p>
                        <p className="text-[13.5px] text-[#8a887d] truncate mt-0.5">{item.subtitle}</p>
                      </div>
                      <span className="text-[12.5px] text-[#a9a69b] shrink-0 capitalize">{item.type}</span>
                    </button>
                  ))
                ) : commandQuery ? (
                  <div className="py-10 text-center text-[14px] text-[#8a887d]">
                    No results for &ldquo;{commandQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="p-2">
                    <p className="px-2 py-1.5 text-[12.5px] font-medium text-[#a9a69b]">Jump to</p>
                    <div className="grid grid-cols-2 gap-1">
                      <button onClick={() => { setActiveTab('Dashboard'); setShowCommandPalette(false); }} className="px-2.5 py-2 text-left text-[14.5px] text-[#0a2a3c] rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer">Dashboard</button>
                      <button onClick={() => { setActiveTab('Import'); setShowCommandPalette(false); }} className="px-2.5 py-2 text-left text-[14.5px] text-[#0a2a3c] rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer">Excel Import</button>
                      <button onClick={() => { setActiveTab('ExpiryCenter'); setShowCommandPalette(false); }} className="px-2.5 py-2 text-left text-[14.5px] text-[#0a2a3c] rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer">Expiry Center</button>
                      <button onClick={() => { setActiveTab('ExcelTemplate'); setShowCommandPalette(false); }} className="px-2.5 py-2 text-left text-[14.5px] text-[#0a2a3c] rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer">Excel Template</button>
                    </div>
                  </div>
                )}
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast notifications */}
      <div className="fixed bottom-6 right-6 space-y-2 z-50 pointer-events-none max-w-sm w-full font-sans">
        <AnimatePresence>
          {desktopToasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pointer-events-auto bg-white border border-[#e3dfd4] p-3 pr-2.5 rounded-lg shadow-lg flex gap-2.5 items-start relative cursor-pointer"
              onClick={() => {
                setDesktopToasts(prev => prev.filter(t => t.id !== toast.id));
              }}
            >
              <span className={`shrink-0 mt-1.5 h-1.5 w-1.5 rounded-full block ${
                toast.type === 'success' ? 'bg-emerald-500'
                  : toast.type === 'warn' ? 'bg-amber-500'
                  : toast.type === 'error' ? 'bg-rose-500'
                  : 'bg-slate-400'
              }`} />
              <div className="min-w-0 text-left">
                <h4 className="font-medium text-[14px] leading-tight text-[#0a2a3c]">{toast.title}</h4>
                <p className="text-[13.5px] text-[#8a887d] leading-relaxed mt-0.5">{toast.message}</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDesktopToasts(prev => prev.filter(t => t.id !== toast.id));
                }}
                className="text-[#c2bfb3] hover:text-[#8a887d] ml-auto text-[13.5px] leading-none shrink-0"
                aria-label="Dismiss"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* AppData explorer modal */}
      <AnimatePresence>
        {showFileExplorer && (
          <div className="fixed inset-0 bg-[#061b26]/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4 select-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="bg-white rounded-lg border border-[#e3dfd4] shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col"
            >
              <div className="bg-[#0a2a3c] text-white px-4 py-2.5 flex justify-between items-center">
                <div className="flex items-center gap-2.5">
                  <div className="h-5 w-5 bg-[#c5a059] text-[#0a2a3c] flex items-center justify-center rounded-[3px] font-semibold text-[11px]">
                    C
                  </div>
                  <h3 className="font-medium text-[15px]">AppData files</h3>
                </div>
                <button
                  onClick={() => setShowFileExplorer(false)}
                  className="h-9 w-9 flex items-center justify-center hover:bg-white/10 rounded-md text-white/60 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4 bg-[#fbfaf6]">
                <DesktopFileExplorer emailConfig={emailConfig} contractsCount={contracts.length} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showNotificationPrompt && (
        <NotificationAccessPrompt
          contractCount={contracts.length}
          expiringCount={expiringBadgeCount}
          onDone={() => {
            setShowNotificationPrompt(false);
            setNotificationPermission(getComputerNotificationPermission());
          }}
        />
      )}

    </div>
    </div>
  );
}
