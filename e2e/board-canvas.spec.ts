import { chromium } from '@playwright/test';
import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';
import { chooseProject } from './support/project';

// The canvas and tangents (3.80 D), end to end with a real browser and the local stack: put things of the project on a
// board, link two of them with a line, frame one, branch from it, and fold the branch back in. Real data, no mocks.
// Opt-in: E2E_LOCAL_STACK=1 (see e2e/support/stack.ts).
test.describe('The canvas: things, lines, frames, branches (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let me: QaUser;
  let projectId = '';
  let boardId = '';

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'canvas' });
    projectId = (await stack.createProject(me, { title: `Canvas ${stack.tag}`, status: 'pre-production' })).id;
    await stack.insert('project_items', { project_id: projectId, kind: 'track', label: 'Night drive', created_by: me.id });
    await stack.insert('project_items', { project_id: projectId, kind: 'guest', label: 'The harbour master', created_by: me.id });
    boardId = ((await stack.insert('mood_boards', { project_id: projectId, name: 'Canvas', template: 'free', created_by: me.id })) as { id: string }).id;
  });

  test('place two things, link them, frame one, branch from it and fold the branch back in', async ({ stack }) => {
    test.setTimeout(180_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const owner = await browser.newContext({ viewport: { width: 1400, height: 1100 } });
    const page = await owner.newPage();
    const cards = async () => (await stack.admin.from('mood_board_items').select('id, entity_id, board_id, group_id').eq('project_id', projectId)).data ?? [];
    try {
      await stack.signIn(page, me);
      await page.goto('/studio?tab=library&section=boards');
      await chooseProject(page, projectId);
      await page.goto(`/studio?tab=library&section=boards&board=${boardId}`);

      // Two things from the project onto the board.
      await page.getByRole('button', { name: 'Add from project' }).click();
      await page.getByLabel('Find a thing in the project').fill('night');
      await page.getByRole('button', { name: /Night drive/ }).click();
      await page.getByLabel('Find a thing in the project').fill('harbour');
      await page.getByRole('button', { name: /The harbour master/ }).click();
      await page.getByRole('button', { name: 'Done' }).click();
      await expect.poll(async () => (await cards()).filter((c) => c.board_id === boardId && c.entity_id).length, { timeout: 15_000 }).toBe(2);
      const track = page.getByRole('option', { name: /Track: Night drive/ });
      const guest = page.getByRole('option', { name: /Guest: The harbour master/ });
      await expect(track).toBeVisible();
      await expect(guest).toBeVisible();

      // "Stuck?" on the card gives deterministic help in place (3.80 G).
      await track.getByRole('button', { name: 'Stuck?' }).click();
      await expect(page.getByRole('region', { name: /Stuck\? Help with this/ })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('heading', { name: 'Try this' })).toBeVisible();
      if (process.env.MC_SHOT_DIR) await page.screenshot({ path: `${process.env.MC_SHOT_DIR}/canvas-stuck-desktop.png` });
      await page.getByRole('region', { name: /Stuck\? Help with this/ }).getByRole('button', { name: 'Close' }).click();

      // A line between them is a link of the project.
      await page.getByRole('button', { name: 'Link two cards' }).click();
      await track.click();
      await guest.click();
      await expect.poll(async () => (await stack.admin.from('links').select('id').eq('project_id', projectId)).data?.length ?? 0, { timeout: 15_000 }).toBe(1);
      await page.getByRole('button', { name: /Click two cards|Now click/ }).click();

      // Selecting a card lists its links; a frame drawn around it holds it.
      await track.click();
      await expect(page.getByRole('list', { name: 'Linked on this board' })).toContainText('The harbour master');
      await page.getByRole('button', { name: 'Frame this card' }).click();
      await expect.poll(async () => (await cards()).find((c) => c.board_id === boardId && c.group_id)?.group_id ?? null, { timeout: 15_000 }).not.toBeNull();
      await expect(page.getByRole('button', { name: /Frame: Group 1/ })).toBeVisible();

      // Branch from the track: a new board with the track and what it links to, and a way back.
      await track.click();
      await page.getByRole('toolbar', { name: 'Selected card' }).getByRole('button', { name: 'Branch from here' }).click();
      await expect(page.getByRole('button', { name: /Back to Canvas/ })).toBeVisible({ timeout: 15_000 });
      const branch = (await stack.admin.from('mood_boards').select('id, parent_board_id, folded_at').eq('parent_board_id', boardId).single()).data!;
      await expect.poll(async () => (await cards()).filter((c) => c.board_id === branch.id).length, { timeout: 15_000 }).toBe(2);

      // The thing's own card says where it went, and a press on the row goes there (3.90), on a phone too.
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('navigation', { name: 'Branches' }).getByRole('button', { name: 'Night drive', exact: true }).click();
      const went = page.getByRole('region', { name: 'Boards branched from this' });
      const row = went.getByRole('button', { name: /Night drive/ });
      await expect(row).toBeVisible({ timeout: 15_000 });
      const box = (await row.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(390);
      if (process.env.MC_SHOT_DIR) await page.screenshot({ path: `${process.env.MC_SHOT_DIR}/card-branched-390.png` });
      await row.click();
      await expect(went).toBeHidden();
      await expect(page.getByRole('button', { name: /Back to Canvas/ })).toBeVisible();
      await page.setViewportSize({ width: 1400, height: 1100 });

      // Something new on the branch, then fold it back in: the parent gains the note, the branch is marked folded.
      await page.getByRole('button', { name: 'Add note' }).click();
      await page.getByLabel('Note text').fill('What if it rains?');
      await page.getByRole('button', { name: 'Add', exact: true }).click();
      await page.getByRole('button', { name: 'Fold back in' }).click();
      await page.getByRole('button', { name: 'CONFIRM' }).click();
      await expect.poll(async () => (await stack.admin.from('mood_boards').select('folded_at').eq('id', branch.id).single()).data?.folded_at ?? null, { timeout: 15_000 }).not.toBeNull();
      await expect.poll(async () => (await stack.admin.from('mood_board_items').select('note').eq('board_id', boardId).eq('note', 'What if it rains?')).data?.length ?? 0, { timeout: 15_000 }).toBe(1);
      await expect(page.getByRole('option', { name: /What if it rains/ })).toBeVisible();
    } finally { await owner.close(); await browser.close(); }
  });
  test('a note card takes a line by becoming an idea', async ({ stack }) => {
    test.setTimeout(120_000);
    const board = ((await stack.insert('mood_boards', { project_id: projectId, name: 'Notes', template: 'free', created_by: me.id })) as { id: string }).id;
    const track = (await stack.admin.from('project_items').select('id').eq('project_id', projectId).eq('label', 'Night drive').single()).data!.id as string;
    await stack.insert('mood_board_items', { board_id: board, project_id: projectId, entity_id: track, x: 55, y: 20, w: 22, z: 1, created_by: me.id });
    await stack.insert('mood_board_items', { board_id: board, project_id: projectId, note: 'A boat that never leaves', x: 10, y: 20, w: 22, z: 2, created_by: me.id });
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 1100 } })).newPage();
    try {
      await stack.signIn(page, me);
      await page.goto('/studio?tab=library&section=boards');
      await chooseProject(page, projectId);
      await page.goto(`/studio?tab=library&section=boards&board=${board}`);
      await page.getByRole('button', { name: 'Link two cards' }).click();
      await page.getByRole('option', { name: /A boat that never leaves/ }).click();
      // The note is now an idea in the project, and the card stands for it.
      await expect.poll(async () => (await stack.admin.from('project_items').select('id').eq('project_id', projectId).eq('kind', 'idea')).data?.length ?? 0, { timeout: 15_000 }).toBe(1);
      await page.getByRole('option', { name: /Track: Night drive/ }).click();
      await expect.poll(async () => (await stack.admin.from('links').select('id').eq('project_id', projectId)).data?.length ?? 0, { timeout: 15_000 }).toBeGreaterThan(0);
      expect((await stack.admin.from('mood_board_items').select('id').eq('board_id', board).not('note', 'is', null)).data ?? []).toHaveLength(0);
      if (process.env.MC_SHOT_DIR) await page.screenshot({ path: `${process.env.MC_SHOT_DIR}/note-linked-desktop.png` });
    } finally { await browser.close(); }
  });
});
