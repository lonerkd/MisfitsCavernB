import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { devices, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// With a note half typed and the keyboard up on an iPhone, one tap on another tool's tab switches to it: the tap is not
// lost to the sheet moving, and the words typed are still there on the way back. Chromium cannot raise an iOS keyboard,
// so `visualViewport` is faked (as in phone-editor.spec). Opt-in: E2E_LOCAL_STACK=1.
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

test.describe('A tap in the editor’s phone sheet (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const me = { id: '', email: `phonetap.${TAG}@journey.test` };
  let projectId = '', scriptId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `ptp${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Tap ${TAG}`, creator_id: me.id }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Kitchen', content: BASE, project_id: projectId, created_by: me.id, last_edited_by: me.id }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('created_by', me.id);
    await admin.from('projects').delete().eq('id', projectId);
  });

  // The keyboard's height held each way: a sideways iPhone's is much shorter.
  for (const [name, device, keyboard] of [['portrait', PHONE, 300], ['landscape', SIDEWAYS, 200]] as const) {
    test(`${name}: the tool tabs stay and take the first tap while a note is being typed`, async ({ browser }) => {
      test.setTimeout(90_000);
      const ctx = await browser.newContext(device);
      const page = await ctx.newPage();
      await fakeKeyboard(page);
      await signInAs(page, { email: me.email, password: PASSWORD });
      await page.goto(`/editor?view=write&script=${scriptId}`);
      const script = page.getByRole('textbox', { name: 'Script', exact: true });
      await expect(script).toHaveValue(BASE, { timeout: 30_000 });
      const kb = (n: number) => page.evaluate((v) => (window as unknown as { __setKb: (n: number) => void }).__setKb(v), n);
      await script.tap();
      await kb(keyboard);
      const sheet = page.getByRole('dialog', { name: 'Tools' });
      // Upright, the writing strip has its own Notes button; sideways it has Tools, and Notes is a tab inside.
      const strip = page.getByRole('toolbar', { name: 'Writing tools' });
      if (name === 'portrait') await strip.getByRole('button', { name: /notes/i }).tap();
      else {
        await strip.getByRole('button', { name: /^Tools/ }).tap();
        await sheet.getByRole('tab', { name: 'Notes' }).tap();
      }
      const note = sheet.getByRole('textbox', { name: 'New note' });
      await note.tap();
      await note.fill('Still up');
      await kb(keyboard);

      const scene = sheet.getByRole('tab', { name: 'Scene' });
      // Sideways the sheet is short and scrolls to the note box: the tabs stay, whole, above it, and the box keeps focus.
      await expect(scene).toBeInViewport({ ratio: 1 });
      await expect(note).toBeInViewport();
      await expect(note).toBeFocused();
      const box = (await scene.boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(scene).toHaveAttribute('aria-selected', 'true');
      await sheet.getByRole('tab', { name: 'Notes' }).tap();
      await expect(note).toHaveValue('Still up');
      await ctx.close();
    });
  }
});
