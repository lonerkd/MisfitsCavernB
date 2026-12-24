import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { HOME_LINK } from './support/home';

// The suite on a phone, in a real browser against a local stack: the island
// (the compact dock) is the phone's surface, no page scrolls sideways, its
// deck reaches every tool and the project to work on, Today shows the day on
// set and lets you tick off your tasks,
// and the Lounge is list → conversation → back, reachable by link.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function axeViolations(page: Page): Promise<string[]> {
  // Contrast is judged on the page at rest: the home hero fades in (delays up to about 2 s), and a half-faded line reads as too faint.
  await page.waitForTimeout(2_500);
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v: any) => `${v.id}: ${v.nodes.slice(0, 3).map((n: any) => `${n.target.join(' ')} ${n.html.slice(0, 120)}`).join(' | ')}`);
  });
}

const overflow = (page: Page) => page.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  return [...document.body.querySelectorAll('*')].filter((el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (!r.width || cs.display === 'none' || cs.visibility === 'hidden' || r.right <= vw + 1 || r.left >= vw) return false;
    // Decoration fixed to the screen (the film grain jitters a few px either
    // way) never makes the page scroll and holds nothing to read.
    if (cs.position === 'fixed' && cs.pointerEvents === 'none' && el.getAttribute('aria-hidden') === 'true') return false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (['auto', 'scroll', 'hidden', 'clip'].includes(o) && p.getBoundingClientRect().right <= vw + 1) return false;
    }
    return !(el.parentElement && el.parentElement.getBoundingClientRect().right > vw + 1);
  }).map((el) => `${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).split(' ')[0]} +${Math.round(el.getBoundingClientRect().right - vw)}px`);
});

