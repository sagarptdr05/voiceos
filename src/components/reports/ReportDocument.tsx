import type { Report } from '../../types';
import { fmtDateTime } from '../../lib/utils';

/** Paper-styled report. Used for both on-screen preview and the print portal. */
export function ReportDocument({ report }: { report: Report }) {
  return (
    <article className="mx-auto max-w-[820px] bg-white text-[#14161a] [font-feature-settings:'tnum']">
      <header className="border-b-2 border-[#14161a] pb-4">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5b6370]">VOICEOS · AI Command Center</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">{report.title}</h1>
            <p className="mt-1 text-sm text-[#4b5260]">{report.subtitle}</p>
          </div>
          <dl className="shrink-0 text-right text-xs text-[#4b5260]">
            <dt className="sr-only">Generated</dt>
            <dd>Generated {fmtDateTime(report.generatedAt)}</dd>
            <dt className="sr-only">Period</dt>
            <dd className="mt-0.5">Period: {report.rangeLabel}</dd>
          </dl>
        </div>
        {report.containsDemoData && (
          <p className="mt-3 rounded border border-dashed border-[#9aa2ae] px-2.5 py-1.5 text-[11px] text-[#4b5260]">
            Includes clearly-labeled synthetic demo data. Demo figures are illustrative and are not real-world findings.
          </p>
        )}
      </header>

      {report.sections.map((s, i) => (
        <section key={i} className="mt-7">
          <h2 className="border-b border-[#d7dbe0] pb-1.5 text-[15px] font-semibold">{s.heading}</h2>
          {s.metrics && (
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {s.metrics.map((m) => (
                <div key={m.label}>
                  <dt className="text-[11px] uppercase tracking-wide text-[#6b7280]">{m.label}</dt>
                  <dd className="mt-0.5 text-[15px] font-semibold">{m.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {s.text?.map((t, k) => (
            <p key={k} className="mt-3 text-[13px] leading-relaxed text-[#2b2f36]">
              {t}
            </p>
          ))}
          {s.table && s.table.rows.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-[12px]">
                {s.table.caption && <caption className="mb-1 text-left text-[11px] text-[#6b7280]">{s.table.caption}</caption>}
                <thead>
                  <tr className="border-b border-[#14161a] text-left">
                    {s.table.columns.map((c) => (
                      <th key={c} scope="col" className="whitespace-nowrap py-1.5 pr-3 font-semibold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.table.rows.map((r, ri) => (
                    <tr key={ri} className="border-b border-[#e5e7eb]">
                      {r.map((v, ci) => (
                        <td key={ci} className={`py-1.5 pr-3 align-top ${typeof v === 'number' ? 'tabular-nums' : ''}`}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {s.table && s.table.rows.length === 0 && <p className="mt-3 text-[13px] text-[#6b7280]">No rows.</p>}
        </section>
      ))}

      <footer className="mt-10 border-t border-[#d7dbe0] pt-3 text-[10.5px] text-[#6b7280]">
        Generated locally in the browser by VOICEOS from workspace data. Workflow runs are simulations; no external systems were contacted.
      </footer>
    </article>
  );
}
