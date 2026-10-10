import type { ColumnProfile, ColumnType } from '../types';

const BOOL_RE = /^(true|false|yes|no|y|n|0|1)$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$|^\d{1,2}\/\d{1,2}\/\d{2,4}$/;
const NUM_RE = /^[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?([eE][-+]?\d+)?$/;

export function isMissingValue(v: string | undefined): boolean {
  if (v === undefined) return true;
  const s = v.trim().toLowerCase();
  return s === '' || s === 'null' || s === 'na' || s === 'n/a' || s === 'nan' || s === 'undefined' || s === '-';
}

export function toNumber(v: string): number | null {
  const s = v.trim();
  if (!s || !NUM_RE.test(s) || s === '.' || s === '-' || s === '+') return null;
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function matches(type: ColumnType, v: string): boolean {
  switch (type) {
    case 'integer': {
      const n = toNumber(v);
      return n !== null && Number.isInteger(n);
    }
    case 'number':
      return toNumber(v) !== null;
    case 'boolean':
      return BOOL_RE.test(v.trim());
    case 'date':
      return DATE_RE.test(v.trim()) && !Number.isNaN(Date.parse(v.trim().replace(' ', 'T')));
    default:
      return true;
  }
}

/** Infer the column type: the most specific type that ≥ 90% of non-missing values satisfy. */
export function inferType(values: string[]): ColumnType {
  const present = values.filter((v) => !isMissingValue(v));
  if (!present.length) return 'empty';
  const sample = present.length > 2000 ? present.filter((_, i) => i % Math.ceil(present.length / 2000) === 0) : present;
  const share = (t: ColumnType) => sample.filter((v) => matches(t, v)).length / sample.length;
  // booleans of only 0/1 are more useful as integers
  const onlyBinaryDigits = sample.every((v) => v.trim() === '0' || v.trim() === '1');
  if (!onlyBinaryDigits && share('boolean') >= 0.9) return 'boolean';
  if (share('integer') >= 0.9) return 'integer';
  if (share('number') >= 0.9) return 'number';
  if (share('date') >= 0.9) return 'date';
  return 'string';
}

export function profileColumn(name: string, rows: Record<string, string>[]): ColumnProfile {
  const values = rows.map((r) => r[name] ?? '');
  const type = inferType(values);
  let missing = 0;
  let invalid = 0;
  const counts = new Map<string, number>();
  const nums: number[] = [];
  for (const v of values) {
    if (isMissingValue(v)) {
      missing++;
      continue;
    }
    const key = v.trim();
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (type === 'number' || type === 'integer') {
      const n = toNumber(key);
      if (n === null) invalid++;
      else nums.push(n);
    } else if (type !== 'string' && type !== 'empty' && !matches(type, key)) invalid++;
  }
  const topValues = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([value, count]) => ({ value, count }));
  const profile: ColumnProfile = { name, type, missing, unique: counts.size, invalid, topValues };
  if (nums.length) {
    nums.sort((a, b) => a - b);
    profile.min = nums[0];
    profile.max = nums[nums.length - 1];
    profile.mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const mid = Math.floor(nums.length / 2);
    profile.median = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  }
  return profile;
}

export function profileDataset(columns: string[], rows: Record<string, string>[]): ColumnProfile[] {
  return columns.map((c) => profileColumn(c, rows));
}

export interface QualitySummary {
  totalCells: number;
  missingCells: number;
  invalidCells: number;
  completeness: number; // 0..1
  duplicateRows: number;
  insights: string[];
}

export function qualitySummary(columns: string[], rows: Record<string, string>[], profiles: ColumnProfile[]): QualitySummary {
  const totalCells = columns.length * rows.length;
  const missingCells = profiles.reduce((a, p) => a + p.missing, 0);
  const invalidCells = profiles.reduce((a, p) => a + p.invalid, 0);
  const seen = new Set<string>();
  let duplicateRows = 0;
  for (const r of rows) {
    const key = columns.map((c) => r[c]).join('\u0001');
    if (seen.has(key)) duplicateRows++;
    else seen.add(key);
  }
  const insights: string[] = [];
  const completeness = totalCells ? 1 - missingCells / totalCells : 1;
  insights.push(`Overall completeness is ${(completeness * 100).toFixed(1)}% across ${columns.length} columns.`);
  const worst = [...profiles].filter((p) => p.missing > 0).sort((a, b) => b.missing - a.missing).slice(0, 3);
  for (const p of worst)
    insights.push(`"${p.name}" is missing ${p.missing.toLocaleString()} value${p.missing === 1 ? '' : 's'} (${((p.missing / Math.max(1, rows.length)) * 100).toFixed(1)}%).`);
  for (const p of profiles.filter((p) => p.invalid > 0).slice(0, 3))
    insights.push(`"${p.name}" looks like ${p.type} but has ${p.invalid} value${p.invalid === 1 ? '' : 's'} that don't parse as ${p.type}.`);
  if (duplicateRows) insights.push(`${duplicateRows} exact duplicate row${duplicateRows === 1 ? '' : 's'} detected.`);
  const constant = profiles.filter((p) => p.unique === 1 && rows.length > 1);
  if (constant.length) insights.push(`${constant.map((p) => `"${p.name}"`).join(', ')} contain${constant.length === 1 ? 's' : ''} a single constant value.`);
  const ids = profiles.filter((p) => p.unique === rows.length - p.missing && rows.length > 10 && p.type === 'string');
  if (ids.length) insights.push(`${ids.map((p) => `"${p.name}"`).slice(0, 2).join(', ')} look${ids.length === 1 ? 's' : ''} like unique identifier${ids.length === 1 ? '' : 's'}.`);
  if (!worst.length && !invalidCells && !duplicateRows) insights.push('No missing values, type mismatches, or duplicate rows found.');
  return { totalCells, missingCells, invalidCells, completeness, duplicateRows, insights };
}
