import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// The Library's Note and Add link forms and the Upload button, on the shared controls: a note is saved from the form and shows
// in the Library. Opt-in: E2E_LOCAL_STACK=1. Screenshots go where SHOTS points (SHOT_LABEL names them; unset: none).
const PASSWORD = randomUUID();

test.describe('Library add forms (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a note and a link form open, the note saves, phone and desk', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const tag = Date.now().toString(36);
    const user = await stack.createUser({ email: `laf.${tag}@journey.test`, password: PASSWORD, username: `laf${tag}` });
    const project = (await stack.admin.from('projects').insert({ title: `Add forms ${tag}`, creator_id: user.id }).select('id').single()).data!.id;
    const shot = async (name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/addforms-${process.env.SHOT_LABEL ?? 'now'}-${name}.png` }); };
    try {
      await signInAs(page, { email: `laf.${tag}@journey.test`, password: PASSWORD });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`/studio?project=${project}&tab=library`);
      await page.getByRole('button', { name: 'Add link' }).click({ timeout: 30_000 });
      await expect(page.getByLabel('Web address')).toBeVisible();
      await shot('link-1440');
      await page.setViewportSize({ width: 390, height: 844 });
      await shot('link-390');
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByRole('button', { name: 'Note' }).click();
      await expect(page.getByLabel('Note', { exact: true })).toBeVisible();
      await page.getByLabel('Note title').fill('Wet hair');
      await page.getByLabel('Note', { exact: true }).fill('Wet hair, always.');
      await shot('note-1440');
      await page.setViewportSize({ width: 390, height: 844 });
      await shot('note-390');
      await page.getByRole('button', { name: 'Add note' }).click();
      await expect.poll(async () => (await stack.admin.from('media').select('id').eq('project_id', project)).data?.length, { timeout: 20_000 }).toBeGreaterThan(0);
    } finally {
      await stack.admin.from('media').delete().eq('project_id', project);
      await stack.admin.from('projects').delete().eq('id', project);
    }
  });
});
