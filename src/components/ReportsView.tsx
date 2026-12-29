import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FileText, Printer, X } from 'lucide-react';
import { Contract } from '../types';
import { calculateDaysRemaining, getTodayDateStr } from '../utils/dateUtils';

interface ReportsViewProps {
  contracts: Contract[];
}

interface ReportTemplate {
  id: string;
  title: string;
  description: string;
  category: 'expiry' | 'risk' | 'operations';
  frequency: string;
  author: string;
}

const categoryMeta: Record<ReportTemplate['category'], { label: string; dot: string }> = {
  expiry: { label: 'Expiry', dot: 'bg-amber-500' },
  risk: { label: 'Risk', dot: 'bg-rose-500' },
  operations: { label: 'Operations', dot: 'bg-[#0a2a3c]' },
};

const statusDot: Record<string, string> = {
  Active: 'bg-emerald-500',
  Expiring: 'bg-amber-500',
  Expired: 'bg-rose-500',
};

const filters = [
  { key: 'all', label: 'All' },
  { key: 'expiry', label: 'Expiry' },
  { key: 'risk', label: 'Risk' },
  { key: 'operations', label: 'Operations' },
] as const;

export default function ReportsView({ contracts }: ReportsViewProps) {
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'expiry' | 'risk' | 'operations'>('all');

  const templates: ReportTemplate[] = [
    {
      id: 'REP-001',
      title: 'Monthly renewal pipeline',
      description: 'Contracts expiring within the next 90 days (including today), sorted by nearest expiry date.',
      category: 'operations',
      frequency: 'Monthly',
      author: 'Procurement',
    },
    {
      id: 'REP-002',
      title: 'Risk profile and exposure',
      description: 'Contracts with risk level High, sorted by nearest expiry date.',
      category: 'risk',
      frequency: 'Weekly',
      author: 'Risk and audit',
    },
    {
      id: 'REP-003',
      title: 'Departmental expiry forecast',
      description: 'All contracts ordered by department, then by expiry date within each department.',
      category: 'expiry',
      frequency: 'Weekly',
      author: 'Compliance',
    },
    {
      id: 'REP-004',
      title: 'Partner scorecard',
      description: 'All contracts ordered by partner name, then by expiry date within each partner.',
      category: 'risk',
      frequency: 'Monthly',
      author: 'Vetting',
    },
  ];

  const filteredTemplates = templates.filter(t => categoryFilter === 'all' || t.category === categoryFilter);
  const selectedTemplate = templates.find(t => t.id === selectedReportId) ?? null;

  const reportContracts = (() => {
    if (!selectedTemplate) return [];
    const daysLeft = (c: Contract) => calculateDaysRemaining(c.endDate);
    const sorted = [...contracts];
    switch (selectedTemplate.id) {
      case 'REP-001':
        return sorted
          .filter(c => {
            const days = daysLeft(c);
            return days >= 0 && days <= 90;
          })
          .sort((a, b) => daysLeft(a) - daysLeft(b));
      case 'REP-002':
        return sorted
          .filter(c => c.riskLevel === 'High')
          .sort((a, b) => daysLeft(a) - daysLeft(b));
      case 'REP-003':
        return sorted.sort(
          (a, b) => a.department.localeCompare(b.department) || daysLeft(a) - daysLeft(b)
        );
      case 'REP-004':
        return sorted.sort(
          (a, b) => a.vendorName.localeCompare(b.vendorName) || daysLeft(a) - daysLeft(b)
        );
      default:
        return sorted.sort((a, b) => daysLeft(a) - daysLeft(b));
    }
  })();

  const expiringSoonCount = reportContracts.filter(c => {
    const days = calculateDaysRemaining(c.endDate);
    return days >= 0 && days <= 30;
  }).length;
  const expiredCount = reportContracts.filter(
    c => calculateDaysRemaining(c.endDate) < 0 || c.status === 'Expired'
  ).length;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div id="reports-view" className="space-y-5">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[#0a2a3c]">Reports</h1>
          <p className="text-[14.5px] text-[#8a887d] mt-1">Contract schedules, risk audits and operational briefings.</p>
        </div>
        <div className="inline-flex items-center self-start sm:self-auto rounded-md border border-[#e3dfd4] bg-white p-0.5">
          {filters.map(f => (
            <button
              key={f.key}
              onClick={() => setCategoryFilter(f.key)}
              className={`h-9 px-2.5 rounded text-[14px] font-medium transition-colors cursor-pointer ${
                categoryFilter === f.key
                  ? 'bg-[#0a2a3c] text-white'
                  : 'text-[#8a887d] hover:text-[#0a2a3c] hover:bg-[#f2f0e9]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Templates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredTemplates.map(rep => {
          const meta = categoryMeta[rep.category];
          return (
            <div
              key={rep.id}
              className="bg-white rounded-lg border border-[#e3dfd4] hover:border-[#c5a059]/70 transition-colors p-5 flex flex-col"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium uppercase tracking-[0.08em] text-[#8a887d]">
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
                <span className="text-[13.5px] text-[#8a887d]">{rep.frequency}</span>
              </div>

              <h3 className="mt-3 text-[16.5px] font-semibold text-[#0a2a3c] tracking-[-0.01em] leading-snug">
                {rep.title}
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600 flex-1">
                {rep.description}
              </p>

              <div className="mt-4 pt-3 border-t border-[#e3dfd4] flex items-center justify-between gap-3">
                <span className="text-[14px] text-[#8a887d]">{rep.author}</span>
                <button
                  onClick={() => setSelectedReportId(rep.id)}
                  className="h-9 px-2.5 rounded-md bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14px] font-medium transition-colors cursor-pointer"
                >
                  Open
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Report sheet */}
      <AnimatePresence>
        {selectedReportId && selectedTemplate && (
          <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="bg-white max-w-4xl w-full rounded-lg border border-[#e3dfd4] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              {/* Sheet chrome */}
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#e3dfd4] print:hidden">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-3.5 w-3.5 text-[#8a887d] shrink-0" />
                  <span className="text-[14.5px] font-medium text-[#0a2a3c] truncate">
                    {selectedTemplate.title}
                  </span>
                  <span className="font-mono text-[13px] text-[#8a887d] shrink-0">{selectedReportId}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={handlePrint}
                    className="h-9 px-2.5 rounded-md bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print
                  </button>
                  <button
                    onClick={() => setSelectedReportId(null)}
                    className="h-9 w-9 grid place-items-center rounded-md text-[#8a887d] hover:text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
                    aria-label="Close report"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Sheet body */}
              <div className="px-8 py-7 overflow-y-auto text-[#0a2a3c] print:p-0 print:text-black">

                {/* Letterhead */}
                <div className="flex items-start justify-between gap-6 pb-5 border-b border-[#0a2a3c]">
                  <div>
                    <p className="text-[12.5px] font-medium uppercase tracking-[0.12em] text-[#8a887d]">
                      CEMS · Contract Expiry Monitoring
                    </p>
                    <h2 className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] leading-tight">
                      {selectedTemplate.title}
                    </h2>
                    <p className="mt-1 text-[13.5px] text-[#8a887d]">
                      {selectedTemplate.description}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[12.5px] uppercase tracking-[0.08em] text-[#8a887d]">Generated</p>
                    <p className="mt-0.5 font-mono text-[13.5px]">{getTodayDateStr()}</p>
                  </div>
                </div>

                {/* Summary */}
                <div className="mt-5 grid grid-cols-3 divide-x divide-[#e3dfd4] border-y border-[#e3dfd4] py-3.5">
                  <div className="pr-4">
                    <p className="text-[12.5px] uppercase tracking-[0.08em] text-[#8a887d]">Contracts in report</p>
                    <p className="mt-1 text-[26px] font-semibold tabular tracking-[-0.02em]">{reportContracts.length}</p>
                  </div>
                  <div className="px-4">
                    <p className="text-[12.5px] uppercase tracking-[0.08em] text-[#8a887d]">Expiring in 30 days</p>
                    <p className="mt-1 text-[26px] font-semibold tabular tracking-[-0.02em] text-amber-700">{expiringSoonCount}</p>
                  </div>
                  <div className="pl-4">
                    <p className="text-[12.5px] uppercase tracking-[0.08em] text-[#8a887d]">Expired or overdue</p>
                    <p className="mt-1 text-[26px] font-semibold tabular tracking-[-0.02em] text-rose-600">{expiredCount}</p>
                  </div>
                </div>

                {/* Contract index */}
                <div className="mt-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="text-[13.5px] font-semibold uppercase tracking-[0.08em]">Contract index</h4>
                    <span className="text-[13.5px] text-[#8a887d] tabular">{reportContracts.length} rows</span>
                  </div>

                  <div className="mt-2 border border-[#e3dfd4] rounded overflow-hidden overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[14px]">
                      <thead>
                        <tr className="bg-[#f2f0e9]/70 border-b border-[#e3dfd4] text-[12.5px] uppercase tracking-[0.06em] text-[#8a887d]">
                          <th className="py-2 px-3 font-medium">Ref</th>
                          <th className="py-2 px-3 font-medium">Contract</th>
                          <th className="py-2 px-3 font-medium">Partner</th>
                          <th className="py-2 px-3 font-medium">Department</th>
                          <th className="py-2 px-3 font-medium">Expiry</th>
                          <th className="py-2 px-3 font-medium text-right">Days left</th>
                          <th className="py-2 px-3 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eeece4]">
                        {reportContracts.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-8 px-3 text-center text-[14px] text-slate-500">
                              No contracts match this report&apos;s scope.
                            </td>
                          </tr>
                        )}
                        {reportContracts.map(c => {
                          const days = calculateDaysRemaining(c.endDate);
                          return (
                            <tr key={c.id} className="break-inside-avoid">
                              <td className="py-2 px-3 font-mono text-[13.5px] text-slate-500 whitespace-nowrap">
                                {c.referenceNumber.split('/').pop()}
                              </td>
                              <td className="py-2 px-3 font-medium text-[#0a2a3c]">{c.title}</td>
                              <td className="py-2 px-3 text-slate-600">{c.vendorName}</td>
                              <td className="py-2 px-3 text-slate-600">{c.department}</td>
                              <td className="py-2 px-3 font-mono text-[13.5px] text-slate-600 whitespace-nowrap">{c.endDate}</td>
                              <td className={`py-2 px-3 text-right font-mono tabular ${
                                days <= 0 ? 'text-rose-600' : days <= 30 ? 'text-amber-700' : 'text-slate-600'
                              }`}>
                                {days < 0 ? `${Math.abs(days)} overdue` : days}
                              </td>
                              <td className="py-2 px-3">
                                <span className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
                                  <span className={`h-1.5 w-1.5 rounded-full ${statusDot[c.status] ?? 'bg-slate-400'}`} />
                                  {c.status}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Sign-off */}
                <div className="mt-10 grid grid-cols-2 gap-10 border-t border-[#e3dfd4] pt-6 text-[14px]">
                  <div>
                    <p className="text-[#8a887d]">Prepared by</p>
                    <div className="mt-9 w-44 border-b border-[#0a2a3c]" />
                    <p className="mt-2 font-medium">Procurement</p>
                    <p className="mt-0.5 text-[13px] text-[#8a887d]">Contracts &amp; Procurement</p>
                  </div>
                  <div>
                    <p className="text-[#8a887d]">Approved by</p>
                    <div className="mt-9 w-44 border-b border-[#0a2a3c] ml-auto" />
                    <p className="mt-2 font-medium text-right">Managing Director / CEO</p>
                    <p className="mt-0.5 text-[13px] text-[#8a887d] text-right">Authorized signatory</p>
                  </div>
                </div>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
