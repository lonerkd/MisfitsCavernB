import { test, expect, stackEnabled, stackSkipReason, signInAs, type QaUser } from './support/stack';

// The by-kind boost (3.80 E notebook: BACKLOG 3.79 leftovers): the suite-wide palette inside an open project puts
// that project's results from layers its pack uses ahead of results from layers it does not — so a song's search
// does not lead with scenes and call sheets. A whole pack (a film uses both layers) changes nothing: the database's
// own order holds. Opt-in: E2E_LOCAL_STACK=1.
const TAG = Date.now().toString(36);
const WORD_MUSIC = `zq${TAG}m`;
const WORD_FILM = `zq${TAG}f`;

test.describe('Search order by the open project\'s pack (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let owner: QaUser;
  let musicId = '';
  let filmId = '';

  test.beforeAll(async ({ stack }) => {
    owner = await stack.createUser({ label: 'pack-order' });
    // A music project uses only the core layer: a track (a project thing) is used; a location is production layer.
    musicId = (await stack.admin.from('projects').insert({ title: `Music ${TAG}`, creator_id: owner.id, project_type: 'Music', status: 'pre-production' }).select('id').single()).data!.id;
    // Titles chosen so the database's own order (title tie-break) is the location first; the boost must flip them.
    await stack.admin.from('project_items').insert({ project_id: musicId, kind: 'track', label: `Zzz ${WORD_MUSIC} Track`, created_by: owner.id });
    // Project locations are upper-case only (project_locations_name_check).
    const locMusic = await stack.admin.from('project_locations').insert({ project_id: musicId, name: `AAA ${WORD_MUSIC.toUpperCase()} HARBOUR` }).select('id');
    expect(locMusic.error?.message ?? null).toBeNull();
    // A film uses both story and production: nothing is moved between its kinds.
    filmId = (await stack.admin.from('projects').insert({ title: `Film ${TAG}`, creator_id: owner.id, project_type: 'Short Film', status: 'pre-production' }).select('id').single()).data!.id;
    await stack.admin.from('project_items').insert({ project_id: filmId, kind: 'prop', label: `Zzz ${WORD_FILM} Prop`, created_by: owner.id });
    const locFilm = await stack.admin.from('project_locations').insert({ project_id: filmId, name: `AAA ${WORD_FILM.toUpperCase()} HARBOUR` }).select('id');
    expect(locFilm.error?.message ?? null).toBeNull();
  });

  test.afterAll(async ({ stack }) => {
    if (!stack?.admin) return;
    for (const id of [musicId, filmId]) if (id) await stack.admin.from('projects').delete().eq('id', id);
  });

  const search = async (page: import('@playwright/test').Page, projectId: string, word: string) => {
    await page.evaluate((id) => localStorage.setItem('mc_active_project', id), projectId);
    await page.goto('/');
    await page.locator('[data-taskbar] .mc-taskbar').hover({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Search (Caps Lock, then tilde)' }).click({ timeout: 30_000 });
    const palette = page.getByRole('dialog', { name: 'Search the suite' });
    await palette.getByRole('textbox', { name: 'Search the suite' }).fill(word);
    await expect(palette.getByRole('button', { name: new RegExp(`Zzz ${word}`) }).first()).toBeVisible({ timeout: 15_000 });
    await expect(palette.getByRole('button', { name: new RegExp(`AAA ${word.toUpperCase()}`) }).first()).toBeVisible({ timeout: 15_000 });
    return palette.evaluate((el, w) => {
      const btns = Array.from(el.querySelectorAll('button')).map((b) => (b.textContent || '').toLowerCase());
      return { item: btns.findIndex((t) => t.includes(`zzz ${w}`)), location: btns.findIndex((t) => t.includes(`aaa ${w}`)) };
    }, word);
  };

  test('a music project leads with its own thing (core) ahead of a production-layer result', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, owner);
    const order = await search(page, musicId, WORD_MUSIC);
    expect(order.item).toBeGreaterThanOrEqual(0);
    expect(order.location).toBeGreaterThanOrEqual(0);
    expect(order.item).toBeLessThan(order.location);
  });

  test('a film project keeps the database order (both layers are used)', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, owner);
    const order = await search(page, filmId, WORD_FILM);
    expect(order.item).toBeGreaterThanOrEqual(0);
    expect(order.location).toBeGreaterThanOrEqual(0);
    // The database ranks the location first (title tie-break "Aaa…" before "Zzz…"), and the boost does not move it.
    expect(order.location).toBeLessThan(order.item);
  });
});
