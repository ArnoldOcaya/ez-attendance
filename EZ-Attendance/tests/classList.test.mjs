import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { readClassList } from '../app/classList.js';

const csv = (text) => readClassList(strToU8(text));
const xlsx = (rows, strings = '') => readClassList(zipSync({
  'xl/worksheets/sheet1.xml': strToU8(`<worksheet><sheetData>${rows}</sheetData></worksheet>`),
  ...(strings && { 'xl/sharedStrings.xml': strToU8(`<sst>${strings}</sst>`) }),
}));
const grace = { name: 'Grace Akello', studentNumber: '2101009999', email: 'grace@example.com' };

test('simple CSV', () => {
  assert.deepEqual(csv('Name,Student number,Email\nGrace Akello,2101009999,grace@example.com\n'), [grace]);
});

test('Excel CSV: BOM, semicolons, Windows line ends, quotes, title rows, extra columns, split names', () => {
  const text = '\uFEFF"No.";"First Name";"Last Name";"Reg. No";"E-mail Address"\r\n1;"Grace";"Akello";2101009999;grace@example.com\r\n;;;;\r\n';
  assert.deepEqual(csv(text), [grace]);
  assert.deepEqual(csv('Class list 2026\n\nStudent Name,Student No,Email\n"Akello, ""G""",7,g@x.y'), [{ name: 'Akello, "G"', studentNumber: '7', email: 'g@x.y' }]);
});

test('xlsx: shared and inline strings, numbers in scientific notation, skipped cells, entities', () => {
  const rows = '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>Email</t></is></c></row>'
    + '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" s="1"/><c r="C2"><v>2.101009999E9</v></c><c r="D2" t="str"><f>x</f><v>grace@example.com</v></c></row>';
  const strings = '<si><t>Name</t></si><si><t>Student Number</t></si><si><r><t xml:space="preserve">Grace </t></r><r><rPr/><t>Ak&amp;llo</t></r></si>';
  assert.deepEqual(xlsx(rows, strings), [{ ...grace, name: 'Grace Ak&llo' }]);
});

test('files it cannot use', () => {
  assert.throws(() => csv('a,b\n1,2'), /heading row/);
  assert.throws(() => csv(''), /heading row/);
  assert.throws(() => readClassList(new Uint8Array([0xd0, 0xcf, 0x11])), /xlsx/);
  assert.throws(() => readClassList(new Uint8Array([0x50, 0x4b, 0, 0])));
});
