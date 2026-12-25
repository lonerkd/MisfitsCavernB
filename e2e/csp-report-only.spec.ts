import { randomUUID } from 'node:crypto';
import { jsPDF } from 'jspdf';
import { test, expect, stackEnabled, stackSkipReason } from './support/stack';
import type { Page } from '@playwright/test';

// The script policy (next.config.js), enforced and report-only, in a real browser: walking the main pages signed in must break none of its
// rules, so a host added to the app without its place on the list shows up here (BACKLOG 3.81). Opt-in: E2E_LOCAL_STACK=1.

/** The players the app frames. Their own pages are not under this policy, so they are not fetched: the run stays the same whatever they serve. */
const PLAYERS = /^https:\/\/(open\.spotify\.com|sdk\.scdn\.co|www\.youtube-nocookie\.com|player\.vimeo\.com|drive\.google\.com)\//;

/** Every violation the browser raises on this site's own pages and frames, as "directive blocked (page)". */
async function watchPolicy(page: Page): Promise<string[]> {
  const seen: string[] = [];
  await page.route(PLAYERS, (route) => route.abort());
  await page.exposeFunction('__cspViolation', (line: string) => { seen.push(line); });
  await page.addInitScript((site) => {
    if (window.origin !== site) return; // a player's frame answers to its own policy
    document.addEventListener('securitypolicyviolation', (e) => {
      void (window as unknown as { __cspViolation: (l: string) => void }).__cspViolation(`${e.effectiveDirective} ${e.blockedURI} (${location.pathname})`);
    });
  }, new URL(test.info().project.use.baseURL!).origin);
  return seen;
}

/** The control: the watcher does hear a host that is not on the list, so an empty list means something. */
async function expectWatcherHears(page: Page, seen: string[]): Promise<void> {
  await page.evaluate(() => fetch('https://not-listed.invalid/').catch(() => undefined));
  await expect.poll(() => seen.join('\n')).toContain('connect-src https://not-listed.invalid');
}

/** Loads each page and gives it time for what it loads after painting. None may bounce to sign-in (unless it is that page). */
async function walk(page: Page, paths: string[]): Promise<void> {
  for (const path of paths) {
    const answer = await page.goto(path);
    expect(answer?.status(), path).toBeLessThan(400);
    await expect(page.locator('main:visible, iframe:visible, h1:visible, canvas:visible').first(), path).toBeVisible({ timeout: 30_000 }); // /split shows panes, /cavern a scene
    await page.waitForTimeout(1500); // sockets, workers, players
    if (!path.startsWith('/auth')) expect(new URL(page.url()).pathname, path).not.toBe('/auth');
  }
}

/** A one-page screenplay as a real text PDF. */
function screenplayPdf(): Buffer {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  doc.setFont('courier', 'normal').setFontSize(12);
  doc.text('EXT. HARBOUR - NIGHT', 108, 96);
  doc.text('Maya looks out over the water.', 108, 132);
  doc.text('MAYA', 266, 168);
  doc.text('Not again.', 180, 182);
  return Buffer.from(doc.output('arraybuffer'));
}

