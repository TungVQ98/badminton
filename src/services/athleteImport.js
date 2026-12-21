import Papa from 'papaparse';
import { SKILL_LEVELS, normalizeSkillLevel } from '../engine/constants.js';

const clean = value => String(value ?? '').trim().normalize('NFC');
const key = value => clean(value).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const gender = value => ({ nam: 'nam', nu: 'nữ', male: 'nam', female: 'nữ' })[key(value)] ?? '';
const level = value => {
  const code = normalizeSkillLevel(clean(value).toUpperCase().replace(/\s+/g, ''));
  return SKILL_LEVELS.includes(code) ? code : '';
};

export function athleteRows(rows) {
  const nonempty = rows.filter(row => row.some(cell => clean(cell)));
  const header = nonempty.findIndex(row => row.some(cell =>
    /^(ho (va )?ten( vdv)?|ten( vdv)?|name|full name)$/.test(key(cell))));
  const columns = header >= 0 ? nonempty[header].map(key) : [];
  const nameColumn = columns.findIndex(cell => /^(ho (va )?ten( vdv)?|ten( vdv)?|name|full name)$/.test(cell));
  const genderColumn = columns.findIndex(cell => /^(gioi tinh|gender|sex)$/.test(cell));
  const levelColumn = columns.findIndex(cell => /^(trinh do|hang|level|skill)$/.test(cell));

  return nonempty.slice(header + 1).flatMap(row => {
    const cells = row.map(clean);
    if (header < 0 && /^\d+$/.test(cells[0]) && cells.length > 1) cells.shift();
    const name = header >= 0 ? cells[nameColumn] : cells[0]?.replace(/^\s*\d+[.)-]?\s+/, '');
    if (!name || !/\p{L}/u.test(name)) return [];
    if (header >= 0) return [[name, gender(cells[genderColumn]), level(cells[levelColumn])]];
    return [[name, cells.slice(1).map(gender).find(Boolean) ?? '', cells.slice(1).map(level).find(Boolean) ?? '']];
  });
}

export function parseAthleteText(text, separator) {
  if (!separator && !/[\t,;|]/.test(text)) {
    return athleteRows(text.split(/\r?\n/).map(line => line.trim().split(/\s{2,}/)));
  }
  const parsed = Papa.parse(text, {
    delimiter: separator ?? '',
    delimitersToGuess: ['\t', ',', ';', '|'],
    skipEmptyLines: 'greedy',
  });
  if (parsed.errors.some(error => error.type === 'Quotes')) throw new Error('Tệp có dấu ngoặc kép không hợp lệ.');
  return athleteRows(parsed.data);
}

export async function readAthleteFile(file, progress) {
  const extension = file.name.split('.').at(-1).toLowerCase();
  if (file.size > 15 * 1024 * 1024) throw new Error('Tệp phải nhỏ hơn hoặc bằng 15 MB.');
  if (extension === 'xlsx') {
    const { default: readWorkbook } = await import('read-excel-file');
    return athleteRows(await readWorkbook(file));
  }
  if (['csv', 'tsv', 'txt'].includes(extension)) {
    return parseAthleteText(await file.text(), extension === 'tsv' ? '\t' : undefined);
  }
  if (!['png', 'jpg', 'jpeg', 'webp', 'bmp'].includes(extension)) {
    throw new Error('Chọn tệp XLSX, CSV, TSV, TXT hoặc ảnh PNG, JPG, WEBP, BMP.');
  }
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(['vie', 'eng'], 1, {
    logger: status => {
      if (status.status === 'recognizing text') progress(Math.round(status.progress * 100));
    },
  });
  try {
    const { data } = await worker.recognize(file);
    return parseAthleteText(data.text);
  } finally {
    await worker.terminate();
  }
}
