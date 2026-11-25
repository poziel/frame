import {expect, test} from 'bun:test';
import {
  readCsv,
  sheetColumn,
} from '../packages/core/src/modules/viewer/services/viewerTable';

test('parses quoted cells, newlines, escaped quotes and trailing blanks', () => {
  expect(
    readCsv('Name,Notes,\r\nCreek,"a,b",\r\nRidge,"two\n""rows""",').rows
  ).toEqual([
    ['Name', 'Notes', ''],
    ['Creek', 'a,b', ''],
    ['Ridge', 'two\n"rows"', ''],
  ]);
  expect(readCsv('').rows).toEqual([]);
});

test('bounds the displayed grid and generates spreadsheet headings', () => {
  const result = readCsv(('x,'.repeat(102) + '\n').repeat(5001));
  expect(result.rows).toHaveLength(5000);
  expect(result.rows[0]).toHaveLength(100);
  expect(result.truncated).toBe(true);
  expect([0, 25, 26, 51, 52, 99].map(sheetColumn)).toEqual([
    'A',
    'Z',
    'AA',
    'AZ',
    'BA',
    'CV',
  ]);
});
