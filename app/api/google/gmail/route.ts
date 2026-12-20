import { NextRequest, NextResponse } from 'next/server';
import { buildRaw, validateMail } from '@/lib/google/mail';
import { googleFetch, withGoogle } from '@/lib/google/routeKit';

// Send one message from the signed-in person's own Gmail. The client previews and confirms first; this never reads mail.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { to?: string; subject?: string; body?: string } | null;
  const bad = validateMail(body ?? {});
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });
  return withGoogle(req, 'gmail', async (token) => {
    const raw = buildRaw({ to: body!.to!, subject: body!.subject!, body: body!.body! });
    const r = await googleFetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }) });
    if (!r.ok) return NextResponse.json({ error: 'Gmail didn’t send it. Nothing was sent; try again.' }, { status: 502 });
    return NextResponse.json({ ok: true });
  });
}
