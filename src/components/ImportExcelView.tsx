import React, { useState, useRef, useMemo } from 'react';
import readXlsxFile, { type Sheet } from 'read-excel-file/browser';
import {
  Upload, CheckCircle2, AlertTriangle,
  ArrowRight, Download, FileSpreadsheet
} from 'lucide-react';
import { Contract, ContractStatus } from '../types';
import {
  buildReminderSchedule,
  calculateDaysRemaining,
  getTodayDateStr,
  isValidDateStr,
  normalizeSpreadsheetDate
} from '../utils/dateUtils';
import {
  buildSampleExcelRows,
  downloadSampleXlsx
} from '../utils/excelTemplateHelper';
import {
  IMPORT_LIMITS,
  validateAndNormalizeHeaders,
  validateImportFile,
  validateMatrixLimits
} from '../utils/importLimits';

interface ImportExcelViewProps {
  onImportCompleted: (newContracts: Contract[], fileName: string) => void;
  onNavigate: (page: string) => void;
}

interface ParsedRow {
  rowNum: number;
  ref: string;
  title: string;
  vendor: string;
  department: string;
  startDate: string;
  endDate: string;
  managerEmail: string;
  daysRemaining: number | null;
  computedStatus: ContractStatus;
  isValid: boolean;
  errors: string[];
}

// Robust RFC-4180 CSV parser supporting quoted values and commas
function parseCSV(text: string): string[][] {
  const lines: string[][] = [];
  let row: string[] = [];
  let inQuotes = false;
  let currentValue = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentValue += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(currentValue.trim());
      currentValue = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      row.push(currentValue.trim());
      if (row.length > 0 && (row.length > 1 || row[0] !== '')) {
        lines.push(row);
      }
      row = [];
      currentValue = '';
    } else {
      currentValue += char;
    }
  }
  if (currentValue || row.length > 0) {
    row.push(currentValue.trim());
    lines.push(row);
  }
  return lines;
}

const DEFAULT_HEADERS = [
  'Reference_No',
  'Contract_Title',
  'Contractor_Partner',
  'Operating_Department',
  'Start_Date',
  'Expiry_Date',
  'Manager_Email'
];

const statusDot: Record<string, string> = {
  Active: 'bg-emerald-500',
  Expiring: 'bg-amber-500',
  Expired: 'bg-rose-500',
};

const steps = [
  { key: 'upload', label: 'Upload' },
  { key: 'mapping', label: 'Map columns' },
  { key: 'preview', label: 'Review' },
  { key: 'completed', label: 'Done' },
] as const;

