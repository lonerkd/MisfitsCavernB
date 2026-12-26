import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { devices, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The editor on an iPhone 15 Pro, held both ways: a slim bar with four doors (script list, view, tools, more) and bottom sheets
// instead of a sideways-scrolling desk bar and drawers; with the keyboard up an element strip rides on it and one tap inserts an
// element at the caret. Chromium cannot raise a real iOS keyboard, so `visualViewport` is faked (the page reads only that).
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const BASE = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n';
const PHONE = devices['iPhone 15 Pro'];
const SIDEWAYS = { ...PHONE, viewport: { width: 852, height: 393 }, screen: { width: 852, height: 393 } };

async function fakeKeyboard(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __kb: number; __pan: boolean };
    w.__kb = 0; w.__pan = false;
    // __pan: iOS has scrolled the visual viewport down to the caret, so the keyboard covers none of the layout viewport.
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => ({ get height() { return window.innerHeight - w.__kb; }, get offsetTop() { return w.__pan ? w.__kb : 0; }, addEventListener() {}, removeEventListener() {} }) });
    (window as unknown as { __setKb: (n: number) => void }).__setKb = (n) => { (window as unknown as { __kb: number }).__kb = n; window.dispatchEvent(new Event('resize')); };
  });
}

test.describe('The editor on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const me = { id: '', email: `phoneed.${TAG}@journey.test` };
  let projectId = '', scriptId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `ped${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Phone ${TAG}`, creator_id: me.id }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Kitchen', content: BASE, project_id: projectId, created_by: me.id, last_edited_by: me.id }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('created_by', me.id);
    await admin.from('projects').delete().eq('id', projectId);
  });

  for (const [name, device] of [['portrait', PHONE], ['landscape', SIDEWAYS]] as const) {
    test(`${name}: the bar, the sheets, and the element strip over the keyboard`, async ({ browser }) => {
      test.setTimeout(120_000);
      const ctx = await browser.newContext(device);
      const page = await ctx.newPage();
      await fakeKeyboard(page);
      await signInAs(page, { email: me.email, password: PASSWORD });
      await page.goto(`/editor?view=write&script=${scriptId}`);
      const script = page.getByRole('textbox', { name: 'Script', exact: true });
      await expect(script).toHaveValue(BASE, { timeout: 30_000 });

      // The four doors fit the screen and are thumb-sized; nothing scrolls sideways.
      const vw = page.viewportSize()!.width;
      for (const name of [/Opens project, script and scenes$/, /Change view/, /^Tools/, /^More/]) {
        const box = (await page.getByRole('button', { name }).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(vw);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);

      // Each door opens a sheet that closes on Escape.
      for (const [door, title] of [[/Opens project, script and scenes$/, 'Project, script and scenes'], [/Change view/, 'View'], [/^Tools/, 'Tools'], [/^More/, 'More']] as const) {
        await page.getByRole('button', { name: door }).click();
        await expect(page.getByRole('dialog', { name: title })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: title })).toHaveCount(0);
      }

      // The identity sheet: PROJECT / SCRIPT / SCENES, three labelled sections in hierarchy order.
      await page.getByRole('button', { name: /Opens project, script and scenes$/ }).click();
      const identity = page.getByRole('dialog', { name: 'Project, script and scenes' });
      await expect(identity.getByRole('heading', { name: 'Project', exact: true })).toBeVisible();
      await expect(identity.getByRole('heading', { name: /^Script in/ })).toBeVisible();
      await expect(identity.getByRole('heading', { name: 'Scenes', exact: true })).toBeVisible();
      await page.keyboard.press('Escape');

      // The keyboard goes up: the strip rides on it, the island steps aside, and one tap puts an element at the caret.
      await script.click();
      await page.keyboard.press('Control+End');
      await page.evaluate((kb) => (window as unknown as { __setKb: (n: number) => void }).__setKb(kb), name === 'portrait' ? 336 : 200);
      const strip = page.getByRole('toolbar', { name: 'Writing tools' });
      await expect(strip).toBeVisible();
      const innerH = page.viewportSize()!.height;
      const top = innerH - (name === 'portrait' ? 336 : 200);
      // Polled: the strip is visible a moment before it has moved up onto the keyboard (CI once read it still at the bottom, 659 px).
      await expect.poll(async () => { const b = await strip.boundingBox(); return b ? b.y + b.height : 9999; }).toBeLessThanOrEqual(top + 1);
      // It rides the keyboard's top edge, not somewhere above it.
      await expect.poll(async () => { const b = await page.getByTestId('phone-writing-bar').boundingBox(); return b ? Math.abs(b.y + b.height - top) : 9999; }).toBeLessThanOrEqual(2);
      // iOS scrolls the page to the caret: the keyboard then covers none of the layout viewport, and the bar used to vanish
      // until a drag scrolled it back (owner, Dec 12 2026). It stays.
      await page.evaluate(() => { (window as unknown as { __pan: boolean }).__pan = true; window.dispatchEvent(new Event('resize')); });
      await expect(strip).toBeVisible();
      await page.evaluate(() => { (window as unknown as { __pan: boolean }).__pan = false; window.dispatchEvent(new Event('resize')); });
      await expect(page.locator('[data-taskbar]')).toBeHidden();
      // On an empty line an element word starts that element; the bar says what the caret's line is.
      await strip.getByRole('button', { name: 'Action', exact: true }).click();
      await expect(script).toHaveValue(/Action description here\./);
      await expect(strip.getByRole('button', { name: 'Action', exact: true })).toHaveAttribute('aria-pressed', 'true');
      // What a phone keyboard lacks is on the strip: undo takes the insert back, redo restores it, the type button changes a line,
      // and the keyboard can be put away without losing the text.
      await strip.getByRole('button', { name: 'Undo' }).click();
      await expect(script).not.toHaveValue(/Action description here\./);
      await strip.getByRole('button', { name: 'Redo' }).click();
      await expect(script).toHaveValue(/Action description here\./);
      await script.evaluate((el: HTMLTextAreaElement) => { const i = el.value.indexOf('Action description'); el.focus(); el.setSelectionRange(i + 3, i + 3); });
      const before = await script.inputValue();
      await strip.getByRole('button', { name: 'Change element type' }).click();
      await expect(script).not.toHaveValue(before);
      // On a written line an element word turns the line into that element.
      await script.evaluate((el: HTMLTextAreaElement) => { const i = el.value.indexOf('Still up.'); el.focus(); el.setSelectionRange(i + 2, i + 2); });
      await strip.getByRole('button', { name: 'Scene', exact: true }).click();
      await expect(script).toHaveValue(/INT\. STILL UP\./);
      await expect(strip.getByRole('button', { name: 'Scene', exact: true })).toHaveAttribute('aria-pressed', 'true');
      await strip.getByRole('button', { name: 'Put the keyboard away' }).click();
      await expect(script).not.toBeFocused();
      await ctx.close();
    });
  }
  // The strip rides the keyboard and a real finger's tap on it takes focus off the script on press: the strip must still
  // be there when the finger lifts (the editor keeps its own copy of the bottom bar's step-aside; BACKLOG 3.44).
  test('portrait: a touch tap on the writing strip lands although the press takes focus off the script', async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await fakeKeyboard(page);
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto(`/editor?view=write&script=${scriptId}`);
    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(script).toHaveValue(BASE, { timeout: 30_000 });
    await script.click();
    await page.keyboard.press('Control+End');
    await page.evaluate(() => (window as unknown as { __setKb: (n: number) => void }).__setKb(336));
    const strip = page.getByRole('toolbar', { name: 'Writing tools' });
    await expect(strip).toBeVisible();
    await page.keyboard.press('Enter');
    const before = await script.inputValue();
    const button = strip.getByRole('button', { name: 'Action', exact: true });
    await expect.poll(async () => { const b = await strip.boundingBox(); return b ? b.y + b.height : 9999; }).toBeLessThanOrEqual(844 - 336 + 1);
    const box = (await button.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(strip).toBeVisible();
    expect(before).toBeTruthy();
    await ctx.close();
  });
});
