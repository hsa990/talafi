import { describe, it, expect } from 'vitest';
import { parseCsv, toCsv, safeCell } from '@/lib/domain/csv';
describe('csv', () => {
  it('parses quotes, commas and newlines', () => {
    const p = parseCsv('a,b\r\n"x, y","he said ""hi"""\n1,2\n');
    expect(p.header).toEqual(['a', 'b']);
    expect(p.rows).toEqual([['x, y', 'he said "hi"'], ['1', '2']]);
  });
  it('neutralises formula injection but keeps negative numbers', () => {
    expect(safeCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(safeCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(safeCell('-3')).toBe('-3');
    expect(safeCell('-1+1')).toBe("'-1+1");
    expect(toCsv(['q'], [[null]])).toBe('q\r\n\r\n');
  });
});
