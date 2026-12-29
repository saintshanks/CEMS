import React, { useState, useMemo } from 'react';
import {
  FileSpreadsheet, Download, CheckCircle2, ArrowRight,
  BellRing, Calendar, AlertTriangle, Info
} from 'lucide-react';
import excelTemplateImg from '../assets/images/excel_template_example_1796930213306.jpg';
import {
  EXCEL_TEMPLATE_COLUMNS,
  buildSampleExcelRows,
  downloadSampleXlsx,
  downloadSampleCsv
} from '../utils/excelTemplateHelper';
import { calculateDaysRemaining } from '../utils/dateUtils';

interface ExcelTemplateViewProps {
  onNavigate: (page: string) => void;
}

export default function ExcelTemplateView({ onNavigate }: ExcelTemplateViewProps) {
  const [imgError, setImgError] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const sampleRows = useMemo(() => buildSampleExcelRows(), []);

  const handleDownloadXlsx = async () => {
    try {
      await downloadSampleXlsx();
      setDownloadNotice('Sample workbook CEMS_Contract_Expiry_Template.xlsx downloaded.');
    } catch {
      setDownloadNotice('Could not create the sample workbook. Try the .csv template instead.');
    }
  };

  const handleDownloadCsv = () => {
    downloadSampleCsv();
    setDownloadNotice('Sample file CEMS_Contract_Expiry_Template.csv downloaded.');
  };

  return (
    <div id="excel-template-view" className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[#0a2a3c]">
            Excel template
          </h1>
          <p className="mt-1.5 text-[15px] text-[#8a887d]">
            The spreadsheet layout CEMS expects when importing contracts for expiry tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDownloadXlsx}
            className="flex h-10 items-center gap-1.5 rounded-md bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#c5a059]" /> Download .xlsx
          </button>
          <button
            onClick={handleDownloadCsv}
            className="flex h-10 items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14.5px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> .csv
          </button>
          <button
            onClick={() => onNavigate('Import')}
            className="flex h-10 items-center gap-1.5 rounded-md border border-[#0a2a3c] bg-[#0a2a3c] px-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#061b26] cursor-pointer"
          >
            Open import <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {downloadNotice && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#e3dfd4] bg-white px-3.5 py-2.5 text-[14.5px] text-[#0a2a3c]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{downloadNotice}</span>
          </div>
          <button
            onClick={() => onNavigate('Import')}
            className="shrink-0 text-[13.5px] font-medium text-[#0a2a3c] underline underline-offset-2 hover:text-[#8a887d] cursor-pointer"
          >
            Go to import
          </button>
        </div>
      )}

      {/* Template preview */}
      <div className="overflow-hidden rounded-lg border border-[#e3dfd4] bg-white">
        <div className="flex flex-col gap-2 border-b border-[#e3dfd4] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[#0a2a3c]">Template layout</h2>
            <p className="mt-0.5 text-[14.5px] text-[#8a887d]">
              Row 1 must contain these exact column names. No pricing or budget columns are needed. Imports are limited to 5 MB, 5,000 rows, and 50 columns.
            </p>
          </div>
          <span className="shrink-0 text-[13.5px] text-[#8a887d]">7 columns &middot; ISO dates</span>
        </div>

        <div className="space-y-4 bg-[#faf9f5] p-5">
          {!imgError ? (
            <div className="overflow-hidden rounded-md border border-[#e3dfd4] bg-white">
              <img
                src={excelTemplateImg}
                alt="Contract expiry tracking spreadsheet with Reference_No, Contract_Title, Contractor_Partner, Operating_Department, Start_Date, Expiry_Date, and Manager_Email columns"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="mx-auto h-auto max-h-[520px] w-full bg-white object-contain"
              />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#e3dfd4] bg-white">
              <table className="w-full border-collapse text-left text-[14.5px]">
                <thead>
                  <tr className="border-b border-[#0a2a3c] bg-[#0a2a3c] text-white">
                    {EXCEL_TEMPLATE_COLUMNS.map(col => (
                      <th key={col.column} className="whitespace-nowrap px-3 py-2 text-[13.5px] font-medium">
                        {col.column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e3dfd4]">
                  {sampleRows.map((row) => (
                    <tr key={row.Reference_No} className="hover:bg-[#f2f0e9]/50">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[14px] text-[#0a2a3c]">{row.Reference_No}</td>
                      <td className="px-3 py-2 text-[#0a2a3c]">{row.Contract_Title}</td>
                      <td className="px-3 py-2 text-[#0a2a3c]/70">{row.Contractor_Partner}</td>
                      <td className="px-3 py-2 text-[#0a2a3c]/70">{row.Operating_Department}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[14px] tabular text-[#0a2a3c]/70">{row.Start_Date}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[14px] font-medium tabular text-[#0a2a3c]">{row.Expiry_Date}</td>
                      <td className="px-3 py-2 font-mono text-[14px] text-[#0a2a3c]/70">{row.Manager_Email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-md border border-[#e3dfd4] bg-white p-3.5">
              <div className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#0a2a3c]">
                <Calendar className="h-3.5 w-3.5 text-[#8a887d]" /> Expiry date drives reminders
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#8a887d]">
                Use <code className="rounded bg-[#f2f0e9] px-1 font-mono text-[13.5px] text-[#0a2a3c]">YYYY-MM-DD</code> (for example 2026-08-15) or a standard Excel date cell.
              </p>
            </div>
            <div className="rounded-md border border-[#e3dfd4] bg-white p-3.5">
              <div className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#0a2a3c]">
                <BellRing className="h-3.5 w-3.5 text-[#8a887d]" /> Reminder checkpoints
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#8a887d]">
                Each imported row tracks reminder checkpoints at 30, 15, 7, 3, and 1 day before expiry, plus expiry day itself.
              </p>
            </div>
            <div className="rounded-md border border-[#e3dfd4] bg-white p-3.5">
              <div className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#0a2a3c]">
                <Info className="h-3.5 w-3.5 text-[#8a887d]" /> No financial columns
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#8a887d]">
                CEMS tracks compliance and expiry timelines only. Contract values and budgets are not collected.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Column specification */}
      <div className="overflow-hidden rounded-lg border border-[#e3dfd4] bg-white">
        <div className="border-b border-[#e3dfd4] px-5 py-4">
          <h2 className="text-[15.5px] font-semibold text-[#0a2a3c]">Column specification</h2>
          <p className="mt-0.5 text-[14.5px] text-[#8a887d]">
            Exact names in Row 1 map automatically. Other headers can be matched by hand during import.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14.5px]">
            <thead>
              <tr className="border-b border-[#e3dfd4] bg-[#faf9f5] text-[13.5px] font-medium text-[#8a887d]">
                <th className="px-4 py-2.5">Col</th>
                <th className="px-4 py-2.5">Column name</th>
                <th className="px-4 py-2.5">Requirement</th>
                <th className="px-4 py-2.5">Format</th>
                <th className="px-4 py-2.5">Example</th>
                <th className="px-4 py-2.5">Used for</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3dfd4]/70">
              {EXCEL_TEMPLATE_COLUMNS.map((col, idx) => (
                <tr key={col.column} className="transition-colors hover:bg-[#f2f0e9]/40">
                  <td className="px-4 py-2.5 font-mono text-[14px] text-[#8a887d]">{String.fromCharCode(65 + idx)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[14px] font-medium text-[#0a2a3c]">{col.column}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {col.required ? (
                      <span className="inline-flex items-center gap-1.5 text-[14px] text-[#0a2a3c]">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Required
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[14px] text-[#8a887d]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#c9c5b8]" /> Optional
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[14px] text-[#0a2a3c]/70">{col.format}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[14px] text-[#0a2a3c]/70">{col.example}</td>
                  <td className="px-4 py-2.5 leading-relaxed text-[#8a887d]">{col.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sample data */}
      <div className="overflow-hidden rounded-lg border border-[#e3dfd4] bg-white">
        <div className="flex flex-col gap-2 border-b border-[#e3dfd4] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[#0a2a3c]">Sample data</h2>
            <p className="mt-0.5 text-[14.5px] text-[#8a887d]">
              The five contracts included in the sample workbook, scored against today.
            </p>
          </div>
          <button
            onClick={handleDownloadXlsx}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-[#e3dfd4] bg-white px-3 text-[14.5px] font-medium text-[#0a2a3c] transition-colors hover:bg-[#f2f0e9] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Download sample
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14.5px]">
            <thead>
              <tr className="border-b border-[#e3dfd4] bg-[#faf9f5] text-[13.5px] font-medium text-[#8a887d]">
                <th className="px-4 py-2.5">Reference</th>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Contractor</th>
                <th className="px-4 py-2.5">Department</th>
                <th className="px-4 py-2.5">Start</th>
                <th className="px-4 py-2.5">Expiry</th>
                <th className="px-4 py-2.5">Manager email</th>
                <th className="px-4 py-2.5 text-right">Days left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3dfd4]/70">
              {sampleRows.map((row) => {
                const days = calculateDaysRemaining(row.Expiry_Date);
                return (
                  <tr key={row.Reference_No} className="transition-colors hover:bg-[#f2f0e9]/40">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[14px] text-[#0a2a3c]">{row.Reference_No}</td>
                    <td className="px-4 py-2.5 text-[#0a2a3c]">{row.Contract_Title}</td>
                    <td className="px-4 py-2.5 text-[#0a2a3c]/70">{row.Contractor_Partner}</td>
                    <td className="px-4 py-2.5 text-[#0a2a3c]/70">{row.Operating_Department}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[14px] tabular text-[#8a887d]">{row.Start_Date}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[14px] tabular text-[#0a2a3c]">{row.Expiry_Date}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[14px] text-[#0a2a3c]/70">{row.Manager_Email}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {days <= 3 ? (
                        <span className="inline-flex items-center justify-end gap-1.5 font-mono text-[14px] tabular text-rose-600">
                          <AlertTriangle className="h-3 w-3" /> {days}d
                        </span>
                      ) : days <= 30 ? (
                        <span className="font-mono text-[14px] tabular text-amber-600">{days}d</span>
                      ) : (
                        <span className="font-mono text-[14px] tabular text-[#0a2a3c]/70">{days}d</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