export default function ImportExcelView({ onImportCompleted, onNavigate }: ImportExcelViewProps) {
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [importStep, setImportStep] = useState<'upload' | 'mapping' | 'preview' | 'completed'>('upload');

  const [headersList, setHeadersList] = useState<string[]>(DEFAULT_HEADERS);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);

  // Mapping state matching the exact 7-column template
  const [refMapping, setRefMapping] = useState('Reference_No');
  const [titleMapping, setTitleMapping] = useState('Contract_Title');
  const [vendorMapping, setVendorMapping] = useState('Contractor_Partner');
  const [deptMapping, setDeptMapping] = useState('Operating_Department');
  const [startMapping, setStartMapping] = useState('Start_Date');
  const [endMapping, setEndMapping] = useState('Expiry_Date');
  const [emailMapping, setEmailMapping] = useState('Manager_Email');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const workbookRef = useRef<Sheet[] | null>(null);

  interface ExtractedTable {
    ok: boolean;
    headers: string[];
    rows: Record<string, string>[];
    error: string | null;
  }

  const autoMatchHeaders = (headers: string[]) => {
    const findBestMatch = (keys: string[], fallbackEmpty = false): string => {
      for (const h of headers) {
        const normalized = h.toLowerCase().replace(/[^a-z0-9]/g, '');
        for (const k of keys) {
          const matchKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (normalized === matchKey || normalized.includes(matchKey)) {
            return h;
          }
        }
      }
      return fallbackEmpty ? '' : (headers[0] || '');
    };

    setRefMapping(findBestMatch(['reference_no', 'referenceno', 'reference', 'ref', 'contractid', 'code']));
    setTitleMapping(findBestMatch(['contract_title', 'contracttitle', 'title', 'subject', 'scope', 'name']));
    setVendorMapping(findBestMatch(['contractor_partner', 'contractorpartner', 'vendor', 'partner', 'contractor', 'supplier', 'company']));
    setDeptMapping(findBestMatch(['operating_department', 'operatingdepartment', 'department', 'dept', 'division'], true));
    setStartMapping(findBestMatch(['start_date', 'startdate', 'effective', 'commencement'], true));
    setEndMapping(findBestMatch(['expiry_date', 'expirydate', 'expiry', 'end_date', 'enddate', 'termination', 'expire']));
    setEmailMapping(findBestMatch(['manager_email', 'manageremail', 'email', 'alertemail', 'contactemail', 'owneremail'], true));
  };

  const applyExtractedTable = (headers: string[], rows: Record<string, string>[]) => {
    setHeadersList(headers);
    setRawRows(rows);
    autoMatchHeaders(headers);
  };

  const extractTableFromMatrix = (matrix: unknown[][], label: string): ExtractedTable | null => {
    const limitError = validateMatrixLimits(matrix, label);
    if (limitError) return { ok: false, headers: [], rows: [], error: limitError };

    if (!matrix || matrix.length < 2) {
      return null;
    }

    const normalized = validateAndNormalizeHeaders(matrix[0] || []);
    if (normalized.error) return { ok: false, headers: [], rows: [], error: normalized.error };
    const headerRow = normalized.headers;

    const rows: Record<string, string>[] = [];
    for (let i = 1; i < matrix.length; i++) {
      const rowCells = matrix[i] || [];
      const hasAnyValue = rowCells.some(c => c !== null && c !== undefined && String(c).trim() !== '');
      if (!hasAnyValue) continue;

      const rowObj: Record<string, string> = {};
      headerRow.forEach((h, colIdx) => {
        const cellVal = rowCells[colIdx];
        if (cellVal instanceof Date || (typeof cellVal === 'number' && /date|expiry|start|end/i.test(h))) {
          rowObj[h] = normalizeSpreadsheetDate(cellVal);
        } else {
          rowObj[h] = cellVal !== null && cellVal !== undefined ? String(cellVal).trim() : '';
        }
      });
      rows.push(rowObj);
    }

    return { ok: true, headers: headerRow, rows, error: null };
  };

  const extractWorksheetData = (sheet: Sheet): ExtractedTable | null => {
    return extractTableFromMatrix(sheet.data, `Worksheet "${sheet.sheet}"`);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleLoadBuiltInSample = () => {
    setUploadError(null);
    setFileName('CEMS_Contract_Expiry_Template.xlsx');
    const sample = buildSampleExcelRows().map(r => ({
      Reference_No: r.Reference_No,
      Contract_Title: r.Contract_Title,
      Contractor_Partner: r.Contractor_Partner,
      Operating_Department: r.Operating_Department,
      Start_Date: r.Start_Date,
      Expiry_Date: r.Expiry_Date,
      Manager_Email: r.Manager_Email
    }));
    workbookRef.current = null;
    setSheetNames(['Expiry_Tracking']);
    setSelectedSheet('Expiry_Tracking');
    applyExtractedTable(DEFAULT_HEADERS, sample);
    setImportStep('mapping');
  };

  const handleSpreadsheetFile = async (file: File) => {
    setUploadError(null);
    setFileName(file.name);
    setDragActive(false);
    setUploadProgress(15);
    workbookRef.current = null;

    const fileError = validateImportFile(file.name, file.size);
    if (fileError) {
      setUploadError(fileError);
      setUploadProgress(null);
      return;
    }

    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.csv')) {
        const text = await file.text();
        const lines = parseCSV(text);
        if (lines.length < 2) {
          setUploadError('The uploaded CSV file is empty or contains no contract rows.');
          setUploadProgress(null);
          return;
        }
        const extracted = extractTableFromMatrix(lines, 'CSV file');
        if (extracted && !extracted.ok) {
          setUploadError(extracted.error || 'The CSV file exceeds the import limits.');
          setUploadProgress(null);
          return;
        }
        if (!extracted || extracted.rows.length === 0) {
          setUploadError('No non-empty contract rows found in the CSV file.');
          setUploadProgress(null);
          return;
        }
        setSheetNames(['CSV']);
        setSelectedSheet('CSV');
        setUploadProgress(100);
        applyExtractedTable(extracted.headers, extracted.rows);
        setTimeout(() => setImportStep('mapping'), 220);
        return;
      }

      const buffer = await file.arrayBuffer();
      // worker: false avoids blob workers under the strict packaged CSP.
      const sheets = await readXlsxFile(buffer, { worker: false });
      if (!sheets.length) {
        setUploadError('The uploaded Excel workbook has no worksheets.');
        setUploadProgress(null);
        return;
      }

      workbookRef.current = sheets;
      setSheetNames(sheets.map(s => s.sheet));
      const firstSheet = sheets[0];
      setSelectedSheet(firstSheet.sheet);

      const extracted = extractWorksheetData(firstSheet);
      if (extracted && !extracted.ok) {
        setUploadError(extracted.error || 'The worksheet exceeds the import limits.');
        setUploadProgress(null);
        return;
      }
      if (!extracted || extracted.rows.length === 0) {
        setUploadError(`Worksheet "${firstSheet.sheet}" does not contain header + data rows.`);
        setUploadProgress(null);
        return;
      }

      setUploadProgress(100);
      applyExtractedTable(extracted.headers, extracted.rows);
      setTimeout(() => setImportStep('mapping'), 220);
    } catch {
      setUploadError(
        lower.endsWith('.xlsx')
          ? 'Could not read Excel workbook. Ensure it is a valid .xlsx file and within the import limits.'
          : 'Failed to parse CSV file. Ensure it is valid UTF-8 comma-separated text within the import limits.'
      );
      setUploadProgress(null);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    setSelectedSheet(sheetName);
    if (!workbookRef.current) return;
    const sheet = workbookRef.current.find(s => s.sheet === sheetName);
    if (!sheet) return;
    const extracted = extractWorksheetData(sheet);
    if (extracted && !extracted.ok) {
      setUploadError(extracted.error || 'The worksheet exceeds the import limits.');
      return;
    }
    if (extracted && extracted.rows.length > 0) {
      setUploadError(null);
      applyExtractedTable(extracted.headers, extracted.rows);
    } else {
      setUploadError(`Worksheet "${sheetName}" has no data rows.`);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleSpreadsheetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleSpreadsheetFile(e.target.files[0]);
      e.target.value = '';
    }
  };

  // Validate and evaluate every row strictly on contract identity + expiry date + manager email
  const parsedRows: ParsedRow[] = useMemo(() => {
    const today = getTodayDateStr();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return rawRows.map((row, index) => {
      const ref = (row[refMapping] || '').trim();
      const title = (row[titleMapping] || '').trim();
      const vendor = (row[vendorMapping] || '').trim();
      const department = (deptMapping ? row[deptMapping] : row['Operating_Department'])?.trim() || 'Procurement';
      const rawStart = startMapping ? row[startMapping] : '';
      const startDate = rawStart ? normalizeSpreadsheetDate(rawStart) : today;
      const rawEnd = row[endMapping] || '';
      const endDate = normalizeSpreadsheetDate(rawEnd);
      const managerEmail = (emailMapping ? row[emailMapping] : '')?.trim() || '';

      const errors: string[] = [];
      if (!ref) {
        errors.push(`Missing mandatory field: ${refMapping || 'Reference_No'}`);
      }
      if (!title) {
        errors.push(`Missing mandatory field: ${titleMapping || 'Contract_Title'}`);
      }
      if (!vendor) {
        errors.push(`Missing mandatory field: ${vendorMapping || 'Contractor_Partner'}`);
      }
      if (!endDate) {
        errors.push(`Missing mandatory field: ${endMapping || 'Expiry_Date'}`);
      } else if (!isValidDateStr(endDate)) {
        errors.push(`Invalid Expiry_Date format (expected YYYY-MM-DD): "${rawEnd}"`);
      }

      if (rawStart && !isValidDateStr(startDate)) {
        errors.push(`Invalid Start_Date format (expected YYYY-MM-DD): "${rawStart}"`);
      }

      if (managerEmail && !emailRegex.test(managerEmail)) {
        errors.push(`Invalid Manager_Email format: "${managerEmail}"`);
      }

      let daysRemaining: number | null = null;
      let computedStatus: ContractStatus = 'Active';

      if (endDate && isValidDateStr(endDate)) {
        daysRemaining = calculateDaysRemaining(endDate, today);
        if (daysRemaining < 0) {
          computedStatus = 'Expired';
        } else if (daysRemaining <= 30) {
          computedStatus = 'Expiring';
        } else {
          computedStatus = 'Active';
        }
      }

      return {
        rowNum: index + 1,
        ref,
        title,
        vendor,
        department,
        startDate: isValidDateStr(startDate) ? startDate : today,
        endDate,
        managerEmail,
        daysRemaining,
        computedStatus,
        isValid: errors.length === 0,
        errors
      };
    });
  }, [rawRows, refMapping, titleMapping, vendorMapping, deptMapping, startMapping, endMapping, emailMapping]);

  const validRowsCount = useMemo(() => parsedRows.filter(r => r.isValid).length, [parsedRows]);
  const invalidRowsCount = useMemo(() => parsedRows.filter(r => !r.isValid).length, [parsedRows]);
  const urgentRowsCount = useMemo(
    () => parsedRows.filter(r => r.isValid && r.daysRemaining !== null && r.daysRemaining <= 30).length,
    [parsedRows]
  );

  const previewSample = (mappingKey: string) => {
    if (!mappingKey) return 'Not mapped';
    const firstRow = rawRows[0];
    if (!firstRow) return '—';
    const val = firstRow[mappingKey];
    return val !== undefined && val !== null && val !== '' ? `"${val}"` : 'Empty';
  };

  const handleCommitImport = () => {
    const today = getTodayDateStr();
    const validRows = parsedRows.filter(row => row.isValid);

    const convertedContracts: Contract[] = validRows.map((r, idx) => {
      const daysLeft = r.daysRemaining ?? calculateDaysRemaining(r.endDate, today);
      const riskLevel = daysLeft <= 7 ? 'High' : daysLeft <= 30 ? 'Medium' : 'Low';

      return {
        id: `C-IMP-${Date.now().toString().slice(-4)}-${idx + 1}`,
        referenceNumber: r.ref,
        title: r.title,
        vendorName: r.vendor,
        department: r.department,
        startDate: r.startDate,
        endDate: r.endDate,
        managerEmail: r.managerEmail || undefined,
        status: r.computedStatus,
        category: `${r.department} Agreement`,
        description: `${r.title} evaluated and imported from "${fileName || 'spreadsheet.xlsx'}". Expiry tracking and local reminder checkpoints active.`,
        riskLevel,
        reminderSchedule: buildReminderSchedule(r.endDate, today),
        documents: [],
        notes: [
          {
            id: `n-imp-${idx}`,
            date: today,
            author: 'Excel Expiry Evaluator',
            text: `Imported from ${fileName || 'spreadsheet'}. Evaluates to ${daysLeft < 0 ? `${Math.abs(daysLeft)} days overdue` : `${daysLeft} days remaining`}.`
          }
        ],
        milestones: [],
        auditLogs: [
          {
            id: `a-imp-${idx}`,
            date: today,
            action: 'Excel File Evaluated & Imported',
            operator: 'Authorized Operator',
            details: `Expiry date ${r.endDate} verified; local reminder checkpoints (30/15/7/3/1d) prepared.`
          }
        ]
      };
    });

    onImportCompleted(convertedContracts, fileName || 'Spreadsheet Ingestion');
    setImportStep('completed');
  };

  return (
    <div id="import-excel-view" className="space-y-5">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[#0a2a3c]">Import contracts</h1>
          <p className="text-[14.5px] text-[#8a887d] mt-1">Upload an .xlsx or .csv file to evaluate expiry dates and set up reminder checkpoints.</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onNavigate('ExcelTemplate')}
            className="h-10 px-3 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#8a887d]" /> Template
          </button>
          <button
            onClick={async () => {
              try {
                await downloadSampleXlsx();
                setUploadError(null);
              } catch {
                setUploadError('Could not create the sample workbook. Use the .csv template instead.');
              }
            }}
            className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Sample file
          </button>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex flex-wrap items-center gap-1.5 text-[14px]">
        {steps.map((step, idx) => {
          const isActive = importStep === step.key;
          const isPast = steps.findIndex(s => s.key === importStep) > idx;
          return (
            <React.Fragment key={step.key}>
              {idx > 0 && <ArrowRight className="h-3 w-3 text-[#d5d0c3]" />}
              <span className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md ${
                isActive
                  ? 'bg-[#0a2a3c] text-white'
                  : isPast
                    ? 'text-[#0a2a3c]'
                    : 'text-[#8a887d]'
              }`}>
                <span className={`tabular ${isActive ? 'text-white/60' : 'text-[#a9a69b]'}`}>{idx + 1}</span>
                {step.label}
              </span>
            </React.Fragment>
          );
        })}
      </div>

      {uploadError && (
        <div className="px-3 py-2 bg-rose-50 border border-rose-200 rounded-md text-[14px] text-rose-800 flex items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Step 1 */}
      {importStep === 'upload' && (
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          className={`border border-dashed rounded-lg px-6 py-14 text-center transition-colors ${
            dragActive ? 'border-[#c5a059] bg-[#f7f5ef]' : 'border-[#d5d0c3] bg-white'
          }`}
        >
          <div className="max-w-sm mx-auto">
            <div className="h-10 w-10 mx-auto rounded-full bg-[#f2f0e9] grid place-items-center text-[#8a887d]">
              <Upload className="h-4.5 w-4.5" />
            </div>

            <p className="mt-4 text-[15.5px] font-medium text-[#0a2a3c]">Drop a spreadsheet here</p>
            <p className="mt-1 text-[14px] text-[#8a887d]">
              .xlsx or .csv with the template columns
            </p>
            <p className="mt-1 text-[13.5px] text-[#8a887d]">
              Max {IMPORT_LIMITS.maxFileBytes / (1024 * 1024)} MB &middot; {IMPORT_LIMITS.maxRows.toLocaleString()} rows &middot; {IMPORT_LIMITS.maxColumns} columns. Legacy .xls files must be saved as .xlsx or .csv first.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileInput}
                className="hidden"
                accept=".xlsx,.csv"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md transition-colors cursor-pointer"
              >
                Choose file
              </button>
              <button
                onClick={handleLoadBuiltInSample}
                className="h-10 px-3 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md transition-colors cursor-pointer"
              >
                Use sample sheet
              </button>
            </div>

            {uploadProgress !== null && (
              <div className="mt-6 text-left">
                <div className="w-full bg-[#f2f0e9] h-1 rounded-full overflow-hidden">
                  <div className="bg-[#0a2a3c] h-full transition-all" style={{ width: `${uploadProgress}%` }}></div>
                </div>
                <p className="mt-2 text-[13.5px] text-[#8a887d]">
                  Reading <span className="font-mono text-[13px] text-[#0a2a3c]">{fileName}</span> · {uploadProgress}%
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 2 */}
      {importStep === 'mapping' && (
        <div className="bg-white rounded-lg border border-[#e3dfd4]">
          <div className="px-5 pt-4 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Map columns</h2>
              <p className="text-[14px] text-[#8a887d] mt-0.5">
                <span className="font-mono text-[13px]">{fileName}</span> · {rawRows.length} rows detected
              </p>
            </div>

            {sheetNames.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-[13.5px] text-[#8a887d]">Worksheet</span>
                <select
                  value={selectedSheet}
                  onChange={(e) => handleSheetChange(e.target.value)}
                  className="input h-9 w-auto cursor-pointer"
                >
                  {sheetNames.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="overflow-x-auto border-t border-[#e3dfd4]">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead>
                <tr className="bg-[#f2f0e9]/70 border-b border-[#e3dfd4] text-[12.5px] uppercase tracking-[0.06em] text-[#8a887d]">
                  <th className="py-2 px-4 font-medium">Template field</th>
                  <th className="py-2 px-4 font-medium">Required</th>
                  <th className="py-2 px-4 font-medium">Excel column</th>
                  <th className="py-2 px-4 font-medium">First row</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eeece4]">
                {[
                  { field: 'Reference_No', value: refMapping, set: setRefMapping, required: true },
                  { field: 'Contract_Title', value: titleMapping, set: setTitleMapping, required: true },
                  { field: 'Contractor_Partner', value: vendorMapping, set: setVendorMapping, required: true },
                  { field: 'Operating_Department', value: deptMapping, set: setDeptMapping, required: false, blank: 'Default (Procurement)' },
                  { field: 'Start_Date', value: startMapping, set: setStartMapping, required: false, blank: 'Default (today)' },
                  { field: 'Expiry_Date', value: endMapping, set: setEndMapping, required: true },
                  { field: 'Manager_Email', value: emailMapping, set: setEmailMapping, required: false, blank: 'Not mapped' },
                ].map(row => (
                  <tr key={row.field}>
                    <td className="py-2 px-4 font-mono text-[13px] text-[#0a2a3c] whitespace-nowrap">{row.field}</td>
                    <td className="py-2 px-4 text-[13px] text-[#8a887d]">
                      {row.required ? 'Required' : 'Optional'}
                    </td>
                    <td className="py-2 px-4">
                      <select
                        value={row.value}
                        onChange={(e) => row.set(e.target.value)}
                        className="input h-9 w-48 cursor-pointer"
                      >
                        {!row.required && <option value="">{row.blank ?? 'Not mapped'}</option>}
                        {headersList.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </td>
                    <td className="py-2 px-4 text-[#8a887d] font-mono text-[13px] truncate max-w-[200px]">
                      {previewSample(row.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 border-t border-[#e3dfd4] flex items-center justify-between gap-2">
            <button
              onClick={() => { setImportStep('upload'); setUploadProgress(null); setUploadError(null); }}
              className="h-10 px-3 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md cursor-pointer transition-colors"
            >
              Choose another file
            </button>
            <button
              onClick={() => setImportStep('preview')}
              className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              Review <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3 */}
      {importStep === 'preview' && (
        <div className="bg-white rounded-lg border border-[#e3dfd4]">
          <div className="px-5 pt-4 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Review</h2>
              <p className="text-[14px] text-[#8a887d] mt-0.5">
                {parsedRows.length} rows · {validRowsCount} valid
                {urgentRowsCount > 0 && ` · ${urgentRowsCount} due within 30 days`}
                {invalidRowsCount > 0 && ` · ${invalidRowsCount} flagged`}
              </p>
            </div>
            <span className="text-[13.5px] text-[#8a887d]">30/15/7/3/1-day reminders</span>
          </div>

          <div className="overflow-x-auto border-t border-[#e3dfd4]">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead>
                <tr className="bg-[#f2f0e9]/70 border-b border-[#e3dfd4] text-[12.5px] uppercase tracking-[0.06em] text-[#8a887d]">
                  <th className="py-2 px-3 w-10 text-center font-medium">#</th>
                  <th className="py-2 px-4 font-medium">Reference</th>
                  <th className="py-2 px-4 font-medium">Contract</th>
                  <th className="py-2 px-4 font-medium">Partner</th>
                  <th className="py-2 px-4 font-medium">Expiry</th>
                  <th className="py-2 px-4 font-medium text-right">Days left</th>
                  <th className="py-2 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eeece4]">
                {parsedRows.map((row) => (
                  <tr key={row.rowNum} className={row.isValid ? '' : 'bg-rose-50/40'}>
                    <td className="py-2 px-3 text-center text-[#8a887d] tabular">{row.rowNum}</td>
                    <td className="py-2 px-4 font-mono text-[13px] text-[#0a2a3c] whitespace-nowrap">
                      {row.ref || <span className="text-rose-600">Missing</span>}
                    </td>
                    <td className="py-2 px-4 text-[#0a2a3c] max-w-[240px]">
                      <div className="truncate">{row.title || <span className="text-rose-600">Missing</span>}</div>
                      {row.managerEmail && (
                        <span className="text-[12.5px] text-[#8a887d] font-mono">{row.managerEmail}</span>
                      )}
                    </td>
                    <td className="py-2 px-4 text-slate-600">
                      <div className="truncate max-w-[160px]">{row.vendor || <span className="text-rose-600">Missing</span>}</div>
                      <span className="text-[12.5px] text-[#8a887d]">{row.department}</span>
                    </td>
                    <td className="py-2 px-4 font-mono text-[13px] text-[#0a2a3c] whitespace-nowrap">
                      {row.endDate || <span className="text-rose-600">Missing</span>}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular whitespace-nowrap">
                      {row.daysRemaining !== null ? (
                        <span className={row.daysRemaining <= 0 ? 'text-rose-600' : row.daysRemaining <= 30 ? 'text-amber-700' : 'text-slate-600'}>
                          {row.daysRemaining < 0 ? `${Math.abs(row.daysRemaining)} overdue` : row.daysRemaining === 0 ? 'Today' : row.daysRemaining}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2 px-4">
                      {row.isValid ? (
                        <span className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
                          <span className={`h-1.5 w-1.5 rounded-full ${statusDot[row.computedStatus]}`} />
                          {row.computedStatus}
                        </span>
                      ) : (
                        <div>
                          <span className="inline-flex items-center gap-1 text-[13px] text-rose-700">
                            <AlertTriangle className="h-3 w-3" /> Flagged
                          </span>
                          {row.errors.map((err, idx) => (
                            <span key={idx} className="block text-[12.5px] text-rose-700/80 leading-tight">{err}</span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {invalidRowsCount > 0 && (
            <div className="mx-5 mt-4 px-3 py-2 bg-[#f7f5ef] border border-[#e3dfd4] rounded-md text-[13.5px] text-[#0a2a3c] flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-[#8a887d] mt-0.5 shrink-0" />
              <span>
                {invalidRowsCount} {invalidRowsCount === 1 ? 'row' : 'rows'} will be skipped. The remaining{' '}
                {validRowsCount} {validRowsCount === 1 ? 'contract' : 'contracts'} will be imported with reminders.
              </span>
            </div>
          )}

          <div className="px-5 py-3 mt-4 border-t border-[#e3dfd4] flex items-center justify-between gap-2">
            <button
              onClick={() => setImportStep('mapping')}
              className="h-10 px-3 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md cursor-pointer transition-colors"
            >
              Back
            </button>
            <button
              onClick={() => handleCommitImport()}
              disabled={validRowsCount === 0}
              className={`h-10 px-3 text-[14.5px] font-medium rounded-md flex items-center gap-1.5 transition-colors ${
                validRowsCount === 0
                  ? 'bg-[#e3dfd4] text-[#8a887d] cursor-not-allowed'
                  : 'bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white cursor-pointer'
              }`}
            >
              Import {validRowsCount} {validRowsCount === 1 ? 'contract' : 'contracts'}
            </button>
          </div>
        </div>
      )}

      {/* Step 4 */}
      {importStep === 'completed' && (
        <div className="bg-white p-8 rounded-lg border border-[#e3dfd4] text-center max-w-md mx-auto">
          <div className="h-10 w-10 mx-auto rounded-full bg-emerald-50 grid place-items-center">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>

          <h2 className="mt-4 text-[17.5px] font-semibold tracking-[-0.01em] text-[#0a2a3c]">Import complete</h2>
          <p className="mt-1 text-[14px] text-[#8a887d]">
            {validRowsCount} {validRowsCount === 1 ? 'contract' : 'contracts'} added to monitoring with expiry reminders.
          </p>

          <div className="mt-5 border-t border-[#e3dfd4] text-[14px]">
            <div className="flex justify-between py-2 border-b border-[#f2f0e9]">
              <span className="text-[#8a887d]">Source file</span>
              <span className="font-mono text-[13px] text-[#0a2a3c] truncate max-w-[220px]">{fileName || 'uploaded_workbook.xlsx'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#f2f0e9]">
              <span className="text-[#8a887d]">Rows evaluated</span>
              <span className="text-[#0a2a3c] tabular">{parsedRows.length}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#f2f0e9]">
              <span className="text-[#8a887d]">Contracts imported</span>
              <span className="text-[#0a2a3c] tabular">{validRowsCount}</span>
            </div>
            {urgentRowsCount > 0 && (
              <div className="flex justify-between py-2">
                <span className="text-[#8a887d]">Due within 30 days</span>
                <span className="text-amber-700 tabular">{urgentRowsCount}</span>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => { setImportStep('upload'); setUploadProgress(null); setUploadError(null); }}
              className="h-10 px-3 bg-white hover:bg-[#f2f0e9] border border-[#e3dfd4] text-[#0a2a3c] text-[14.5px] font-medium rounded-md cursor-pointer transition-colors"
            >
              Import another file
            </button>
            <button
              onClick={() => onNavigate('ExpiryCenter')}
              className="h-10 px-3 bg-[#c5a059] hover:bg-[#b3904d] text-[#0a2a3c] text-[14.5px] font-medium rounded-md cursor-pointer transition-colors"
            >
              Expiry center
            </button>
            <button
              onClick={() => onNavigate('Contracts')}
              className="h-10 px-3 bg-[#0a2a3c] hover:bg-[#0a2a3c]/90 text-white text-[14.5px] font-medium rounded-md cursor-pointer transition-colors"
            >
              Contracts
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
