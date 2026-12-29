export const IMPORT_LIMITS = {
  maxFileBytes: 5 * 1024 * 1024,
  maxRows: 5000,
  maxColumns: 50,
  maxCellLength: 1000,
  maxHeaderLength: 120,
} as const;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Validates a user-selected import file before it is read into memory.
 * Returns a user-facing error message, or null when the file is acceptable.
 */
export function validateImportFile(fileName: string, size: number): string | null {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.xls') && !lower.endsWith('.xlsx')) {
    return 'Legacy .xls files are not supported for security reasons. Open the file in Excel and save it as .xlsx or .csv, then try again.';
  }

  if (!lower.endsWith('.xlsx') && !lower.endsWith('.csv')) {
    return 'Unsupported file type. Please upload an .xlsx or .csv contract spreadsheet.';
  }

  if (!Number.isFinite(size) || size <= 0) {
    return 'The selected file is empty. Choose an .xlsx or .csv file with contract rows.';
  }

  if (size > IMPORT_LIMITS.maxFileBytes) {
    return `The file is too large (${formatBytes(size)}). The maximum import size is ${formatBytes(IMPORT_LIMITS.maxFileBytes)}.`;
  }

  return null;
}

/**
 * Validates a header row and returns normalized, unique headers.
 * Returns an error when the column count or a header length exceeds the limits.
 */
export function validateAndNormalizeHeaders(
  rawHeaders: unknown[]
): { headers: string[]; error: string | null } {
  if (rawHeaders.length > IMPORT_LIMITS.maxColumns) {
    return {
      headers: [],
      error: `The spreadsheet has ${rawHeaders.length} columns. The maximum is ${IMPORT_LIMITS.maxColumns} columns.`,
    };
  }

  const seen = new Map<string, number>();
  const headers: string[] = [];

  for (let i = 0; i < rawHeaders.length; i++) {
    const value = rawHeaders[i];
    let header = value === null || value === undefined ? '' : String(value).trim();
    if (!header) header = `Column_${i + 1}`;

    if (header.length > IMPORT_LIMITS.maxHeaderLength) {
      return {
        headers: [],
        error: `Column ${i + 1} header exceeds ${IMPORT_LIMITS.maxHeaderLength} characters. Use shorter column names.`,
      };
    }

    const count = seen.get(header) || 0;
    seen.set(header, count + 1);
    if (count > 0) {
      header = `${header}_${count + 1}`;
    }
    headers.push(header);
  }

  return { headers, error: null };
}

/**
 * Validates a table matrix (header + data rows) against row, column and cell limits.
 * The matrix must contain raw cell values before conversion.
 */
export function validateMatrixLimits(
  matrix: unknown[][],
  label = 'Worksheet'
): string | null {
  if (!Array.isArray(matrix) || matrix.length === 0) return null;

  if (matrix.length - 1 > IMPORT_LIMITS.maxRows) {
    return `${label} has ${matrix.length - 1} rows. The maximum is ${IMPORT_LIMITS.maxRows} rows per import.`;
  }

  let maxColumns = 0;
  for (const row of matrix) {
    if (Array.isArray(row) && row.length > maxColumns) maxColumns = row.length;
  }
  if (maxColumns > IMPORT_LIMITS.maxColumns) {
    return `${label} has ${maxColumns} columns. The maximum is ${IMPORT_LIMITS.maxColumns} columns.`;
  }

  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (cell === null || cell === undefined) continue;
      const rendered = cell instanceof Date ? 'YYYY-MM-DD' : String(cell);
      const limit = r === 0 ? IMPORT_LIMITS.maxHeaderLength : IMPORT_LIMITS.maxCellLength;
      if (rendered.length > limit) {
        const where = r === 0
          ? `header in column ${c + 1}`
          : `cell at row ${r + 1}, column ${c + 1}`;
        return `${label} ${where} exceeds ${limit} characters.`;
      }
    }
  }

  return null;
}

export function validateRowCount(count: number, label = 'File'): string | null {
  if (count > IMPORT_LIMITS.maxRows) {
    return `${label} has ${count} data rows. The maximum is ${IMPORT_LIMITS.maxRows} rows per import.`;
  }
  return null;
}
