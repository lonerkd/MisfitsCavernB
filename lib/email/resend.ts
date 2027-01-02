// Sending one email through Resend's HTTP API (server only). The key is RESEND_API_KEY (already set in Vercel for the auth mail);
// the sender is NOTIFY_EMAIL_FROM, or the verified domain's no-reply address. Kept to one small function so a test passes a stand-in.
/** `idempotencyKey`: the same key twice within a day sends once (Resend keeps it 24 hours), so a retry after a timeout cannot send twice. */
export interface MailMessage { to: string; subject: string; text: string; html: string; idempotencyKey?: string }
export type MailSend = (m: MailMessage) => Promise<{ ok: boolean; status: number }>;

export const DEFAULT_FROM = 'Misfits Cavern <noreply@misfitscavern.com>';

/** A sender that posts to Resend; ten seconds, then it gives up (the worker asks again within the hour). */
export function resendMailer(apiKey: string, from: string = DEFAULT_FROM): MailSend {
  return async (m) => {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', ...(m.idempotencyKey ? { 'Idempotency-Key': m.idempotencyKey } : {}) },
        body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
        signal: AbortSignal.timeout(10_000),
      });
      return { ok: res.ok, status: res.status };
    } catch {
      return { ok: false, status: 0 };
    }
  };
}
