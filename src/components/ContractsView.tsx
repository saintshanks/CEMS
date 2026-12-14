import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, ArrowUpDown, ChevronDown, ChevronRight, Download, 
  Trash2, Plus, Calendar, AlertCircle, Eye, 
  X, SlidersHorizontal, Building2
} from 'lucide-react';
import { Contract, ContractStatus, RiskLevel } from '../types';
import { calculateDaysRemaining, getTodayDateStr, buildReminderSchedule } from '../utils/dateUtils';

interface ContractsViewProps {
  contracts: Contract[];
  onAddContract: (contract: Contract) => void;
  onUpdateContractStatus: (id: string, status: ContractStatus) => void;
  onDeleteContract: (id: string) => void;
  onNavigate: (page: string, selectedContractId?: string) => void;
}

type SortField = 'referenceNumber' | 'title' | 'vendorName' | 'endDate' | 'status';
type SortOrder = 'asc' | 'desc';

function shortReference(reference: string): string {
  const parts = reference.split('/').filter(Boolean);
  return parts.length > 1 ? parts.slice(-2).join('/') : reference;
}

export default function ContractsView({ 
  contracts, 
  onAddContract, 
  onUpdateContractStatus, 
  onDeleteContract, 
  onNavigate 
}: ContractsViewProps) {
  
  // State for search and filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [riskFilter, setRiskFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('endDate');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Advanced persistent sidebar filter states
  const [showFilterSidebar, setShowFilterSidebar] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 1280,
  );
  const [selectedDepts, setSelectedDepts] = useState<string[]>([]);
  const [selectedVendors, setSelectedVendors] = useState<string[]>([]);
  const [expiryRange, setExpiryRange] = useState<string>('all');
  const [customMinDays, setCustomMinDays] = useState<number | ''>('');
  const [customMaxDays, setCustomMaxDays] = useState<number | ''>('');
  const [vendorSearch, setVendorSearch] = useState('');
  
  // Selection and Bulk Action State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // New contract form state
  const [newRef, setNewRef] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newVendor, setNewVendor] = useState('');
  const [newDept, setNewDept] = useState('Drilling');
  const [newManagerEmail, setNewManagerEmail] = useState('');
  const [newStart, setNewStart] = useState(() => getTodayDateStr());
  const [newEnd, setNewEnd] = useState('');
  const [newCategory, setNewCategory] = useState('Exploration & Production Services');
  const [newRisk, setNewRisk] = useState<RiskLevel>('Medium');
  const [newDesc, setNewDesc] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Extract unique departments and categories for filters
  const departments = useMemo(() => {
    return Array.from(new Set(contracts.map(c => c.department))).filter(Boolean).sort();
  }, [contracts]);

  // Count total contracts per department (unfiltered reference stats)
  const deptCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    contracts.forEach(c => {
      counts[c.department] = (counts[c.department] || 0) + 1;
    });
    return counts;
  }, [contracts]);

  // Count total contracts per vendor
  const vendorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    contracts.forEach(c => {
      counts[c.vendorName] = (counts[c.vendorName] || 0) + 1;
    });
    return counts;
  }, [contracts]);

  const allVendors = useMemo(() => {
    return Array.from(new Set(contracts.map(c => c.vendorName))).filter(Boolean).sort();
  }, [contracts]);

  const filteredVendorList = useMemo(() => {
    if (!vendorSearch) return allVendors;
    const q = vendorSearch.toLowerCase();
    return allVendors.filter(v => v.toLowerCase().includes(q));
  }, [allVendors, vendorSearch]);

  // Handle Sort
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Filter and sort contracts
  const processedContracts = useMemo(() => {
    let result = [...contracts];

    // Search query
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      result = result.filter(c => 
        c.title.toLowerCase().includes(q) ||
        c.referenceNumber.toLowerCase().includes(q) ||
        c.vendorName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter(c => c.status === statusFilter);
    }

    // Department filter (combining quick header and advanced checkbox list)
    if (selectedDepts.length > 0) {
      result = result.filter(c => selectedDepts.includes(c.department));
    } else if (deptFilter !== 'all') {
      result = result.filter(c => c.department === deptFilter);
    }

    // Advanced Vendor Filter
    if (selectedVendors.length > 0) {
      result = result.filter(c => selectedVendors.includes(c.vendorName));
    }

    // Advanced Expiry Range Filter
    if (expiryRange !== 'all') {
      result = result.filter(c => {
        const daysLeft = calculateDaysRemaining(c.endDate);
        if (expiryRange === 'expired') {
          return daysLeft <= 0;
        }
        if (expiryRange === '0-30') {
          return daysLeft > 0 && daysLeft <= 30;
        }
        if (expiryRange === '31-90') {
          return daysLeft >= 31 && daysLeft <= 90;
        }
        if (expiryRange === '91-180') {
          return daysLeft >= 91 && daysLeft <= 180;
        }
        if (expiryRange === '180+') {
          return daysLeft > 180;
        }
        if (expiryRange === 'custom') {
          let matches = true;
          if (customMinDays !== '') {
            matches = matches && daysLeft >= Number(customMinDays);
          }
          if (customMaxDays !== '') {
            matches = matches && daysLeft <= Number(customMaxDays);
          }
          return matches;
        }
        return true;
      });
    }

    // Risk filter
    if (riskFilter !== 'all') {
      result = result.filter(c => c.riskLevel === riskFilter);
    }

    // Sort order
    result.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      // Handle numbers differently
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      }

      // Handle strings
      valA = String(valA).toLowerCase();
      valB = String(valB).toLowerCase();

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [
    contracts, 
    searchTerm, 
    statusFilter, 
    deptFilter, 
    riskFilter, 
    sortField, 
    sortOrder, 
    selectedDepts, 
    selectedVendors, 
    expiryRange, 
    customMinDays, 
    customMaxDays
  ]);

  // Bulk actions handlers
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(processedContracts.map(c => c.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id]);
    } else {
      setSelectedIds(prev => prev.filter(item => item !== id));
    }
  };

  const handleBulkStatusChange = (status: ContractStatus) => {
    selectedIds.forEach(id => {
      onUpdateContractStatus(id, status);
    });
    setSelectedIds([]);
  };

  const handleBulkDelete = () => {
    if (confirm(`Are you sure you want to remove the ${selectedIds.length} selected contract entries from CEMS logs?`)) {
      selectedIds.forEach(id => {
        onDeleteContract(id);
      });
      setSelectedIds([]);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Ref Number', 'Title', 'Vendor', 'Department', 'Start Date', 'End Date', 'Days Remaining', 'Manager Email', 'Risk Level', 'Status'];
    const rows = processedContracts.map(c => [
      `"${(c.referenceNumber || '').replace(/"/g, '""')}"`,
      `"${(c.title || '').replace(/"/g, '""')}"`,
      `"${(c.vendorName || '').replace(/"/g, '""')}"`,
      `"${(c.department || '').replace(/"/g, '""')}"`,
      c.startDate,
      c.endDate,
      calculateDaysRemaining(c.endDate),
      `"${(c.managerEmail || '').replace(/"/g, '""')}"`,
      c.riskLevel,
      c.status
    ]);
    
    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `CEMS_Contracts_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Submit New Contract Form
  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newRef.trim() || !newTitle.trim() || !newVendor.trim() || !newEnd.trim()) {
      setFormError("Please fill in all mandatory fields (Reference ID, Title, Partner, and Expiry Date).");
      return;
    }

    const today = getTodayDateStr();
    const daysLeft = calculateDaysRemaining(newEnd, today);
    const computedStatus: ContractStatus = daysLeft < 0 ? 'Expired' : daysLeft <= 30 ? 'Expiring' : 'Active';
    const parsedId = 'C-' + new Date().getFullYear() + '-' + Math.floor(100 + Math.random() * 900);

    const contractObj: Contract = {
      id: parsedId,
      referenceNumber: newRef.trim(),
      title: newTitle.trim(),
      vendorName: newVendor.trim(),
      department: newDept,
      startDate: newStart,
      endDate: newEnd,
      managerEmail: newManagerEmail.trim() || undefined,
      status: computedStatus,
      category: newCategory,
      description: newDesc.trim() || `${newTitle.trim()} registered for contract expiry monitoring.`,
      riskLevel: newRisk,
      reminderSchedule: buildReminderSchedule(newEnd, today),
      documents: [],
      notes: [{ id: 'n-init', date: today, author: 'Authorized System Operator', text: 'Contract recorded into expiry monitoring registry.' }],
      milestones: [],
      auditLogs: [{ id: 'a-init', date: today, action: 'Contract Creation', operator: 'Authorized Operator', details: 'Manual entry creation.' }]
    };

    onAddContract(contractObj);
    setShowAddForm(false);
    
    // Reset Form
    setNewRef('');
    setNewTitle('');
    setNewVendor('');
    setNewManagerEmail('');
    setNewEnd('');
    setNewDesc('');
    setFormError(null);
  };

  return (
    <div id="contracts-view" className="space-y-6">
      
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[#0a2a3c]">Contracts register</h1>
          <p className="mt-1.5 text-[15px] text-[#8a887d]">Search, filter, and audit every contract in the portfolio.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button 
            onClick={() => setShowFilterSidebar(!showFilterSidebar)}
            className={`flex h-10 items-center gap-1.5 rounded-md border px-3 text-[14.5px] font-medium transition-colors cursor-pointer ${
              showFilterSidebar 
                ? 'border-[#0a2a3c] bg-[#0a2a3c] text-white' 
                : 'border-[#e3dfd4] bg-white text-[#0a2a3c] hover:bg-[#f2f0e9]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> 
            Filters
          </button>
          <button 
            onClick={() => handleExportCSV()}
            className="flex h-10 items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14.5px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
          <button 
            onClick={() => setShowAddForm(true)}
            className="flex h-10 items-center gap-1.5 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New contract
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        
        {/* Persistent Advanced Sidebar UI Component */}
        <AnimatePresence mode="popLayout">
          {showFilterSidebar && (
            <motion.div 
              id="advanced-filters-sidebar" 
              initial={{ opacity: 0, x: -20, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -20, scale: 0.95 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="xl:col-span-1 bg-white p-4 rounded-lg border border-[#e3dfd4] space-y-5 xl:sticky xl:top-4 overflow-y-auto max-h-[calc(100vh-8rem)]"
            >
          
          {/* Header with Reset */}
          <div className="flex items-center justify-between border-b border-[#e3dfd4] pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#8a887d]" />
              <h2 className="text-[14.5px] font-semibold text-[#0a2a3c]">Filters</h2>
            </div>
            {(selectedDepts.length > 0 || selectedVendors.length > 0 || expiryRange !== 'all') && (
              <button 
                onClick={() => {
                  setSelectedDepts([]);
                  setSelectedVendors([]);
                  setExpiryRange('all');
                  setCustomMinDays('');
                  setCustomMaxDays('');
                  setVendorSearch('');
                }}
                className="text-[13.5px] font-medium text-rose-600 hover:text-rose-800 transition-colors flex items-center gap-1"
              >
                Reset
              </button>
            )}
          </div>

          {/* Department Filter Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#0a2a3c]">
                <Building2 className="h-3 w-3 text-[#8a887d]" /> Department
              </span>
              <div className="flex gap-2">
                <button 
                  onClick={() => setSelectedDepts(departments)}
                  className="text-[13.5px] text-[#8a887d] hover:text-[#0a2a3c] transition-colors"
                >
                  All
                </button>
                <span className="text-[13.5px] text-[#e3dfd4]">|</span>
                <button 
                  onClick={() => setSelectedDepts([])}
                  className="text-[13.5px] text-[#8a887d] hover:text-[#0a2a3c] transition-colors"
                >
                  None
                </button>
              </div>
            </div>
            
            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {departments.map((dept) => {
                const isChecked = selectedDepts.includes(dept);
                const count = deptCounts[dept] || 0;
                return (
                  <label key={dept} className="flex items-center justify-between p-1 hover:bg-[#f2f0e9]/50 rounded cursor-pointer transition-colors">
                    <div className="flex items-center gap-2">
                      <input 
                        type="checkbox" 
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDepts(prev => [...prev, dept]);
                          } else {
                            setSelectedDepts(prev => prev.filter(d => d !== dept));
                          }
                        }}
                        className="rounded accent-[#0a2a3c] cursor-pointer h-3.5 w-3.5"
                      />
                      <span className="text-[14.5px] text-[#0a2a3c]/80">{dept}</span>
                    </div>
                    <span className="text-[13.5px] tabular-nums text-[#8a887d]">{count}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Vendor Filter Section */}
          <div className="space-y-2.5 pt-2 border-t border-[#e3dfd4]">
            <div className="flex items-center justify-between">
              <span className="text-[13.5px] font-medium text-[#0a2a3c]">
                Partner
              </span>
              <div className="flex gap-2">
                <button 
                  onClick={() => setSelectedVendors(allVendors)}
                  className="text-[13.5px] text-[#8a887d] hover:text-[#0a2a3c] transition-colors"
                >
                  All
                </button>
                <span className="text-[13.5px] text-[#e3dfd4]">|</span>
                <button 
                  onClick={() => setSelectedVendors([])}
                  className="text-[13.5px] text-[#8a887d] hover:text-[#0a2a3c] transition-colors"
                >
                  None
                </button>
              </div>
            </div>

            {/* Vendor search input inside sidebar */}
            <div className="relative">
              <Search className="absolute left-2 top-2 h-3 w-3 text-[#8a887d]" />
              <input 
                type="text" 
                placeholder="Search partners..."
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                className="pl-7 pr-2 py-1 bg-[#f2f0e9] border border-[#e3dfd4] rounded text-[13.5px] w-full focus:outline-hidden focus:ring-1 focus:ring-[#c5a059] text-[#0a2a3c]"
              />
            </div>
            
            <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
              {filteredVendorList.map((vendor) => {
                const isChecked = selectedVendors.includes(vendor);
                const count = vendorCounts[vendor] || 0;
                return (
                  <label key={vendor} className="flex items-center justify-between p-1 hover:bg-[#f2f0e9]/50 rounded cursor-pointer transition-colors">
                    <div className="flex items-center gap-2 max-w-[80%]">
                      <input 
                        type="checkbox" 
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedVendors(prev => [...prev, vendor]);
                          } else {
                            setSelectedVendors(prev => prev.filter(v => v !== vendor));
                          }
                        }}
                        className="rounded accent-[#0a2a3c] cursor-pointer h-3.5 w-3.5"
                      />
                      <span className="text-[14.5px] text-[#0a2a3c]/80 truncate" title={vendor}>{vendor}</span>
                    </div>
                    <span className="text-[13.5px] tabular-nums text-[#8a887d]">{count}</span>
                  </label>
                );
              })}
              {filteredVendorList.length === 0 && (
                <p className="text-[13.5px] text-[#8a887d] text-center py-2">No matching partners</p>
              )}
            </div>
          </div>

          {/* Expiry Range Filter Section */}
          <div className="space-y-2.5 pt-2 border-t border-[#e3dfd4]">
            <span className="block text-[13.5px] font-medium text-[#0a2a3c]">Expiry</span>
            
            <div className="space-y-0.5 text-[14.5px]">
              {[
                { id: 'all', label: 'All expiries', style: 'text-[#0a2a3c]/80' },
                { id: 'expired', label: 'Overdue / expired', style: 'text-rose-600 font-medium' },
                { id: '0-30', label: 'Critical (0–30 days)', style: 'text-amber-600 font-medium' },
                { id: '31-90', label: 'Near term (31–90 days)', style: 'text-[#0a2a3c]/80' },
                { id: '91-180', label: 'Medium term (91–180 days)', style: 'text-[#0a2a3c]/70' },
                { id: '180+', label: 'Long term (180+ days)', style: 'text-[#0a2a3c]/70' },
                { id: 'custom', label: 'Custom range', style: 'text-[#0a2a3c] font-medium' },
              ].map((range) => (
                <label key={range.id} className="flex items-center gap-2 p-1 hover:bg-[#f2f0e9]/50 rounded cursor-pointer transition-colors">
                  <input 
                    type="radio" 
                    name="expiryRange"
                    checked={expiryRange === range.id}
                    onChange={() => setExpiryRange(range.id)}
                    className="accent-[#0a2a3c] cursor-pointer"
                  />
                  <span className={`text-[14.5px] ${range.style}`}>{range.label}</span>
                </label>
              ))}
            </div>

            {/* Custom Expiry Inputs */}
            {expiryRange === 'custom' && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="p-2.5 bg-[#f7f5ef] border border-[#e3dfd4] rounded-lg space-y-2"
              >
                <div className="grid grid-cols-2 gap-2 text-[13.5px]">
                  <div className="space-y-1">
                    <label className="font-medium text-[#8a887d] block">Min days</label>
                    <input 
                      type="number" 
                      placeholder="Min"
                      value={customMinDays}
                      onChange={(e) => setCustomMinDays(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full p-1 bg-white border border-[#e3dfd4] rounded text-[#0a2a3c] tabular-nums focus:outline-hidden focus:ring-1 focus:ring-[#c5a059]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-[#8a887d] block">Max days</label>
                    <input 
                      type="number" 
                      placeholder="Max"
                      value={customMaxDays}
                      onChange={(e) => setCustomMaxDays(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full p-1 bg-white border border-[#e3dfd4] rounded text-[#0a2a3c] tabular-nums focus:outline-hidden focus:ring-1 focus:ring-[#c5a059]"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </div>

            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content Pane */}
        <div className={`${showFilterSidebar ? "xl:col-span-3" : "xl:col-span-4"} space-y-6 transition-all duration-300`}>
          
          {/* Quick filters */}
          <div className="bg-white p-3 rounded-lg border border-[#e3dfd4] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#8a887d]" />
              <input 
                type="text" 
                placeholder="Search title, reference, partner…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-10 pl-8 pr-3 bg-[#f2f0e9] border border-[#e3dfd4] rounded-md text-[14.5px] w-full focus:outline-hidden focus:ring-1 focus:ring-[#c5a059] focus:bg-white text-[#0a2a3c] transition-colors"
              />
            </div>

            {/* Status Filter */}
            <div className="relative">
              <select 
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 pl-3 pr-8 bg-[#f2f0e9] border border-[#e3dfd4] rounded-md text-[14.5px] w-full focus:outline-hidden focus:ring-1 focus:ring-[#c5a059] appearance-none text-[#0a2a3c] cursor-pointer"
              >
                <option value="all">All statuses</option>
                <option value="Active">Active</option>
                <option value="Expiring">Expiring</option>
                <option value="Expired">Expired</option>
                <option value="Terminated">Terminated</option>
                <option value="In Renewal">In renewal</option>
                <option value="Draft">Draft</option>
                <option value="Archived">Archived</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-2.5 h-3 w-3 text-[#8a887d] pointer-events-none" />
            </div>

            {/* Risk Filter */}
            <div className="relative">
              <select 
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value)}
                className="h-10 pl-3 pr-8 bg-[#f2f0e9] border border-[#e3dfd4] rounded-md text-[14.5px] w-full focus:outline-hidden focus:ring-1 focus:ring-[#c5a059] appearance-none text-[#0a2a3c] cursor-pointer"
              >
                <option value="all">All risk levels</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-2.5 h-3 w-3 text-[#8a887d] pointer-events-none" />
            </div>
          </div>

          {/* Quick presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13.5px] text-[#8a887d] mr-1">View</span>
            
            {/* Preset 1: All */}
            <button
              onClick={() => {
                setStatusFilter('all');
                setRiskFilter('all');
                setExpiryRange('all');
                setSelectedDepts([]);
                setSelectedVendors([]);
                setSearchTerm('');
              }}
              className={`h-9 px-2.5 rounded-md text-[14px] font-medium border transition-colors flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'all' && riskFilter === 'all' && expiryRange === 'all' && selectedDepts.length === 0 && selectedVendors.length === 0 && !searchTerm
                  ? 'bg-[#0a2a3c] border-[#0a2a3c] text-white'
                  : 'bg-white hover:bg-[#f2f0e9] border-[#e3dfd4] text-[#0a2a3c]'
              }`}
            >
              <span>All contracts</span>
              <span className="tabular-nums opacity-60">{contracts.length}</span>
            </button>

            {/* Preset 2: Urgent */}
            <button
              onClick={() => {
                setStatusFilter('Expiring');
                setRiskFilter('all');
                setExpiryRange('0-30');
                setSelectedDepts([]);
                setSelectedVendors([]);
              }}
              className={`h-9 px-2.5 rounded-md text-[14px] font-medium border transition-colors flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'Expiring' && expiryRange === '0-30'
                  ? 'bg-amber-600 border-amber-600 text-white'
                  : 'bg-white hover:bg-[#f2f0e9] border-[#e3dfd4] text-[#0a2a3c]'
              }`}
            >
              <span>Due in 30 days</span>
              <span className="tabular-nums opacity-60">
                {contracts.filter(c => {
                  const days = calculateDaysRemaining(c.endDate);
                  return days > 0 && days <= 30;
                }).length}
              </span>
            </button>

            {/* Preset 3: Expired */}
            <button
              onClick={() => {
                setStatusFilter('Expired');
                setRiskFilter('all');
                setExpiryRange('expired');
                setSelectedDepts([]);
                setSelectedVendors([]);
              }}
              className={`h-9 px-2.5 rounded-md text-[14px] font-medium border transition-colors flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'Expired' && expiryRange === 'expired'
                  ? 'bg-rose-700 border-rose-700 text-white'
                  : 'bg-white hover:bg-[#f2f0e9] border-[#e3dfd4] text-[#0a2a3c]'
              }`}
            >
              <span>Expired</span>
              <span className="tabular-nums opacity-60">
                {contracts.filter(c => calculateDaysRemaining(c.endDate) <= 0).length}
              </span>
            </button>

            {/* Preset 4: High Risk */}
            <button
              onClick={() => {
                setStatusFilter('all');
                setRiskFilter('High');
                setExpiryRange('all');
                setSelectedDepts([]);
                setSelectedVendors([]);
              }}
              className={`h-9 px-2.5 rounded-md text-[14px] font-medium border transition-colors flex items-center gap-1.5 cursor-pointer ${
                riskFilter === 'High'
                  ? 'bg-[#0a2a3c] border-[#0a2a3c] text-white'
                  : 'bg-white hover:bg-[#f2f0e9] border-[#e3dfd4] text-[#0a2a3c]'
              }`}
            >
              <span>High risk</span>
              <span className="tabular-nums opacity-60">
                {contracts.filter(c => c.riskLevel === 'High').length}
              </span>
            </button>

            {/* Preset 5: Drilling */}
            <button
              onClick={() => {
                setStatusFilter('all');
                setRiskFilter('all');
                setExpiryRange('all');
                setSelectedDepts(['Drilling']);
                setSelectedVendors([]);
              }}
              className={`h-9 px-2.5 rounded-md text-[14px] font-medium border transition-colors flex items-center gap-1.5 cursor-pointer ${
                selectedDepts.length === 1 && selectedDepts[0] === 'Drilling'
                  ? 'bg-[#0a2a3c] border-[#0a2a3c] text-white'
                  : 'bg-white hover:bg-[#f2f0e9] border-[#e3dfd4] text-[#0a2a3c]'
              }`}
            >
              <span>Drilling</span>
              <span className="tabular-nums opacity-60">
                {contracts.filter(c => c.department === 'Drilling').length}
              </span>
            </button>
          </div>

      {/* Bulk actions banner if any is selected */}
      {selectedIds.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-2.5 pl-3.5 bg-[#0a2a3c] text-white rounded-lg flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-3 text-[14.5px]">
            <span className="tabular-nums font-medium text-[#c5a059]">{selectedIds.length} selected</span>
            <div className="h-3.5 w-px bg-white/15"></div>
            <span className="text-white/50">Apply an action</span>
          </div>
          <div className="flex gap-1.5 text-[14px]">
            <button 
              onClick={() => handleBulkStatusChange('Active')} 
              className="h-9 px-2.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-white/90 font-medium transition-colors cursor-pointer"
            >
              Set active
            </button>
            <button 
              onClick={() => handleBulkStatusChange('Expiring')} 
              className="h-9 px-2.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-white/90 font-medium transition-colors cursor-pointer"
            >
              Set expiring
            </button>
            <button 
              onClick={() => handleBulkStatusChange('Archived')} 
              className="h-9 px-2.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-white/90 font-medium transition-colors cursor-pointer"
            >
              Archive
            </button>
            <button 
              onClick={() => handleBulkDelete()} 
              className="h-9 px-2.5 rounded-md bg-rose-900/80 hover:bg-rose-900 text-rose-50 font-medium transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
            <button 
              onClick={() => setSelectedIds([])} 
              className="h-9 px-2.5 rounded-md text-white/50 hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </motion.div>
      )}

      {/* Grid: Table + Preview Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        
        {/* Main Table Container */}
        <div className={`bg-white rounded-lg border border-[#e3dfd4] overflow-hidden transition-all duration-300 ${previewId ? 'xl:col-span-3' : 'xl:col-span-4'}`}>
          {/* Mobile contract list — the wide register table is not usable at phone widths. */}
          <div className="xl:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#f7f5ef] border-b border-[#e3dfd4]">
              <label className="flex items-center gap-2 text-[13px] font-medium text-[#0a2a3c]/75 cursor-pointer">
                <input
                  type="checkbox"
                  checked={processedContracts.length > 0 && selectedIds.length === processedContracts.length}
                  onChange={handleSelectAll}
                  className="rounded accent-[#0a2a3c] cursor-pointer"
                />
                Select all
              </label>
              <span className="text-[13px] text-[#8a887d] tabular-nums">
                {processedContracts.length} shown
              </span>
            </div>

            <div className="divide-y divide-[#e3dfd4]/60">
              {processedContracts.map((c) => {
                const days = calculateDaysRemaining(c.endDate);
                const isSelected = selectedIds.includes(c.id);
                const daysLabel = days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? 'Today' : `${days}d`;
                return (
                  <div
                    key={c.id}
                    className={`flex items-start gap-3 px-4 py-3.5 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#f2f0e9]' : 'hover:bg-[#f7f5ef]'
                    }`}
                    onClick={() => onNavigate('ContractDetails', c.id)}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => handleSelectOne(c.id, e.target.checked)}
                      onClick={(e) => e.stopPropagation()}
                      className="mt-0.5 rounded accent-[#0a2a3c] cursor-pointer"
                      aria-label={`Select ${c.title}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-mono text-[#8a887d]">
                        <span className="truncate">{shortReference(c.referenceNumber)}</span>
                        <span className="text-[#c5c2b6]">·</span>
                        <span className="truncate">{c.department}</span>
                      </div>
                      <h3 className="mt-0.5 text-[15px] font-medium text-[#0a2a3c] leading-snug line-clamp-2">
                        {c.title}
                      </h3>
                      <p className="mt-0.5 text-[13.5px] text-[#8a887d] truncate">{c.vendorName}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[#8a887d]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            c.status === 'Active' ? 'bg-emerald-500' :
                            c.status === 'Expiring' ? 'bg-amber-500' :
                            c.status === 'Expired' ? 'bg-rose-500' :
                            c.status === 'Terminated' ? 'bg-red-500' :
                            c.status === 'In Renewal' ? 'bg-sky-500' :
                            c.status === 'Draft' ? 'bg-slate-400' :
                            c.status === 'Archived' ? 'bg-indigo-400' :
                            'bg-slate-400'
                          }`} />
                          {c.status}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-[#c5c2b6]" />
                          {c.endDate}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`text-[13px] font-medium tabular-nums whitespace-nowrap ${
                        days <= 0 ? 'text-rose-600' : days <= 30 ? 'text-amber-600' : 'text-[#0a2a3c]/80'
                      }`}>
                        {daysLabel}
                      </span>
                      <span className="mt-2 flex justify-end text-[#8a887d]">
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                );
              })}
              {processedContracts.length === 0 && (
                <div className="py-14 text-center px-4">
                  <AlertCircle className="h-6 w-6 text-[#c5c2b6] mx-auto" />
                  <p className="mt-2 text-[15px] font-medium text-[#0a2a3c]/70">No contracts match these filters</p>
                  <p className="mt-1 text-[14px] text-[#8a887d]">Clear the search or filters to see all contracts.</p>
                </div>
              )}
            </div>
          </div>

          <div className="hidden xl:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f7f5ef] border-b border-[#e3dfd4] text-[13px] font-medium text-[#8a887d] tracking-[0.06em] uppercase">
                  <th className="py-2.5 px-4 w-10 text-center">
                    <input 
                      type="checkbox" 
                      checked={processedContracts.length > 0 && selectedIds.length === processedContracts.length}
                      onChange={handleSelectAll}
                      className="rounded accent-[#0a2a3c] cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3 cursor-pointer select-none" onClick={() => handleSort('referenceNumber')}>
                    <div className="flex items-center gap-1">
                      Reference <ArrowUpDown className="h-3 w-3 text-[#c5c2b6]" />
                    </div>
                  </th>
                  <th className="py-2.5 px-4 cursor-pointer select-none" onClick={() => handleSort('title')}>
                    <div className="flex items-center gap-1">
                      Title <ArrowUpDown className="h-3 w-3 text-[#c5c2b6]" />
                    </div>
                  </th>
                  <th className="py-2.5 px-4 cursor-pointer select-none" onClick={() => handleSort('vendorName')}>
                    <div className="flex items-center gap-1">
                      Partner <ArrowUpDown className="h-3 w-3 text-[#c5c2b6]" />
                    </div>
                  </th>
                  <th className="py-2.5 px-4 text-right cursor-pointer select-none" onClick={() => handleSort('endDate')}>
                    <div className="flex items-center gap-1 justify-end">
                      Days left <ArrowUpDown className="h-3 w-3 text-[#c5c2b6]" />
                    </div>
                  </th>
                  <th className="py-2.5 px-4 cursor-pointer select-none" onClick={() => handleSort('endDate')}>
                    <div className="flex items-center gap-1">
                      Expiry <ArrowUpDown className="h-3 w-3 text-[#c5c2b6]" />
                    </div>
                  </th>
                  <th className="py-2.5 px-4 cursor-pointer select-none text-center" onClick={() => handleSort('status')}>
                    <div className="flex items-center gap-1 justify-center">
                      Status <ArrowUpDown className="h-3 w-3 text-[#c5c2b6]" />
                    </div>
                  </th>
                  <th className="py-2.5 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3dfd4]/60 text-[14.5px]">
                {processedContracts.map((c) => {
                  const isSelected = selectedIds.includes(c.id);
                  const isBeingPreviewed = previewId === c.id;
                  return (
                    <tr 
                      key={c.id} 
                      className={`transition-colors cursor-pointer ${
                        isBeingPreviewed ? 'bg-[#f7f5ef] shadow-[inset_2px_0_0_0_#c5a059]' : isSelected ? 'bg-[#f2f0e9]' : 'hover:bg-[#f7f5ef]'
                      }`}
                      onClick={() => setPreviewId(isBeingPreviewed ? null : c.id)}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <input 
                          type="checkbox" 
                          checked={isSelected}
                          onChange={(e) => handleSelectOne(c.id, e.target.checked)}
                          className="rounded accent-[#0a2a3c] cursor-pointer"
                        />
                      </td>

                      {/* Ref code column */}
                      <td className="py-3 px-3 font-mono text-[13.5px] text-[#0a2a3c]/70 whitespace-nowrap">
                        {shortReference(c.referenceNumber)}
                      </td>

                      {/* Title and details */}
                      <td className="py-3 px-4 max-w-sm">
                        <div className="space-y-1">
                          <span className="line-clamp-1 font-medium text-[#0a2a3c]">{c.title}</span>
                          <span className="text-[13.5px] text-[#8a887d] flex items-center gap-1.5">
                            <span className="px-1.5 py-px bg-[#f2f0e9] rounded text-[#0a2a3c]/70">{c.department}</span>
                            <span className="text-[#c5c2b6]">·</span>
                            <span className="truncate">{c.category}</span>
                          </span>
                        </div>
                      </td>

                      {/* Vendor */}
                      <td className="py-3 px-4 text-[#0a2a3c]/70">
                        {c.vendorName}
                      </td>

                      {/* Days Remaining */}
                      <td className={`py-3 px-4 text-right font-medium tabular-nums whitespace-nowrap ${
                        calculateDaysRemaining(c.endDate) <= 0 ? 'text-rose-600' : calculateDaysRemaining(c.endDate) <= 30 ? 'text-amber-600' : 'text-[#0a2a3c]'
                      }`}>
                        {(() => {
                          const d = calculateDaysRemaining(c.endDate);
                          if (d < 0) return `${Math.abs(d)}d overdue`;
                          if (d === 0) return 'Today';
                          return `${d} days`;
                        })()}
                      </td>

                      {/* End Date with relative coloring */}
                      <td className="py-3 px-4 font-mono text-[13.5px] text-[#0a2a3c]/60 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#c5c2b6]" />
                          <span>{c.endDate}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            c.status === 'Active' ? 'bg-emerald-500' :
                            c.status === 'Expiring' ? 'bg-amber-500' :
                            c.status === 'Expired' ? 'bg-rose-500' :
                            c.status === 'Terminated' ? 'bg-red-500' :
                            c.status === 'In Renewal' ? 'bg-sky-500' :
                            c.status === 'Draft' ? 'bg-slate-400' :
                            c.status === 'Archived' ? 'bg-indigo-400' :
                            'bg-slate-400'
                          }`} />
                          <span className="text-[14px] text-[#0a2a3c]/80">{c.status}</span>
                        </div>
                      </td>

                      {/* Action buttons */}
                      <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button 
                            onClick={() => onNavigate('ContractDetails', c.id)}
                            className="p-1.5 hover:bg-[#f2f0e9] text-[#8a887d] hover:text-[#0a2a3c] rounded-md transition-colors cursor-pointer"
                            title="Open contract"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {processedContracts.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-14 text-center">
                      <div className="space-y-1.5">
                        <AlertCircle className="h-6 w-6 text-[#c5c2b6] mx-auto" />
                        <p className="text-[15px] font-medium text-[#0a2a3c]/70">No contracts match these filters</p>
                        <p className="text-[14px] text-[#8a887d]">Clear the search or filters to see all contracts.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Count bar */}
          <div className="px-4 py-2.5 border-t border-[#e3dfd4] text-[14px] text-[#8a887d]">
            Showing <span className="tabular-nums text-[#0a2a3c]/70">{processedContracts.length}</span> of <span className="tabular-nums text-[#0a2a3c]/70">{contracts.length}</span> contracts
          </div>
        </div>

        {/* Floating Quick Preview Drawer on Side */}
        <AnimatePresence>
          {previewId && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="xl:col-span-1 bg-white rounded-lg border border-[#e3dfd4] p-4 space-y-4 xl:sticky xl:top-4"
            >
              {(() => {
                const previewContract = contracts.find(c => c.id === previewId);
                if (!previewContract) return null;
                const daysLeft = calculateDaysRemaining(previewContract.endDate);
                return (
                  <>
                    <div className="flex items-center justify-between border-b border-[#e3dfd4] pb-3">
                      <h3 className="text-[14.5px] font-semibold text-[#0a2a3c]">Overview</h3>
                      <button 
                        onClick={() => setPreviewId(null)}
                        className="p-1 -m-1 hover:bg-[#f2f0e9] text-[#8a887d] hover:text-[#0a2a3c] rounded-md transition-colors cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div>
                      <span className="text-[13px] font-mono text-[#8a887d]">{previewContract.referenceNumber}</span>
                      <h4 className="text-[16.5px] font-semibold text-[#0a2a3c] mt-1 leading-snug">{previewContract.title}</h4>
                    </div>

                    <div className="grid grid-cols-2 gap-3 py-3 border-y border-[#e3dfd4]">
                      <div>
                        <span className="text-[13px] text-[#8a887d]">Department</span>
                        <p className="text-[15px] font-medium text-[#0a2a3c] mt-0.5">{previewContract.department}</p>
                      </div>
                      <div>
                        <span className="text-[13px] text-[#8a887d]">Risk level</span>
                        <p className={`text-[15px] font-medium mt-0.5 ${previewContract.riskLevel === 'High' ? 'text-rose-600' : 'text-amber-600'}`}>{previewContract.riskLevel}</p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[13px] text-[#8a887d]">Partner</span>
                      <p className="text-[15px] font-medium text-[#0a2a3c]">{previewContract.vendorName}</p>
                      <p className="text-[14px] text-[#8a887d] leading-relaxed line-clamp-3 pt-0.5">{previewContract.description}</p>
                    </div>

                    <div className="rounded-md bg-[#f7f5ef] border border-[#e3dfd4] px-3 py-2.5 flex items-center justify-between">
                      <span className="text-[14px] text-[#8a887d]">Days left</span>
                      <span className={`text-[18.5px] font-semibold tabular-nums ${
                        daysLeft <= 0 ? 'text-rose-600' : daysLeft <= 30 ? 'text-amber-600' : 'text-[#0a2a3c]'
                      }`}>
                        {daysLeft < 0 ? `${Math.abs(daysLeft)} overdue` : daysLeft === 0 ? 'Today' : daysLeft}
                      </span>
                    </div>

                    {previewContract.managerEmail && (
                      <div className="flex items-center justify-between gap-3 text-[13.5px]">
                        <span className="text-[#8a887d] shrink-0">Manager</span>
                        <span className="font-mono text-[#0a2a3c]/80 truncate">{previewContract.managerEmail}</span>
                      </div>
                    )}

                    <div className="border-t border-[#e3dfd4] pt-3 space-y-1.5 text-[14px]">
                      <div className="flex justify-between">
                        <span className="text-[#8a887d]">Start</span>
                        <span className="font-mono tabular-nums text-[#0a2a3c]/70">{previewContract.startDate}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8a887d]">Expiry</span>
                        <span className="font-mono tabular-nums text-[#0a2a3c]">{previewContract.endDate}</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-1">
                      <button 
                        onClick={() => onNavigate('ContractDetails', previewContract.id)}
                        className="w-full h-10 bg-[#0a2a3c] hover:bg-[#061b26] text-white text-[14px] font-medium rounded-md transition-colors cursor-pointer"
                      >
                        Open contract
                      </button>
                      <button 
                        onClick={() => onNavigate('Calendar')}
                        className="w-full h-10 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14px] font-medium rounded-md transition-colors cursor-pointer"
                      >
                        View in calendar
                      </button>
                    </div>
                  </>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

        </div>
      </div>

      {/* Manual Add Contract Modal Dialog */}
      <AnimatePresence>
        {showAddForm && (
          <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white max-w-2xl w-full rounded-lg border border-[#e3dfd4] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              {/* Header */}
              <div className="px-5 py-3.5 flex items-center justify-between border-b border-[#e3dfd4]">
                <div>
                  <h3 className="text-[16.5px] font-semibold text-[#0a2a3c]">New contract</h3>
                  <p className="text-[14px] text-[#8a887d] mt-0.5">Add a contract to the expiry register.</p>
                </div>
                <button 
                  onClick={() => setShowAddForm(false)}
                  className="p-1 -m-1 hover:bg-[#f2f0e9] rounded-md text-[#8a887d] hover:text-[#0a2a3c] transition-colors cursor-pointer"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleCreateContract} className="p-5 overflow-y-auto space-y-4 text-[14.5px]">
                {formError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-md text-[14px] font-medium">
                    {formError}
                  </div>
                )}
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Ref Number */}
                  <div className="space-y-1">
                    <label className="text-[13.5px] font-medium text-[#6f6d64]">Reference number *</label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. CEMS/PROC-FD/DRIL-4192/2026"
                      value={newRef}
                      onChange={(e) => setNewRef(e.target.value)}
                      className="input"
                    />
                  </div>

                  {/* Title */}
                  <div className="space-y-1">
                    <label className="text-[13.5px] font-medium text-[#6f6d64]">Title *</label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. Drilling Rig Services - Rig-85"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="input"
                    />
                  </div>

                  {/* Vendor Name */}
                  <div className="space-y-1">
                    <label className="text-[13.5px] font-medium text-[#6f6d64]">Partner *</label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. Sinopec Drilling PK"
                      value={newVendor}
                      onChange={(e) => setNewVendor(e.target.value)}
                      className="input"
                    />
                  </div>

                  {/* Department */}
                  <div className="space-y-1">
                    <label className="text-[13.5px] font-medium text-[#6f6d64]">Department *</label>
                    <select 
                      value={newDept}
                      onChange={(e) => setNewDept(e.target.value)}
                      className="input"
                    >
                      <option value="Drilling">Drilling</option>
                      <option value="Production">Production</option>
                      <option value="Exploration">Exploration</option>
                      <option value="HSE (Health, Safety, Env)">HSE (Health, Safety, Env)</option>
                      <option value="Logistics">Logistics</option>
                      <option value="Procurement">Procurement</option>
                    </select>
                  </div>

                  {/* Manager Alert Email */}
                  <div className="space-y-1">
                    <label className="text-[13.5px] font-medium text-[#6f6d64]">Manager email</label>
                    <input 
                      type="email"
                      placeholder="e.g. ops.manager@cems.example"
                      value={newManagerEmail}
                      onChange={(e) => setNewManagerEmail(e.target.value)}
                      className="input"
                    />
                  </div>

                  {/* Risk Level */}
                  <div className="space-y-1">
                    <label className="text-[13.5px] font-medium text-[#6f6d64]">Risk level *</label>
                    <select 
                      value={newRisk}
                      onChange={(e) => setNewRisk(e.target.value as RiskLevel)}
                      className="input"
                    >
                      <option value="Low">Low Risk</option>
                      <option value="Medium">Medium Risk</option>
                      <option value="High">High Risk</option>
                    </select>
                  </div>

                  {/* Start Date */}
                  <div className="space-y-1">
                    <label className="text-[13.5px] font-medium text-[#6f6d64]">Start date *</label>
                    <input 
                      type="date"
                      required
                      value={newStart}
                      onChange={(e) => setNewStart(e.target.value)}
                      className="input"
                    />
                  </div>

                  {/* End Date */}
                  <div className="space-y-1">
                    <label className="text-[13.5px] font-medium text-[#6f6d64]">Expiry date *</label>
                    <input 
                      type="date"
                      required
                      value={newEnd}
                      onChange={(e) => setNewEnd(e.target.value)}
                      className="input"
                    />
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-1">
                  <label className="text-[13.5px] font-medium text-[#6f6d64]">Procurement category</label>
                  <input 
                    type="text"
                    placeholder="e.g. Civil Works, Consumables & Chemicals"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="input"
                  />
                </div>

                {/* Description */}
                <div className="space-y-1">
                  <label className="text-[13.5px] font-medium text-[#6f6d64]">Scope of work</label>
                  <textarea 
                    placeholder="Summary of contract bounds, deliverables and safety requirements…"
                    rows={3}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="input"
                  ></textarea>
                </div>

                {/* Footer Buttons */}
                <div className="pt-4 border-t border-[#e3dfd4] flex justify-end gap-2">
                  <button 
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="h-10 px-3 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] font-medium rounded-md transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="h-10 px-3.5 bg-[#0a2a3c] hover:bg-[#061b26] text-white font-medium rounded-md transition-colors cursor-pointer"
                  >
                    Save contract
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
