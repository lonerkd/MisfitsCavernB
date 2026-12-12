import { describe, expect, it } from 'vitest';
import { accountSql, demoAccountId, DEMO_EMAIL, DEMO_USERNAME, passwordSql } from './account.mjs';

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

  it('makes the password inside Postgres, so the script never holds one', () => {
    const sql = passwordSql();
    expect(sql).toContain('extensions.gen_random_bytes(18)');
    expect(sql).toContain("extensions.gen_salt('bf')");
    expect(sql).toContain(demoAccountId());
    expect(sql).toMatch(/select \(select p from pw\) as password from u;$/);
  });
});
