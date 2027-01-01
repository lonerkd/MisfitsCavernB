import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 3.51: the pitch deck's plan slide (budget top line, schedule, team) and the Sound section's post card and cue licence on a track.
// Opt-in: E2E_LOCAL_STACK=1.
test.describe('Role suites: the plan slide and Sound in post (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the pitch deck says what the making costs, when and who; a denied cue shows on its track', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'plan' });
    const project = await stack.createProject(owner, { title: `Plan ${stack.tag}`, status: 'production' });
    await stack.insert('budget_items', { project_id: project.id, category: 'Camera', amount: 4000, created_by: owner.id });
    await stack.insert('shoot_days', { project_id: project.id, day_number: 1, shoot_date: '2027-03-02' });
    await stack.insert('shoot_days', { project_id: project.id, day_number: 2, shoot_date: '2027-03-04' });
    const script = (await stack.insert('scripts', { title: 'A', content: 'INT. KITCHEN - DAY\n\nMAYA waits.\n', project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const sceneId = (await stack.insert('scenes', { project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'INT. KITCHEN - DAY', heading: 'INT. KITCHEN - DAY' })).id;
    await stack.insert('project_audio_references', { project_id: project.id, added_by: owner.id, reference_type: 'spotify', uri: 'spotify:track:plan1', title: 'Harbour Theme', for_scene: sceneId, role: 'theme' });
    const cue = await stack.admin.from('production_records').insert({
      project_id: project.id, kind: 'cues', item_id: 'c1', created_by: owner.id,
      data: { scene: '1', cue: '1M1', title: 'Harbour Theme', kind: 'score', use: 'background instrumental', composer: '', publisher: '', pro: '', masterOwner: '', tcIn: '', tcOut: '', status: 'denied', fee: null, territory: '', term: '', contact: '', notes: '' },
    });
    expect(cue.error).toBeNull();

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/studio?tab=library&section=pitch');
    await chooseProject(page, project.id);
    await expect(page.getByRole('heading', { level: 4, name: 'The plan' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Budget: \$4,000 across 1 line/)).toBeVisible();
    await expect(page.getByText(/Schedule: 2 shoot days, 2 Mar 2027 to 4 Mar 2027/)).toBeVisible();
    await expect(page.getByText(/Team: .* · Owner/)).toBeVisible();

    await page.goto('/studio?tab=library&section=sound');
    await chooseProject(page, project.id);
    const post = page.getByRole('region', { name: 'Sound in post' });
    await expect(post).toBeVisible({ timeout: 30_000 });
    await expect(post).toContainText('1 cue · 1 denied');
    await expect(post.getByRole('link', { name: 'Cue sheet' })).toHaveAttribute('href', /view=cues/);
    await expect(page.getByRole('button', { name: /Harbour Theme, in scene 1, Denied/ })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Track licences' })).toContainText('Harbour Theme: Denied');

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(post).toBeVisible();
  });
});
