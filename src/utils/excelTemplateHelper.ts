import writeXlsxFile, { type Row } from 'write-excel-file/browser';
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
    description: 'Contract identification code shown in the register. Duplicate references are allowed; check your source data if they should be unique.'
  },
  {
    column: 'Contract_Title',
    required: true,
    format: 'Text',
    example: 'Drilling Rig Services - Qadirpur',
    description: 'Clear descriptive title shown in dashboard tables, reminder drafts, and desktop notifications.'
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
    description: 'Contract end date. Creates local 30, 15, 7, 3, 1-day and expiry-day reminder checkpoints.'
  },
  {
    column: 'Manager_Email',
    required: false,
    format: 'Email Address',
    example: 'ops.manager@cems.example',
    description: 'Responsible owner email address used as the default recipient for prepared reminder drafts.'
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

export async function downloadSampleXlsx(): Promise<void> {
  const rows = buildSampleExcelRows();
  const headerRow: Row = EXCEL_TEMPLATE_COLUMNS.map(col => ({
    value: col.column,
    fontWeight: 'bold',
    textColor: '#FFFFFF',
    backgroundColor: '#0A2A3C',
    align: 'center'
  }));

  const dataRows: Row[] = rows.map(row =>
    EXCEL_TEMPLATE_COLUMNS.map(col => ({
      value: row[col.column as keyof SampleExcelRow] ?? '',
      type: String
    }))
  );

  // worker: false avoids blob workers under the strict packaged CSP.
  await writeXlsxFile(
    [headerRow, ...dataRows],
    {
      sheet: 'Expiry_Tracking',
      stickyRowsCount: 1,
      columns: [
        { width: 24 },
        { width: 42 },
        { width: 30 },
        { width: 24 },
        { width: 14 },
        { width: 14 },
        { width: 28 }
      ]
    },
    { worker: false }
  ).toFile('CEMS_Contract_Expiry_Template.xlsx');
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
