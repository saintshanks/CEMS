import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import writeXlsxFile from 'write-excel-file/node';
import readXlsxFile from 'read-excel-file/node';

test('write-excel-file and read-excel-file round-trip the contract template', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cems-xlsx-'));
  const filePath = path.join(dir, 'sample.xlsx');
  const rows = [
    ['Reference_No', 'Contract_Title', 'Contractor_Partner', 'Department', 'Start_Date', 'Expiry_Date', 'Manager_Email', 'Risk_Level'],
    ['OGDCL-2026-001', 'Compressor Maintenance', 'Acme Energy Services', 'Production', '2026-01-01', '2027-01-01', 'manager@example.com', 'High'],
    ['OGDCL-2026-002', 'Pipeline Inspection', 'Northline Inspection Co', 'Operations', '2026-02-15', '2026-12-31', 'ops@example.com', 'Medium'],
  ];
  await writeXlsxFile(rows, {}, { worker: false }).toFile(filePath);

  const sheets = await readXlsxFile(filePath, { worker: false });
  assert.equal(sheets.length, 1);
  assert.equal(sheets[0].sheet, 'Sheet1');
  const parsed = sheets[0].data;
  assert.equal(parsed.length, 3);
  assert.deepEqual(parsed[0], rows[0]);
  assert.equal(parsed[1][0], 'OGDCL-2026-001');
  assert.equal(parsed[1][1], 'Compressor Maintenance');
  assert.equal(parsed[2][1], 'Pipeline Inspection');
  assert.ok(fs.statSync(filePath).size > 0);
});

test('generated template file is a ZIP container, not legacy XLS', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cems-xlsx-magic-'));
  const filePath = path.join(dir, 'magic.xlsx');
  await writeXlsxFile([['A', 'B'], ['1', '2']], {}, { worker: false }).toFile(filePath);
  const head = fs.readFileSync(filePath).subarray(0, 2).toString('ascii');
  assert.equal(head, 'PK');
});
