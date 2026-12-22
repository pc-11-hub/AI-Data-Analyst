import * as XLSX from 'xlsx';
import type { ColumnInfo, DatasetRecord } from './analyzer';
import { detectColumnType } from './analyzer';

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
export const MAX_ROWS = 20000;
export const ACCEPTED_EXTENSIONS = ['.csv', '.xlsx', '.xls'];

export interface ParsedFile {
  columns: ColumnInfo[];
  rows: DatasetRecord[];
  rowCount: number;
  columnCount: number;
}

export function validateFile(file: File): string | null {
  const ext = '.' + file.name.split('.').pop()?.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.includes(ext)) {
    return `Unsupported file type "${ext}". Please upload a CSV, XLSX, or XLS file.`;
  }
  if (file.size > MAX_FILE_SIZE) {
    return `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). The limit is 10 MB.`;
  }
  if (file.size === 0) {
    return 'The file appears to be empty.';
  }
  return null;
}

export async function parseFile(file: File, onProgress?: (pct: number) => void): Promise<ParsedFile> {
  onProgress?.(15);
  const buffer = await file.arrayBuffer();
  onProgress?.(45);
  const workbook = XLSX.read(buffer, { cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('The file contains no worksheets.');
  const sheet = workbook.Sheets[sheetName];
  onProgress?.(65);

  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });
  if (raw.length === 0) throw new Error('No data rows were found in the file. Make sure the first sheet has a header row followed by data.');

  const headerSet = new Set<string>();
  for (const key of Object.keys(raw[0])) headerSet.add(key);
  for (const row of raw) for (const key of Object.keys(row)) headerSet.add(key);
  const headers = [...headerSet].filter((h) => h !== '' && h !== '__EMPTY');
  if (headers.length === 0) throw new Error('No columns were detected in the file.');

  const limited = raw.slice(0, MAX_ROWS);
  onProgress?.(85);

  const rows: DatasetRecord[] = limited.map((rawRow) => {
    const row: DatasetRecord = {};
    for (const h of headers) {
      const v = rawRow[h];
      if (v === null || v === undefined) {
        row[h] = null;
      } else if (v instanceof Date) {
        row[h] = v.toISOString().slice(0, 10);
      } else if (typeof v === 'number') {
        row[h] = v;
      } else {
        row[h] = String(v);
      }
    }
    return row;
  });

  const columns: ColumnInfo[] = headers.map((name) => ({
    name,
    type: detectColumnType(rows.map((r) => r[name])),
  }));
  onProgress?.(100);

  return {
    columns,
    rows,
    rowCount: rows.length,
    columnCount: columns.length,
    ...(raw.length > MAX_ROWS ? { rowCount: MAX_ROWS } : {}),
  };
}
