import React, { useState } from 'react';
import {
  Folder, FileCode, Database, FileText, Search, ArrowLeft
} from 'lucide-react';
import { EmailConfig } from '../types';

interface DesktopFileExplorerProps {
  emailConfig: EmailConfig;
  contractsCount: number;
}

type DirectoryName = 'db' | 'config' | 'backups' | 'logs' | 'imports' | 'reports';

export default function DesktopFileExplorer({ emailConfig, contractsCount }: DesktopFileExplorerProps) {
  const [selectedDir, setSelectedDir] = useState<DirectoryName>('db');
  const [inspectedFile, setInspectedFile] = useState<{ name: string; content: string; type: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const dirs = [
    { key: 'db', label: 'db', desc: 'Central SQLite databases', count: 1 },
    { key: 'config', label: 'config', desc: 'Secure app settings files', count: 1 },
    { key: 'backups', label: 'backups', desc: 'Relational DB snapshots', count: 3 },
    { key: 'logs', label: 'logs', desc: 'Rotating Serilog files', count: 2 },
    { key: 'imports', label: 'imports', desc: 'Ingested spreadsheet models', count: 2 },
    { key: 'reports', label: 'reports', desc: 'Exported analytical reports', count: 2 }
  ];

  const filesByDir: Record<DirectoryName, Array<{ name: string; size: string; modified: string; type: string; content: string }>> = {
    db: [
      {
        name: 'CEMS.db',
        size: '2.45 MB',
        modified: 'Just Now',
        type: 'SQLite Database Stream',
        content: JSON.stringify({
          SQLite_Version: '3.42.0',
          PRAGMA_locking_mode: 'EXCLUSIVE',
          PRAGMA_journal_mode: 'WAL',
          Active_Tables: [
            { name: 'Contracts', rows: contractsCount, index: 'UX_ContractId' },
            { name: 'EmailLog', rows: 48, index: 'IX_EmailLog_ContractId' },
            { name: 'ReminderLog', rows: 12, index: 'UX_ReminderLog_Composite' },
            { name: 'ImportLog', rows: 8 },
            { name: 'BackupHistory', rows: 3 }
          ],
          Data_Integrity: '100% OK'
        }, null, 2)
      }
    ],
    config: [
      {
        name: 'appsettings.json',
        size: '4.2 KB',
        modified: '2026-07-09 12:00',
        type: 'JSON Configuration File',
        content: JSON.stringify({
          Smtp: {
            Host: emailConfig.smtpHost,
            Port: parseInt(emailConfig.smtpPort),
            EnableSsl: emailConfig.encryption !== 'None',
            User: emailConfig.senderEmail,
            PasswordEncrypted: "BASE64_DPAPI_PROTECTED_" + btoa(emailConfig.senderEmail).substring(0, 16)
          },
          ReminderSchedule: [30, 15, 7, 3, 1],
          Scheduler: { DailyHour: 9 },
          Backup: { Enabled: true, RetentionDays: 30 },
          Appearance: { Theme: "NavyBlue", EnableAnimations: true, AppName: emailConfig.appName }
        }, null, 2)
      }
    ],
    backups: [
      {
        name: 'cems_backup_daily_0200_2026-07-09.db',
        size: '2.45 MB',
        modified: '2026-07-09 02:00',
        type: 'SQLite Database Stream',
        content: 'Database Header: SQLITE3\nPage Size: 4096\nFile Change Counter: 14\nSize In Pages: 620\nIntegrity: Verified\nRows: ' + contractsCount
      },
      {
        name: 'cems_manual_pre_import_2026-07-08.db',
        size: '2.41 MB',
        modified: '2026-07-08 16:34',
        type: 'SQLite Database Stream',
        content: 'Database Header: SQLITE3\nPage Size: 4096\nFile Change Counter: 11\nSize In Pages: 610\nIntegrity: Verified'
      },
      {
        name: 'cems_backup_daily_0200_2026-07-08.db',
        size: '2.40 MB',
        modified: '2026-07-08 02:00',
        type: 'SQLite Database Stream',
        content: 'Database Header: SQLITE3\nPage Size: 4096\nFile Change Counter: 9\nSize In Pages: 605\nIntegrity: Verified'
      }
    ],
    logs: [
      {
        name: 'cems-2026-07-09.log',
        size: '340 KB',
        modified: 'Just Now',
        type: 'Rotating Serilog Log File',
        content: `2026-07-09 09:00:00.123 | INFO | ReminderJob | Starting daily reminder scheduler run.
2026-07-09 09:00:01.002 | INFO | ReminderQuery | Loaded alert thresholds [30, 15, 7, 3, 1] from appsettings.json
2026-07-09 09:00:02.155 | INFO | EmailService | Dispatching outbox reminder email for C-2026-091 - Successful.
2026-07-09 09:40:12.441 | INFO | DatabaseCheckpoint | Flushed 3 WAL buffer files back into database cleanly.
2026-07-09 12:45:10.560 | INFO | InterfaceService | Desktop window configuration settings successfully saved.`
      },
      {
        name: 'cems-2026-07-08.log',
        size: '421 KB',
        modified: '2026-07-08 23:59',
        type: 'Rotating Serilog Log File',
        content: `2026-07-08 02:00:00.001 | INFO | BackupJob | Triggering scheduled daily backup cems_backup_daily_0200_2026-07-08.db...
2026-07-08 02:00:01.320 | INFO | BackupJob | Completed file copying in 1.32s. 0 errors.
2026-07-08 16:30:10.111 | INFO | ImportService | Excel workbook open signal received. Checking columns mapping...
2026-07-08 16:34:12.450 | INFO | ImportService | Bulk insert of 150 contract rows completed cleanly in 3.42s.`
      }
    ],
    imports: [
      {
        name: 'Ingestion_Template_Drilling_Q2.xlsx',
        size: '1.1 MB',
        modified: 'Today 16:30',
        type: 'Excel Binary Worksheet',
        content: 'SheetJS Ingestion Worksheet Dump\nWorkbook Name: Drilling Contracts Q2\nActive Worksheet: Expiry_Schedule\nColumns: Reference_No, Contract_Title, Contractor_Partner, Operating_Department, Start_Date, Expiry_Date, Manager_Email\nRow Count: 150 rows parsed successfully.'
      },
      {
        name: 'Vendor_Agreements_Log_Active.xlsx',
        size: '842 KB',
        modified: 'Yesterday 10:11',
        type: 'Excel Binary Worksheet',
        content: 'SheetJS Ingestion Worksheet Dump\nWorkbook Name: Master Agreements\nActive Worksheet: Expiry_Schedule\nColumns: Reference_No, Contract_Title, Contractor_Partner, Operating_Department, Start_Date, Expiry_Date, Manager_Email\nRow Count: 82 rows parsed successfully.'
      }
    ],
    reports: [
      {
        name: 'expiry_summary_report_q3.xlsx',
        size: '45 KB',
        modified: 'Today 11:23',
        type: 'Excel Expiry Spreadsheet',
        content: 'Excel Expiry Export File\nTable Header Style: Arial-Bold-11pt-Navy\nColumns: Expiry Status, Contract Count, Nearest Expiry\nGenerated Rows:\n- Active: 142 contracts\n- Expiring (30d): 15 contracts\n- Expired: 4 contracts'
      },
      {
        name: 'compliance_audit_ledger.csv',
        size: '12 KB',
        modified: '2026-07-09 11:21',
        type: 'Comma-Separated CSV Document',
        content: '"Action","Category","Operator","ContractId","Timestamp"\n"Status Manual Change","Contracts","Admin Operator","C-2026-091","2026-07-09 12:45"\n"SMTP Dispatch Success","Notifications","Admin Operator","C-2026-092","2026-07-09 09:00"'
      }
    ]
  };

  const handleSelectDir = (dirKey: DirectoryName) => {
    setSelectedDir(dirKey);
    setInspectedFile(null);
  };

  const activeFiles = filesByDir[selectedDir].filter(file =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex h-[70vh] max-h-[520px] flex-col overflow-hidden rounded-lg border border-[#e3dfd4] bg-white text-[14.5px] text-[#0a2a3c] md:h-[420px] md:max-h-none md:flex-row">

      {/* Directories */}
      <div className="flex w-full shrink-0 flex-col justify-between border-b border-[#e3dfd4] bg-[#faf9f5] p-3 md:w-48 md:border-b-0 md:border-r">
        <div>
          <div className="mb-2 border-b border-[#e3dfd4] pb-2">
            <div className="text-[13px] text-[#8a887d]">Application data</div>
            <div className="mt-0.5 truncate font-mono text-[13px] text-[#0a2a3c]">%AppData%\Local\CEMS\</div>
          </div>

          <div className="space-y-0.5">
            {dirs.map(d => {
              const isActive = selectedDir === d.key;
              return (
                <button
                  key={d.key}
                  onClick={() => handleSelectDir(d.key as DirectoryName)}
                  className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0a2a3c] text-white'
                      : 'text-[#0a2a3c]/80 hover:bg-[#f2f0e9]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Folder className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#c5a059]' : 'text-[#8a887d]'}`} />
                    <span className="truncate font-mono text-[13.5px]">{d.label}\</span>
                  </span>
                  <span className={`text-[12.5px] tabular ${isActive ? 'text-white/50' : 'text-[#8a887d]'}`}>
                    {d.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="hidden pt-3 text-[13px] text-[#8a887d] md:block">
          {contractsCount} contracts in the local database
        </div>
      </div>

      {/* Files / inspector */}
      <div className="flex min-h-0 flex-1 flex-col bg-white">

        {inspectedFile ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#e3dfd4] px-4 py-2.5">
              <button
                onClick={() => setInspectedFile(null)}
                className="flex items-center gap-1.5 text-[14px] font-medium text-[#0a2a3c] transition-colors hover:text-[#8a887d] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> All files
              </button>
              <span className="text-[13px] text-[#8a887d]">{inspectedFile.type}</span>
            </div>

            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#e3dfd4] bg-[#faf9f5] px-4 py-2">
                <span className="truncate font-mono text-[13px] text-[#8a887d]">
                  {selectedDir}\{inspectedFile.name}
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <pre className="whitespace-pre-wrap font-mono text-[13.5px] leading-relaxed text-[#0a2a3c]/80">{inspectedFile.content}</pre>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">

            <div className="flex shrink-0 flex-col items-center justify-between gap-2 border-b border-[#e3dfd4] px-4 py-2.5 sm:flex-row">
              <div className="text-[14px] font-medium text-[#0a2a3c]">
                {selectedDir}\
                <span className="ml-1.5 font-normal text-[#8a887d]">{filesByDir[selectedDir].length} files</span>
              </div>

              <div className="relative w-full sm:w-52">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8a887d]" />
                <input
                  type="text"
                  placeholder="Search files"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input h-9.5 pl-8 text-[14px]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {activeFiles.length > 0 ? (
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#e3dfd4] bg-[#faf9f5] text-[13px] font-medium text-[#8a887d]">
                      <th className="px-4 py-2">File</th>
                      <th className="hidden px-3 py-2 sm:table-cell">Type</th>
                      <th className="px-3 py-2">Size</th>
                      <th className="hidden px-3 py-2 md:table-cell">Modified</th>
                      <th className="px-4 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e3dfd4]/70">
                    {activeFiles.map((f, i) => (
                      <tr key={i} className="transition-colors hover:bg-[#f2f0e9]/40">
                        <td className="px-4 py-2">
                          <span className="flex items-center gap-2 font-mono text-[13.5px] text-[#0a2a3c]">
                            {f.name.endsWith('.db') ? (
                              <Database className="h-3.5 w-3.5 shrink-0 text-[#8a887d]" />
                            ) : f.name.endsWith('.xlsx') ? (
                              <FileText className="h-3.5 w-3.5 shrink-0 text-[#8a887d]" />
                            ) : (
                              <FileCode className="h-3.5 w-3.5 shrink-0 text-[#8a887d]" />
                            )}
                            <span className="truncate">{f.name}</span>
                          </span>
                        </td>
                        <td className="hidden max-w-[150px] truncate px-3 py-2 text-[13px] text-[#8a887d] sm:table-cell">{f.type}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-[13.5px] tabular text-[#0a2a3c]/70">{f.size}</td>
                        <td className="hidden whitespace-nowrap px-3 py-2 font-mono text-[13px] tabular text-[#8a887d] md:table-cell">{f.modified}</td>
                        <td className="px-4 py-2 text-right">
                          <button
                            onClick={() => setInspectedFile(f)}
                            className="text-[13.5px] font-medium text-[#0a2a3c] underline underline-offset-2 transition-colors hover:text-[#8a887d] cursor-pointer"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="py-20 text-center text-[14.5px] text-[#8a887d]">
                  No files match "{searchQuery}".
                </div>
              )}
            </div>

          </div>
        )}

      </div>

    </div>
  );
}
