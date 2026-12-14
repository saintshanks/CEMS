import * as XLSX from 'xlsx';
import { addDaysToDateStr, getTodayDateStr } from './dateUtils';

export interface SampleExcelRow {
  Reference_No: string;
  Contract_Title: string;
  Contractor_Partner: string;
  Operating_Department: string;
  Start_Date: string;
  Expiry_Date: string;
  Manager_Email: string;
}

export const EXCEL_TEMPLATE_COLUMNS = [
  {
    column: 'Reference_No',
    required: true,
    format: 'Text / Code',
    example: 'CEMS/DRIL-4192',
    description: 'Unique contract identification code used to prevent duplicates and track audit logs.'
  },
  {
    column: 'Contract_Title',
    required: true,
    format: 'Text',
    example: 'Drilling Rig Services - Qadirpur',
    description: 'Clear descriptive title shown in dashboard tables, email subjects, and computer notifications.'
  },
  {
    column: 'Contractor_Partner',
    required: true,
    format: 'Text',
    example: 'Sinopec Drilling Pakistan Ltd.',
    description: 'External contractor, supplier, or service partner name.'
  },
  {
    column: 'Operating_Department',
    required: true,
    format: 'Text',
    example: 'Drilling',
    description: 'Owning division (e.g., Drilling, Production, Exploration, Logistics, HSE, Procurement).'
  },
  {
    column: 'Start_Date',
    required: false,
    format: 'YYYY-MM-DD',
    example: '2026-01-15',
    description: 'Agreement start date used to calculate elapsed contract timeline progress.'
  },
  {
    column: 'Expiry_Date',
    required: true,
    format: 'YYYY-MM-DD',
    example: '2026-07-21',
    description: 'Contract end date. Automatically schedules 30, 15, 7, 3, 1-day, and Expiry Day alerts.'
  },
  {
    column: 'Manager_Email',
    required: false,
    format: 'Email Address',
    example: 'ops.manager@cems.example',
    description: 'Responsible owner email address that receives automated pre-expiry email warnings.'
  }
] as const;

export function buildSampleExcelRows(todayStr: string = getTodayDateStr()): SampleExcelRow[] {
  return [
    {
      Reference_No: 'CEMS/PROC/PROD-5102',
      Contract_Title: 'Compressor Telemetry Support - Dakhni Plant',
      Contractor_Partner: 'Descon Engineering Limited',
      Operating_Department: 'Production',
      Start_Date: addDaysToDateStr(todayStr, -180),
      Expiry_Date: addDaysToDateStr(todayStr, 3),
      Manager_Email: 'gm.prod@cems.example'
    },
    {
      Reference_No: 'CEMS/PROC/DRIL-5209',
      Contract_Title: 'Directional Drilling Tools Maintenance',
      Contractor_Partner: 'Halliburton Worldwide Limited',
      Operating_Department: 'Drilling',
      Start_Date: addDaysToDateStr(todayStr, -120),
      Expiry_Date: addDaysToDateStr(todayStr, 7),
      Manager_Email: 'gm.dril@cems.example'
    },
    {
      Reference_No: 'CEMS/PROC/HSE-5314',
      Contract_Title: 'Field Safety & H2S Monitoring Charter',
      Contractor_Partner: 'Mari Petroleum Services',
      Operating_Department: 'HSE (Health, Safety, Env)',
      Start_Date: addDaysToDateStr(todayStr, -90),
      Expiry_Date: addDaysToDateStr(todayStr, 15),
      Manager_Email: 'hse.director@cems.example'
    },
    {
      Reference_No: 'CEMS/PROC/EXPL-5421',
      Contract_Title: '3D Seismic Interpretation Software License',
      Contractor_Partner: 'Schlumberger Seaco Inc.',
      Operating_Department: 'Exploration',
      Start_Date: addDaysToDateStr(todayStr, -60),
      Expiry_Date: addDaysToDateStr(todayStr, 30),
      Manager_Email: 'exploration-dep@cems.example'
    },
    {
      Reference_No: 'CEMS/PROC/LOG-5530',
      Contract_Title: 'Heavy Rig Transport & Crane Charter',
      Contractor_Partner: 'Sinopec Drilling Pakistan Ltd.',
      Operating_Department: 'Logistics',
      Start_Date: addDaysToDateStr(todayStr, -30),
      Expiry_Date: addDaysToDateStr(todayStr, 140),
      Manager_Email: 'logistics.lead@cems.example'
    }
  ];
}

export function downloadSampleXlsx(): void {
  const rows = buildSampleExcelRows();
  const worksheet = XLSX.utils.json_to_sheet(rows, {
    header: EXCEL_TEMPLATE_COLUMNS.map(c => c.column)
  });

  // Set readable column widths for Excel
  worksheet['!cols'] = [
    { wch: 24 },
    { wch: 42 },
    { wch: 30 },
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 28 }
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Expiry_Tracking');
  XLSX.writeFile(workbook, 'CEMS_Contract_Expiry_Template.xlsx');
}

export function downloadSampleCsv(): void {
  const rows = buildSampleExcelRows();
  const headers = EXCEL_TEMPLATE_COLUMNS.map(c => c.column);
  const csvLines = [
    headers.join(','),
    ...rows.map(row =>
      headers
        .map(h => `"${String(row[h as keyof SampleExcelRow] || '').replace(/"/g, '""')}"`)
        .join(',')
    )
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'CEMS_Contract_Expiry_Template.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
