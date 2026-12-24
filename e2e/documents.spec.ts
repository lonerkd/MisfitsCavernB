import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { stepDiscTo } from './support/disc';

// Paperwork in a real browser against a local stack: what's still needed
// (insurance, a location's permit, a crew deal memo), one added in a click,
// granted (the location's permit follows) and a file attached. Opt-in:
// E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function axeViolations(page: Page): Promise<string[]> {
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
    .map((a) => a.finished.catch(() => undefined))));
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v: any) => `${v.id}: ${v.nodes.slice(0, 3).map((n: any) => `${n.target.join(' ')} ${n.html.slice(0, 140)} ${n.any?.[0]?.message ?? ''}`).join(' | ')}`);
  });
}

test.describe('Paperwork (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `paper-owner.${TAG}@journey.test` };
  const crew = { id: '', email: `paper-crew.${TAG}@journey.test` };
  let projectId: string;
  let locationId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const [who, name] of [[owner, `powner${TAG}`], [crew, `pcrew${TAG}`]] as const) {
      who.id = (await stack.createUser({ email: who.email, password: PASSWORD, username: name })).id;
    }
    projectId = (await admin.from('projects').insert({ title: `Papers ${TAG}`, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('project_crew').insert({ project_id: projectId, user_id: crew.id, craft: 'Gaffer', status: 'confirmed' });
    locationId = (await admin.from('project_locations').insert({ project_id: projectId, name: 'HARBOR', permit: 'needed' }).select('id').single()).data!.id;
  });

  test.afterAll(async () => {
    if (!admin) return;
    const { data } = await admin.from('project_documents').select('storage_path').eq('project_id', projectId);
    const paths = (data ?? []).map((d) => d.storage_path).filter(Boolean) as string[];
    if (paths.length) await admin.storage.from('project-papers').remove(paths);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('still needed → added → granted, with the file attached', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });

    await page.goto('/studio?tab=production&view=paperwork');
    await chooseProject(page, projectId);

    const needed = page.getByRole('region', { name: /Still needed/ });
    await expect(needed.getByText('Production insurance')).toBeVisible({ timeout: 20_000 });
    await expect(needed.getByText(`Crew deal memo — pcrew${TAG}`)).toBeVisible();
    await expect(await axeViolations(page)).toEqual([]);

    await needed.getByRole('button', { name: 'Add Filming permit — HARBOR' }).click();
    await expect(needed.getByText('Filming permit — HARBOR')).toHaveCount(0);

    await page.getByRole('button', { name: 'Edit Filming permit — HARBOR' }).click();
    // The status is a stepped disc (Needed → Applied for → Granted).
    await stepDiscTo(page.getByRole('slider', { name: 'Filming permit — HARBOR status' }), 'Granted');
    await expect.poll(async () => (await admin.from('project_locations').select('permit').eq('id', locationId).single()).data?.permit).toBe('granted');

    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'permit.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
    });
    await expect(page.getByRole('button', { name: /Open .*permit\.png/ })).toBeVisible({ timeout: 20_000 });
    await expect(await axeViolations(page)).toEqual([]);
  });

  test('the add form files a document under its kind, and Permits shows the permits alone', async ({ page }) => {
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/studio?tab=production&view=paperwork');
    await chooseProject(page, projectId);

    await page.getByRole('button', { name: 'Add a document' }).click();
    const form = page.getByRole('form', { name: 'Add a document' });
    await form.getByRole('textbox', { name: 'Title' }).fill('Night exteriors waiver');
    await form.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('region', { name: /^Other/ }).getByRole('listitem').filter({ hasText: 'Night exteriors waiver' })).toBeVisible({ timeout: 20_000 });
    await expect(form).toHaveCount(0);

    await page.goto('/studio?tab=production&view=permit');
    await chooseProject(page, projectId);
    await page.getByRole('button', { name: 'Add a permit' }).click();
    const permit = page.getByRole('form', { name: 'Add a permit' });
    await expect(permit.getByRole('combobox')).toHaveCount(0);
    await permit.getByRole('textbox', { name: 'Title' }).fill('Drone flight permit');
    await permit.getByRole('button', { name: 'Add', exact: true }).click();
    const permits = page.getByRole('region', { name: /^Permits/ });
    await expect(permits.getByRole('listitem').filter({ hasText: 'Drone flight permit' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Night exteriors waiver')).toHaveCount(0);

    // A document's editor opens inside its own card.
    await permits.getByRole('button', { name: 'Edit Drone flight permit' }).click();
    await expect(permits.getByRole('listitem').filter({ hasText: 'Drone flight permit' }).getByRole('slider', { name: 'Drone flight permit status' })).toBeVisible();
    await expect(await axeViolations(page)).toEqual([]);
  });
});
