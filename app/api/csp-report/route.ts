import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { readReports } from '@/lib/security/csp-report';
import { adminClient } from '@/lib/google/server';

// Receives Content-Security-Policy-Report-Only reports (next.config.js, BACKLOG 3.81). Anyone's browser may post here,
// so it takes no session, reads at most 8 KB and answers 204 to everything, so a page never waits on it. Each report is
// logged (stdout, because production builds strip console.*) naming only the directive and the blocked and document
// addresses with their query strings removed, and counted in csp_report_counts by directive, blocked host and UTC day
// (host only, never a path, at most 500 distinct rows a day) for the admin audit page.
const MAX_BYTES = 8_192;
const MAX_DISTINCT_PER_DAY = 500;
const DIRECTIVE = /^[a-z][a-z-]*$/;
const HOST = /^[a-z0-9][a-z0-9.-]*$/;

/** The host part of a blocked address, or null when it has none that is safe to keep (inline, eval, malformed). */
function hostOf(blocked: string): string | null {
  try {
    const host = new URL(blocked).hostname.toLowerCase();
    return HOST.test(host) && host.length <= 253 ? host : null;
  } catch {
    return null;
  }
}

/** Count one report in csp_report_counts with the service role; a counting failure never fails the report. */
async function recordReport(directiveRaw: string, blocked: string): Promise<void> {
  const directive = directiveRaw.trim().toLowerCase();
  const host = hostOf(blocked);
  if (!host || !DIRECTIVE.test(directive) || directive.length > 64) return;
  const admin = adminClient();
  if (!admin) return;
  const day = new Date().toISOString().slice(0, 10);
  const { data: existing, error } = await admin.from('csp_report_counts').select('count').eq('directive', directive).eq('blocked_host', host).eq('day', day).maybeSingle();
  if (error) return;
  if (!existing) {
    const { count } = await admin.from('csp_report_counts').select('directive', { count: 'exact', head: true }).eq('day', day);
    if ((count ?? 0) >= MAX_DISTINCT_PER_DAY) return;
    await admin.from('csp_report_counts').insert({ directive, blocked_host: host, day, count: 1 });
    return;
  }
  await admin.from('csp_report_counts')
    .update({ count: Number(existing.count) + 1, updated_at: new Date().toISOString() })
    .eq('directive', directive).eq('blocked_host', host).eq('day', day);
}

/** The body as text, or null as soon as it passes the cap: anyone can post here, so it is never read whole first. */
async function readSmall(req: NextRequest): Promise<string | null> {
  const reader = req.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}

export async function POST(req: NextRequest) {
  const limit = checkRateLimit(getClientIp(req), { maxRequests: 30, windowMs: 60_000, scope: 'csp-report' });
  if (!limit.allowed) return new NextResponse(null, { status: 204 });
  try {
    const text = await readSmall(req);
    if (text !== null) {
      for (const r of readReports(JSON.parse(text))) {
        process.stdout.write(`${JSON.stringify({ csp_report: r })}\n`);
        await recordReport(r.directive, r.blocked).catch(() => undefined);
      }
    }
  } catch { /* a malformed report is not worth an error */ }
  return new NextResponse(null, { status: 204 });
}
