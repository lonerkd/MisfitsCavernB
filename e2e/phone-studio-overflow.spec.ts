import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Studio item 7 (3.75): at 393 px no tool's page may scroll sideways, apart from the views that declare themselves wide
// (`data-wide`, components/phone/WideView.tsx), which scroll inside their own box. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const SCRIPT = 'INT. TUNNEL - NIGHT\n\nMAYA\nQuiet.\n\nEXT. RIDGE - DAWN\n\nJO\nMove.\n\nINT. VAN - DAY\n\nMAYA\nDrive.\n';
const VIEWS = ['breakdown', 'readiness', 'locations', 'money', 'paperwork', 'schedule', 'onset', 'crew', 'continuity', 'shots', 'reports', 'weather', 'transport', 'catering', 'safety', 'props', 'cast', 'comms', 'dood', 'gear', 'wrap', 'rehearsal', 'scout', 'revisions', 'director', 'risk', 'camera', 'sound', 'vfx', 'costume', 'permit', 'scriptsup', 'po', 'mediaoffload', 'makeup', 'stills', 'extras', 'editorial', 'claims', 'cues', 'spotting', 'colour', 'titles'];

test.describe('Studio tools on a phone do not scroll the page sideways (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let email = ''; let projectId = '';
  test.beforeAll(async ({ stack }) => {
    const tag = Date.now().toString(36);
    email = `phover.${tag}@journey.test`;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `phover${tag}` })).id;
    projectId = (await stack.insert('projects', { title: 'Phone overflow', creator_id: userId, status: 'production' })).id as string;
    await stack.insert('scripts', { title: 'Phone overflow', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
  });

  test('every tool fits 393 px', async ({ browser }, info) => {
    test.setTimeout(600_000);
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await signInAs(page, { email, password: PASSWORD });
    const bad: string[] = [];
    for (const view of VIEWS) {
      await page.goto(`/studio?project=${projectId}&tab=${view === 'editorial' || view === 'spotting' || view === 'cues' || view === 'vfx' || view === 'colour' || view === 'titles' ? 'post' : 'production'}&view=${view}`);
      await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(600);
      const r = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const wide = !!document.querySelector('[data-wide]');
        const offenders = [...document.querySelectorAll('main *')].filter((el) => {
          if (el.closest('[data-wide], [style*="overflow-x"], [style*="overflow: auto"]')) return false;
          const b = el.getBoundingClientRect();
          return b.width > 0 && b.right > vw + 1;
        }).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).slice(0, 40)}`);
        const text = (document.querySelector('main')?.textContent ?? '').trim().length;
        return { text, scroll: document.documentElement.scrollWidth - vw, wide, offenders };
      });
      if (r.text < 40) bad.push(`${view}: the tool did not render (${r.text} characters in main)`);
      if (r.scroll > 1 && !r.wide) bad.push(`${view}: page ${r.scroll}px wider than the phone (${r.offenders.join(', ')})`);
    }
    await info.attach('overflow.txt', { body: bad.join('\n') || 'none' });
    expect(bad, bad.join('\n')).toEqual([]);
  });
});
