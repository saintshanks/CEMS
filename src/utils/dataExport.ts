/**
 * Real JSON export helpers.
 *
 * Exports contain contract records, reminder thresholds and reminder
 * preferences only — never SMTP settings, passwords, PIN hashes or other
 * secrets (those no longer exist in the app).
 */
import { Contract, EmailConfig } from '../types';
import { calculateDaysRemaining } from './dateUtils';

export const EXPORT_FORMAT_VERSION = 1;

const CSV_FORMULA_TRIGGER = /^[=+\-@\t\r]/;

/**
 * Escapes one CSV cell and neutralizes spreadsheet formula injection by
 * prefixing trigger characters with an apostrophe before quoting.
 */
export function escapeCsvCell(value: unknown): string {
  let text = value === undefined || value === null ? '' : String(value);
  if (CSV_FORMULA_TRIGGER.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** Builds the contract-register CSV export with every cell safely escaped. */
export function buildContractsCsv(contracts: Contract[]): string {
  const headers = ['Ref Number', 'Title', 'Vendor', 'Department', 'Start Date', 'End Date', 'Days Remaining', 'Manager Email', 'Risk Level', 'Status'];
  const rows = (Array.isArray(contracts) ? contracts : []).map((c) => [
    escapeCsvCell(c.referenceNumber || ''),
    escapeCsvCell(c.title || ''),
    escapeCsvCell(c.vendorName || ''),
    escapeCsvCell(c.department || ''),
    escapeCsvCell(c.startDate),
    escapeCsvCell(c.endDate),
    escapeCsvCell(calculateDaysRemaining(c.endDate)),
    escapeCsvCell(c.managerEmail || ''),
    escapeCsvCell(c.riskLevel),
    escapeCsvCell(c.status),
  ]);
  return [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.join(','))].join('\n');
}

export interface CemsExportPayload {
  app: 'CEMS';
  exportFormatVersion: number;
  exportedAt: string;
  appVersion: string;
  contracts: Contract[];
  reminderThresholds: number[];
  reminderPreferences: EmailConfig;
}

export interface BuildExportInput {
  contracts: Contract[];
  thresholds: number[];
  emailConfig: EmailConfig;
  appVersion?: string;
}

export function buildExportPayload({ contracts, thresholds, emailConfig, appVersion }: BuildExportInput): CemsExportPayload {
  const prefs: EmailConfig = {
    senderEmail: emailConfig.senderEmail,
    recipientEmail: emailConfig.recipientEmail,
    appName: emailConfig.appName,
  };

  return {
    app: 'CEMS',
    exportFormatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: appVersion && appVersion.trim() ? appVersion.trim() : 'unknown',
    contracts,
    reminderThresholds: Array.isArray(thresholds) ? [...thresholds] : [],
    reminderPreferences: prefs,
  };
}

export function buildExportFileName(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `CEMS-export-${year}-${month}-${day}.json`;
}

/** Browser/mobile fallback: triggers a download of the JSON text. */
export function downloadJsonInBrowser(fileName: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
