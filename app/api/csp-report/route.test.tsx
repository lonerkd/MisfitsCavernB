import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';
import { readReports } from '@/lib/security/csp-report';

const post = (body: string, ip = '9.9.9.9') => new NextRequest('http://localhost/api/csp-report', { method: 'POST', body, headers: { 'x-forwarded-for': ip, 'content-type': 'application/csp-report' } });

describe('csp report endpoint', () => {
  it('reads the legacy format and drops query strings', () => {
    expect(readReports({ 'csp-report': { 'effective-directive': 'connect-src', 'blocked-uri': 'https://x.example/a?token=secret', 'document-uri': 'https://misfitscavern.com/s/abc?t=1' } }))
      .toEqual([{ directive: 'connect-src', blocked: 'https://x.example/a', document: 'https://misfitscavern.com/s/abc' }]);
  });

  it('reads the Reporting API format', () => {
    expect(readReports([{ type: 'csp-violation', body: { effectiveDirective: 'frame-src', blockedURL: 'https://y.example/p', documentURL: 'https://misfitscavern.com/' } }]))
      .toEqual([{ directive: 'frame-src', blocked: 'https://y.example/p', document: 'https://misfitscavern.com/' }]);
  });

  it('answers 204 and logs one line, with no secret in it', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const res = await POST(post(JSON.stringify({ 'csp-report': { 'effective-directive': 'script-src', 'blocked-uri': 'https://z.example/s.js?key=hunter2', 'document-uri': 'https://misfitscavern.com/' } }), '1.1.1.1'));
    expect(res.status).toBe(204);
    const line = write.mock.calls.map((c) => String(c[0])).join('');
    write.mockRestore();
    expect(line).toContain('"directive":"script-src"');
    expect(line).not.toContain('hunter2');
  });

  it('answers 204 to garbage and to an oversized body', async () => {
    expect((await POST(post('not json', '2.2.2.2'))).status).toBe(204);
    expect((await POST(post('x'.repeat(9000), '3.3.3.3'))).status).toBe(204);
  });

  it('stops reading a huge anonymous body instead of holding all of it', async () => {
    let pulled = 0;
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(c) { if (pulled >= 1000) return c.close(); pulled++; c.enqueue(new Uint8Array(1024)); },
      cancel() { cancelled = true; },
    });
    const req = new NextRequest('http://localhost/api/csp-report', { method: 'POST', body, headers: { 'x-forwarded-for': '4.4.4.4' }, duplex: 'half' } as ConstructorParameters<typeof NextRequest>[1]);
    expect((await POST(req)).status).toBe(204);
    expect(cancelled).toBe(true);
    expect(pulled).toBeLessThan(20);
  });
});
