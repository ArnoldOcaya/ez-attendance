import { strFromU8, unzipSync } from 'fflate';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (xml) => xml.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (match, hex, dec, name) => (
  hex || dec ? String.fromCodePoint(parseInt(hex ?? dec, hex ? 16 : 10)) : ENTITIES[name] ?? match
));
const textOf = (xml) => unescape([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((match) => match[1]).join(''));

function readXlsx(bytes) {
  const wanted = /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/;
  const files = unzipSync(bytes, { filter: (file) => wanted.test(file.name) && file.originalSize < 20e6 });
  const sheet = Object.keys(files).filter((name) => name.includes('sheet')).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)))
    .find((name) => name.includes('worksheets'));
  if (!sheet) throw new Error('That file has no sheets in it.');

  const strings = files['xl/sharedStrings.xml']
    ? [...strFromU8(files['xl/sharedStrings.xml']).matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map((match) => textOf(match[1]))
    : [];
  return [...strFromU8(files[sheet]).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(([, row]) => {
    const cells = [];
    for (const [, attributes, content = ''] of row.matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const letters = attributes.match(/\sr="([A-Z]+)/)?.[1];
      const column = letters ? [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1 : cells.length;
      const type = attributes.match(/\st="(\w+)"/)?.[1];
      const value = content.match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1] ?? '';
      if (type === 's') cells[column] = strings[Number(value)] ?? '';
      else if (type === 'inlineStr') cells[column] = textOf(content);
      else if (type === 'str' || value === '') cells[column] = unescape(value);
      else cells[column] = String(Number(value)); // long numbers may be stored as 2.1E9
    }
    return Array.from(cells, (cell) => cell ?? '');
  });
}

function readCsv(content) {
  const firstLine = content.slice(0, content.indexOf('\n') + 1 || undefined);
  const separator = [',', ';', '\t'].reduce((best, s) => (firstLine.split(s).length > firstLine.split(best).length ? s : best));
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < content.length; i += 1) {
    const c = content[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (content[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
    } else if (c === '"') {
      quoted = true;
    } else if (c === separator || c === '\n') {
      rows.at(-1).push(cell);
      cell = '';
      if (c === '\n') rows.push([]);
    } else if (c !== '\r') {
      cell += c;
    }
  }
  rows.at(-1).push(cell);
  return rows;
}

/**
 * Finds the students in an Excel (.xlsx) or CSV file, given its bytes.
 * Looks for a heading row with name, number and email columns; other rows and columns are ignored.
 */
export function readClassList(bytes) {
  let rows;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) rows = readXlsx(bytes);
  else if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('This is an old .xls file. Save it as .xlsx or CSV and try again.');
  else rows = readCsv(strFromU8(bytes).replace(/^\uFEFF/, ''));

  for (let i = 0; i < Math.min(rows.length, 30); i += 1) {
    const headings = rows[i].map((cell) => cell.trim().toLowerCase());
    const email = headings.findIndex((h) => /e-?mail/.test(h));
    const number = headings.findIndex((h) => /(student|reg|matric|admission).*(no|num|id)|^(number|student ?id)$/.test(h) && !/name/.test(h));
    const names = headings.flatMap((h, column) => (/name/.test(h) && !/user/.test(h) ? [column] : []));
    if (email >= 0 && number >= 0 && names.length) {
      return rows.slice(i + 1)
        .map((row) => ({
          name: names.map((column) => (row[column] ?? '').trim()).filter(Boolean).join(' '),
          studentNumber: (row[number] ?? '').trim(),
          email: (row[email] ?? '').trim(),
        }))
        .filter((student) => student.name || student.studentNumber || student.email);
    }
  }
  throw new Error('Could not find the columns. The sheet needs a heading row with Name, Student number and Email.');
}
