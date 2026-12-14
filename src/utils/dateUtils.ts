/**
 * Timezone-resilient date utility functions for CEMS (Contract Expiry Monitoring System).
 */

/**
 * Returns today's local calendar date formatted as YYYY-MM-DD.
 */
export function getTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Adds a signed number of calendar days to a YYYY-MM-DD date string and returns YYYY-MM-DD.
 */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

/**
 * Calculates the exact whole calendar days remaining between an end date and a reference date (defaults to today).
 * Normalizes both dates to UTC midnight to avoid local timezone offset and Daylight Saving Time (DST) discrepancies.
 */
export function calculateDaysRemaining(endDateStr: string, startDateStr: string = getTodayDateStr()): number {
  if (!endDateStr) return 0;

  const endParts = endDateStr.split('-').map(Number);
  const startParts = startDateStr.split('-').map(Number);

  let utcEnd: number;
  let utcStart: number;

  if (endParts.length === 3 && !endParts.some(isNaN)) {
    utcEnd = Date.UTC(endParts[0], endParts[1] - 1, endParts[2]);
  } else {
    const end = new Date(endDateStr);
    if (isNaN(end.getTime())) return 0;
    utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  }

  if (startParts.length === 3 && !startParts.some(isNaN)) {
    utcStart = Date.UTC(startParts[0], startParts[1] - 1, startParts[2]);
  } else {
    const start = new Date(startDateStr);
    if (isNaN(start.getTime())) return 0;
    utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  }

  return Math.round((utcEnd - utcStart) / (1000 * 60 * 60 * 24));
}

/**
 * Normalizes various Excel/CSV date representations (ISO strings, JS Date objects, Excel serial numbers, slash dates)
 * into strict YYYY-MM-DD format if valid, or returns the trimmed original string if invalid.
 */
export function normalizeSpreadsheetDate(raw: unknown): string {
  if (raw === null || raw === undefined) return '';

  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const y = raw.getUTCFullYear();
    const m = String(raw.getUTCMonth() + 1).padStart(2, '0');
    const d = String(raw.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof raw === 'number' && isFinite(raw) && raw > 1000 && raw < 100000) {
    // Excel serial date (days since 1899-12-30)
    const utcEpoch = Date.UTC(1899, 11, 30);
    const parsed = new Date(utcEpoch + Math.round(raw) * 86400000);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }
  }

  const str = String(raw).trim();
  if (!str) return '';

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // Handle YYYY/MM/DD
  const slashISO = str.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (slashISO) {
    return `${slashISO[1]}-${slashISO[2].padStart(2, '0')}-${slashISO[3].padStart(2, '0')}`;
  }

  // Handle MM/DD/YYYY or DD/MM/YYYY if unambiguous, or MM-DD-YYYY
  const mdy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (mdy) {
    const first = parseInt(mdy[1], 10);
    const second = parseInt(mdy[2], 10);
    const year = mdy[3];
    // If first > 12 it must be DD/MM/YYYY, otherwise treat as MM/DD/YYYY
    const month = first > 12 ? second : first;
    const day = first > 12 ? first : second;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Fallback native parse
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return str;
}

/**
 * Checks if a date string is valid and in standard calendar format (YYYY-MM-DD).
 */
export function isValidDateStr(dateStr: string): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(dateStr)) return false;

  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    !isNaN(dt.getTime()) &&
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Builds the standard CEMS reminder milestones [30, 15, 7, 3, 1, 0] for a given expiry date.
 */
export function buildReminderSchedule(endDateStr: string, todayStr: string = getTodayDateStr()) {
  const daysRemaining = calculateDaysRemaining(endDateStr, todayStr);
  const stages = [
    { daysBefore: 30, label: '30-Day Warning' },
    { daysBefore: 15, label: '15-Day Warning' },
    { daysBefore: 7, label: '7-Day Warning' },
    { daysBefore: 3, label: '3-Day Warning' },
    { daysBefore: 1, label: '1-Day Final Call' },
    { daysBefore: 0, label: 'Expiry Day Alert' }
  ];

  return stages.map((stage, idx) => ({
    id: `rem-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    daysBefore: stage.daysBefore,
    sent: daysRemaining < stage.daysBefore,
    date: addDaysToDateStr(endDateStr, -stage.daysBefore),
    label: stage.label
  }));
}