test.describe('The suite on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `phone.${TAG}@journey.test` };
  let projectId: string;
  let taskId: string;
  let channelId: string;
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `pocket${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Tidewater ${TAG}`, creator_id: owner.id, status: 'production' }).select('id').single()).data!.id;
    await admin.from('call_sheets').insert({ project_id: projectId, shoot_day: 2, shoot_date: iso, general_call: '07:30', location_address: '12 Harbour Rd' });
    taskId = (await admin.from('project_tasks').insert({ project_id: projectId, title: `Confirm the boat ${TAG}`, assigned_to: owner.id, due_date: iso }).select('id').single()).data!.id;
    channelId = (await admin.from('channels').insert({ project_id: projectId, name: `harbour-${TAG}`, type: 'text' }).select('id').single()).data!.id;
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('the island, Today, and nothing scrolls sideways', async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });

    // Today: the day on set with the way there, and the task — ticked off here.
    await page.goto('/community');
    const dock = page.locator('nav.mc-dock');
    await expect(dock).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-mobile-tabbar]')).toBeHidden();
    const day = page.getByRole('article', { name: new RegExp(`Tidewater ${TAG}, day 2, Today`) });
    await expect(day).toContainText('7:30', { timeout: 20_000 });
    await expect(day.getByRole('link', { name: /12 Harbour Rd/ })).toHaveAttribute('href', /^https?:\/\/maps\.google\.com\//);
    await page.getByRole('button', { name: `Mark done: Confirm the boat ${TAG}` }).click();
    await expect.poll(async () => (await admin.from('project_tasks').select('completed').eq('id', taskId).single()).data?.completed).toBe(true);
    const violations = await axeViolations(page);
    expect(violations, violations.join('\n')).toEqual([]);

    // The deck: tap the island open — the suite, and the project to work on.
    await dock.getByRole('button', { name: /^Open the island/ }).tap();
    // The deck's apps since #1210: Home leads, then a window of the suite's apps (Write, Library… at rest; Studio is no
    // longer an app of its own, its sections are). The rest are a swipe, the Map or a Caps key away.
    await expect(dock.getByRole('link', { name: HOME_LINK })).toBeVisible();
    await expect(dock.getByRole('link', { name: 'Write', exact: true })).toBeVisible();
    await dock.getByRole('button', { name: 'Switch project' }).tap();
    await expect(dock.getByRole('option', { name: new RegExp(`Tidewater ${TAG}`) })).toBeVisible();
    await dock.getByRole('option', { name: new RegExp(`Tidewater ${TAG}`) }).tap();
    await dock.getByRole('button', { name: 'Close the island' }).tap();
    // Closed: the open deck's controls go (its apps window stays; a zone pinned earlier can keep the island peeking).
    await expect(dock.getByRole('button', { name: 'Close the island' })).toBeHidden();

    // A long project name is what pushed the Lounge header off the screen and
    // wrapped the editor's status bar onto three lines: check with one.
    const longTitle = `Tidewater ${TAG} — the long way round the headland`;
    await admin.from('projects').update({ title: longTitle }).eq('id', projectId);
    const scriptId = (await admin.from('scripts').insert({ title: longTitle, content: 'INT. PIER - NIGHT\n\n', project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    await page.reload();
    for (const path of ['/community', '/projects', `/projects/${projectId}`, '/studio?tab=overview', '/studio?tab=production&view=schedule', '/lounge', '/jobs', '/crew', '/settings', `/editor?view=write&script=${scriptId}`]) {
      await page.goto(path);
      await page.waitForTimeout(1500);
      expect(await overflow(page), path).toEqual([]);
    }
    // The editor's status bar is one line: its contents fit its height.
    const status = page.getByTestId('editor-status');
    await expect(status).toBeVisible();
    expect(await status.evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && [...el.querySelectorAll('span')].every((s) => s.getBoundingClientRect().height <= el.clientHeight))).toBe(true);
    // On a phone the editor's actions are one "More" sheet (the desk's Export menu was clipped by a sideways-scrolling header): it opens, it holds every export, and Escape closes it.
    await page.getByRole('button', { name: /^More/ }).click();
    const more = page.getByRole('dialog', { name: 'More' });
    await expect(more).toBeVisible();
    for (const label of ['Export PDF', 'Export Final Draft (.fdx)', 'Export Fountain (.fountain)', 'Export Text (.txt)', 'Save now', 'Find and replace']) await expect(more.getByRole('button', { name: label })).toBeVisible();
    for (const b of await more.getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');
    await expect(more).toHaveCount(0);
    await admin.from('scripts').delete().eq('id', scriptId);
    await admin.from('projects').update({ title: `Tidewater ${TAG}` }).eq('id', projectId);
    await ctx.close();
  });

  test('Lounge: a link opens the conversation; back returns to the list', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/projects');
    await page.goto(`/lounge?channel=${channelId}`);
    await expect(page.getByPlaceholder(`Message #harbour-${TAG}...`)).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Back to channels and people' }).click();
    await expect(page.getByRole('button', { name: `harbour-${TAG}` }).or(page.getByText(`harbour-${TAG}`)).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByPlaceholder(`Message #harbour-${TAG}...`)).toBeHidden();
    await ctx.close();
  });

  test('Pocket: capture a note and a link from the phone; continue where the desk left off', async ({ browser }) => {
    test.setTimeout(180_000);
    // 120 s was too tight on a slow local machine (five page loads, a sheet that settles, three database polls); CI passes in well under it.
    // Raised to 180 s so a slow machine finishes instead of timing out mid-flow.
    // Where the desk was, twenty minutes ago.
    const desk = { path: `/projects/${projectId}`, label: `Tidewater ${TAG} — project page`, at: new Date(Date.now() - 20 * 60_000).toISOString(), project: projectId };
    await admin.from('profiles').update({ ui_prefs: { places: { desktop: desk } } }).eq('id', owner.id);

    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });

    // Today offers the desk's place, and taking it goes there.
    await page.goto('/community');
    const offer = page.getByRole('complementary', { name: 'Continue from your desktop' }).first();
    await expect(offer).toContainText(`Tidewater ${TAG} — project page`, { timeout: 30_000 });
    await expect(offer).toContainText('20 min ago');
    await offer.getByRole('button', { name: /project page/ }).click();
    await page.waitForURL(`**/projects/${projectId}`);

    // Capture a note into the project, from the island.
    await page.goto('/community');
    await page.locator('nav.mc-dock').getByRole('button', { name: /Capture/ }).tap();
    const sheet = page.getByRole('dialog', { name: 'Capture' });
    await sheet.getByLabel('Project to capture into').selectOption(projectId);
    await sheet.getByRole('button', { name: 'Note' }).click();
    // The sheet's first keystrokes can land while it is still settling and be dropped (the box reads empty again), so the
    // fill is repeated until it holds, the way a person would type again.
    const noteBox = sheet.getByLabel('Note', { exact: true });
    await expect(async () => {
      await noteBox.fill(`Ferry at six ${TAG}\nbring coats`);
      await expect(noteBox).toHaveValue(`Ferry at six ${TAG}\nbring coats`, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await sheet.getByRole('button', { name: 'Save note' }).click();
    await expect(sheet.getByRole('status').filter({ hasText: `in Tidewater ${TAG}` })).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => (await admin.from('media').select('kind, title, notes').eq('project_id', projectId).eq('kind', 'note')).data)
      .toEqual([{ kind: 'note', title: `Ferry at six ${TAG}`, notes: `Ferry at six ${TAG}\nbring coats` }]);

    // Shared from another app: a link lands as a link.
    await page.goto(`/community?text=${encodeURIComponent('look https://example.com/harbour')}`);
    const shared = page.getByRole('dialog', { name: 'Capture' });
    await expect(shared.getByLabel('Web address')).toHaveValue('https://example.com/harbour');
    await shared.getByLabel('Project to capture into').selectOption(projectId);
    await shared.getByRole('button', { name: 'Add link' }).click();
    await expect.poll(async () => (await admin.from('media').select('external_url').eq('project_id', projectId).eq('kind', 'link')).data)
      .toEqual([{ external_url: 'https://example.com/harbour' }]);
    await shared.getByRole('button', { name: 'Close' }).click();

    // The note is in the Studio library, on any device.
    await page.goto('/studio?tab=library');
    await expect(page.getByText(`Ferry at six ${TAG}`).first()).toBeVisible({ timeout: 30_000 });

    // And the phone remembered where it was, for the desk to offer back.
    await expect.poll(async () => ((await admin.from('profiles').select('ui_prefs').eq('id', owner.id).single()).data?.ui_prefs as { places?: { phone?: { path: string } } })?.places?.phone?.path, { timeout: 20_000 })
      .toBe('/studio?tab=library');
    await ctx.close();
  });

  // Apple scale (Run C): rotation re-derives anchors in the same frame — the
  // island stays docked and visible both ways up, nothing scrolls sideways,
  // and the Lounge composer rides the keyboard (visualViewport stubbed the
  // way scripts/mobile-audit.mjs does: Chromium has no iOS keyboard).
  test('rotation and keyboard: anchors hold both ways up', async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext(PHONE);
    await ctx.addInitScript(() => {
      (window as any).__kb = 0;
      Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => ({ get height() { return window.innerHeight - (window as any).__kb; }, offsetTop: 0, addEventListener() {}, removeEventListener() {} }) });
      (window as any).__setKb = (n: number) => { (window as any).__kb = n; window.dispatchEvent(new Event('resize')); };
    });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/community');
    const dock = page.locator('nav.mc-dock');
    await expect(dock).toBeVisible({ timeout: 30_000 });
    // Rotate to landscape and back: docked, on screen, no sideways scroll.
    for (const vp of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(600);
      await expect(dock).toBeVisible();
      const box = (await dock.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(await overflow(page), `${vp.width}x${vp.height}`).toEqual([]);
    }
    // Keyboard up in the Lounge: the room ends where the keyboard starts, so
    // the composer sits above it and the island steps aside (data-typing).
    await page.goto(`/lounge?channel=${channelId}`);
    const composer = page.getByPlaceholder(`Message #harbour-${TAG}...`);
    await expect(composer).toBeVisible({ timeout: 30_000 });
    await composer.focus();
    await page.evaluate(() => (window as any).__setKb(336));
    await page.waitForTimeout(1200);
    await expect(page.locator('html[data-typing="true"]')).toHaveCount(1);
    const cbox = (await composer.boundingBox())!;
    expect(cbox.y + cbox.height).toBeLessThanOrEqual(844 - 336 + 1);
    await page.evaluate(() => (window as any).__setKb(0));
    await ctx.close();
  });

  // Part D lane 3 (Dec 12): loading never reads as empty, a sheet opened by
  // touch does not ring its close X, and a tab row hiding tabs fades its edge.
  test('no false empty, Capture focus is the dialog, tab rows fade', async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/community');
    const dock = page.locator('nav.mc-dock');
    await expect(dock).toBeVisible({ timeout: 30_000 });
    // The owner's project is there; "No projects yet" must never have been
    // the loading state, and is not the settled state either.
    await expect(page.getByText(`Tidewater ${TAG}`).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('No projects yet')).toHaveCount(0);

    // Capture by touch: focus lands on the dialog, modality is touch, and
    // the close button wears no focus ring. Tab makes it keyboard again.
    await dock.getByRole('button', { name: 'Capture' }).tap();
    const dialog = page.getByRole('dialog', { name: 'Capture' });
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-labelledby'))).toBe('mc-capture-title');
    await expect(page.locator('html[data-input="touch"]')).toHaveCount(1);
    const closeOutline = await dialog.getByRole('button', { name: 'Close' }).evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(closeOutline).toBe('none');
    await page.keyboard.press('Tab');
    await expect(page.locator('html[data-input="keyboard"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 10_000 });

    // Studio's section row hides tabs on a phone: the right edge fades.
    await page.goto('/studio');
    const strip = page.getByRole('tablist', { name: 'Studio sections' });
    await expect(strip).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => strip.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await expect(strip).toHaveAttribute('data-more-right', 'true');
    await ctx.close();
  });

  test('on a desk the dock stays and the tab bar does not show', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/community');
    await expect(page.locator('nav.mc-dock')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-mobile-tabbar]')).toBeHidden();
    await ctx.close();
  });
});
