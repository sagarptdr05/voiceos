// Safe localStorage wrapper: never throws, validates shape, recovers from corruption.

const PREFIX = 'voiceos:v1:';

function getStore(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = `${PREFIX}__probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

let cached: Storage | null | undefined;
function store(): Storage | null {
  if (cached === undefined) cached = getStore();
  return cached;
}

export function storageAvailable(): boolean {
  return store() !== null;
}

export type Validator<T> = (value: unknown) => T | null;

/** Load a value; returns `fallback` when missing, unparsable, or rejected by the validator. */
export function loadItem<T>(key: string, validate: Validator<T>, fallback: T): { value: T; recovered: boolean } {
  const s = store();
  if (!s) return { value: fallback, recovered: false };
  let raw: string | null = null;
  try {
    raw = s.getItem(PREFIX + key);
  } catch {
    return { value: fallback, recovered: false };
  }
  if (raw === null) return { value: fallback, recovered: false };
  try {
    const parsed: unknown = JSON.parse(raw);
    const valid = validate(parsed);
    if (valid === null) return { value: fallback, recovered: true };
    return { value: valid, recovered: false };
  } catch {
    return { value: fallback, recovered: true };
  }
}

/** Returns false if the write failed (quota exceeded or storage unavailable). */
export function saveItem(key: string, value: unknown): boolean {
  const s = store();
  if (!s) return false;
  try {
    s.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeItem(key: string): void {
  const s = store();
  if (!s) return;
  try {
    s.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

export function clearAll(): void {
  const s = store();
  if (!s) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => s.removeItem(k));
  } catch {
    /* ignore */
  }
}

// ---- tiny schema helpers -------------------------------------------------

export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
export const isStr = (v: unknown): v is string => typeof v === 'string';
export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
export const isIso = (v: unknown): v is string => isStr(v) && !Number.isNaN(new Date(v).getTime());

/** Validate an array element-by-element, dropping invalid entries. Returns null if not an array. */
export function arrayOf<T>(v: unknown, item: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null;
  const out: T[] = [];
  for (const x of v) {
    const ok = item(x);
    if (ok !== null) out.push(ok);
  }
  return out;
}

export function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return isStr(v) && (options as readonly string[]).includes(v) ? (v as T) : fallback;
}
