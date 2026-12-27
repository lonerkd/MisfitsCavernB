import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Launch gate (BACKLOG 3.41): every core surface opens on a phone, at both phone sizes (an iPhone 15 Pro, portrait 393x852 and
// landscape 852x393), without a crash, a page error, a blank screen, a page that scrolls sideways or a control the island never uncovers. One signed-in owner with a
// project, a script, a shoot day and a cut, so each surface has something to show. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const SCRIPT = 'INT. TUNNEL - NIGHT\n\nMAYA\nQuiet.\n\nEXT. RIDGE - DAWN\n\nJO\nMove.\n';
const d = new Date();
const TODAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const SIZES = [
  { name: 'portrait 393x852', viewport: { width: 393, height: 852 } },
  { name: 'landscape 852x393', viewport: { width: 852, height: 393 } },
] as const;

const SURFACES: { name: string; path: (project: string) => string }[] = [
  { name: 'Today', path: () => '/today' },
  { name: 'Hub', path: () => '/hub' },
  { name: 'Projects', path: () => '/projects' },
  { name: 'Project page', path: (p) => `/projects/${p}` },
  { name: 'Studio: scenes', path: (p) => `/studio?project=${p}&tab=scenes` },
  { name: 'Studio: production', path: (p) => `/studio?project=${p}&tab=production` },
  { name: 'Studio: On set', path: (p) => `/studio?project=${p}&tab=production&view=onset` },
  { name: 'Studio: post', path: (p) => `/studio?project=${p}&tab=post` },
  { name: 'Lounge', path: () => '/lounge' },
  { name: 'Editor', path: () => '/editor' },
  { name: 'Settings', path: () => '/settings' },
  // Added 2026-12-12 (BACKLOG 3.41: a spec per surface the phone audit opens, in both orientations).
  { name: 'Studio: library', path: (p) => `/studio?project=${p}&tab=library` },
  { name: 'Studio: sound', path: (p) => `/studio?project=${p}&tab=library&section=sound` },
  { name: 'Studio: share', path: (p) => `/studio?project=${p}&tab=share` },
  { name: 'Studio: schedule', path: (p) => `/studio?project=${p}&tab=production&view=schedule` },
  { name: 'Studio: call sheets', path: (p) => `/studio?project=${p}&tab=production&view=callsheets` },
  { name: 'Call', path: () => '/call' },
  // Added 2026-12-26 (3.41): casting, the script supervisor and the director's live day.
  { name: 'Studio: cast', path: (p) => `/studio?project=${p}&tab=production&view=cast` },
  { name: 'Studio: script supervisor', path: (p) => `/studio?project=${p}&tab=production&view=scriptsup` },
  { name: 'Live day', path: (p) => `/direct/${p}` },
  { name: 'My tapes', path: () => '/cast' },
  { name: 'Crew', path: () => '/crew' },
  { name: 'Jobs', path: () => '/jobs' },
  { name: 'Profile', path: () => '/profile' },
  { name: 'Portfolio', path: () => '/portfolio' },
  { name: 'Portfolios', path: () => '/portfolios' },
  { name: 'Showcase', path: () => '/showcase' },
];

test.describe('Core surfaces on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient; let email = ''; let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `phcore.${Date.now()}@journey.test`;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `phcore${Date.now().toString(36)}` })).id;
    projectId = (await admin.from('projects').insert({ title: 'Phone core', creator_id: userId, status: 'production' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Phone core', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
    await admin.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: TODAY, general_call: '07:00', estimated_wrap: '19:00' });
    await admin.from('post_cuts').insert({ project_id: projectId, title: 'Rough cut', url: 'https://example.com/rough', created_by: userId });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  const sidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // Every control can be scrolled clear of the island: centre each one, and see what a press there would land on.
  const underIsland = (page: Page) => page.evaluate(() => [...document.querySelectorAll('main button, main a[href], main input:not([type=hidden]), main select, main textarea')].flatMap((el) => {
    if ((el as HTMLButtonElement).disabled || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return [];
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    const hit = r.width > 1 && r.height > 1 ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
    return hit?.closest('[data-taskbar]') ? [(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30)] : [];
  }));

  for (const size of SIZES) {
    test(`every core surface opens and fits at ${size.name}`, async ({ browser }) => {
      test.setTimeout(480_000);
      const ctx = await browser.newContext({ viewport: size.viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      try {
        await signInAs(page, { email, password: PASSWORD });
        const problems: string[] = [];
        for (const surface of SURFACES) {
          errors.length = 0;
          await page.goto(surface.path(projectId));
          await page.waitForLoadState('networkidle').catch(() => undefined);
          const root = page.locator('main').first();
          await expect(root, `${surface.name}: a screen, not a blank page`).toBeVisible({ timeout: 40_000 });
          await expect(page.getByText(/something broke|unexpected error/i), `${surface.name}: no error screen`).toHaveCount(0);
          // The page settles before its text is judged (a list still loading reads as empty).
          await expect.poll(async () => (await root.innerText()).trim().length, { message: `${surface.name}: has content`, timeout: 20_000 }).toBeGreaterThan(10);
          const over = await sidewaysScroll(page);
          if (over > 1) problems.push(`${surface.name}: scrolls sideways by ${over}px`);
          const covered = await underIsland(page);
          if (covered.length) problems.push(`${surface.name}: stays under the island: ${covered.join(' | ')}`);
          if (errors.length) problems.push(`${surface.name}: page error ${errors[0]}`);
        }
        expect(problems, problems.join('\n')).toEqual([]);
      } finally { await ctx.close(); }
    });
  }
});
