/** Supabase free-plan limits the health page sets usage against (the numbers Supabase publishes for the free plan). */
export const FREE_PLAN = {
  databaseBytes: 500 * 1024 * 1024,
  storageBytes: 1024 * 1024 * 1024,
  monthlyActiveUsers: 50_000,
} as const;

export type Gauge = { used: number; limit: number; fraction: number; level: 'ok' | 'warn' | 'over' };

/** How full a limit is: `warn` from 80%, `over` from 100%. A zero limit reads as full rather than dividing by it. */
export function gauge(used: number, limit: number): Gauge {
  const fraction = limit > 0 ? used / limit : 1;
  return { used, limit, fraction, level: fraction >= 1 ? 'over' : fraction >= 0.8 ? 'warn' : 'ok' };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i += 1; }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}
