import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle, Clock, ShieldAlert, CheckCircle,
  ChevronDown, Calendar, Search,
  SlidersHorizontal, Copy, Check, Eye
} from 'lucide-react';
import { Contract } from '../types';
import { calculateDaysRemaining } from '../utils/dateUtils';

interface ExpiryCenterViewProps {
  contracts: Contract[];
  onNavigate: (page: string, selectedContractId?: string) => void;
  onPrepareReminder: (contract: Contract) => Promise<boolean>;
}

export default function ExpiryCenterView({ contracts, onNavigate, onPrepareReminder }: ExpiryCenterViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [preparingId, setPreparingId] = useState<string | null>(null);
  const [reminderFeedback, setReminderFeedback] = useState<{ id: string; ok: boolean } | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<{ [key: string]: boolean }>({
    expired: true,
    expiresToday: true,
    within1Day: true,
    within3Days: true,
    within7Days: true,
    within15Days: false,
    within30Days: false,
    beyond30Days: false,
  });

  // Get list of unique departments
  const departments = useMemo(() => {
    const depts = new Set(contracts.map(c => c.department));
    return Array.from(depts);
  }, [contracts]);

  // Grouped and filtered contracts
  const groupedContracts = useMemo(() => {
    const groups = {
      expired: [] as (Contract & { daysRemaining: number })[],
      expiresToday: [] as (Contract & { daysRemaining: number })[],
      within1Day: [] as (Contract & { daysRemaining: number })[],
      within3Days: [] as (Contract & { daysRemaining: number })[],
      within7Days: [] as (Contract & { daysRemaining: number })[],
      within15Days: [] as (Contract & { daysRemaining: number })[],
      within30Days: [] as (Contract & { daysRemaining: number })[],
      beyond30Days: [] as (Contract & { daysRemaining: number })[],
    };

    contracts.forEach(contract => {
      // Apply filters
      const matchesSearch =
        contract.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        contract.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        contract.vendorName.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDept = departmentFilter === 'all' || contract.department === departmentFilter;

      if (matchesSearch && matchesDept) {
        const daysRemaining = calculateDaysRemaining(contract.endDate);
        const enriched = { ...contract, daysRemaining };

        if (daysRemaining < 0) {
          groups.expired.push(enriched);
        } else if (daysRemaining === 0) {
          groups.expiresToday.push(enriched);
        } else if (daysRemaining === 1) {
          groups.within1Day.push(enriched);
        } else if (daysRemaining > 1 && daysRemaining <= 3) {
          groups.within3Days.push(enriched);
        } else if (daysRemaining > 3 && daysRemaining <= 7) {
          groups.within7Days.push(enriched);
        } else if (daysRemaining > 7 && daysRemaining <= 15) {
          groups.within15Days.push(enriched);
        } else if (daysRemaining > 15 && daysRemaining <= 30) {
          groups.within30Days.push(enriched);
        } else {
          groups.beyond30Days.push(enriched);
        }
      }
    });

    return groups;
  }, [contracts, searchTerm, departmentFilter]);

  const toggleGroup = (group: string) => {
    setExpandedGroups(prev => ({ ...prev, [group]: !prev[group] }));
  };

  const groupMeta = [
    {
      id: 'expired',
      title: 'Expired',
      accentClass: 'text-rose-600',
      icon: <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />,
      items: groupedContracts.expired
    },
    {
      id: 'expiresToday',
      title: 'Expires today',
      accentClass: 'text-rose-500',
      icon: <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />,
      items: groupedContracts.expiresToday
    },
    {
      id: 'within1Day',
      title: 'Within 1 day',
      accentClass: 'text-orange-600',
      icon: <Clock className="h-3.5 w-3.5 text-orange-500" />,
      items: groupedContracts.within1Day
    },
    {
      id: 'within3Days',
      title: 'Within 3 days',
      accentClass: 'text-amber-600',
      icon: <Clock className="h-3.5 w-3.5 text-amber-600" />,
      items: groupedContracts.within3Days
    },
    {
      id: 'within7Days',
      title: 'Within 7 days',
      accentClass: 'text-[#a8863f]',
      icon: <Clock className="h-3.5 w-3.5 text-[#c5a059]" />,
      items: groupedContracts.within7Days
    },
    {
      id: 'within15Days',
      title: 'Within 15 days',
      accentClass: 'text-[#0a2a3c]',
      icon: <Calendar className="h-3.5 w-3.5 text-[#8a887d]" />,
      items: groupedContracts.within15Days
    },
    {
      id: 'within30Days',
      title: 'Within 30 days',
      accentClass: 'text-[#0a2a3c]',
      icon: <Calendar className="h-3.5 w-3.5 text-[#8a887d]" />,
      items: groupedContracts.within30Days
    },
    {
      id: 'beyond30Days',
      title: 'Beyond 30 days',
      accentClass: 'text-emerald-600',
      icon: <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />,
      items: groupedContracts.beyond30Days
    }
  ];

  // Copies a plain-text draft to the clipboard. CEMS does not send email.
  const handleCopyReminder = async (contract: Contract) => {
    if (preparingId) return;
    setPreparingId(contract.id);
    setReminderFeedback(null);
    try {
      const ok = await onPrepareReminder(contract);
      setReminderFeedback({ id: contract.id, ok });
    } catch {
      setReminderFeedback({ id: contract.id, ok: false });
    } finally {
      setPreparingId(null);
    }
  };

  return (
    <div id="expiry-center-view" className="space-y-5 text-[#0a2a3c]">

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight">Expiry center</h1>
          <p className="mt-1.5 text-[15px] text-[#8a887d]">Contracts grouped by time remaining. Copy a plain-text reminder draft for items due within 30 days.</p>
        </div>
        <p className="text-[14px] text-[#8a887d] tabular-nums">
          {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white p-3 rounded-lg border border-[#e3dfd4] flex flex-col sm:flex-row gap-2.5 items-center justify-between">
        <div className="relative w-full sm:flex-1">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#8a887d]" />
          <input
            type="text"
            placeholder="Filter by title, reference, or partner…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-10 pl-8 pr-3 bg-[#f2f0e9] border border-[#e3dfd4] rounded-md text-[14.5px] w-full focus:outline-hidden focus:ring-1 focus:ring-[#c5a059] focus:bg-white text-[#0a2a3c] transition-colors"
          />
        </div>

        <div className="relative w-full sm:w-56">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-10 pl-3 pr-8 bg-[#f2f0e9] border border-[#e3dfd4] rounded-md text-[14.5px] w-full focus:outline-hidden appearance-none text-[#0a2a3c] cursor-pointer"
          >
            <option value="all">All departments</option>
            {departments.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
          <SlidersHorizontal className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-[#8a887d] pointer-events-none" />
        </div>
      </div>

      {/* Expiry groups */}
      <div className="space-y-2.5">
        {groupMeta.map((group) => {
          const isExpanded = !!expandedGroups[group.id];
          const hasItems = group.items.length > 0;

          return (
            <div
              key={group.id}
              className="rounded-lg border border-[#e3dfd4] bg-white overflow-hidden"
            >
              {/* Group header */}
              <button
                onClick={() => toggleGroup(group.id)}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 transition-colors text-left hover:bg-[#f7f5ef]/70 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {group.icon}
                  <h3 className="text-[15px] font-medium text-[#0a2a3c]">{group.title}</h3>
                  <span className={`text-[14px] tabular-nums ${hasItems ? group.accentClass : 'text-[#c5c2b6]'}`}>
                    {group.items.length}
                  </span>
                </div>

                <ChevronDown className={`h-4 w-4 text-[#8a887d] transition-transform ${isExpanded ? '' : '-rotate-90'}`} />
              </button>

              {/* Group content */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="border-t border-[#e3dfd4]"
                  >
                    {hasItems ? (
                      <div className="divide-y divide-[#e3dfd4]/70">
                        {group.items.map((contract) => (
                          <div
                            key={contract.id}
                            className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#f7f5ef]/50 transition-colors"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                <span className="font-mono text-[13px] text-[#8a887d]">{contract.referenceNumber}</span>
                                <span className="text-[13.5px] text-[#8a887d]">{contract.department}</span>
                                <span className="text-[13.5px] text-[#8a887d]">{contract.vendorName}</span>
                              </div>

                              <h4 className="text-[15px] font-medium text-[#0a2a3c] truncate">{contract.title}</h4>
                              <p className="text-[13.5px] text-[#8a887d] line-clamp-1">{contract.description}</p>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13.5px] text-[#8a887d]">
                                <span>Start <span className="tabular-nums text-[#0a2a3c]/70">{contract.startDate}</span></span>
                                <span>Expiry <span className="tabular-nums text-[#0a2a3c]/70">{contract.endDate}</span></span>
                                {contract.managerEmail && (
                                  <span className="truncate">Reminder contact <span className="font-mono text-[#0a2a3c]/70">{contract.managerEmail}</span></span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-2 shrink-0">
                              <span className={`text-[14.5px] font-medium tabular-nums ${
                                contract.daysRemaining < 0 ? 'text-rose-600' :
                                contract.daysRemaining === 0 ? 'text-rose-600' :
                                contract.daysRemaining <= 7 ? 'text-orange-600' :
                                contract.daysRemaining <= 15 ? 'text-amber-600' :
                                contract.daysRemaining <= 30 ? 'text-[#0a2a3c]' : 'text-[#8a887d]'
                              }`}>
                                {contract.daysRemaining < 0
                                  ? `${Math.abs(contract.daysRemaining)} days overdue`
                                  : contract.daysRemaining === 0
                                    ? 'Expires today'
                                    : `${contract.daysRemaining} days left`}
                              </span>

                              <div className="flex flex-col items-end gap-1">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => onNavigate('ContractDetails', contract.id)}
                                    className="h-9 px-2.5 bg-white border border-[#e3dfd4] text-[#0a2a3c] text-[14px] font-medium rounded-md hover:bg-[#f2f0e9] transition-colors flex items-center gap-1 cursor-pointer"
                                  >
                                    <Eye className="h-3 w-3 text-[#8a887d]" /> Open
                                  </button>

                                  {contract.daysRemaining <= 30 && (
                                    <button
                                      type="button"
                                      onClick={() => void handleCopyReminder(contract)}
                                      disabled={preparingId === contract.id}
                                      title="Copy a plain-text reminder draft to the clipboard. CEMS does not send email."
                                      className="h-9 px-2.5 bg-[#0a2a3c] text-white text-[14px] font-medium rounded-md hover:bg-[#061b26] transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                    >
                                      <Copy className="h-3 w-3 text-[#c5a059]" />
                                      {preparingId === contract.id ? 'Copying…' : 'Copy reminder'}
                                    </button>
                                  )}
                                </div>
                                {reminderFeedback?.id === contract.id && (
                                  <span className={`inline-flex items-center gap-1 text-[12.5px] ${reminderFeedback.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                                    {reminderFeedback.ok ? (
                                      <>
                                        <Check className="h-3 w-3" /> Draft copied — paste into your email client
                                      </>
                                    ) : (
                                      'Could not copy — open Reminders to copy manually'
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="px-4 py-6 text-center text-[14px] text-[#8a887d]">
                        No contracts in this window.
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
