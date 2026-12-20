import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// The outside roles' review link, in a real browser against a local stack: each audience sees what it may do, and the page for
// the press has no way to comment or decide. Since 20261219170000 a link can also hold versions of a thing (a track) and of a
// board, each shown in its own shape, with what changed since the version before. Opt-in: E2E_LOCAL_STACK=1.
const TAG = Date.now().toString(36);

test.describe('Review links by audience (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let ownerId = '';
  let projectId = '';
  const tokens: Record<string, string> = {};

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    ownerId = (await stack.createUser({ email: `ra-owner.${TAG}@journey.test`, password: randomUUID(), username: `raowner${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Pitch ${TAG}`, creator_id: ownerId }).select('id').single()).data!.id;
    const scriptId = (await admin.from('scripts').insert({ title: 'The pitch', content: 'INT. ROOM - DAY\n\nThe pitch.', project_id: projectId, created_by: ownerId, last_edited_by: ownerId }).select('id').single()).data!.id;
    const v = (await admin.from('item_versions').insert({ project_id: projectId, script_id: scriptId, label: 'Cut 1', created_by: ownerId }).select('id').single()).data!.id;
    await admin.from('item_versions').update({ status: 'sent' }).eq('id', v);
    for (const layer of ['guest', 'investor', 'distributor', 'press']) {
      tokens[layer] = (await admin.from('review_links').insert({ project_id: projectId, version_ids: [v], layer, label: `For ${layer}`, created_by: ownerId }).select('token').single()).data!.token;
    }

    // A track, versioned twice, and a board with a note card, versioned once: the database takes each snapshot.
    const trackId = (await admin.from('project_items').insert({ project_id: projectId, kind: 'track', label: 'Night drive', fields: { key: 'A minor', tempo: 92 }, created_by: ownerId }).select('id').single()).data!.id;
    const t1 = (await admin.from('item_versions').insert({ project_id: projectId, entity_id: trackId, label: 'Demo', created_by: ownerId }).select('id').single()).data!.id;
    await admin.from('project_items').update({ fields: { key: 'A minor', tempo: 96 } }).eq('id', trackId);
    const t2 = (await admin.from('item_versions').insert({ project_id: projectId, entity_id: trackId, label: 'Mix', created_by: ownerId }).select('id').single()).data!.id;
    const boardId = (await admin.from('mood_boards').insert({ project_id: projectId, name: 'Look', created_by: ownerId }).select('id').single()).data!.id;
    await admin.from('mood_board_items').insert({ board_id: boardId, project_id: projectId, note: 'Warm light at the harbour', created_by: ownerId });
    const b1 = (await admin.from('item_versions').insert({ project_id: projectId, board_id: boardId, created_by: ownerId }).select('id').single()).data!.id;
    await admin.from('item_versions').update({ status: 'sent' }).in('id', [t1, t2, b1]);
    tokens.things = (await admin.from('review_links').insert({ project_id: projectId, version_ids: [t1, t2, b1], layer: 'guest', label: 'Sound and look', created_by: ownerId }).select('token').single()).data!.token;
  });
  test.afterAll(async () => {
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('the client can approve, comment and name themselves', async ({ page }) => {
    await page.goto(`/review/${tokens.guest}`);
    await expect(page.getByRole('button', { name: 'Approve this version' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send comment' })).toBeVisible();
    await expect(page.getByLabel('Your name')).toBeVisible();
  });

  for (const layer of ['investor', 'distributor']) {
    test(`${layer}: can comment, cannot approve`, async ({ page }) => {
      await page.goto(`/review/${tokens[layer]}`);
      await expect(page.getByRole('button', { name: 'Send comment' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Approve this version' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Ask for changes' })).toHaveCount(0);
      await expect(page.getByText(/approval is the client/i)).toBeVisible();
    });
  }

  test('a track and a board show in their own shape, with what changed', async ({ page }) => {
    await page.goto(`/review/${tokens.things}`);
    await expect(page.getByRole('heading', { name: 'Night drive' }).first()).toBeVisible();
    await expect(page.getByText('What changed since version 1')).toBeVisible();
    await expect(page.getByText('Tempo: 92 → 96')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Look', exact: true })).toBeVisible();
    await expect(page.getByText('Warm light at the harbour')).toBeVisible();
  });

  test('the press reads only: no name box, no comment, no decision', async ({ page }) => {
    await page.goto(`/review/${tokens.press}`);
    await expect(page.getByText('The pitch.')).toBeVisible();
    await expect(page.getByText(/reading only/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /approve|ask for changes|send comment/i })).toHaveCount(0);
    await expect(page.getByLabel('Your name')).toHaveCount(0);
  });
});
