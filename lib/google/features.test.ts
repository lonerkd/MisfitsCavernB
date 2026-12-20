import { describe, expect, it } from 'vitest';
import { buildRaw, isMailAddress, validateMail } from './mail';
import { mapContacts } from './contacts';

describe('mail', () => {
  it('refuses header injection and bad addresses', () => {
    expect(isMailAddress('a@b.co')).toBe(true);
    expect(isMailAddress('a@b.co\nBcc: x@y.z')).toBe(false);
    expect(isMailAddress('a@b.co, c@d.ee')).toBe(false);
    expect(validateMail({ to: 'a@b.co', subject: 'Hi\r\nBcc: x@y.z', body: 'x' })).toMatch(/subject/);
    expect(validateMail({ to: 'a@b.co', subject: 'Hi', body: '  ' })).toMatch(/message/);
    expect(validateMail({ to: 'a@b.co', subject: 'Hi', body: 'x' })).toBeNull();
  });
  it('builds a base64url message with an encoded non-ASCII subject', () => {
    const raw = buildRaw({ to: 'a@b.co', subject: 'Call sheet — Day 3', body: 'Line one\nLine two' });
    expect(raw).not.toMatch(/[+/=]/);
    const text = Buffer.from(raw, 'base64url').toString('utf8');
    expect(text).toContain('To: a@b.co');
    expect(text).toContain('Subject: =?UTF-8?B?');
    const b64 = text.split('\r\n\r\n')[1].replace(/\r\n/g, '');
    expect(Buffer.from(b64, 'base64').toString('utf8')).toBe('Line one\r\nLine two');
  });
});

describe('contacts', () => {
  it('maps People results, skipping empty people and capping', () => {
    const body = { results: [
      { person: { names: [{ displayName: 'Maya Ortiz' }], emailAddresses: [{ value: 'maya@x.co' }], phoneNumbers: [{ value: '555' }] } },
      { person: {} },
      { person: { emailAddresses: [{ value: 'only@x.co' }] } },
    ] };
    expect(mapContacts(body)).toEqual([
      { name: 'Maya Ortiz', email: 'maya@x.co', phone: '555' },
      { name: 'only@x.co', email: 'only@x.co', phone: null },
    ]);
    expect(mapContacts(body, 1)).toHaveLength(1);
    expect(mapContacts(null)).toEqual([]);
  });
});
