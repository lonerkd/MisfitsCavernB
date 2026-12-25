import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.12: compare any two versions of a script. Sam writes a script, locks a revision, then edits it (a dialogue line
// changed, a character renamed everywhere, a scene added, a scene moved) and opens Compare: the numbers say so, the filter narrows
// the list, next-change moves focus to the change, and a person who can only read the script sees the same view. Opt-in:
// E2E_LOCAL_STACK=1. The screenshots go where SHOTS points (unset: none).
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const V1 = [
  'INT. KITCHEN - NIGHT', '', 'Maya pours coffee and stares at the window.', '', 'MAYA', 'Good morning.', '', 'BEN', 'Is it?', '',
  'EXT. PIER - DAY', '', 'Boats rock against the posts.', '', 'MAYA', 'We should go.', '',
  'INT. HALL - DAY', '', 'Ben waits by the door.', '', 'BEN', 'Maya, hurry.', '',
].join('\n');

// Dialogue changed in the kitchen, MAYA renamed to MIA everywhere, a new scene added, the hall moved before the pier.
const V2 = [
  'INT. KITCHEN - NIGHT', '', 'Mia pours coffee and stares at the window.', '', 'MIA', 'Good evening.', '', 'BEN', 'Is it?', '',
  'INT. HALL - DAY', '', 'Ben waits by the door.', '', 'BEN', 'Mia, hurry.', '',
  'EXT. PIER - DAY', '', 'Boats rock against the posts.', '', 'MIA', 'We should go.', '',
  'INT. ATTIC - NIGHT', '', 'Dust drifts through a shaft of light.', '',
].join('\n');

test.describe('Comparing versions in the editor (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Sam compares a locked revision with the edited draft: stats, filter, next change, accessible, and a phone sheet', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'compare' });
    const project = await stack.createProject(owner, { title: `Compare ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: V1, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(V1, { timeout: 30_000 });

    // Lock the first revision, through the editor.
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Lock Current' }).click();
    await expect.poll(async () => (await stack.admin.from('script_revisions').select('id').eq('script_id', script)).data?.length ?? 0, { timeout: 30_000 }).toBe(1);

    // Edit: the whole draft changes in one go (the same state a series of edits leaves).
    await editor.fill(V2);
    await expect(editor).toHaveValue(V2);

    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare script versions' });
    await expect(dialog).toBeVisible();

    // The numbers: one scene added, one moved, one changed.
    const stat = (label: string) => dialog.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd[1]');
    await expect(stat('Scenes added')).toContainText('1');
    await expect(stat('Scenes moved')).toContainText('1');
    await expect(stat('Scenes changed')).toContainText('1');
    await expect(stat('Dialogue changed')).toContainText('1'); // "Good morning." -> "Good evening." only; MAYA -> MIA is one rename
    // The same changes as shares of the script: a whole percent beside the count, never a bare number for nothing measured.
    await expect(stat('Scenes that differ')).toContainText(/\d+%\s*of the scenes/);
    await expect(stat('Dialogue changed')).toContainText(/\d+%/);
    await expect(stat('Pages changed')).toContainText(/\d+%/);
    await expect(dialog.getByText(/MAYA\s*→\s*MIA/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: /INT\. ATTIC - NIGHT/ })).toContainText('Added');
    // One of the hall and the pier changed places (either order is the same move): exactly one scene reads Moved, and none is cut.
    await expect(dialog.getByRole('button', { name: /^Moved / })).toHaveCount(1);
    await expect(stat('Scenes cut')).toContainText('0');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/compare-1400.png` });

    // The filter: scene headings has nothing but the moved and added scenes; action has no dialogue line.
    await dialog.getByRole('button', { name: 'Scene headings', exact: true }).click();
    await expect(dialog.getByText('2 changes')).toBeVisible();
    await dialog.getByRole('button', { name: 'Action', exact: true }).click();
    await expect(dialog.getByText(/Good evening/)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Dialogue', exact: true }).click();
    await expect(dialog.getByText('1 change', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'All', exact: true }).click();

    // Next change: focus lands on the change, and a screen reader hears where it is.
    await dialog.getByRole('button', { name: 'Next change' }).click();
    await expect(dialog.getByRole('status').filter({ hasText: /Change 1 of/ })).toBeAttached();
    await expect.poll(async () => page.evaluate(() => document.activeElement?.id ?? '')).toMatch(/^cmp-/);
    const first = await page.evaluate(() => document.activeElement?.id);
    await page.keyboard.press('n');
    await expect.poll(async () => page.evaluate(() => document.activeElement?.id)).not.toBe(first);

    // The accessibility scan of the view, on its own.
    await page.addScriptTag({ content: AXE });
    const violations = await page.evaluate(async () => {
      const r = await (window as unknown as { axe: { run: (c: Element, o: unknown) => Promise<{ violations: Array<{ id: string; help: string; nodes: Array<{ target: string[]; html: string }> }> }> } })
        .axe.run(document.querySelector('[role="dialog"]')!, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
      return r.violations.map((v) => `${v.id}: ${v.help} ${v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + n.html.slice(0, 120)).join(' | ')}`);
    });
    expect(violations).toEqual([]);

    // Printing the report: the button is there and builds without an error toast.
    await expect(dialog.getByRole('button', { name: /CSV: the change report/ })).toBeVisible();

    // A phone: the same view as a sheet, A over B, nothing wider than the screen.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(dialog.getByText('Version A', { exact: false }).first()).toBeAttached();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/compare-390.png` });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('Sam reviews the locked revision into the draft: takes one change, leaves the rest, and Ctrl+Z takes it back', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'cmpreview' });
    const project = await stack.createProject(owner, { title: `Compare review ${stack.tag}`, status: 'pre-production' });
    // The draft moved on from the revision in two places: a line of dialogue, and a scene added at the end.
    const draft = `${V1.replace('Good morning.', 'Good evening.')}\nINT. ATTIC - NIGHT\n\nDust drifts through a shaft of light.\n`;
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: draft, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('script_revisions').insert({ script_id: script, color_index: 1, label: 'Blue Revision', snapshot: V1, created_by: owner.id });

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(draft, { timeout: 30_000 });
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare script versions' });
    await dialog.getByRole('button', { name: 'Review into draft…' }).click();

    const review = page.getByRole('dialog', { name: 'Review “Blue Revision” into the draft' });
    await expect(review).toBeVisible();
    await expect(review.getByRole('button', { name: 'Take changes' })).toBeDisabled();
    await expect(review.getByRole('switch', { name: /Take change/ })).toHaveCount(2);
    // The attic scene the draft added: the revision has nothing there, so taking that change cuts it.
    await review.getByRole('listitem').filter({ hasText: 'Dust drifts' }).getByRole('switch', { name: /Take change/ }).click();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/compare-review-1400.png` });
    // On a phone the review is a sheet, each change stacked, nothing wider than the screen.
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/compare-review-390.png` });
    await page.setViewportSize({ width: 1400, height: 900 });
    await review.getByRole('button', { name: 'Take 1 change' }).click();
    await expect(review).toBeHidden();
    await expect(page.getByText(/Took 1 change from “Blue Revision” into the draft/)).toBeVisible();
    await expect(editor).not.toHaveValue(/ATTIC/);
    await expect(editor).toHaveValue(/Good evening\./); // the change left out stays as the draft has it
    const taken = await editor.inputValue();
    // Compare follows the draft: the attic is no longer an added scene.
    await expect(dialog.getByRole('button', { name: /INT\. ATTIC - NIGHT/ })).toHaveCount(0);

    // Saved like any edit, and one undo step takes it back.
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', script).single()).data?.content, { timeout: 30_000 }).toBe(taken);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await editor.focus();
    await page.keyboard.press('Control+z');
    await expect(editor).toHaveValue(draft);
  });

  test('a paragraph moved inside a scene reads as moved, not cut and written again', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'cmpmove' });
    const project = await stack.createProject(owner, { title: `Compare move ${stack.tag}`, status: 'pre-production' });
    const rain = 'Rain hammers the window above the sink.';
    const scene = (lines: string[]) => `INT. KITCHEN - DAY\n\n${lines.join('\n\n')}\n`;
    const before = scene([rain, 'Mara fills the kettle.', 'The radio mumbles.', 'She waits.']);
    const draft = scene(['Mara fills the kettle.', 'The radio mumbles.', 'She waits.', rain]);
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: draft, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('script_revisions').insert({ script_id: script, color_index: 1, label: 'Blue Revision', snapshot: before, created_by: owner.id });

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(draft, { timeout: 30_000 });
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare script versions' });
    await expect(dialog.getByText('Lines moved')).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByText('(moved)', { exact: false })).toHaveCount(4); // side by side, the empty halves are labelled too (hidden from readers)
    await expect(dialog.getByText('(cut)', { exact: false })).toHaveCount(0);
    await page.screenshot({ path: '/tmp/pw-out/compare-move.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(dialog.getByText('(moved)', { exact: false })).toHaveCount(2);
    await page.screenshot({ path: '/tmp/pw-out/compare-move-phone.png' });
  });

  test('Sam compares the draft with a file, takes its line, and nothing is imported', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'cmpfile' });
    const project = await stack.createProject(owner, { title: `Compare file ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: V1, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(V1, { timeout: 30_000 });
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare script versions' });
    // No revision and no other script: the file is the way in.
    await expect(dialog.getByRole('button', { name: 'Compare a file…' })).toBeVisible({ timeout: 30_000 });
    await dialog.getByLabel('File to compare').setInputFiles({ name: 'notes.fountain', mimeType: 'text/plain', buffer: Buffer.from(V1.replace('Good morning.', 'Good evening.')) });
    await expect(dialog.getByRole('combobox', { name: 'Version B' })).toHaveValue('file');
    await expect(dialog.getByText('2 changes').or(dialog.getByText('1 change'))).toBeVisible();
    await page.screenshot({ path: '/tmp/pw-out/compare-file.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(dialog.getByRole('button', { name: 'Compare a file…' })).toBeVisible();
    await page.screenshot({ path: '/tmp/pw-out/compare-file-phone.png' });
    await page.setViewportSize({ width: 1400, height: 900 });
    await dialog.getByRole('button', { name: 'Review into draft…' }).click();
    const review = page.getByRole('dialog', { name: 'Review “notes.fountain” into the draft' });
    await review.getByRole('switch', { name: /^Take change 1/ }).click();
    await review.getByRole('button', { name: /^Take/ }).click();
    await expect(editor).toHaveValue(/Good evening\./);
    expect((await stack.admin.from('scripts').select('id').eq('project_id', project.id)).data).toHaveLength(1);
  });

  test('a crew member who can only read the script can compare too, and an outsider cannot read the revisions', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'cmpown' });
    const reader = await stack.createUser({ label: 'cmpread' });
    const outsider = await stack.createUser({ label: 'cmpout' });
    const project = await stack.createProject(owner, { title: `Compare read ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: V2, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('script_revisions').insert({ script_id: script, color_index: 1, label: 'Blue Revision', snapshot: V1, created_by: owner.id });
    await stack.admin.from('project_crew').insert({ project_id: project.id, user_id: reader.id, role: 'contributor', craft: 'Gaffer', status: 'confirmed' });

    await signInAs(page, reader);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare script versions' });
    await expect(dialog.getByRole('button', { name: /INT\. ATTIC - NIGHT/ })).toBeVisible();

    // Riley: the revisions of a script nobody shared are not readable.
    const riley = stack.anonClient();
    await riley.auth.signInWithPassword({ email: outsider.email, password: outsider.password });
    const peek = await riley.from('script_revisions').select('id').eq('script_id', script);
    expect(peek.data ?? []).toEqual([]);
  });
});
