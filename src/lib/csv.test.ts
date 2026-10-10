import { describe, expect, it } from 'vitest';
import { CsvError, parseCsv } from './csv';
import { inferType, profileColumn } from './dataProfile';

describe('parseCsv', () => {
  it('parses quoted fields, escaped quotes and CRLF', () => {
    const r = parseCsv('id,name,note\r\n1,"Smith, J","said ""hi"""\r\n2,Lee,\r\n');
    expect(r.columns).toEqual(['id', 'name', 'note']);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]).toEqual({ id: '1', name: 'Smith, J', note: 'said "hi"' });
  });
  it('detects semicolons and tabs', () => {
    expect(parseCsv('a;b\n1;2').rows[0]).toEqual({ a: '1', b: '2' });
    expect(parseCsv('a\tb\n1\t2').rows[0]).toEqual({ a: '1', b: '2' });
  });
  it('handles ragged rows, blank and duplicate headers', () => {
    const r = parseCsv('a,,a\n1,2\n1,2,3,4');
    expect(r.columns).toEqual(['a', 'column_2', 'a_2']);
    expect(r.rows[0].a_2).toBe('');
    expect(r.warnings.join(' ')).toMatch(/different number of fields/);
  });
  it('rejects empty and binary input', () => {
    expect(() => parseCsv('   ')).toThrow(CsvError);
    expect(() => parseCsv('a\u0000b')).toThrow(CsvError);
  });
  it('strips BOM', () => {
    expect(parseCsv('﻿x,y\n1,2').columns).toEqual(['x', 'y']);
  });
});

describe('type inference', () => {
  it('infers types', () => {
    expect(inferType(['1', '2', '3'])).toBe('integer');
    expect(inferType(['1.5', '2', ''])).toBe('number');
    expect(inferType(['2024-01-01', '2024-02-03 10:00:00'])).toBe('date');
    expect(inferType(['true', 'false'])).toBe('boolean');
    expect(inferType(['a', 'b'])).toBe('string');
    expect(inferType(['', 'NA'])).toBe('empty');
  });
  it('profiles numeric column with missing/invalid', () => {
    const rows = [{ x: '1' }, { x: '3' }, { x: '' }, { x: '2' }, { x: '5' }, { x: '4' }, { x: '6' }, { x: '7' }, { x: '8' }, { x: '9' }, { x: 'oops' }];
    const p = profileColumn('x', rows);
    expect(p.type).toBe('integer');
    expect(p.missing).toBe(1);
    expect(p.invalid).toBe(1);
    expect(p.median).toBe(5);
  });
});
