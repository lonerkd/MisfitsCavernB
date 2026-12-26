import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';

// The flaw sweep (BACKLOG 3.89, 2026-12-25): at 390px with a long project title the Schedule page was 440px wide, so the
// whole page panned sideways. Nothing on it may run past the right edge of the screen. On a failure the message names the
// widest elements, so the cause is in the report and not only in a screenshot.
// Opt-in: E2E_LOCAL_STACK=1.
test.describe('Schedule on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  let me: QaUser;
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'schedwidth' });
    const title = `The Extraordinarily Long Working Title of a Film About a Lighthouse Keeper and Her Three Daughters ${stack.tag}`;
    projectId = (await stack.createProject(me, { title, status: 'pre-production' })).id;
  });

  test('with a long project title the Schedule page is no wider than the screen', async ({ page, stack }) => {
    test.setTimeout(120_000);
    await stack.signIn(page, me);
    await page.goto(`/studio?project=${projectId}&tab=production&view=schedule`);
    await page.getByRole('heading', { name: /Schedule/ }).first().waitFor({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    const report = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const over = [...document.querySelectorAll<HTMLElement>('body *')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > width + 1 && getComputedStyle(el).position !== 'fixed'; })
        // Content inside a sideways scroller or a clipping box does not widen the page.
        .filter((el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { if (getComputedStyle(p).overflowX !== 'visible') return false; } return true; })
        // The innermost offenders say the cause; their ancestors only carry it.
        .filter((el, _i, all) => !all.some((o) => o !== el && el.contains(o)))
        .slice(0, 8)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(el.getBoundingClientRect().right)} "${(el.textContent ?? '').trim().slice(0, 40)}"`);
      return { scroll: document.documentElement.scrollWidth, width, over };
    });
    await page.screenshot({ path: 'test-results/schedule-phone.png' });
    expect(report.scroll, `page is ${report.scroll}px wide on a ${report.width}px screen; widest: ${report.over.join(' | ')}`).toBeLessThanOrEqual(report.width);
  });
});
