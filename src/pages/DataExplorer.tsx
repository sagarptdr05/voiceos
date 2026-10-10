import { useMemo, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Database,
  Download,
  FileUp,
  Filter,
  Loader2,
  RotateCcw,
  ScanSearch,
  Search,
  ShieldAlert,
  Table2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useRouter } from '../store/Router';
import { useConfirm } from '../store/Confirm';
import { useToast } from '../store/Toasts';
import { Badge, Card, CardHeader, DemoBadge, EmptyState, PageHeader, Segmented, Skeleton } from '../components/ui/primitives';
import { Button } from '../components/ui/Button';
import { StatCard } from '../components/StatCard';
import { AXIS, ChartTooltip, GRID } from '../components/charts/ChartTooltip';
import { CsvError, MAX_FILE_BYTES, parseCsv, toCsv } from '../lib/csv';
import { isMissingValue, profileDataset, qualitySummary, toNumber } from '../lib/dataProfile';
import { classifyRisk, findRiskColumn, parseRiskScore, RISK_COLOR, RISK_LABEL, summarizeRisk, type RiskTier } from '../lib/risk';
import { cn, downloadText, fmtBytes, fmtDateTime, fmtNumber, fmtPct } from '../lib/utils';
import type { ColumnProfile, Dataset } from '../types';

type Tab = 'table' | 'quality' | 'risk';
type Op = 'contains' | 'equals' | 'gt' | 'lt' | 'empty' | 'notempty';
const OPS: { value: Op; label: string }[] = [
  { value: 'contains', label: 'contains' },
  { value: 'equals', label: 'equals' },
  { value: 'gt', label: '>' },
  { value: 'lt', label: '<' },
  { value: 'empty', label: 'is empty' },
  { value: 'notempty', label: 'is not empty' },
];

function matchOp(v: string | undefined, op: Op, val: string): boolean {
  const s = (v ?? '').trim();
  switch (op) {
    case 'contains':
      return s.toLowerCase().includes(val.toLowerCase());
    case 'equals':
      return s.toLowerCase() === val.trim().toLowerCase();
    case 'gt':
    case 'lt': {
      const a = toNumber(s);
      const b = toNumber(val);
      if (a === null || b === null) return false;
      return op === 'gt' ? a > b : a < b;
    }
    case 'empty':
      return isMissingValue(v);
    case 'notempty':
      return !isMissingValue(v);
  }
}

// ---------------------------------------------------------------------------

