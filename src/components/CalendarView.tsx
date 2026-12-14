import React, { useState, useMemo } from 'react';
import { 
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, 
  CheckCircle
} from 'lucide-react';
import { Contract } from '../types';
import { calculateDaysRemaining, getTodayDateStr } from '../utils/dateUtils';

interface CalendarViewProps {
  contracts: Contract[];
  onNavigate: (page: string, selectedContractId?: string) => void;
}

export default function CalendarView({ contracts, onNavigate }: CalendarViewProps) {
  const todayStr = getTodayDateStr();
  const [todayYear, todayMonth, todayDay] = todayStr.split('-').map(Number);

  const [displayYear, setDisplayYear] = useState<number>(todayYear);
  const [displayMonth, setDisplayMonth] = useState<number>(todayMonth - 1); // 0-indexed JS month
  const [selectedDay, setSelectedDay] = useState<number | null>(todayDay);
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');

  const daysInMonth = useMemo(() => new Date(displayYear, displayMonth + 1, 0).getDate(), [displayYear, displayMonth]);
  const startDayOfWeek = useMemo(() => new Date(displayYear, displayMonth, 1).getDay(), [displayYear, displayMonth]);
  const monthLabel = useMemo(
    () => new Date(displayYear, displayMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    [displayYear, displayMonth]
  );

  const handlePrevMonth = () => {
    setSelectedDay(null);
    if (displayMonth === 0) {
      setDisplayYear(y => y - 1);
      setDisplayMonth(11);
    } else {
      setDisplayMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDay(null);
    if (displayMonth === 11) {
      setDisplayYear(y => y + 1);
      setDisplayMonth(0);
    } else {
      setDisplayMonth(m => m + 1);
    }
  };

  // Map contracts to calendar days in the currently viewed month
  const contractExpiriesByDay = useMemo(() => {
    const mapping: { [key: number]: Contract[] } = {};
    const targetYear = String(displayYear);
    const targetMonth = String(displayMonth + 1).padStart(2, '0');

    contracts.forEach(c => {
      const dateParts = c.endDate.split('-');
      if (dateParts[0] === targetYear && dateParts[1] === targetMonth) {
        const day = parseInt(dateParts[2], 10);
        if (!isNaN(day)) {
          if (!mapping[day]) {
            mapping[day] = [];
          }
          mapping[day].push(c);
        }
      }
    });
    return mapping;
  }, [contracts, displayYear, displayMonth]);

  const calendarCells = useMemo(() => {
    const cells: Array<{ dayNum: number | null; isCurrentMonth: boolean; contracts: Contract[] }> = [];
    for (let i = 0; i < startDayOfWeek; i++) {
      cells.push({ dayNum: null, isCurrentMonth: false, contracts: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ 
        dayNum: d, 
        isCurrentMonth: true,
        contracts: contractExpiriesByDay[d] || []
      });
    }
    return cells;
  }, [contractExpiriesByDay, startDayOfWeek, daysInMonth]);

  const selectedDayContracts = selectedDay ? contractExpiriesByDay[selectedDay] || [] : [];
  const upcomingExpiriesSorted = useMemo(() => {
    return [...contracts]
      .map(c => ({ ...c, daysRemaining: calculateDaysRemaining(c.endDate) }))
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [contracts]);

  return (
    <div id="calendar-view" className="space-y-5">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[#0a2a3c]">Expiry calendar</h1>
          <p className="mt-1.5 text-[15px] text-[#8a887d]">Renewal dates by month.</p>
        </div>

        {/* View toggle */}
        <div className="flex bg-[#f2f0e9] p-0.5 rounded-md border border-[#e3dfd4] text-[14px]">
          <button 
            onClick={() => setViewMode('month')} 
            className={`px-3 h-9 rounded-[5px] transition-colors cursor-pointer ${viewMode === 'month' ? 'bg-white text-[#0a2a3c] shadow-xs font-medium' : 'text-[#8a887d] hover:text-[#0a2a3c]'}`}
          >
            Month
          </button>
          <button 
            onClick={() => setViewMode('week')} 
            className={`px-3 h-9 rounded-[5px] transition-colors cursor-pointer ${viewMode === 'week' ? 'bg-white text-[#0a2a3c] shadow-xs font-medium' : 'text-[#8a887d] hover:text-[#0a2a3c]'}`}
          >
            30 days
          </button>
          <button 
            onClick={() => setViewMode('agenda')} 
            className={`px-3 h-9 rounded-[5px] transition-colors cursor-pointer ${viewMode === 'agenda' ? 'bg-white text-[#0a2a3c] shadow-xs font-medium' : 'text-[#8a887d] hover:text-[#0a2a3c]'}`}
          >
            Agenda
          </button>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
        
        {/* Calendar */}
        <div className="xl:col-span-2 bg-white p-4 rounded-lg border border-[#e3dfd4] space-y-3">
          
          {/* Month controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[15.5px] font-semibold text-[#0a2a3c]">{monthLabel}</span>
              {displayYear === todayYear && displayMonth === todayMonth - 1 && (
                <span className="text-[12.5px] bg-[#f2f0e9] text-[#8a887d] px-1.5 py-0.5 rounded">This month</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button 
                onClick={handlePrevMonth}
                className="h-9 w-9 flex items-center justify-center border border-[#e3dfd4] rounded-md text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
                title="Previous month"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button 
                onClick={() => {
                  setDisplayYear(todayYear);
                  setDisplayMonth(todayMonth - 1);
                  setSelectedDay(todayDay);
                }}
                className="h-9 px-2.5 border border-[#e3dfd4] rounded-md text-[14px] font-medium text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
              >
                Today
              </button>
              <button 
                onClick={handleNextMonth}
                className="h-9 w-9 flex items-center justify-center border border-[#e3dfd4] rounded-md text-[#0a2a3c] hover:bg-[#f2f0e9] transition-colors cursor-pointer"
                title="Next month"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Month grid */}
          {viewMode === 'month' && (
            <div>
              <div className="grid grid-cols-7 text-center text-[12.5px] font-medium text-[#8a887d] tracking-[0.06em] uppercase pb-1.5 border-b border-[#e3dfd4]">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
              </div>

              <div className="grid grid-cols-7 gap-px bg-[#e3dfd4] border border-[#e3dfd4] rounded-md overflow-hidden mt-2">
                {calendarCells.map((cell, idx) => {
                  const isToday = cell.dayNum === todayDay && displayYear === todayYear && displayMonth === todayMonth - 1;
                  const isSelected = selectedDay === cell.dayNum;
                  const hasExpiries = cell.contracts.length > 0;
                  const hasHighRisk = cell.contracts.some(c => c.riskLevel === 'High');

                  return (
                    <div 
                      key={idx}
                      onClick={() => cell.dayNum && setSelectedDay(cell.dayNum)}
                      className={`min-h-[80px] p-1.5 bg-white flex flex-col justify-between transition-colors relative ${
                        cell.dayNum ? 'cursor-pointer hover:bg-[#f7f5ef]' : ''
                      } ${isSelected ? 'shadow-[inset_0_0_0_1.5px_#c5a059]' : ''}`}
                    >
                      <div className="flex justify-between items-center">
                        <span className={`text-[13.5px] tabular-nums ${
                          isToday ? 'px-1.5 py-0.5 bg-[#0a2a3c] text-white rounded-md font-medium' : 'text-[#0a2a3c]/70'
                        }`}>
                          {cell.dayNum || ''}
                        </span>
                        
                        {hasExpiries && (
                          <span className={`h-1.5 w-1.5 rounded-full ${hasHighRisk ? 'bg-rose-500' : 'bg-amber-500'}`} />
                        )}
                      </div>

                      <div className="space-y-0.5 mt-1">
                        {cell.contracts.slice(0, 2).map(c => (
                          <div 
                            key={c.id} 
                            className="text-[12px] px-1 py-px rounded bg-[#f2f0e9] text-[#0a2a3c]/70 truncate"
                          >
                            {c.referenceNumber.split('/').pop()}
                          </div>
                        ))}
                        {cell.contracts.length > 2 && (
                          <span className="text-[11.5px] text-[#8a887d] pl-1">+{cell.contracts.length - 2}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 30-day / agenda list */}
          {viewMode !== 'month' && (
            <div className="space-y-2 pt-1">
              <h3 className="text-[13.5px] font-medium uppercase tracking-[0.06em] text-[#8a887d]">
                {viewMode === 'week' ? 'Expiring within 30 days' : 'All renewals'}
              </h3>
              <div className="divide-y divide-[#e3dfd4]/70">
                {upcomingExpiriesSorted
                  .filter(c => viewMode === 'agenda' ? true : c.daysRemaining <= 30)
                  .map(c => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-[14.5px]">
                    <div className="min-w-0">
                      <h4 className="font-medium text-[#0a2a3c] truncate">{c.title}</h4>
                      <p className="text-[13.5px] text-[#8a887d] mt-0.5 tabular-nums">
                        {c.endDate} · {c.daysRemaining < 0 ? `${Math.abs(c.daysRemaining)} days overdue` : `${c.daysRemaining} days left`}
                      </p>
                    </div>
                    <button 
                      onClick={() => onNavigate('ContractDetails', c.id)}
                      className="h-9 px-2.5 shrink-0 bg-white border border-[#e3dfd4] text-[#0a2a3c] text-[14px] font-medium rounded-md hover:bg-[#f2f0e9] transition-colors cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Side panels */}
        <div className="space-y-4">
          
          {/* Selected day */}
          <div className="bg-white p-4 rounded-lg border border-[#e3dfd4] space-y-3">
            <div className="flex justify-between items-center border-b border-[#e3dfd4] pb-2.5">
              <h3 className="text-[14.5px] font-semibold text-[#0a2a3c]">
                {selectedDay ? new Date(displayYear, displayMonth, selectedDay).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select a date'}
              </h3>
              <CalendarIcon className="h-3.5 w-3.5 text-[#8a887d]" />
            </div>

            <div className="space-y-2">
              {selectedDayContracts.length > 0 ? (
                selectedDayContracts.map(c => {
                  const daysRemaining = calculateDaysRemaining(c.endDate);
                  return (
                    <div key={c.id} className="p-2.5 bg-[#f7f5ef] border border-[#e3dfd4] rounded-md space-y-2">
                      <div>
                        <span className="text-[12.5px] font-mono text-[#8a887d]">{c.referenceNumber}</span>
                        <h4 className="text-[14.5px] font-medium text-[#0a2a3c] leading-snug mt-0.5">{c.title}</h4>
                      </div>

                      <div className="flex justify-between items-center text-[13.5px] border-t border-[#e3dfd4] pt-1.5">
                        <span className="text-[#8a887d] truncate">{c.vendorName}</span>
                        <span className={`tabular-nums font-medium ${
                          daysRemaining <= 0 ? 'text-rose-600' : daysRemaining <= 30 ? 'text-amber-600' : 'text-[#0a2a3c]'
                        }`}>
                          {daysRemaining < 0 ? `${Math.abs(daysRemaining)}d overdue` : `${daysRemaining}d left`}
                        </span>
                      </div>

                      <button 
                        onClick={() => onNavigate('ContractDetails', c.id)}
                        className="w-full h-9 bg-[#0a2a3c] hover:bg-[#061b26] text-white font-medium text-[13.5px] rounded-md transition-colors cursor-pointer"
                      >
                        Open contract
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-7 space-y-1.5">
                  <CheckCircle className="h-5 w-5 text-[#c5c2b6] mx-auto" />
                  <p className="text-[14px] text-[#8a887d]">No expiries on this date.</p>
                </div>
              )}
            </div>
          </div>

          {/* Legend */}
          <div className="bg-white p-4 rounded-lg border border-[#e3dfd4] space-y-2">
            <h3 className="text-[13.5px] font-medium uppercase tracking-[0.06em] text-[#8a887d] pb-1">Legend</h3>
            <div className="flex items-center gap-2 text-[14px] text-[#0a2a3c]/80">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> High-risk expiry
            </div>
            <div className="flex items-center gap-2 text-[14px] text-[#0a2a3c]/80">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Other expiry
            </div>
            <div className="flex items-center gap-2 text-[14px] text-[#0a2a3c]/80">
              <span className="h-4 w-4 rounded bg-[#0a2a3c]" /> Today
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
