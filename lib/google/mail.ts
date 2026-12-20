// Build a plain-text email for the Gmail send call (RFC 5322, base64url). Pure. Refuses header injection:
// a line break in an address or subject would let a person add headers (a hidden Bcc) to a message.
export interface MailInput { to: string; subject: string; body: string; from?: string }

const ADDRESS = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;
export const isMailAddress = (v: unknown): v is string => typeof v === 'string' && v.length <= 254 && ADDRESS.test(v);

export function validateMail(i: Partial<MailInput>): string | null {
  if (!isMailAddress(i.to)) return 'Enter one valid email address.';
  if (typeof i.subject !== 'string' || !i.subject.trim() || i.subject.length > 200 || /[\r\n]/.test(i.subject)) return 'The subject is needed, one line, under 200 characters.';
  if (typeof i.body !== 'string' || !i.body.trim() || i.body.length > 20000) return 'The message is needed, under 20,000 characters.';
  return null;
}

/** RFC 2047 encoded-word, so a subject with accents or emoji survives. */
const encodeSubject = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`);

export function buildRaw(i: MailInput): string {
  const lines = [
    `To: ${i.to}`,
    `Subject: ${encodeSubject(i.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(i.body.replace(/\r?\n/g, '\r\n'), 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n'),
  ];
  return Buffer.from(lines.join('\r\n'), 'utf8').toString('base64url');
}