test.describe('Script policy (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a script or frame from a host that is not listed is refused, not only reported', async ({ page }) => {
    await page.goto('/auth');
    const refused = await page.evaluate(() => new Promise<string[]>((resolve) => {
      const seen = new Set<string>();
      document.addEventListener('securitypolicyviolation', (e) => {
        if (e.disposition === 'enforce') seen.add(e.effectiveDirective);
        if (seen.size === 2) resolve([...seen].sort());
      });
      const script = Object.assign(document.createElement('script'), { src: 'https://not-listed.invalid/x.js' });
      const frame = Object.assign(document.createElement('iframe'), { src: 'https://not-listed.invalid/' });
      document.body.append(script, frame);
      setTimeout(() => resolve([...seen].sort()), 5000);
    }));
    expect(refused).toEqual(['frame-src', 'script-src-elem']);
  });

  test('the main pages break none of its rules', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const user = await stack.createUser({ label: 'csp' });
    const project = await stack.createProject(user);
    const seen = await watchPolicy(page);
    await stack.signIn(page, user);

    const paths = ['/', '/projects', `/projects/${project.id}`, `/editor?project=${project.id}`, `/studio?project=${project.id}`,
      '/studio?tab=library&section=sound', `/studio?tab=post&project=${project.id}`, '/lounge', '/crew', '/jobs', '/portfolio', '/settings', '/split', '/showcase'];
    await walk(page, paths);
    expect(seen).toEqual([]);

    await expectWatcherHears(page, seen);
  });

  test('a shared lookbook frames YouTube, Vimeo and Drive videos', async ({ page, stack }) => {
    const owner = await stack.createUser({ label: 'cspembed' });
    const project = await stack.createProject(owner, { visibility: 'link' });
    const videos = ['https://youtu.be/dQw4w9WgXcQ', 'https://vimeo.com/76979871', 'https://drive.google.com/file/d/1abcdefghijkl/view'];
    for (const [i, url] of videos.entries()) await stack.insert('media', { id: randomUUID(), project_id: project.id, kind: 'video', title: `Cut ${i + 1}`, external_url: url, shared: true, created_by: owner.id });
    const { data, error } = await stack.admin.from('projects').select('share_token').eq('id', project.id).single();
    expect(error).toBeNull();

    const seen = await watchPolicy(page);
    const asked: string[] = [];
    page.on('request', (r) => { if (PLAYERS.test(r.url())) asked.push(new URL(r.url()).host); });
    await page.goto(`/shared/${data!.share_token}`);
    const frames = page.locator('main iframe, figure iframe');
    await expect(frames).toHaveCount(3);
    for (let i = 0; i < 3; i++) await frames.nth(i).scrollIntoViewIfNeeded(); // the frames load lazily
    // The browser asked each player for its page, so the policy was applied to all three.
    await expect.poll(() => [...new Set(asked)].sort()).toEqual(['drive.google.com', 'player.vimeo.com', 'www.youtube-nocookie.com']);
    expect(seen).toEqual([]);
    await expectWatcherHears(page, seen);
  });

  test('the Home playlist player, and the Spotify playback script and frame, are allowed', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const user = await stack.createUser({ label: 'cspsound' });
    const seen = await watchPolicy(page);
    await stack.signIn(page, user);
    const player = page.locator('iframe[title^="Spotify player"]');
    const asked = page.waitForRequest((r) => r.url().startsWith('https://open.spotify.com/embed/'));
    // The card mounts only when its section is near the screen, and the feeds above it push it down as they load.
    await expect.poll(async () => { await page.locator('#home-music').scrollIntoViewIfNeeded(); return player.count(); }, { timeout: 30_000 }).toBe(1);
    await player.scrollIntoViewIfNeeded();
    await asked;

    // The playback SDK is only added for a connected Spotify Premium account, which no test has. What can be checked without
    // one is that the policy lets its script and frame load: the same two addresses, asked for from this page.
    const sdk = page.waitForRequest('https://sdk.scdn.co/spotify-player.js');
    const sdkFrame = page.waitForRequest('https://sdk.scdn.co/embedded/index.html');
    await page.evaluate(() => {
      const script = Object.assign(document.createElement('script'), { src: 'https://sdk.scdn.co/spotify-player.js' });
      const frame = Object.assign(document.createElement('iframe'), { src: 'https://sdk.scdn.co/embedded/index.html' });
      document.body.append(script, frame);
    });
    await sdk;
    await sdkFrame;
    expect(seen).toEqual([]);
    await expectWatcherHears(page, seen);
  });

  test('the public pages, signed out, break none of its rules', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'csppub' });
    const project = await stack.createProject(owner, { visibility: 'public' });
    const piece = await stack.insert('portfolio_projects', { user_id: owner.id, title: 'Public Film', visibility: 'public', year: 2026 });
    const pieceRow = await stack.admin.from('portfolio_projects').select('share_token').eq('id', piece.id).single();
    expect(pieceRow.error).toBeNull();
    const { data, error } = await stack.admin.from('projects').select('share_token').eq('id', project.id).single();
    expect(error).toBeNull();
    const seen = await watchPolicy(page);
    const paths = ['/', '/auth', '/auth/reset', '/privacy', '/terms', '/portfolios', `/u/${owner.username}`, `/p/${pieceRow.data!.share_token}`, `/shared/${data!.share_token}`];
    await walk(page, paths);
    expect(seen).toEqual([]);
    await expectWatcherHears(page, seen);
  });

  test('the rest of the signed-in pages and the production views break none of its rules', async ({ page, stack }) => {
    test.setTimeout(300_000);
    const user = await stack.createUser({ label: 'cspmore' });
    const project = await stack.createProject(user, { status: 'production' });
    // A place with coordinates, so the light and weather reads run.
    await stack.insert('project_locations', { project_id: project.id, name: 'HARBOUR', latitude: 51.05, longitude: -114.07, timezone: 'America/Edmonton', created_by: user.id });
    await stack.insert('shoot_days', { project_id: project.id, day_number: 1, shoot_date: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10) });
    const seen = await watchPolicy(page);
    await stack.signIn(page, user);
    const studio = (q: string) => `/studio?project=${project.id}&${q}`;
    const views = ['locations', 'weather', 'schedule', 'onset', 'money', 'paperwork', 'crew', 'cast'].map((v) => studio(`tab=production&view=${v}`));
    await walk(page, ['/profile', '/community', '/cavern', '/portfolio/manage', '/hub/help', studio('tab=library&section=find'), studio('tab=library'), studio('tab=share'), ...views]);
    expect(seen).toEqual([]);
    await expectWatcherHears(page, seen);
  });

  test('importing a PDF screenplay', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'csppdf' });
    const seen = await watchPolicy(page);
    await stack.signIn(page, owner);
    await page.goto('/editor?view=write');
    await expect(page.getByRole('button', { name: /^Script: / })).toBeVisible({ timeout: 30_000 });
    // pdf.js reads in a worker, whose reports do not reach the page: they are posted to the report endpoint.
    const posted: string[] = [];
    page.context().on('request', (r) => { if (r.url().endsWith('/api/csp-report')) posted.push(r.postData() ?? ''); });
    const worker = page.waitForEvent('worker', (w) => w.url().endsWith('/pdf.worker.min.mjs'));
    await page.locator('input[type="file"][accept*=".pdf"]').first().setInputFiles({ name: 'Harbour.pdf', mimeType: 'application/pdf', buffer: screenplayPdf() });
    await worker;
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(/EXT\. HARBOUR - NIGHT[\s\S]*Not again\./, { timeout: 30_000 });
    expect(seen).toEqual([]);
    expect(posted).toEqual([]);
    await expectWatcherHears(page, seen);
    // The same control inside the worker: its reports are heard, so the empty list above covers it.
    await (await worker).evaluate(() => fetch('https://not-listed.invalid/from-worker').then(() => undefined, () => undefined));
    await expect.poll(() => posted.join('\n')).toContain('not-listed.invalid/from-worker');
  });
});
