// Reading a Content-Security-Policy report (app/api/csp-report/route.ts): addresses lose their query string and fragment, so a share
// token or a search never reaches a log.

/** An address without its query or fragment (a share token or a search must never reach the log). */
function bare(value: unknown): string {
  if (typeof value !== 'string') return '';
  try { const u = new URL(value); return `${u.origin}${u.pathname}`.slice(0, 200); } catch { return value.slice(0, 40); }
}

/** The one report in either wire format: the legacy `csp-report` object, or a Reporting API list. */
export function readReports(body: unknown): { directive: string; blocked: string; document: string }[] {
  const items = Array.isArray(body) ? body : [body];
  const out: { directive: string; blocked: string; document: string }[] = [];
  for (const item of items.slice(0, 5)) {
    const r = (item as { 'csp-report'?: Record<string, unknown>; body?: Record<string, unknown> } | null);
    const b = r?.['csp-report'] ?? r?.body;
    if (!b || typeof b !== 'object') continue;
    const directive = String(b['effective-directive'] ?? b.effectiveDirective ?? b['violated-directive'] ?? '').slice(0, 40);
    out.push({
      directive,
      blocked: bare(b['blocked-uri'] ?? b.blockedURL ?? b.blockedUri),
      document: bare(b['document-uri'] ?? b.documentURL ?? b.documentUri),
    });
  }
  return out;
}
