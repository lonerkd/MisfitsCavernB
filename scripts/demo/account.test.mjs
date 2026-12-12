import { describe, expect, it } from 'vitest';
import { accountSql, demoAccountId, DEMO_EMAIL, DEMO_USERNAME, freshPassword, passwordSql } from './account.mjs';

describe('the staging demo account', () => {
  it('has one stable id, so the SQL can run twice', () => {
    expect(demoAccountId()).toBe(demoAccountId());
    expect(demoAccountId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('makes the account with no password, an email identity and the username the demo builder looks for', () => {
    const sql = accountSql();
    expect(sql).toContain(`'${DEMO_EMAIL}'`);
    expect(sql).toContain(`"username":"${DEMO_USERNAME}"`);
    expect(sql).toContain("'', now(),"); // encrypted_password is empty
    expect(sql).toContain('insert into auth.identities');
    expect(sql.match(/on conflict/g)).toHaveLength(2);
    expect(DEMO_EMAIL.endsWith('.invalid')).toBe(true); // never a real mailbox
  });

  it('sets a password only through bcrypt, and refuses a short one', () => {
    const pw = freshPassword();
    expect(pw.length).toBeGreaterThanOrEqual(20);
    expect(freshPassword()).not.toBe(pw);
    expect(passwordSql(pw)).toContain("extensions.gen_salt('bf')");
    expect(passwordSql(pw)).toContain(demoAccountId());
    expect(() => passwordSql('short')).toThrow();
    expect(passwordSql("it's-a-long-password-1234")).toContain("it''s");
  });
});