function Uploader({ onLoaded, compact }: { onLoaded: (d: Dataset) => void; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'drag' | 'parsing'>('idle');
  const [error, setError] = useState<string | null>(null);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!/\.(csv|tsv|txt)$/i.test(file.name) && !/csv|text\/plain|tab-separated/.test(file.type)) {
      setError(`"${file.name}" isn't a CSV file. Upload a .csv, .tsv or .txt file.`);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError(`"${file.name}" is ${fmtBytes(file.size)}. The limit is ${fmtBytes(MAX_FILE_BYTES)} for in-browser processing.`);
      return;
    }
    if (file.size === 0) {
      setError(`"${file.name}" is empty.`);
      return;
    }
    setState('parsing');
    try {
      const text = await file.text();
      // Yield so the loading state renders before a potentially heavy parse.
      await new Promise((r) => setTimeout(r, 30));
      const parsed = parseCsv(text);
      if (parsed.columns.length < 1) throw new CsvError('No columns detected.');
      onLoaded({
        name: file.name,
        source: 'upload',
        columns: parsed.columns,
        rows: parsed.rows,
        loadedAt: new Date().toISOString(),
        sizeBytes: file.size,
        warnings: parsed.warnings,
      });
    } catch (e) {
      setError(e instanceof CsvError ? e.message : `Could not read "${file.name}": ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setState('idle');
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setState((s) => (s === 'parsing' ? s : 'drag'));
        }}
        onDragLeave={() => setState((s) => (s === 'drag' ? 'idle' : s))}
        onDrop={(e) => {
          e.preventDefault();
          setState('idle');
          void handle(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-xl border border-dashed text-center transition-colors',
          compact ? 'px-4 py-5' : 'px-6 py-12',
          state === 'drag' ? 'border-accent bg-accent/[0.06]' : 'border-line-strong bg-surface-2/40',
        )}
      >
        {state === 'parsing' ? (
          <>
            <Loader2 className="size-6 animate-spin text-accent" aria-hidden />
            <p className="mt-3 text-sm" role="status">Parsing locally…</p>
          </>
        ) : (
          <>
            <UploadCloud className={cn('text-faint', compact ? 'size-5' : 'size-7')} aria-hidden />
            <p className="mt-3 text-sm">
              Drop a CSV here or{' '}
              <button onClick={() => input.current?.click()} className="font-medium text-accent hover:underline">
                browse files
              </button>
            </p>
            <p className="mt-1 text-xs text-faint">Processed entirely in your browser — nothing is uploaded. Max {fmtBytes(MAX_FILE_BYTES)}, 100k rows.</p>
          </>
        )}
        <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" onChange={(e) => void handle(e.target.files?.[0])} aria-label="Upload CSV file" />
      </div>
      {error && (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/[0.05] px-3 py-2 text-sm text-danger" role="alert">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function DataTable({ dataset, profiles, riskCol, riskFilter }: { dataset: Dataset; profiles: ColumnProfile[]; riskCol: string | null; riskFilter: RiskTier | 'all' }) {
  const { setQuery } = useRouter();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ col: string; dir: 'asc' | 'desc' } | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [colsOpen, setColsOpen] = useState(false);
  const [filter, setFilter] = useState<{ col: string; op: Op; value: string }>({ col: dataset.columns[0], op: 'contains', value: '' });
  const [filterOn, setFilterOn] = useState(false);

  const types = useMemo(() => new Map(profiles.map((p) => [p.name, p.type])), [profiles]);
  const visible = dataset.columns.filter((c) => !hidden.has(c));

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let r = dataset.rows;
    if (riskCol && riskFilter !== 'all') r = r.filter((row) => classifyRisk(parseRiskScore(row[riskCol])) === riskFilter);
    if (q) r = r.filter((row) => dataset.columns.some((c) => (row[c] ?? '').toLowerCase().includes(q)));
    if (filterOn && filter.col && (filter.value.trim() || filter.op === 'empty' || filter.op === 'notempty'))
      r = r.filter((row) => matchOp(row[filter.col], filter.op, filter.value));
    if (sort) {
      const t = types.get(sort.col);
      const numeric = t === 'number' || t === 'integer';
      const dir = sort.dir === 'asc' ? 1 : -1;
      r = [...r].sort((a, b) => {
        const av = a[sort.col] ?? '';
        const bv = b[sort.col] ?? '';
        const am = isMissingValue(av);
        const bm = isMissingValue(bv);
        if (am || bm) return am === bm ? 0 : am ? 1 : -1; // missing always last
        if (numeric) {
          const an = toNumber(av);
          const bn = toNumber(bv);
          if (an === null || bn === null) return an === bn ? 0 : an === null ? 1 : -1;
          return (an - bn) * dir;
        }
        return av.localeCompare(bv, undefined, { numeric: true }) * dir;
      });
    }
    return r;
  }, [dataset, search, sort, types, filter, filterOn, riskCol, riskFilter]);

  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const p = Math.min(page, pages - 1);
  const slice = rows.slice(p * pageSize, p * pageSize + pageSize);

  const toggleSort = (c: string) => {
    setPage(0);
    setSort((s) => (!s || s.col !== c ? { col: c, dir: 'asc' } : s.dir === 'asc' ? { col: c, dir: 'desc' } : null));
  };

  const exportCsv = () => {
    const name = dataset.name.replace(/\.(csv|tsv|txt)$/i, '').replace(/[^\w.-]+/g, '_');
    downloadText(`${name}_filtered.csv`, toCsv(visible, rows), 'text/csv');
  };

  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-line p-[var(--pad)] lg:flex-row lg:items-center">
        <div className="relative flex-1 lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search all columns…" className="input !pl-9" aria-label="Search rows" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {riskCol && (
            <Segmented
              size="sm"
              label="Risk tier filter"
              value={riskFilter}
              onChange={(v) => { setQuery({ risk: v === 'all' ? null : v }); setPage(0); }}
              options={[
                { value: 'all', label: 'All' },
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Lower' },
                { value: 'invalid', label: 'Invalid' },
              ]}
            />
          )}
          <Button size="sm" variant={filterOn ? 'secondary' : 'outline'} icon={<Filter className="size-3.5" />} onClick={() => setFilterOn((f) => !f)} aria-expanded={filterOn}>
            Filter
          </Button>
          <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setColsOpen(false)}>
            <Button size="sm" variant="outline" icon={<Columns3 className="size-3.5" />} onClick={() => setColsOpen((o) => !o)} aria-expanded={colsOpen} aria-haspopup="true">
              Columns {hidden.size > 0 && <span className="text-faint">({visible.length}/{dataset.columns.length})</span>}
            </Button>
            {colsOpen && (
              <div className="absolute right-0 top-full z-30 mt-1 max-h-72 w-56 overflow-y-auto rounded-lg border border-line-strong bg-surface-2 p-1.5 shadow-xl">
                <div className="flex justify-between px-2 py-1 text-[11px]">
                  <button className="text-accent hover:underline" onClick={() => setHidden(new Set())}>Show all</button>
                  <button className="text-muted hover:underline" onClick={() => setHidden(new Set(dataset.columns.slice(1)))}>Only first</button>
                </div>
                {dataset.columns.map((c) => (
                  <label key={c} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-white/5">
                    <input
                      type="checkbox"
                      checked={!hidden.has(c)}
                      disabled={!hidden.has(c) && visible.length === 1}
                      onChange={() => setHidden((h) => { const n = new Set(h); if (n.has(c)) n.delete(c); else n.add(c); return n; })}
                      className="accent-[var(--accent)]"
                    />
                    <span className="flex-1 truncate">{c}</span>
                    <span className="text-[10px] text-faint">{types.get(c)}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <Button size="sm" variant="outline" icon={<Download className="size-3.5" />} onClick={exportCsv} disabled={!rows.length}>
            Export CSV
          </Button>
        </div>
      </div>

      {filterOn && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-2/40 px-[var(--pad)] py-3">
          <span className="text-xs text-faint">Where</span>
          <select className="input !h-8 !w-auto !py-0 text-xs" value={filter.col} onChange={(e) => { setFilter((f) => ({ ...f, col: e.target.value })); setPage(0); }} aria-label="Filter column">
            {dataset.columns.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="input !h-8 !w-auto !py-0 text-xs" value={filter.op} onChange={(e) => { setFilter((f) => ({ ...f, op: e.target.value as Op })); setPage(0); }} aria-label="Filter operator">
            {OPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {filter.op !== 'empty' && filter.op !== 'notempty' && (
            <input className="input !h-8 !w-40 text-xs" value={filter.value} onChange={(e) => { setFilter((f) => ({ ...f, value: e.target.value })); setPage(0); }} placeholder="value" aria-label="Filter value" />
          )}
          <button onClick={() => { setFilter({ col: dataset.columns[0], op: 'contains', value: '' }); setFilterOn(false); }} className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
            <X className="size-3" /> Clear
          </button>
          {(filter.op === 'gt' || filter.op === 'lt') && types.get(filter.col) !== 'number' && types.get(filter.col) !== 'integer' && (
            <span className="text-xs text-warn">“{filter.col}” isn’t numeric; non-numeric values are excluded.</span>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState icon={<Search className="size-5" />} title="No rows match" description="Adjust the search, filter or risk tier." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <caption className="sr-only">{dataset.name} — {rows.length} rows</caption>
            <thead className="sticky top-0 bg-surface">
              <tr className="border-b border-line">
                {visible.map((c) => {
                  const active = sort?.col === c;
                  return (
                    <th key={c} scope="col" aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="whitespace-nowrap px-3 py-2.5 text-left font-medium text-faint first:pl-[var(--pad)]">
                      <button onClick={() => toggleSort(c)} className="inline-flex items-center gap-1 hover:text-fg">
                        {c}
                        {active ? sort!.dir === 'asc' ? <ArrowUp className="size-3 text-accent" /> : <ArrowDown className="size-3 text-accent" /> : <ArrowUpDown className="size-3 opacity-40" />}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {slice.map((r, i) => (
                <tr key={p * pageSize + i} className="hover:bg-white/[0.02]">
                  {visible.map((c) => {
                    const v = r[c];
                    const missing = isMissingValue(v);
                    const isRisk = c === riskCol;
                    const tier = isRisk ? classifyRisk(parseRiskScore(v)) : null;
                    return (
                      <td key={c} className={cn('max-w-[260px] truncate whitespace-nowrap px-3 py-2 first:pl-[var(--pad)]', (types.get(c) === 'number' || types.get(c) === 'integer') && 'text-right tabular-nums')} title={v}>
                        {missing ? (
                          <span className="text-faint italic">{v?.trim() ? v : 'empty'}</span>
                        ) : tier ? (
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <span className="size-1.5 rounded-full" style={{ background: RISK_COLOR[tier] }} aria-hidden />
                            {v}
                            {tier === 'invalid' && <span className="text-[10px] text-faint">(invalid)</span>}
                          </span>
                        ) : (
                          v
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-[var(--pad)] py-2.5 text-xs text-muted">
        <span>
          {rows.length ? `${fmtNumber(p * pageSize + 1)}–${fmtNumber(Math.min(rows.length, (p + 1) * pageSize))} of ${fmtNumber(rows.length)}` : '0 rows'}
          {rows.length !== dataset.rows.length && <span className="text-faint"> (filtered from {fmtNumber(dataset.rows.length)})</span>}
        </span>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5">
            Rows
            <select className="input !h-7 !w-auto !py-0 text-xs" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}>
              {[25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <Button size="icon-sm" variant="ghost" onClick={() => setPage(Math.max(0, p - 1))} disabled={p === 0} aria-label="Previous page"><ChevronLeft className="size-4" /></Button>
          <span className="tabular-nums">{p + 1} / {pages}</span>
          <Button size="icon-sm" variant="ghost" onClick={() => setPage(Math.min(pages - 1, p + 1))} disabled={p >= pages - 1} aria-label="Next page"><ChevronRight className="size-4" /></Button>
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------

function QualityView({ dataset, profiles }: { dataset: Dataset; profiles: ColumnProfile[] }) {
  const q = useMemo(() => qualitySummary(dataset.columns, dataset.rows, profiles), [dataset, profiles]);
  const numericCols = profiles.filter((p) => p.type === 'number' || p.type === 'integer');
  const catCols = profiles.filter((p) => p.type === 'string' || p.type === 'boolean').filter((p) => p.unique > 0 && p.unique <= 50);
  const [vizCol, setVizCol] = useState<string>(numericCols[0]?.name ?? catCols[0]?.name ?? '');
  const viz = profiles.find((p) => p.name === vizCol);

  const vizData = useMemo(() => {
    if (!viz) return [];
    if ((viz.type === 'number' || viz.type === 'integer') && viz.min !== undefined && viz.max !== undefined) {
      const bins = 12;
      const span = viz.max - viz.min || 1;
      const counts = Array.from({ length: bins }, () => 0);
      for (const r of dataset.rows) {
        const n = toNumber(r[viz.name] ?? '');
        if (n === null) continue;
        counts[Math.min(bins - 1, Math.floor(((n - viz.min) / span) * bins))]++;
      }
      return counts.map((count, i) => ({ name: `${+(viz.min! + (span * i) / bins).toFixed(span < 10 ? 2 : 0)}`, count }));
    }
    return viz.topValues.map((t) => ({ name: t.value.length > 14 ? `${t.value.slice(0, 13)}…` : t.value, count: t.count }));
  }, [viz, dataset]);

  const missingData = profiles.filter((p) => p.missing > 0).map((p) => ({ name: p.name, Missing: p.missing })).sort((a, b) => b.Missing - a.Missing);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Completeness" value={fmtPct(q.completeness, 1)} sub={`${fmtNumber(q.totalCells)} cells`} />
        <StatCard label="Missing values" value={fmtNumber(q.missingCells)} sub={`${profiles.filter((p) => p.missing).length} column(s) affected`} />
        <StatCard label="Type mismatches" value={fmtNumber(q.invalidCells)} sub="values not matching column type" />
        <StatCard label="Duplicate rows" value={fmtNumber(q.duplicateRows)} sub="exact duplicates" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Data-quality insights" subtitle="Computed deterministically from this file" />
          <ul className="space-y-2 px-[var(--pad)] pb-[var(--pad)]">
            {q.insights.map((t, i) => (
              <li key={i} className="flex gap-2 text-sm text-muted"><span className="mt-2 size-1 shrink-0 rounded-full bg-accent" aria-hidden />{t}</li>
            ))}
            {dataset.warnings.map((w, i) => (
              <li key={`w${i}`} className="flex gap-2 text-sm text-warn"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />{w}</li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Missing values by column" />
          <div className="h-56 px-2 pb-4">
            {missingData.length === 0 ? (
              <EmptyState title="No missing values" className="h-full py-0" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={missingData} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid {...GRID} horizontal={false} vertical />
                  <XAxis type="number" {...AXIS} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" {...AXIS} width={110} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="Missing" fill="#fbbf24" radius={[0, 4, 4, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Column distribution"
          subtitle={viz ? `${viz.name} · ${viz.type}` : 'No suitable column'}
          action={
            <select className="input !h-8 !w-auto !py-0 text-xs" value={vizCol} onChange={(e) => setVizCol(e.target.value)} aria-label="Column to visualize">
              {[...numericCols, ...catCols].map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
            </select>
          }
        />
        <div className="h-60 px-2 pb-4">
          {vizData.length === 0 ? (
            <EmptyState title="Nothing to chart" description="Choose a numeric or low-cardinality column." className="h-full py-0" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vizData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="name" {...AXIS} interval="preserveStartEnd" minTickGap={8} />
                <YAxis {...AXIS} allowDecimals={false} width={40} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Rows" fill="var(--accent)" fillOpacity={0.8} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Column profiles" subtitle={`${profiles.length} columns`} />
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-y border-line text-left text-xs text-faint">
                {['Column', 'Type', 'Missing', 'Invalid', 'Unique', 'Min', 'Max', 'Mean', 'Median', 'Top values'].map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 font-medium first:pl-[var(--pad)]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {profiles.map((p) => (
                <tr key={p.name}>
                  <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium first:pl-[var(--pad)]">{p.name}</th>
                  <td className="px-3 py-2"><Badge tone={p.type === 'string' ? 'neutral' : p.type === 'empty' ? 'warn' : 'info'}>{p.type}</Badge></td>
                  <td className={cn('px-3 py-2 tabular-nums', p.missing ? 'text-warn' : 'text-faint')}>{fmtNumber(p.missing)}</td>
                  <td className={cn('px-3 py-2 tabular-nums', p.invalid ? 'text-danger' : 'text-faint')}>{fmtNumber(p.invalid)}</td>
                  <td className="px-3 py-2 tabular-nums">{fmtNumber(p.unique)}</td>
                  {[p.min, p.max, p.mean, p.median].map((v, i) => (
                    <td key={i} className="px-3 py-2 tabular-nums text-muted">{v === undefined ? '—' : +v.toFixed(3)}</td>
                  ))}
                  <td className="max-w-[260px] truncate px-3 py-2 text-xs text-muted" title={p.topValues.map((t) => `${t.value} (${t.count})`).join(', ')}>
                    {p.topValues.slice(0, 3).map((t) => `${t.value} (${t.count})`).join(', ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------

function RiskView({ dataset, riskCol, riskFilter }: { dataset: Dataset; riskCol: string; riskFilter: RiskTier | 'all' }) {
  const { setQuery } = useRouter();
  const s = useMemo(() => summarizeRisk(dataset.rows, riskCol), [dataset, riskCol]);
  const amountCol = dataset.columns.find((c) => /^(amount|value|total|amount_usd)$/i.test(c));
  const idCol = dataset.columns.find((c) => /(transaction_?id|^id$)/i.test(c)) ?? dataset.columns[0];

  const tiers: RiskTier[] = ['high', 'medium', 'low', 'invalid'];
  const pie = tiers.map((t) => ({ name: RISK_LABEL[t], value: s[t], fill: RISK_COLOR[t] })).filter((d) => d.value > 0);

  // Patterns: which values over-index among high-risk records (lift vs. overall rate).
  const patterns = useMemo(() => {
    const overall = s.high / Math.max(1, s.total - s.invalid);
    const out: { column: string; value: string; n: number; high: number; rate: number; lift: number }[] = [];
    for (const c of dataset.columns) {
      if (c === riskCol || c === idCol) continue;
      const groups = new Map<string, { n: number; high: number }>();
      for (const r of dataset.rows) {
        const v = (r[c] ?? '').trim();
        if (!v) continue;
        const g = groups.get(v) ?? { n: 0, high: 0 };
        g.n++;
        if (classifyRisk(parseRiskScore(r[riskCol])) === 'high') g.high++;
        groups.set(v, g);
        if (groups.size > 30) break;
      }
      if (groups.size > 30 || groups.size < 2) continue;
      for (const [value, g] of groups) {
        if (g.n < 10) continue;
        const rate = g.high / g.n;
        if (overall > 0 && rate / overall >= 1.5) out.push({ column: c, value, n: g.n, high: g.high, rate, lift: rate / overall });
      }
    }
    return out.sort((a, b) => b.lift - a.lift).slice(0, 6);
  }, [dataset, riskCol, idCol, s]);

  const amountByTier = useMemo(() => {
    if (!amountCol) return [];
    const acc: Record<string, { sum: number; n: number }> = {};
    for (const r of dataset.rows) {
      const t = classifyRisk(parseRiskScore(r[riskCol]));
      const a = toNumber(r[amountCol] ?? '');
      if (a === null || t === 'invalid') continue;
      acc[t] ??= { sum: 0, n: 0 };
      acc[t].sum += a;
      acc[t].n++;
    }
    return (['high', 'medium', 'low'] as RiskTier[]).filter((t) => acc[t]).map((t) => ({ name: RISK_LABEL[t], 'Avg amount': Math.round(acc[t].sum / acc[t].n), fill: RISK_COLOR[t] }));
  }, [dataset, riskCol, amountCol]);

  const flagged = useMemo(() => {
    const tier = riskFilter === 'all' ? 'high' : riskFilter;
    return dataset.rows
      .filter((r) => classifyRisk(parseRiskScore(r[riskCol])) === tier)
      .sort((a, b) => (parseRiskScore(b[riskCol]) ?? -1) - (parseRiskScore(a[riskCol]) ?? -1));
  }, [dataset, riskCol, riskFilter]);
  const shownTier: RiskTier = riskFilter === 'all' ? 'high' : riskFilter;
  const showCols = [idCol, ...dataset.columns.filter((c) => c !== idCol && c !== riskCol).slice(0, 5), riskCol];

  return (
    <div className="space-y-4">
      {dataset.source === 'demo' && (
        <p className="flex items-start gap-2 rounded-lg border border-dashed border-line-strong px-3 py-2 text-xs text-muted">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden />
          Synthetic demo data. These tiers demonstrate the analysis and are not real-world fraud findings.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {tiers.map((t) => (
          <button
            key={t}
            onClick={() => setQuery({ risk: riskFilter === t ? null : t })}
            aria-pressed={riskFilter === t}
            className={cn('card card-pad text-left transition hover:border-line-strong', riskFilter === t && '!border-[color:var(--tier)]')}
            style={{ ['--tier' as string]: RISK_COLOR[t] }}
          >
            <p className="flex items-center gap-2 text-xs font-medium text-muted">
              <span className="size-2 rounded-full" style={{ background: RISK_COLOR[t] }} aria-hidden />
              {RISK_LABEL[t]}
            </p>
            <p className="mt-3 text-[26px] font-semibold leading-none tabular-nums">{fmtNumber(s[t])}</p>
            <p className="mt-2 text-xs text-faint">
              {fmtPct(s[t] / Math.max(1, s.total), 1)} · {t === 'high' ? '≥ 0.75' : t === 'medium' ? '0.50 – 0.75' : t === 'low' ? '< 0.50' : 'not scored'}
            </p>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader title="Risk distribution" subtitle={`Mean score ${s.mean === null ? '—' : s.mean.toFixed(3)}`} />
          <div className="h-60 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
                  {pie.map((d) => <Cell key={d.name} fill={d.fill} />)}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Score histogram" subtitle="0.05-wide buckets, colored by tier" />
          <div className="h-60 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.histogram} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="bucket" {...AXIS} interval={3} tickFormatter={(v: string) => v.split('–')[0]} />
                <YAxis {...AXIS} allowDecimals={false} width={40} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Records" radius={[3, 3, 0, 0]}>
                  {s.histogram.map((h) => <Cell key={h.bucket} fill={RISK_COLOR[h.tier]} fillOpacity={0.85} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Patterns among high-risk records" subtitle="Values with ≥ 1.5× the overall high-risk rate (min. 10 records)" />
          {patterns.length === 0 ? (
            <p className="px-[var(--pad)] pb-[var(--pad)] text-sm text-faint">No value over-indexes strongly for high risk.</p>
          ) : (
            <ul className="divide-y divide-line px-[var(--pad)] pb-2">
              {patterns.map((pt) => (
                <li key={`${pt.column}=${pt.value}`} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="text-faint">{pt.column} = </span>
                    <span className="font-medium">{pt.value}</span>
                  </span>
                  <span className="text-xs text-muted tabular-nums">{pt.high}/{pt.n} high ({fmtPct(pt.rate)})</span>
                  <Badge tone="danger">{pt.lift.toFixed(1)}×</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Average amount by tier" subtitle={amountCol ? `Column “${amountCol}”` : 'No amount column found'} />
          <div className="h-52 px-2 pb-4">
            {amountByTier.length === 0 ? (
              <EmptyState title="No amount column" className="h-full py-0" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={amountByTier} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="name" {...AXIS} />
                  <YAxis {...AXIS} width={52} />
                  <Tooltip content={<ChartTooltip formatter={(v) => `$${Number(v).toLocaleString()}`} />} />
                  <Bar dataKey="Avg amount" radius={[4, 4, 0, 0]} maxBarSize={48}>
                    {amountByTier.map((d) => <Cell key={d.name} fill={d.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title={`${RISK_LABEL[shownTier]} records`}
          subtitle={`${fmtNumber(flagged.length)} record${flagged.length === 1 ? '' : 's'}${riskFilter === 'all' ? ' · select a tier above to switch' : ''} · sorted by score`}
          action={
            <Button size="sm" variant="outline" icon={<Download className="size-3.5" />} disabled={!flagged.length} onClick={() => downloadText(`${shownTier}_risk_records.csv`, toCsv(dataset.columns, flagged), 'text/csv')}>
              Export
            </Button>
          }
        />
        {flagged.length === 0 ? (
          <p className="px-[var(--pad)] pb-[var(--pad)] text-sm text-faint">No records in this tier.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-y border-line text-left text-xs text-faint">
                  {showCols.map((c) => <th key={c} scope="col" className="whitespace-nowrap px-3 py-2.5 font-medium first:pl-[var(--pad)]">{c}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {flagged.slice(0, 50).map((r, i) => (
                  <tr key={i} className="hover:bg-white/[0.02]">
                    {showCols.map((c) => (
                      <td key={c} className="max-w-[220px] truncate whitespace-nowrap px-3 py-2 first:pl-[var(--pad)]">
                        {c === riskCol ? (
                          <span className="inline-flex items-center gap-1.5 font-medium tabular-nums" style={{ color: RISK_COLOR[shownTier] }}>{r[c] || '—'}</span>
                        ) : (
                          r[c] || <span className="text-faint italic">empty</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {flagged.length > 50 && <p className="border-t border-line px-[var(--pad)] py-2.5 text-xs text-faint">Showing top 50 of {fmtNumber(flagged.length)}. Use the Table tab or Export for all rows.</p>}
          </div>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------

export default function DataExplorer() {
  const { dataset, setDataset, loadDemoDataset, clearDataset, recordAnalysis, datasetPersisted, analysisRuns } = useStore();
  const { query, setQuery } = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [showUploader, setShowUploader] = useState(false);

  const profiles = useMemo(() => (dataset ? profileDataset(dataset.columns, dataset.rows) : []), [dataset]);
  const riskCol = dataset ? findRiskColumn(dataset.columns) : null;
  const tabParam = query.get('tab') as Tab | null;
  const tab: Tab = tabParam === 'quality' || (tabParam === 'risk' && riskCol) ? tabParam : 'table';
  const riskParam = query.get('risk');
  const riskFilter: RiskTier | 'all' = riskParam === 'high' || riskParam === 'medium' || riskParam === 'low' || riskParam === 'invalid' ? riskParam : 'all';
  const lastRun = dataset ? analysisRuns.find((r) => r.datasetName === dataset.name) : undefined;

  const onLoaded = (d: Dataset) => {
    setDataset(d);
    setShowUploader(false);
    setQuery({ tab: null, risk: null });
    const rc = findRiskColumn(d.columns);
    toast.success(`Loaded ${d.name}`, `${fmtNumber(d.rows.length)} rows × ${d.columns.length} columns${rc ? ' · risk_score detected' : ''}${d.warnings.length ? ` · ${d.warnings.length} warning(s)` : ''}`);
  };

  const analyze = () => {
    if (!dataset) return;
    const s = riskCol ? summarizeRisk(dataset.rows, riskCol) : null;
    recordAnalysis({ datasetName: dataset.name, source: dataset.source, rowCount: dataset.rows.length, high: s?.high ?? 0, medium: s?.medium ?? 0, low: s?.low ?? 0, invalidRisk: s?.invalid ?? 0 });
    setQuery({ tab: riskCol ? 'risk' : 'quality' });
    toast.success('Analysis recorded', s ? `${s.high} high-risk of ${fmtNumber(s.total)} rows` : `${fmtNumber(dataset.rows.length)} rows profiled`);
  };

  const clear = async () => {
    const yes = await confirm({ title: 'Clear the active dataset?', description: dataset?.source === 'upload' ? 'The uploaded data will be removed from this browser. Your original file is untouched.' : 'The demo dataset will be unloaded. You can load it again any time.', confirmLabel: 'Clear dataset', tone: 'danger' });
    if (yes) {
      clearDataset();
      toast.info('Dataset cleared');
    }
  };

  if (!dataset)
    return (
      <div>
        <PageHeader title="Data Explorer" description="Upload a CSV to profile it, explore rows, and run risk analysis — all locally in your browser." />
        <Card className="card-pad">
          <Uploader onLoaded={onLoaded} />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
            <span>No file handy?</span>
            <Button size="sm" variant="outline" icon={<Database className="size-3.5" />} onClick={loadDemoDataset}>Load synthetic demo transactions</Button>
          </div>
        </Card>
      </div>
    );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Data Explorer"
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-fg">{dataset.name}</span>
            {dataset.source === 'demo' ? <DemoBadge /> : <Badge tone="accent">Uploaded</Badge>}
            <span>· {fmtNumber(dataset.rows.length)} rows × {dataset.columns.length} columns · {fmtBytes(dataset.sizeBytes)} · loaded {fmtDateTime(dataset.loadedAt)}</span>
          </span>
        }
        actions={
          <>
            <Button variant="outline" size="sm" icon={<FileUp className="size-3.5" />} onClick={() => setShowUploader((s) => !s)} aria-expanded={showUploader}>Upload CSV</Button>
            {dataset.source !== 'demo' && <Button variant="ghost" size="sm" icon={<RotateCcw className="size-3.5" />} onClick={loadDemoDataset}>Use demo data</Button>}
            <Button variant="ghost" size="sm" icon={<Trash2 className="size-3.5" />} onClick={() => void clear()}>Clear</Button>
            <Button variant="primary" size="sm" icon={<ScanSearch className="size-3.5" />} onClick={analyze} disabled={!dataset.rows.length}>Analyze</Button>
          </>
        }
      />

      {showUploader && (
        <Card className="card-pad">
          <Uploader onLoaded={onLoaded} compact />
        </Card>
      )}

      {!datasetPersisted && (
        <p className="flex items-start gap-2 rounded-lg border border-warn/25 bg-warn/[0.05] px-3 py-2 text-xs text-muted" role="status">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" aria-hidden />
          This file is too large to keep in browser storage. It works for this session but you’ll need to re-upload it after reloading.
        </p>
      )}
      {dataset.warnings.length > 0 && (
        <details className="rounded-lg border border-warn/20 bg-warn/[0.04] px-3 py-2 text-xs text-muted">
          <summary className="cursor-pointer text-warn">{dataset.warnings.length} parser warning{dataset.warnings.length > 1 ? 's' : ''}</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">{dataset.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </details>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Data views" className="inline-flex rounded-[10px] border border-line-strong bg-surface-2 p-0.5">
          {([
            { id: 'table', label: 'Table', icon: Table2 },
            { id: 'quality', label: 'Profile & quality', icon: ScanSearch },
            { id: 'risk', label: 'Risk analysis', icon: ShieldAlert, disabled: !riskCol },
          ] as const).map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              disabled={'disabled' in t && t.disabled}
              title={'disabled' in t && t.disabled ? 'Requires a risk_score column' : undefined}
              onClick={() => setQuery({ tab: t.id === 'table' ? null : t.id })}
              className={cn('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40', tab === t.id ? 'bg-surface-3 text-fg ring-1 ring-white/[0.06]' : 'text-muted enabled:hover:text-fg')}
            >
              <t.icon className="size-3.5" aria-hidden />
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-faint">
          {riskCol ? `Risk column: “${riskCol}”` : 'No risk_score column — risk analysis unavailable'}
          {lastRun && ` · last analyzed ${fmtDateTime(lastRun.timestamp)}`}
        </p>
      </div>

      {dataset.rows.length === 0 ? (
        <Card><EmptyState icon={<Table2 className="size-5" />} title="This file has headers but no rows" description="Upload a CSV that contains data rows." /></Card>
      ) : profiles.length === 0 ? (
        <Skeleton className="h-96" />
      ) : tab === 'table' ? (
        <DataTable key={dataset.loadedAt} dataset={dataset} profiles={profiles} riskCol={riskCol} riskFilter={riskFilter} />
      ) : tab === 'quality' ? (
        <QualityView key={dataset.loadedAt} dataset={dataset} profiles={profiles} />
      ) : (
        <RiskView dataset={dataset} riskCol={riskCol!} riskFilter={riskFilter} />
      )}
    </div>
  );
}
