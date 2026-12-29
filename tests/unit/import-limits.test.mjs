import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMPORT_LIMITS,
  formatBytes,
  validateImportFile,
  validateAndNormalizeHeaders,
  validateMatrixLimits,
  validateRowCount,
} from '../../src/utils/importLimits.ts';

test('import limits expose documented constants', () => {
  assert.deepEqual(IMPORT_LIMITS, {
    maxFileBytes: 5 * 1024 * 1024,
    maxRows: 5000,
    maxColumns: 50,
    maxCellLength: 1000,
    maxHeaderLength: 120,
  });
});

test('validateImportFile rejects legacy/unsupported/empty/oversized files', () => {
  assert.equal(validateImportFile('register.xlsx', 1024), null);
  assert.equal(validateImportFile('REGISTER.CSV', 1), null);
  assert.match(validateImportFile('register.xls', 1024), /Legacy \.xls files are not supported/);
  assert.match(validateImportFile('register.txt', 1024), /Unsupported file type/);
  assert.match(validateImportFile('register.xlsx', 0), /empty/);
  assert.match(validateImportFile('register.xlsx', NaN), /empty/);
  assert.match(validateImportFile('register.xlsx', IMPORT_LIMITS.maxFileBytes + 1), /too large/);
  assert.equal(validateImportFile('register.xlsx', IMPORT_LIMITS.maxFileBytes), null);
});

test('header normalization enforces column/header limits and unique names', () => {
  const ok = validateAndNormalizeHeaders(['Reference_No', 'Reference_No', '', 'Expiry_Date']);
  assert.equal(ok.error, null);
  assert.deepEqual(ok.headers, ['Reference_No', 'Reference_No_2', 'Column_3', 'Expiry_Date']);

  const tooMany = validateAndNormalizeHeaders(Array.from({ length: 51 }, (_, i) => `H${i}`));
  assert.match(tooMany.error, /51 columns.*maximum is 50 columns/);

  const longHeader = validateAndNormalizeHeaders(['x'.repeat(121)]);
  assert.match(longHeader.error, /header exceeds 120 characters/);
  assert.equal(validateAndNormalizeHeaders(['x'.repeat(120)]).error, null);
});

test('matrix validation enforces rows, columns and cell lengths', () => {
  assert.equal(validateMatrixLimits([]), null);
  assert.equal(validateMatrixLimits([['A', 'B'], ['1', '2']]), null);

  const tooManyRows = [['H'], ...Array.from({ length: 5001 }, () => ['v'])];
  assert.match(validateMatrixLimits(tooManyRows), /5001 rows.*maximum is 5000 rows/);
  const maxRows = [['H'], ...Array.from({ length: 5000 }, () => ['v'])];
  assert.equal(validateMatrixLimits(maxRows), null);

  const tooManyCols = [Array.from({ length: 51 }, () => 'H')];
  assert.match(validateMatrixLimits(tooManyCols), /51 columns.*maximum is 50 columns/);

  const longCell = [['H'], ['x'.repeat(1001)]];
  assert.match(validateMatrixLimits(longCell), /cell at row 2, column 1 exceeds 1000 characters/);
  assert.equal(validateMatrixLimits([['H'], ['x'.repeat(1000)]]), null);

  const longHeader = [['h'.repeat(121)]];
  assert.match(validateMatrixLimits(longHeader), /header in column 1 exceeds 120 characters/);
  // Date cells are rendered as YYYY-MM-DD and not rejected as short.
  assert.equal(validateMatrixLimits([['Date'], [new Date()]]), null);
});

test('row count validation and byte formatting', () => {
  assert.equal(validateRowCount(5000), null);
  assert.match(validateRowCount(5001), /maximum is 5000 rows/);
  assert.equal(validateRowCount(5001, 'CSV'), 'CSV has 5001 data rows. The maximum is 5000 rows per import.');
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');
});
