// Minimal RFC 4180-style CSV parser that runs entirely in the browser.
// Handles quoted fields, escaped quotes, CRLF/LF/CR line endings, BOM, delimiter detection,
// ragged rows, blank/duplicate headers, and enforces size limits.

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_ROWS = 100_000;
export const MAX_COLUMNS = 200;

export interface ParseResult {
  columns: string[];
  rows: Record<string, string>[];
  warnings: string[];
}

export class CsvError extends Error {}

export function detectDelimiter(sample: string): string {
  const firstLines = sample.split(/\r\n|\n|\r/).slice(0, 5);
  const candidates = [',', ';', '\t', '|'];
  let best = ',';
  let bestScore = -1;
  for (const d of candidates) {
    const counts = firstLines.map((l) => countOutsideQuotes(l, d));
    if (!counts[0]) continue;
    const consistent = counts.filter((c) => c === counts[0]).length;
    const score = consistent * 1000 + counts[0];
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

function countOutsideQuotes(line: string, d: string): number {
  let n = 0;
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === d && !q) n++;
  }
  return n;
}

/** Tokenize CSV text into rows of fields. */
export function tokenize(text: string, delimiter: string, maxRows = MAX_ROWS + 1): { rows: string[][]; truncated: boolean; unterminated: boolean } {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;
  let i = 0;
  const n = text.length;
  let truncated = false;

  while (i < n) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"' && field === '') {
      inQuotes = true;
      i++;
      continue;
    }
    if (ch === delimiter) {
      row.push(field);
      field = '';
      i++;
      continue;
    }
    if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      if (ch === '\r' && text[i + 1] === '\n') i++;
      i++;
      if (rows.length >= maxRows) {
        truncated = i < n;
        break;
      }
      continue;
    }
    field += ch;
    i++;
  }
  const unterminated = inQuotes;
  if (!truncated && (field !== '' || row.length)) {
    row.push(field);
    rows.push(row);
  }
  return { rows, truncated, unterminated };
}

export function parseCsv(input: string): ParseResult {
  const warnings: string[] = [];
  let text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  if (!text.trim()) throw new CsvError('The file is empty.');
  if (text.includes('\u0000')) throw new CsvError('This looks like a binary file, not a CSV.');

  const delimiter = detectDelimiter(text.slice(0, 20_000));
  if (delimiter !== ',') warnings.push(`Detected "${delimiter === '\t' ? 'tab' : delimiter}" as the delimiter.`);

  const { rows: raw, truncated, unterminated } = tokenize(text, delimiter);
  text = '';
  if (unterminated) warnings.push('File ends inside a quoted field; the last record may be incomplete.');

  const nonEmpty = raw.filter((r) => !(r.length === 1 && r[0].trim() === ''));
  if (nonEmpty.length === 0) throw new CsvError('No rows found in the file.');

  const headerRaw = nonEmpty[0];
  if (headerRaw.length > MAX_COLUMNS) throw new CsvError(`Too many columns (${headerRaw.length}). Limit is ${MAX_COLUMNS}.`);

  const seen = new Map<string, number>();
  let blankHeaders = 0;
  let dupHeaders = 0;
  const columns = headerRaw.map((h, idx) => {
    let name = h.trim();
    if (!name) {
      name = `column_${idx + 1}`;
      blankHeaders++;
    }
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    if (count > 0) {
      dupHeaders++;
      name = `${name}_${count + 1}`;
    }
    return name;
  });
  if (blankHeaders) warnings.push(`${blankHeaders} blank header${blankHeaders > 1 ? 's were' : ' was'} auto-named.`);
  if (dupHeaders) warnings.push(`${dupHeaders} duplicate header${dupHeaders > 1 ? 's were' : ' was'} renamed.`);

  let ragged = 0;
  const rows: Record<string, string>[] = [];
  for (let r = 1; r < nonEmpty.length && rows.length < MAX_ROWS; r++) {
    const cells = nonEmpty[r];
    if (cells.length !== columns.length) ragged++;
    const obj: Record<string, string> = {};
    for (let c = 0; c < columns.length; c++) obj[columns[c]] = (cells[c] ?? '').slice(0, 2000);
    rows.push(obj);
  }
  if (ragged) warnings.push(`${ragged} row${ragged > 1 ? 's have' : ' has'} a different number of fields than the header (padded or trimmed).`);
  if (truncated || nonEmpty.length - 1 > MAX_ROWS) warnings.push(`Only the first ${MAX_ROWS.toLocaleString()} rows were loaded.`);
  if (rows.length === 0) warnings.push('The file has a header row but no data rows.');

  return { columns, rows, warnings };
}

/** Serialize rows to CSV (used for exporting filtered views). */
export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
  const esc = (v: unknown) => {
    const s = v === undefined || v === null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(esc).join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\n');
}
