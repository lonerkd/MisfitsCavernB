import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';

// BACKLOG 3.37: an e2e spec gets its backend from the shared `stack` fixture (e2e/support/stack.ts), never its own copy.
// A hand-rolled connection is the drift the fixture exists to end (it ignored staging, never cleaned up, and read the
// environment a different way in every file). New specs that copy the old setup fail here.
const specs = readdirSync('e2e').filter((f) => f.endsWith('.spec.ts'));

const FORBIDDEN = [
  [/npx supabase status/, "reads the stack itself (`npx supabase status`): use `stack.admin`, `stack.anonClient()`, `stack.url`, `stack.dbUrl`"],
  [/process\.env\.E2E_LOCAL_STACK/, 'reads E2E_LOCAL_STACK itself: use `stackEnabled` / `stackSkipReason` from ./support/stack'],
  [/createClient\([^)]*SERVICE_ROLE_KEY/, 'builds its own service-role client: use `stack.admin`'],
  [/auth\.admin\.createUser/, 'creates users itself (`auth.admin.createUser`): use `stack.createUser` (QA-marked, removed at teardown)'],
  [/(?<![\w.])createClient\(/, 'builds its own Supabase client: use `stack.admin` or `stack.anonClient()`'],
];

// An account made on purpose through the sign-up form (auth-journey runs against whatever URL it is pointed at, production by choice) is the one exception.
const EXEMPT = new Set(['auth-journey.spec.ts']);

// A spec signs in with `signInAs` / `stack.signIn`, not its own copy of the form steps. These sign in differently on purpose: the island's
// retries while the form hydrates, the suspension spec expects the sign-in to fail, and the rest drive the sign-in page itself.
const OWN_SIGN_IN = new Set([
  'auth-journey.spec.ts', 'auth-validation.spec.ts', 'island.spec.ts', 'suspend-user.spec.ts', 'password-recovery.spec.ts',
  'login-smoke.spec.ts', 'legal.spec.ts', 'route-smoke.spec.ts', 'theme-default.spec.ts',
  'community-page.spec.ts', // signs in from the page the sign-in redirect left it on, which is the thing it tests
]);

describe('e2e specs use the shared stack fixture', () => {
  it('finds the specs', () => {
    expect(specs.length).toBeGreaterThan(100);
  });

  it('an email a spec chooses for itself is a QA address, never a real-looking one', () => {
    const offenders = specs.filter((f) => !EXEMPT.has(f) && /createUser\(\{[^}]*email:\s*[`'"][^`'"]*@(?!journey\.test)/.test(readFileSync(`e2e/${f}`, 'utf8')));
    expect(offenders).toEqual([]);
  });

  for (const [pattern, why] of FORBIDDEN) {
    it(`no spec ${why.split(':')[0]}`, () => {
      const offenders = specs.filter((f) => !EXEMPT.has(f) && pattern.test(readFileSync(`e2e/${f}`, 'utf8')));
      expect(offenders, `${offenders.join(', ')} ${why}`).toEqual([]);
    });
  }

  it('no spec copies the sign-in form steps: use `signInAs` or `stack.signIn`', () => {
    const copy = /fill\('input\[name="email"\]'[\s\S]{0,200}?waitForURL\(\(\w+\) => !\w+\.pathname\.startsWith\('\/auth'\)/;
    const offenders = specs.filter((f) => !OWN_SIGN_IN.has(f) && copy.test(readFileSync(`e2e/${f}`, 'utf8')));
    expect(offenders, `${offenders.join(', ')} repeat the sign-in steps of signInAs`).toEqual([]);
  });
});
