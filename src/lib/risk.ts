// Risk classification. Thresholds are fixed by product requirements:
//   high   : risk_score >= 0.75
//   medium : 0.50 <= risk_score < 0.75
//   low    : risk_score < 0.50
// Missing, non-numeric, or out-of-range [0, 1] values are classified as "invalid" and never guessed.

export type RiskTier = 'high' | 'medium' | 'low' | 'invalid';

export const HIGH_RISK = 0.75;
export const MEDIUM_RISK = 0.5;

export function parseRiskScore(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v <= 1 ? v : null;
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n <= 1 ? n : null;
}

export function classifyRisk(score: number | null): RiskTier {
  if (score === null) return 'invalid';
  if (score >= HIGH_RISK) return 'high';
  if (score >= MEDIUM_RISK) return 'medium';
  return 'low';
}

export const RISK_LABEL: Record<RiskTier, string> = {
  high: 'High risk',
  medium: 'Medium risk',
  low: 'Lower risk',
  invalid: 'Missing / invalid',
};

export const RISK_COLOR: Record<RiskTier, string> = {
  high: '#f87171',
  medium: '#fbbf24',
  low: '#4ade80',
  invalid: '#6b7280',
};

/** Find the risk_score column (case-insensitive, tolerant of spaces/dashes). */
export function findRiskColumn(columns: string[]): string | null {
  return columns.find((c) => c.trim().toLowerCase().replace(/[\s-]+/g, '_') === 'risk_score') ?? null;
}

export interface RiskSummary {
  column: string;
  total: number;
  high: number;
  medium: number;
  low: number;
  invalid: number;
  mean: number | null;
  histogram: { bucket: string; count: number; tier: RiskTier }[];
}

export function summarizeRisk(rows: Record<string, string>[], column: string): RiskSummary {
  let high = 0,
    medium = 0,
    low = 0,
    invalid = 0,
    sum = 0,
    valid = 0;
  // 0.05-wide buckets so no bucket straddles the 0.50 / 0.75 thresholds.
  const buckets = Array.from({ length: 20 }, () => 0);
  for (const r of rows) {
    const s = parseRiskScore(r[column]);
    const tier = classifyRisk(s);
    if (tier === 'high') high++;
    else if (tier === 'medium') medium++;
    else if (tier === 'low') low++;
    else invalid++;
    if (s !== null) {
      sum += s;
      valid++;
      buckets[Math.min(19, Math.floor(s * 20 + 1e-9))]++;
    }
  }
  return {
    column,
    total: rows.length,
    high,
    medium,
    low,
    invalid,
    mean: valid ? sum / valid : null,
    histogram: buckets.map((count, i) => {
      const lo = i / 20;
      return {
        bucket: `${lo.toFixed(2)}–${(lo + 0.05).toFixed(2)}`,
        count,
        tier: classifyRisk(lo + 0.025),
      };
    }),
  };
}
