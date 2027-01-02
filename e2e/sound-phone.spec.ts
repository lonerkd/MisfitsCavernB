import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The Sound room (Library § Sound) on a phone, in both orientations, against a local stack: no
// sideways scroll, the room tabs and the scene blocks are thumb-sized in
// portrait, and the scenes timeline shows the project's scenes and a tap on a
// scene presses it. Opt-in: E2E_LOCAL_STACK=1.
//
// No Spotify token is set: the scenes, tags and library work without one (only play and search ask to connect).
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const SCRIPT = [
  'INT. HARBOUR - DAY', '', 'Gulls over the boats.', '',
  'MAYA', 'The tide is in.', '',
  'EXT. PIER - DUSK', '', 'Maya walks the planks.', '',
  'INT. CABIN - NIGHT', '', 'A lamp, a map, a cold cup.', '',
].join('\n');
const MANY = 32;
const LONG_SCRIPT = Array.from({ length: MANY }, (_, i) => [`INT. ROOM ${i + 1} - DAY`, '', `Beat number ${i + 1} plays out here.`, ''].join('\n')).join('\n');
const ORIENTATIONS = [
  { name: 'portrait', viewport: { width: 393, height: 852 } },
  { name: 'landscape', viewport: { width: 852, height: 393 } },
] as const;
const ROOM_TABS = ['search', 'scenes', 'library'] as const;

test.describe('The Sound room on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  for (const { name, viewport } of ORIENTATIONS) {
    test.describe(name, () => {
      test.use({ viewport, isMobile: true, hasTouch: true });

      let admin: SupabaseClient;
      const owner = { id: '', email: `sound.${name}.${TAG}@journey.test` };
      let projectId = '';
      let scriptId = '';

      test.beforeAll(async ({ stack }) => {
        admin = stack.admin;
        owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `sound${name}${TAG}` })).id;
        projectId = (await admin.from('projects').insert({ title: `Harbour ${name} ${TAG}`, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
        scriptId = (await admin.from('scripts').insert({ title: 'Harbour', content: SCRIPT, project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
      });

      test.afterAll(async () => {
        if (!admin) return;
        await admin.from('scripts').delete().eq('project_id', projectId);
        await admin.from('projects').delete().eq('id', projectId);
      });

      // The editor indexes the script's scenes into the scenes table; the Sound room reads them from there.
      async function openScenes(page: Page) {
        await signInAs(page, { email: owner.email, password: PASSWORD });
        await page.goto(`/editor?view=write&script=${scriptId}`);
        await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveCount(1, { timeout: 20_000 });
        await expect.poll(async () => (await admin.from('scenes').select('id').eq('script_id', scriptId).is('removed_at', null)).data?.length, { timeout: 20_000 }).toBe(3);
        await page.goto(`/studio?project=${projectId}&tab=library&section=sound&sound=scenes`);
        await expect(page.getByRole('group', { name: 'Scenes timeline' })).toBeVisible({ timeout: 30_000 });
      }

      test('the page fits the screen and the scenes timeline shows the three scenes', async ({ page }) => {
        test.setTimeout(120_000);
        await openScenes(page);

        // (a) no horizontal page scroll
        const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        expect(fits).toBe(true);

        // (c) the timeline holds one block per scene, and a tap presses it
        const blocks = page.getByRole('group', { name: 'Scenes timeline' }).locator('button[aria-pressed]');
        await expect(blocks).toHaveCount(3);
        const first = blocks.first();
        // each block names its scene under the number, and the strip does not grow sideways for it
        expect((await first.innerText()).trim().split('\n').length).toBeGreaterThan(1);
        await expect(first).toHaveAttribute('aria-pressed', 'false');
        await first.tap();
        await expect(first).toHaveAttribute('aria-pressed', 'true');
      });

      test('the old /soundtrack address lands in Library § Sound', async ({ page }) => {
        test.setTimeout(120_000);
        await openScenes(page);
        await page.goto('/soundtrack?tab=scenes');
        await expect(page).toHaveURL(/\/studio\?tab=library&section=sound&sound=scenes$/);
        await expect(page.getByRole('group', { name: 'Scenes timeline' })).toBeVisible({ timeout: 30_000 });
      });

      test('the room tabs and scene blocks are at least 44 px tall', async ({ page }) => {
        test.skip(name !== 'portrait', 'the 44 px target is measured in portrait');
        test.setTimeout(120_000);
        await openScenes(page);

        // (b) the three room tabs, and each scene block (a 44 px block in the timeline)
        for (const tab of ROOM_TABS) {
          const box = await page.getByRole('tab', { name: tab, exact: true }).boundingBox();
          expect(box, `tab ${tab}`).not.toBeNull();
          expect(box!.height, `tab ${tab} height`).toBeGreaterThanOrEqual(44);
        }
        const blocks = page.getByRole('group', { name: 'Scenes timeline' }).locator('button[aria-pressed]');
        await expect(blocks).toHaveCount(3);
        for (let i = 0; i < 3; i++) {
          const box = await blocks.nth(i).boundingBox();
          expect(box, `scene block ${i + 1}`).not.toBeNull();
          expect(box!.height, `scene block ${i + 1} height`).toBeGreaterThanOrEqual(44);
        }
      });

      test('a 32-scene script: the minimap shows a segment per scene and ArrowRight moves focus to the next scene', async ({ page }) => {
        test.skip(name !== 'portrait', 'measured in portrait');
        test.setTimeout(150_000);
        const longId = (await admin.from('scripts').insert({ title: 'Long', content: LONG_SCRIPT, project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
        try {
          await signInAs(page, { email: owner.email, password: PASSWORD });
          await page.goto(`/editor?view=write&script=${longId}`);
          await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveCount(1, { timeout: 20_000 });
          await expect.poll(async () => (await admin.from('scenes').select('id').eq('script_id', longId).is('removed_at', null)).data?.length, { timeout: 30_000 }).toBe(MANY);
          await page.goto(`/studio?project=${projectId}&tab=library&section=sound&sound=scenes`);
          await expect(page.getByRole('group', { name: 'Scenes timeline' })).toBeVisible({ timeout: 30_000 });
          // The page opens the project's first script; pick the long one when there is a chooser.
          const chooser = page.getByRole('combobox', { name: 'Script' });
          if (await chooser.count()) await chooser.selectOption(longId);

          const segments = page.getByRole('group', { name: 'Whole script' }).getByRole('button');
          await expect(segments).toHaveCount(MANY);
          const painted = await segments.evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)').length);
          expect(painted).toBe(MANY);

          const blocks = page.getByRole('group', { name: 'Scenes timeline' }).locator('button[aria-pressed]');
          await expect(blocks).toHaveCount(MANY);
          await blocks.first().focus();
          await expect(blocks.first()).toBeFocused();
          await page.keyboard.press('ArrowRight');
          await expect(blocks.nth(1)).toBeFocused();
        } finally {
          await admin.from('scripts').delete().eq('id', longId);
        }
      });
    });
  }
});
