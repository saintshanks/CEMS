import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContractsCsv, escapeCsvCell } from '../../src/utils/dataExport.ts';
import { isElectronUserAgent } from '../../src/utils/desktopBridge.ts';

test('escapeCsvCell neutralizes spreadsheet formula triggers', () => {
  for (const prefix of ['=', '+', '-', '@', '\t', '\r']) {
    const cell = escapeCsvCell(`${prefix}CMD()`);
    assert.equal(cell, `"'${prefix}CMD()"`, `prefix ${JSON.stringify(prefix)}`);
  }
  assert.equal(escapeCsvCell('normal text'), '"normal text"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell(null), '""');
  assert.equal(escapeCsvCell(undefined), '""');
  assert.equal(escapeCsvCell(0), '"0"');
});

test('buildContractsCsv escapes fields and neutralizes formula payloads', () => {
  const csv = buildContractsCsv([
    {
      id: 'C-1',
      referenceNumber: '=1+1',
      title: '+SUM(A1)',
      vendorName: '-2+3',
      department: '@cmd',
      startDate: '2026-01-01',
      endDate: '2099-01-01',
      managerEmail: 'manager@example.com',
      riskLevel: 'Low',
      status: 'Active',
    },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^"Ref Number","Title","Vendor","Department"/);
  assert.ok(lines[1].includes(`"'=1+1"`));
  assert.ok(lines[1].includes(`"'+SUM(A1)"`));
  assert.ok(lines[1].includes(`"'-2+3"`));
  assert.ok(lines[1].includes(`"'@cmd"`));
});

test('isElectronUserAgent identifies Electron renderers only', () => {
  assert.equal(isElectronUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Electron/45.7.0 Chrome/140.0.0.0 Safari/537.36'), true);
  assert.equal(isElectronUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36'), false);
  assert.equal(isElectronUserAgent(''), false);
  assert.equal(isElectronUserAgent('not-electron/1.0'), false);
});
