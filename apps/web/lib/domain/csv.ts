/**
 * Minimal RFC 4180 CSV parser and a formula-injection-safe writer.
 * Cells are data: never evaluated. Exported cells beginning with = + - @ TAB CR are prefixed with '.
 */
export function parseCsv(text: string, maxRows = 50_000): { header: string[]; rows: string[][]; truncated: boolean } {
  const records: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;
  let i = 0;
  const src = text.replace(/^﻿/, '');
  while (i < src.length) {
    const ch = src[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      field += ch; i++; continue;
    }
    if (ch === '"' && field === '') { inQuotes = true; i++; continue; }
    if (ch === ',') { row.push(field); field = ''; i++; continue; }
    if (ch === '\r') { i++; continue; }
    if (ch === '\n') {
      row.push(field); field = '';
      if (row.some((c) => c !== '')) records.push(row);
      row = [];
      i++;
      if (records.length > maxRows + 1) break;
      continue;
    }
    field += ch; i++;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some((c) => c !== '')) records.push(row); }
  const header = (records.shift() ?? []).map((h) => h.trim());
  const truncated = records.length > maxRows;
  return { header, rows: records.slice(0, maxRows), truncated };
}

const DANGEROUS = /^[=+\-@\t\r]/;
export function safeCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'string' ? v : v instanceof Date ? v.toISOString() : String(v);
  // Neutralise spreadsheet formulas, but keep plain negative numbers readable as numbers.
  if (DANGEROUS.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}
export function toCsv(header: string[], rows: unknown[][]): string {
  return [header.map(safeCell).join(','), ...rows.map((r) => r.map(safeCell).join(','))].join('\r\n') + '\r\n';
}
