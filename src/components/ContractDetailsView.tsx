import React, { useState } from 'react';
import {
  ArrowLeft, FileText, AlertTriangle, Check, Paperclip, Send, Clock
} from 'lucide-react';
import { Contract, ContractStatus, Document, Note, Milestone as ContractMilestone } from '../types';
import { calculateDaysRemaining, getTodayDateStr } from '../utils/dateUtils';

/** Local timestamp shown in notes and contract history: YYYY-MM-DD HH:mm. */
function formatLocalTimestamp(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

interface ContractDetailsViewProps {
  contractId: string;
  contracts: Contract[];
  onUpdateContract: (updatedContract: Contract) => void;
  onBack: () => void;
}

export default function ContractDetailsView({ contractId, contracts, onUpdateContract, onBack }: ContractDetailsViewProps) {
  const contract = contracts.find(c => c.id === contractId);

  if (!contract) {
    return (
      <div className="space-y-3 rounded-lg border border-[#e3dfd4] bg-white p-8 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
        <h3 className="text-[16.5px] font-semibold text-[#0a2a3c]">Contract not found</h3>
        <p className="text-[14.5px] text-[#8a887d]">Reference "{contractId}" does not exist in the register.</p>
        <button onClick={onBack} className="h-10 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer">
          Back to contracts
        </button>
      </div>
    );
  }

  // State for adding elements
  const [activeTab, setActiveTab] = useState<'overview' | 'milestones' | 'documents' | 'history'>('overview');
  const [newNoteText, setNewNoteText] = useState('');
  const [noteAuthor, setNoteAuthor] = useState('Authorized Operator');

  // Document metadata-only record state (no files are uploaded or stored)
  const [newDocName, setNewDocName] = useState('');
  const [newDocSize, setNewDocSize] = useState('');

  // Milestone creation state
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDate, setNewMilestoneDate] = useState(() => getTodayDateStr());

  // Calculate days left
  const daysLeft = calculateDaysRemaining(contract.endDate);

  // Elapsed share of the contract term, for the term bar
  const termStart = new Date(contract.startDate).getTime();
  const termEnd = new Date(contract.endDate).getTime();
  const termProgress = contract.status === 'Expired' || contract.status === 'Terminated'
    ? 100
    : termEnd > termStart
      ? Math.max(2, Math.min(100, ((Date.now() - termStart) / (termEnd - termStart)) * 100))
      : 100;

  // Toggle milestone completion
  const handleToggleMilestone = (milestoneId: string) => {
    const updatedMilestones = contract.milestones.map(m => {
      if (m.id === milestoneId) {
        const nextState = !m.completed;
        // Append Audit Log
        const newAudit = {
          id: 'a-' + Math.random().toString().substring(2, 6),
          date: formatLocalTimestamp(),
          action: 'Milestone Updated',
          operator: 'Authorized Operator',
          details: `Milestone "${m.title}" marked as ${nextState ? 'Completed' : 'Incomplete'}.`
        };
        contract.auditLogs = [newAudit, ...contract.auditLogs];
        return { ...m, completed: nextState };
      }
      return m;
    });

    onUpdateContract({
      ...contract,
      milestones: updatedMilestones
    });
  };

  // Add a note
  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;

    const noteObj: Note = {
      id: 'note-' + Math.random().toString().substring(2, 6),
      date: formatLocalTimestamp(),
      author: noteAuthor,
      text: newNoteText.trim()
    };

    const newAudit = {
      id: 'a-' + Math.random().toString().substring(2, 6),
      date: formatLocalTimestamp(),
      action: 'Note Appended',
      operator: noteAuthor,
      details: `Operator appended custom administrative note: "${newNoteText.substring(0, 30)}..."`
    };

    onUpdateContract({
      ...contract,
      notes: [noteObj, ...contract.notes],
      auditLogs: [newAudit, ...contract.auditLogs]
    });

    setNewNoteText('');
  };

  // Adds a metadata-only document record. No file content is uploaded, copied or stored.
  const handleAddDocumentRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocName.trim()) return;

    const trimmedName = newDocName.trim().slice(0, 180);
    const trimmedSize = newDocSize.trim().slice(0, 40);
    const docObj: Document = {
      id: 'doc-' + Math.random().toString().substring(2, 6),
      name: trimmedName,
      size: trimmedSize || 'Not specified',
      uploadedAt: getTodayDateStr()
    };

    const newAudit = {
      id: 'a-' + Math.random().toString().substring(2, 6),
      date: formatLocalTimestamp(),
      action: 'Document Metadata Added',
      operator: 'Authorized Operator',
      details: `Linked metadata-only record: "${trimmedName}". No file was uploaded or stored.`
    };

    onUpdateContract({
      ...contract,
      documents: [...contract.documents, docObj],
      auditLogs: [newAudit, ...contract.auditLogs]
    });

    setNewDocName('');
    setNewDocSize('');
  };

  // Add manual milestone
  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestoneTitle.trim()) return;

    const milestoneObj: ContractMilestone = {
      id: 'm-' + Math.random().toString().substring(2, 6),
      title: newMilestoneTitle,
      date: newMilestoneDate,
      completed: false
    };

    const newAudit = {
      id: 'a-' + Math.random().toString().substring(2, 6),
      date: formatLocalTimestamp(),
      action: 'Milestone Added',
      operator: 'Authorized Operator',
      details: `Added milestone target: "${newMilestoneTitle}" with deadline ${newMilestoneDate}.`
    };

    onUpdateContract({
      ...contract,
      milestones: [...contract.milestones, milestoneObj],
      auditLogs: [newAudit, ...contract.auditLogs]
    });

    setNewMilestoneTitle('');
  };

  // Update overall contract status
  const handleStatusChange = (status: ContractStatus) => {
    const prevStatus = contract.status;
    const newAudit = {
      id: 'a-' + Math.random().toString().substring(2, 6),
      date: formatLocalTimestamp(),
      action: 'Status Shifted',
      operator: 'Authorized Operator',
      details: `Contract administrative status altered from "${prevStatus}" to "${status}".`
    };

    onUpdateContract({
      ...contract,
      status: status,
      auditLogs: [newAudit, ...contract.auditLogs]
    });
  };

  // Toggle dynamic warning alerts active
  const handleToggleReminder = (reminderId: string) => {
    const updatedReminders = contract.reminderSchedule.map(r => {
      if (r.id === reminderId) {
        return { ...r, sent: !r.sent };
      }
      return r;
    });

    onUpdateContract({
      ...contract,
      reminderSchedule: updatedReminders
    });
  };

  const statusTone =
    contract.status === 'Active' ? 'text-[#385723]' :
    contract.status === 'Expiring' ? 'text-amber-700' :
    'text-rose-700';

  const statusDot =
    contract.status === 'Active' ? 'bg-[#385723]' :
    contract.status === 'Expiring' ? 'bg-amber-500' :
    'bg-rose-500';

  const tabs: { key: typeof activeTab; label: string; count?: number }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'milestones', label: 'Milestones', count: contract.milestones.length },
    { key: 'documents', label: 'Documents', count: contract.documents.length },
    { key: 'history', label: 'History', count: contract.auditLogs.length },
  ];

  return (
    <div id="contract-details-view" className="space-y-6">

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#e3dfd4] pb-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-[#e3dfd4] bg-white text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
            title="Back to contracts"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="text-[13.5px] text-[#8a887d]">Contracts register</div>
            <h1 className="mt-0.5 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-[#0a2a3c]">
              {contract.referenceNumber}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[13.5px] text-[#8a887d]">Status</span>
          <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
          <select
            value={contract.status}
            onChange={(e) => handleStatusChange(e.target.value as ContractStatus)}
            className={`input h-10 w-auto cursor-pointer pr-7 text-[14px] font-medium ${statusTone}`}
          >
            <option value="Active">Active</option>
            <option value="Expiring">Expiring soon</option>
            <option value="Expired">Expired</option>
            <option value="Terminated">Terminated</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">

        {/* Left column */}
        <div className="space-y-6 xl:col-span-2">

          {/* Summary */}
          <div className="space-y-4 rounded-lg border border-[#e3dfd4] bg-white p-5">
            <div>
              <span className="text-[13.5px] text-[#8a887d]">{contract.category}</span>
              <h2 className="mt-1 text-[20px] font-semibold leading-snug tracking-[-0.01em] text-[#0a2a3c]">
                {contract.title}
              </h2>
            </div>

            <p className="rounded-md border border-[#e3dfd4]/70 bg-[#faf9f5] p-3 text-[14.5px] leading-relaxed text-[#0a2a3c]/80">
              {contract.description}
            </p>

            <div className="grid grid-cols-2 gap-4 pt-1 sm:grid-cols-4">
              <div>
                <div className="text-[13.5px] text-[#8a887d]">Contractor</div>
                <div className="mt-1 text-[15px] font-medium text-[#0a2a3c]">{contract.vendorName}</div>
              </div>
              <div>
                <div className="text-[13.5px] text-[#8a887d]">Risk level</div>
                <div className={`mt-1 inline-flex items-center gap-1.5 text-[15px] font-medium ${contract.riskLevel === 'High' ? 'text-rose-600' : 'text-[#0a2a3c]'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${contract.riskLevel === 'High' ? 'bg-rose-500' : contract.riskLevel === 'Medium' ? 'bg-amber-500' : 'bg-[#385723]'}`} />
                  {contract.riskLevel}
                </div>
              </div>
              <div>
                <div className="text-[13.5px] text-[#8a887d]">Department</div>
                <div className="mt-1 text-[15px] font-medium text-[#0a2a3c]">{contract.department}</div>
              </div>
              <div>
                <div className="text-[13.5px] text-[#8a887d]">Time to expiry</div>
                <div className={`mt-1 text-[15px] font-medium tabular ${daysLeft <= 0 ? 'text-rose-600' : daysLeft <= 30 ? 'text-amber-600' : 'text-[#0a2a3c]'}`}>
                  {daysLeft < 0 ? `${Math.abs(daysLeft)} days ago` : daysLeft === 0 ? 'Expires today' : `${daysLeft} days`}
                </div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-5 border-b border-[#e3dfd4] text-[14.5px]">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`-mb-px border-b-2 pb-2.5 transition-colors cursor-pointer ${
                  activeTab === tab.key
                    ? 'border-[#0a2a3c] font-medium text-[#0a2a3c]'
                    : 'border-transparent text-[#8a887d] hover:text-[#0a2a3c]'
                }`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className="ml-1.5 text-[13.5px] text-[#8a887d] tabular">{tab.count}</span>
                )}
              </button>
            ))}
          </div>

          {/* Overview / Notes */}
          {activeTab === 'overview' && (
            <div className="space-y-4 rounded-lg border border-[#e3dfd4] bg-white p-5">
              <h3 className="text-[15.5px] font-semibold text-[#0a2a3c]">Notes</h3>

              <form onSubmit={handleAddNote} className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={noteAuthor}
                  onChange={(e) => setNoteAuthor(e.target.value)}
                  className="input w-auto cursor-pointer"
                >
                  <option value="Authorized Operator">Authorized Operator</option>
                  <option value="GM Drilling Operations">GM Drilling Operations</option>
                  <option value="Senior Legal Auditor">Senior Legal Auditor</option>
                  <option value="Plant Manager Uch II">Plant Manager Uch II</option>
                </select>

                <input
                  type="text"
                  required
                  placeholder="Add a note to this record"
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  className="input flex-1"
                />

                <button type="submit" className="flex h-10 items-center justify-center gap-1.5 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer">
                  <Send className="h-3 w-3" /> Post
                </button>
              </form>

              <div className="divide-y divide-[#e3dfd4]">
                {contract.notes.map((n, idx) => (
                  <div key={n.id || idx} className="space-y-1 py-3 first:pt-1 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[14.5px] font-medium text-[#0a2a3c]">{n.author}</span>
                      <span className="font-mono text-[13px] tabular text-[#8a887d]">{n.date}</span>
                    </div>
                    <p className="text-[14.5px] leading-relaxed text-[#0a2a3c]/70">{n.text}</p>
                  </div>
                ))}
                {contract.notes.length === 0 && (
                  <p className="py-6 text-center text-[14.5px] text-[#8a887d]">No notes on this contract yet.</p>
                )}
              </div>
            </div>
          )}

          {/* Milestones */}
          {activeTab === 'milestones' && (
            <div className="space-y-4 rounded-lg border border-[#e3dfd4] bg-white p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[15.5px] font-semibold text-[#0a2a3c]">Milestones</h3>
                <span className="text-[13.5px] text-[#8a887d]">Marking one complete writes to the history log</span>
              </div>

              <form onSubmit={handleAddMilestone} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Milestone title"
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  className="input sm:col-span-2"
                />
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={newMilestoneDate}
                    onChange={(e) => setNewMilestoneDate(e.target.value)}
                    className="input flex-1"
                  />
                  <button type="submit" className="h-10 shrink-0 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer">
                    Add
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {contract.milestones.map((m) => (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 transition-colors ${
                      m.completed ? 'border-[#e3dfd4] bg-[#faf9f5]' : 'border-[#e3dfd4] bg-white'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        onClick={() => handleToggleMilestone(m.id)}
                        aria-label={m.completed ? 'Mark incomplete' : 'Mark complete'}
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                          m.completed ? 'border-[#0a2a3c] bg-[#0a2a3c] text-white' : 'border-[#cdc7b8] bg-white text-transparent hover:border-[#c5a059]'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <div className="min-w-0">
                        <p className={`truncate text-[14.5px] font-medium ${m.completed ? 'text-[#8a887d] line-through' : 'text-[#0a2a3c]'}`}>{m.title}</p>
                        <p className="mt-0.5 font-mono text-[13px] tabular text-[#8a887d]">{m.date}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[13.5px] text-[#8a887d]">
                      {m.completed ? 'Completed' : 'Pending'}
                    </span>
                  </div>
                ))}
                {contract.milestones.length === 0 && (
                  <p className="py-6 text-center text-[14.5px] text-[#8a887d]">No milestones recorded.</p>
                )}
              </div>
            </div>
          )}

          {/* Documents */}
          {activeTab === 'documents' && (
            <div className="space-y-4 rounded-lg border border-[#e3dfd4] bg-white p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[15.5px] font-semibold text-[#0a2a3c]">Documents (metadata only)</h3>
                <span className="text-[13.5px] text-[#8a887d]">Reference labels, not stored files</span>
              </div>

              <p className="rounded-md border border-[#e3dfd4] bg-[#fbfaf6] px-3 py-2 text-[13px] leading-relaxed text-[#5f5c52]">
                CEMS stores document names and labels only. It does not upload, open, download or store file contents.
                Keep the actual contract files in your own document system.
              </p>

              <form onSubmit={handleAddDocumentRecord} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  maxLength={180}
                  placeholder="Document name or file reference"
                  aria-label="Document name or file reference"
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  className="input sm:col-span-2"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Label, e.g. 2.4 MB"
                    aria-label="Optional size label"
                    value={newDocSize}
                    onChange={(e) => setNewDocSize(e.target.value)}
                    className="input flex-1"
                  />
                  <button type="submit" className="flex h-10 shrink-0 items-center gap-1 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer">
                    <Paperclip className="h-3 w-3" /> Add record
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[#e3dfd4]">
                {contract.documents.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="rounded-md bg-[#f2f0e9] p-1.5 text-[#8a887d]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="block truncate text-[14.5px] font-medium text-[#0a2a3c]">{doc.name}</span>
                        <span className="font-mono text-[13px] tabular text-[#8a887d]">Added {doc.uploadedAt} &middot; {doc.size}</span>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#e3dfd4] bg-[#fbfaf6] px-2 py-0.5 text-[12px] text-[#8a887d]">
                      No file stored
                    </span>
                  </div>
                ))}
                {contract.documents.length === 0 && (
                  <p className="py-6 text-center text-[14.5px] text-[#8a887d]">No document metadata records.</p>
                )}
              </div>
            </div>
          )}

          {/* History */}
          {activeTab === 'history' && (
            <div className="space-y-4 rounded-lg border border-[#e3dfd4] bg-white p-5">
              <h3 className="text-[15.5px] font-semibold text-[#0a2a3c]">History</h3>

              <div className="relative space-y-4 border-l border-[#e3dfd4] pl-4">
                {contract.auditLogs.map((log) => (
                  <div key={log.id} className="relative">
                    <div className="absolute -left-[21px] top-1 h-2 w-2 rounded-full border-2 border-white bg-[#c5a059]"></div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[14.5px] font-medium text-[#0a2a3c]">{log.action}</span>
                      <span className="shrink-0 font-mono text-[13px] tabular text-[#8a887d]">{log.date}</span>
                    </div>
                    <p className="mt-0.5 text-[14.5px] leading-relaxed text-[#0a2a3c]/70">{log.details}</p>
                    <p className="mt-0.5 text-[13px] text-[#8a887d]">{log.operator}</p>
                  </div>
                ))}
                {contract.auditLogs.length === 0 && (
                  <p className="py-6 text-center text-[14.5px] text-[#8a887d]">No activity recorded.</p>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Right column */}
        <div className="space-y-5">

          {/* Term */}
          <div className="space-y-4 rounded-lg bg-[#0a2a3c] p-5 text-white">
            <div className="text-[13.5px] text-white/50">Contract term</div>

            <div>
              {contract.status === 'Terminated' ? (
                <div className="text-[28px] font-semibold leading-none tracking-[-0.02em] text-rose-300">Terminated</div>
              ) : contract.status === 'Expired' || daysLeft <= 0 ? (
                <div className="text-[28px] font-semibold leading-none tracking-[-0.02em] text-rose-300">Expired</div>
              ) : (
                <div className="text-[32px] font-semibold leading-none tracking-[-0.02em] tabular">
                  {daysLeft}
                  <span className="ml-1.5 text-[13.5px] font-normal text-white/50">days left</span>
                </div>
              )}
              <p className="mt-1.5 text-[13.5px] text-white/50">
                {contract.status === 'Terminated'
                  ? 'Closed before the scheduled end date.'
                  : contract.status === 'Expired' || daysLeft <= 0
                    ? `${Math.abs(daysLeft)} days past the expiry date.`
                    : daysLeft <= 30
                      ? 'Renewal decision required.'
                      : 'No action required.'}
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between font-mono text-[13px] tabular text-white/50">
                <span>{contract.startDate}</span>
                <span>{contract.endDate}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full ${
                    contract.status === 'Active' ? 'bg-[#c5a059]' :
                    contract.status === 'Expiring' ? 'bg-amber-400' :
                    'bg-rose-500'
                  }`}
                  style={{ width: `${termProgress}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* Reminder schedule */}
          <div className="space-y-3 rounded-lg border border-[#e3dfd4] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[15.5px] font-semibold text-[#0a2a3c]">Reminder schedule</h3>
                <p className="mt-0.5 text-[13.5px] text-[#8a887d]">Local checkpoints before expiry; CEMS does not send email</p>
              </div>
              <Clock className="h-4 w-4 shrink-0 text-[#8a887d]" />
            </div>

            <div className="divide-y divide-[#e3dfd4]">
              {contract.reminderSchedule.map((rem) => {
                const daysRemaining = calculateDaysRemaining(contract.endDate);
                const isTriggered = daysRemaining <= rem.daysBefore;
                return (
                  <div key={rem.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <div>
                      <span className="block text-[14.5px] text-[#0a2a3c]">
                        {rem.daysBefore === 0 ? 'On expiry day' : `${rem.daysBefore} days before`}
                      </span>
                      <span className={`mt-0.5 inline-flex items-center gap-1.5 text-[13.5px] ${isTriggered && !rem.sent ? 'text-amber-700' : 'text-[#8a887d]'}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${
                          isTriggered ? (rem.sent ? 'bg-[#385723]' : 'bg-amber-500') : 'bg-[#c9c5b8]'
                        }`} />
                        {isTriggered ? (rem.sent ? 'Reviewed' : 'Due') : 'Scheduled'}
                      </span>
                    </div>
                    <button
                      onClick={() => handleToggleReminder(rem.id)}
                      className={`flex h-6 w-6 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        rem.sent
                          ? 'border-[#0a2a3c] bg-[#0a2a3c] text-white'
                          : 'border-[#e3dfd4] bg-white text-[#cdc7b8] hover:text-[#8a887d]'
                      }`}
                      title="Toggle checkpoint reviewed state"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Contractor */}
          <div className="space-y-3 rounded-lg border border-[#e3dfd4] bg-white p-5">
            <h3 className="text-[15.5px] font-semibold text-[#0a2a3c]">Contractor</h3>
            <div>
              <p className="text-[15px] font-medium text-[#0a2a3c]">{contract.vendorName}</p>
              <p className="mt-1 text-[14px] leading-relaxed text-[#8a887d]">
                Primary contractor of record for {contract.department}.
              </p>
            </div>
            <div className="flex justify-between border-t border-[#e3dfd4] pt-3 text-[13.5px]">
              <span className="text-[#8a887d]">Risk level</span>
              <span className="font-medium text-[#0a2a3c]">{contract.riskLevel}</span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
