import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  FileText, AlertTriangle, CheckCircle, Clock,
  Building2, Layers, Search, Eye, ShieldAlert, ArrowUpRight
} from 'lucide-react';
import { Contract, Vendor } from '../types';
import { calculateDaysRemaining } from '../utils/dateUtils';


interface DashboardViewProps {
  contracts: Contract[];
  vendors: Vendor[];
  onNavigate: (page: string, selectedContractId?: string) => void;
}

export default function DashboardView({ contracts, vendors, onNavigate }: DashboardViewProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const totalContracts = contracts.length;
  const activeContracts = contracts.filter(c => c.status === 'Active').length;
  const expiringContracts = contracts.filter(c => c.status === 'Expiring').length;
  const expiredContracts = contracts.filter(c => c.status === 'Expired').length;
  const departmentCount = new Set(contracts.map(c => c.department)).size;

  // Contracts inside the 15-day alert window
  const criticalExpiries = contracts.filter(c => {
    const daysLeft = calculateDaysRemaining(c.endDate);
    return (c.status === 'Expiring' || c.status === 'Active') && daysLeft >= 0 && daysLeft <= 15;
  });

  // Department statistics (contract counts and upcoming expiries)
  const deptStats = contracts.reduce((acc: { [key: string]: { count: number; expiring: number } }, c) => {
    if (!acc[c.department]) {
      acc[c.department] = { count: 0, expiring: 0 };
    }
    acc[c.department].count += 1;
    if (c.status === 'Expiring' || c.status === 'Expired') {
      acc[c.department].expiring += 1;
    }
    return acc;
  }, {});

  // Health Score Calculation: Deduct points for Expired or High Risk Expiring contracts
  const highRiskExpiring = contracts.filter(c => c.status === 'Expiring' && c.riskLevel === 'High').length;
  const baseHealth = 100 - (expiredContracts * 15) - (highRiskExpiring * 10);
  const healthScore = Math.max(0, Math.min(100, baseHealth));

  const openContracts = contracts.filter(c => c.status === 'Active' || c.status === 'Expiring');
  const windows = [
    { label: '0–7 days', tone: 'bg-rose-500', count: openContracts.filter(c => { const d = calculateDaysRemaining(c.endDate); return d >= 0 && d <= 7; }).length },
    { label: '8–15 days', tone: 'bg-orange-500', count: openContracts.filter(c => { const d = calculateDaysRemaining(c.endDate); return d >= 8 && d <= 15; }).length },
    { label: '16–30 days', tone: 'bg-amber-400', count: openContracts.filter(c => { const d = calculateDaysRemaining(c.endDate); return d >= 16 && d <= 30; }).length },
    { label: '31–90 days', tone: 'bg-[#0a2a3c]', count: openContracts.filter(c => { const d = calculateDaysRemaining(c.endDate); return d >= 31 && d <= 90; }).length },
  ];
  const maxWindow = Math.max(1, ...windows.map(w => w.count));

  const filteredContracts = contracts
    .filter(c =>
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.vendorName.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => calculateDaysRemaining(a.endDate) - calculateDaysRemaining(b.endDate))
    .slice(0, 5);

  const renewalsDue = contracts.filter(c => c.status === 'Expiring');

  return (
    <div id="dashboard-view" className="space-y-5">

      {/* Portfolio summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 bg-[#0a2a3c] text-white p-6 rounded-lg">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-white">
            Contract portfolio
          </h1>
          <p className="text-[15px] text-white/50 mt-1.5 max-w-xl leading-relaxed">
            {totalContracts} contracts across {departmentCount} departments. {expiringContracts} renewals due within 30 days.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            onClick={() => onNavigate('Import')}
            className="h-10 px-3.5 bg-[#c5a059] hover:bg-[#b3904d] text-[#0a2a3c] font-medium text-[14.5px] rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" /> Import Excel
          </button>
          <button
            onClick={() => onNavigate('Contracts')}
            className="h-10 px-3.5 bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/10 font-medium text-[14.5px] rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" /> All contracts
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-lg border border-[#e3dfd4]">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
            <FileText className="h-3.5 w-3.5" /> Total contracts
          </div>
          <div className="mt-3 text-[32px] font-semibold tracking-[-0.02em] leading-none tabular text-[#0a2a3c]">
            {totalContracts}
          </div>
          <div className="mt-2 text-[13.5px] text-[#8a887d]">{activeContracts} active</div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#e3dfd4]">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
            <Clock className="h-3.5 w-3.5" /> Expiring
          </div>
          <div className="mt-3 text-[32px] font-semibold tracking-[-0.02em] leading-none tabular text-[#0a2a3c]">
            {expiringContracts}
          </div>
          <div className="mt-2 text-[13.5px] text-[#8a887d]">within 30 days</div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#e3dfd4]">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
            <AlertTriangle className="h-3.5 w-3.5" /> Expired
          </div>
          <div className="mt-3 text-[32px] font-semibold tracking-[-0.02em] leading-none tabular text-[#0a2a3c]">
            {expiredContracts}
          </div>
          <div className="mt-2 text-[13.5px] text-[#8a887d]">
            {expiredContracts > 0 ? 'Needs review' : 'None'}
          </div>
        </div>

        <div className="bg-[#0a2a3c] p-4 rounded-lg border border-[#0a2a3c]">
          <div className="flex items-center gap-1.5 text-[13.5px] text-white/45">
            <CheckCircle className="h-3.5 w-3.5" /> Health score
          </div>
          <div className="mt-3 text-[32px] font-semibold tracking-[-0.02em] leading-none tabular text-[#c5a059]">
            {healthScore}
          </div>
          <div className="mt-2.5 h-1 w-full bg-white/15 rounded-full overflow-hidden">
            <div className="h-full bg-[#c5a059]" style={{ width: `${healthScore}%` }} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#e3dfd4] sm:col-span-2 xl:col-span-1">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#8a887d]">
            <Building2 className="h-3.5 w-3.5" /> Vendors
          </div>
          <div className="mt-3 text-[32px] font-semibold tracking-[-0.02em] leading-none tabular text-[#0a2a3c]">
            {vendors.length}
          </div>
          <div className="mt-2 text-[13.5px] text-[#8a887d]">registered partners</div>
        </div>
      </div>

      {/* 15-day alert */}
      {criticalExpiries.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg border border-rose-200 bg-rose-50/60"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-[15px] font-medium text-rose-900">
                {criticalExpiries.length} {criticalExpiries.length === 1 ? 'contract expires' : 'contracts expire'} within 15 days
              </p>
              <p className="text-[14px] text-rose-700/80 mt-0.5">
                Confirm renewal terms before the deadlines pass.
              </p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => onNavigate('Calendar')}
              className="h-9 px-2.5 bg-white hover:bg-rose-100/60 text-rose-900 border border-rose-200 font-medium text-[14px] rounded-md transition-colors cursor-pointer"
            >
              Timeline
            </button>
            <button
              onClick={() => onNavigate('ExpiryCenter')}
              className="h-9 px-2.5 bg-rose-700 hover:bg-rose-800 text-white font-medium text-[14px] rounded-md transition-colors cursor-pointer"
            >
              Review
            </button>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        {/* Left column */}
        <div className="xl:col-span-2 space-y-5">

          {/* Department distribution */}
          <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <h3 className="text-[15.5px] font-semibold text-[#0a2a3c] tracking-[-0.01em]">Contracts by department</h3>
                <p className="text-[14px] text-[#8a887d] mt-0.5">Volume and expiry pressure</p>
              </div>
              <span className="text-[13.5px] text-[#8a887d] tabular">{totalContracts} total</span>
            </div>

            <div className="mt-5 space-y-3.5">
              {Object.entries(deptStats).map(([dept, data]) => {
                const percent = totalContracts > 0 ? (data.count / totalContracts) * 100 : 0;
                return (
                  <div key={dept} className="space-y-1.5">
                    <div className="flex justify-between text-[14px] gap-4">
                      <span className="text-[#0a2a3c] truncate">{dept}</span>
                      <span className="text-[#8a887d] tabular shrink-0">
                        <span className="text-[#0a2a3c]">{data.count}</span>
                        {data.expiring > 0 && <span className="text-amber-600 ml-2">{data.expiring} at risk</span>}
                      </span>
                    </div>
                    <div className="w-full bg-[#f2f0e9] h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-[#0a2a3c] h-full rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Contract index */}
          <div className="bg-white rounded-lg border border-[#e3dfd4] overflow-hidden">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-[15.5px] font-semibold text-[#0a2a3c] tracking-[-0.01em]">Contracts</h3>
                <p className="text-[14px] text-[#8a887d] mt-0.5">Most urgent first</p>
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8a887d]" />
                <input
                  type="text"
                  placeholder="Search contracts"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 pr-3 h-9.5 bg-[#f2f0e9] border border-[#e3dfd4] rounded-md text-[14px] w-full sm:w-56 focus:outline-hidden focus:ring-1 focus:ring-[#c5a059] focus:bg-white transition-colors text-[#0a2a3c]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-y border-[#e3dfd4] bg-[#fbfaf6] text-[13px] font-medium text-[#8a887d]">
                    <th className="py-2 px-5 font-medium">Reference</th>
                    <th className="py-2 px-3 font-medium">Contract</th>
                    <th className="py-2 px-3 font-medium">Vendor</th>
                    <th className="py-2 px-3 text-right font-medium">Days left</th>
                    <th className="py-2 px-3 font-medium">Expiry</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 px-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0ede4] text-[14px]">
                  {filteredContracts.map((c) => {
                    const daysLeft = calculateDaysRemaining(c.endDate);
                    return (
                      <tr key={c.id} className="hover:bg-[#fbfaf6] transition-colors">
                        <td className="py-2.5 px-5 tabular text-[#8a887d]">{c.referenceNumber.split('/').pop()}</td>
                        <td className="py-2.5 px-3">
                          <div className="min-w-0">
                            <div className="text-[#0a2a3c] font-medium truncate max-w-[220px]">{c.title}</div>
                            <div className="text-[13px] text-[#8a887d] mt-0.5">{c.department}</div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#8a887d] truncate max-w-[140px]">{c.vendorName}</td>
                        <td className={`py-2.5 px-3 text-right tabular font-medium ${
                          daysLeft <= 0 ? 'text-rose-600' : daysLeft <= 30 ? 'text-amber-600' : 'text-[#0a2a3c]'
                        }`}>
                          {daysLeft < 0 ? `${Math.abs(daysLeft)}d over` : daysLeft === 0 ? 'Today' : daysLeft}
                        </td>
                        <td className="py-2.5 px-3 tabular text-[#8a887d]">{c.endDate}</td>
                        <td className="py-2.5 px-3">
                          <span className={`inline-flex items-center gap-1 text-[13px] ${
                            c.status === 'Active' ? 'text-emerald-700' :
                            c.status === 'Expiring' ? 'text-amber-700' : 'text-rose-700'
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${
                              c.status === 'Active' ? 'bg-emerald-500' :
                              c.status === 'Expiring' ? 'bg-amber-500' : 'bg-rose-500'
                            }`} />
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => onNavigate('ContractDetails', c.id)}
                            className="p-1 text-[#a9a69b] hover:text-[#0a2a3c] rounded transition-colors cursor-pointer"
                            title="Open contract"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredContracts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[14px] text-[#8a887d]">
                        No contracts match this search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3 border-t border-[#f0ede4] flex justify-between items-center text-[14px]">
              <span className="text-[#8a887d]">Showing {filteredContracts.length} of {totalContracts}</span>
              <button onClick={() => onNavigate('Contracts')} className="text-[#0a2a3c] font-medium hover:underline flex items-center gap-1 cursor-pointer">
                View all <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          </div>

        </div>

        {/* Right column */}
        <div className="space-y-5">

          {/* Renewals due */}
          <div className="bg-white p-5 rounded-lg border border-[#e3dfd4]">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[15.5px] font-semibold text-[#0a2a3c] tracking-[-0.01em]">Renewals due</h3>
              <span className="text-[13.5px] text-[#8a887d] tabular">{renewalsDue.length}</span>
            </div>

            <div className="mt-4 space-y-2.5">
              {renewalsDue.length === 0 && (
                <p className="text-[14px] text-[#8a887d] py-6 text-center">Nothing due right now.</p>
              )}
              {renewalsDue.map(c => {
                const daysLeft = calculateDaysRemaining(c.endDate);
                return (
                  <div key={c.id} className="p-3 bg-[#fbfaf6] border border-[#ece8de] rounded-md">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-[14.5px] font-medium text-[#0a2a3c] truncate">{c.title}</h4>
                        <p className="text-[13px] text-[#8a887d] mt-0.5 tabular">Expires {c.endDate}</p>
                      </div>
                      <span className="text-[13px] text-amber-700 tabular shrink-0">{daysLeft}d</span>
                    </div>
                    <div className="flex gap-1.5 mt-2.5">
                      <button
                        onClick={() => onNavigate('ContractDetails', c.id)}
                        className="flex-1 h-9 bg-[#0a2a3c] hover:bg-[#0a2a3c]/85 text-white text-[14px] font-medium rounded transition-colors cursor-pointer"
                      >
                        Renew or edit
                      </button>
                      <button
                        onClick={() => onNavigate('Notifications')}
                        className="h-9 px-2.5 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14px] font-medium rounded transition-colors cursor-pointer"
                        title="Open Reminders to copy a plain-text draft (CEMS does not send email)"
                      >
                        Draft
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Expiry windows */}
          <div className="bg-[#0a2a3c] text-white p-5 rounded-lg border border-[#0a2a3c]">
            <h3 className="text-[15.5px] font-semibold tracking-[-0.01em] text-white">Expiry windows</h3>
            <p className="text-[14px] text-white/45 mt-0.5">Active contracts by days remaining</p>

            <div className="mt-4 space-y-3">
              {windows.map(w => (
                <div key={w.label} className="space-y-1.5">
                  <div className="flex justify-between text-[13.5px]">
                    <span className="text-white/55">{w.label}</span>
                    <span className="text-white tabular">{w.count}</span>
                  </div>
                  <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${w.tone}`} style={{ width: `${(w.count / maxWindow) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => onNavigate('ExpiryCenter')}
              className="mt-5 w-full h-9.5 bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white text-[14px] font-medium rounded-md transition-colors cursor-pointer"
            >
              Open Expiry Center
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
