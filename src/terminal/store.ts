// everything the toys remember, in one key, on the visitor's device only.
// the privacy page describes what is in here: keep the two in step.
const KEY = 'jaPortfolio:toys';

export interface Toys {
  eggs?: string[];
  /** first and latest day the terminal was used */
  first?: string;
  last?: string;
  plant?: { since: string; watered: number; last: string };
  snake?: number;
}

export function load(): Toys {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || '{}');
    return t && typeof t === 'object' ? t : {};
  } catch {
    return {};
  }
}

export function save(change: Partial<Toys>): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...change })); } catch {}
}

export function forget(): void {
  try { localStorage.removeItem(KEY); } catch {}
}

/** the visitor's own calendar day, as 2026-12-30 */
export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
