import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.80 (B): a non-film pack's Studio. A Music project shows its own words for the later sections ("Finish", "Release"), no
// Shoot section, and a link to a tool its pack hides lands on Home instead of an empty screen. A film project keeps its Shoot section.
// Opt-in: E2E_LOCAL_STACK=1.
test.describe('A non-film pack’s Studio (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Music shows its own section words, hides film tools, and a hidden tool lands on Home', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const sam = await stack.createUser({ label: 'packshape' });
    const song = await stack.createProject(sam, { title: `Song ${stack.tag}`, status: 'concept' });
    await stack.admin.from('projects').update({ project_type: 'Music' }).eq('id', song.id);
    const film = await stack.createProject(sam, { title: `Film ${stack.tag}`, status: 'concept' });
    await stack.admin.from('projects').update({ project_type: 'Short Film' }).eq('id', film.id);

    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });

    const word = (w: RegExp) => page.getByRole('tab', { name: w }).first();
    await page.goto(`/studio?project=${song.id}`);
    await expect(word(/Release/)).toBeVisible({ timeout: 40_000 });
    await expect(word(/Finish/)).toBeVisible();
    await expect(page.getByRole('tab', { name: /^(Shoot|Prep)/ })).toHaveCount(0);

    // The shoot-day schedule is a film tool: a link to it does not strand the person on an empty screen.
    await page.goto(`/studio?project=${song.id}&tab=production&view=schedule`);
    await expect(word(/Release/)).toBeVisible({ timeout: 40_000 });
    await expect(page.getByRole('heading', { name: /schedule/i })).toHaveCount(0);

    // The film keeps its Shoot section.
    await page.goto(`/studio?project=${film.id}`);
    await expect(word(/Shoot/)).toBeVisible({ timeout: 40_000 });
  });
});
