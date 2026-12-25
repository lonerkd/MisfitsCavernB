import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 4.15, slice 2: a producer attaches Library images to a candidate, and plans an audition day (a kind of call sheet) with a
// slot per candidate; both survive a reload. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. DOCK OFFICE - NIGHT', '', 'MAYA', 'We close at ten.', '', 'LUIS', 'Then we have an hour.', ''].join('\n');

test.describe('Casting photos and audition days (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('attach a photo, plan an audition day, reload', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'castphoto' });
    const project = await stack.createProject(sam, { title: `Photos ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Pier', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await stack.insert('media', { project_id: project.id, kind: 'image', title: 'headshot.jpg', external_url: 'https://example.com/headshot.jpg', created_by: sam.id });
    await stack.insert('media', { project_id: project.id, kind: 'link', title: 'ana-selftape', external_url: 'https://example.com/ana-selftape', created_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=cast`);
    await page.getByRole('button', { name: /^MAYA/ }).click({ timeout: 60_000 });

    await page.getByLabel('Candidate name').fill('Ana Reyes');
    await page.getByRole('button', { name: 'Shortlist' }).click();
    const card = page.getByTestId('candidate');
    await expect(card).toHaveCount(1);

    await page.getByLabel('Add a photo to Ana Reyes').selectOption({ label: 'headshot.jpg' });
    await expect(card.getByTestId('candidate-photos')).toBeVisible();
    await expect.poll(async () => (await stack.admin.from('casting_candidate_photos').select('media_id').eq('project_id', project.id)).data?.length).toBe(1);

    // A self-tape from the Library sits on the candidate and opens its link.
    await page.getByLabel('Add a self-tape to Ana Reyes').selectOption({ label: 'ana-selftape' });
    await expect(card.getByTestId('candidate-tapes')).toContainText('Tape: ana-selftape');
    await expect.poll(async () => (await stack.admin.from('casting_candidate_tapes').select('media_id').eq('project_id', project.id)).data?.length).toBe(1);

    await page.getByLabel('Audition date').fill('2027-01-12');
    await page.getByLabel('Audition address').fill('12 Pier Rd');
    await page.getByRole('button', { name: 'Add audition day' }).click();
    await expect(page.getByTestId('audition-day')).toHaveCount(1);
    await page.getByLabel('Add a candidate to this day').selectOption({ label: 'Ana Reyes (MAYA)' });
    await expect(page.getByTestId('audition-slot')).toHaveCount(1);
    // Each slot says which scenes that candidate reads.
    await page.getByLabel('Sides for Ana Reyes').fill('Sc. 12, 14A');
    await page.getByLabel('Sides for Ana Reyes').blur();
    await expect.poll(async () => (await stack.admin.from('casting_audition_slots').select('sides').eq('project_id', project.id).single()).data?.sides, { timeout: 15_000 }).toBe('Sc. 12, 14A');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/audition-sides.png` });

    await page.reload();
    await page.getByRole('button', { name: /^MAYA/ }).click({ timeout: 60_000 });
    await expect(page.getByTestId('candidate-photos')).toBeVisible();
    await expect(page.getByTestId('candidate-tapes')).toContainText('Tape: ana-selftape');
    await expect(page.getByTestId('audition-slot')).toContainText('Ana Reyes');

    await page.getByLabel('Remove photo headshot.jpg from Ana Reyes').click();
    await expect.poll(async () => (await stack.admin.from('casting_candidate_photos').select('media_id').eq('project_id', project.id)).data?.length).toBe(0);
    await page.getByLabel('Remove tape ana-selftape from Ana Reyes').click();
    await expect.poll(async () => (await stack.admin.from('casting_candidate_tapes').select('media_id').eq('project_id', project.id)).data?.length).toBe(0);

    // BACKLOG 3.60: Ctrl Z puts each back, newest first.
    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('candidate-tapes')).toContainText('Tape: ana-selftape');
    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('candidate-photos')).toBeVisible();
    await expect.poll(async () => (await stack.admin.from('casting_candidate_photos').select('media_id').eq('project_id', project.id)).data?.length).toBe(1);
  });
});
