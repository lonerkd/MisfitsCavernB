import { test, expect, stackEnabled, stackSkipReason } from './support/stack';
import type { Page } from '@playwright/test';

// The report-only script policy (next.config.js) in a real browser: walking the main pages signed in must break none of its
// rules, so a host added to the app without its place on the list shows up here (BACKLOG 3.81). Opt-in: E2E_LOCAL_STACK=1.

/** Every violation the browser raises on any page or frame of this site, as "directive blocked (page)". */
async function watchPolicy(page: Page): Promise<string[]> {
  const seen: string[] = [];
  await page.exposeFunction('__cspViolation', (line: string) => { seen.push(line); });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      void (window as unknown as { __cspViolation: (l: string) => void }).__cspViolation(`${e.effectiveDirective} ${e.blockedURI} (${location.pathname})`);
    });
  });
  return seen;
}

test.describe('Report-only script policy (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the main pages break none of its rules', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const user = await stack.createUser({ label: 'csp' });
    const project = await stack.createProject(user);
    const seen = await watchPolicy(page);
    await stack.signIn(page, user);

    const paths = ['/', '/projects', `/projects/${project.id}`, `/editor?project=${project.id}`, `/studio?project=${project.id}`,
      '/studio?tab=library&section=sound', `/studio?tab=post&project=${project.id}`, '/lounge', '/crew', '/jobs', '/portfolio', '/settings', '/split', '/showcase'];
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('main:visible, iframe:visible').first(), path).toBeVisible({ timeout: 30_000 }); // /split shows panes, not a main
      await page.waitForTimeout(1500); // what a page loads after it paints: sockets, workers, players
      expect(new URL(page.url()).pathname, 'still signed in').not.toBe('/auth');
    }
    expect(seen).toEqual([]);

    // The control: the same watcher does hear a host that is not on the list, so the empty list above means something.
    await page.evaluate(() => fetch('https://not-listed.invalid/').catch(() => undefined));
    await expect.poll(() => seen.join('\n')).toContain('connect-src https://not-listed.invalid');
  });
});
