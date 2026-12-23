import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { readReports } from '@/lib/security/csp-report';

// Receives Content-Security-Policy-Report-Only reports (next.config.js, BACKLOG 3.81 stage one). Anyone's browser may post here,
// so it takes no session, keeps nothing but one log line, reads at most 8 KB and answers 204 to everything, so a page never
// waits on it. The log line (stdout, because production builds strip console.*) names only the directive and the blocked and
// document addresses with their query strings removed.
const MAX_BYTES = 8_192;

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
      for (const r of readReports(JSON.parse(text))) process.stdout.write(`${JSON.stringify({ csp_report: r })}\n`);
    }
  } catch { /* a malformed report is not worth an error */ }
  return new NextResponse(null, { status: 204 });
}
