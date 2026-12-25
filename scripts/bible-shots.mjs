#!/usr/bin/env node
// The visual half of the Cavern bible: every page and state, desktop and
// phone, on the demo world. Needs the local stack (npm run stack:up -- build).
//
//   npm run bible:shots   → .cavern-intelligence/bible/screens/*.webp + screens.md
//
// It makes (or reuses) a local account, seeds the demo world into it with
// scripts/demo (projects at every stage, a crew, a shoot, a cut), makes it an
// admin for the admin pages, signs in for real and photographs each route.
// Local only: it refuses to run against anything but the local stack.
//
// The flaw sweep's grid (design-language.md "How we look at it"): the same routes, each at both widths with the demo project
// (dense), with that project under a 120-character title (long) and with an empty project (empty).
//
//   npm run bible:shots -- --sweep=<folder> [--slice=1/7] [slugs...]
//
// It writes <slug>--<state>--<size>.webp to <folder> (outside the repository) and leaves the bible's screens alone.
// Beside them, report.jsonl holds one line per shot with what can be measured: sideways overflow, em dashes and raw
// status words in visible text, and page errors. A person still looks at the shots.
import { execSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import sharp from 'sharp';

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';
const ARGS = process.argv.slice(2);
const flag = (name) => ARGS.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const SWEEP = flag('sweep');
const SLICE = flag('slice')?.split('/').map(Number); // [which, of how many]
const OUT = SWEEP || '.cavern-intelligence/bible/screens';
const EMAIL = 'bible@cavern.local';
const PASSWORD = 'bible-local-only-1';
const ONLY = ARGS.filter((a) => !a.startsWith('--')); // optional: slugs to (re)take

const status = JSON.parse(execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
if (!/127\.0\.0\.1|localhost/.test(status.API_URL) || !/localhost/.test(BASE)) {
  console.error('bible:shots runs against the local stack only.');
  process.exit(1);
}
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const db = new pg.Client({ connectionString: status.DB_URL });
await db.connect();

// ── The account and its demo world ─────────────────────────────────────────
const existing = (await db.query('select id from auth.users where email = $1', [EMAIL])).rows[0]?.id;
let userId = existing;
if (existing) {
  await admin.auth.admin.updateUserById(existing, { password: PASSWORD });
} else {
  const { data, error } = await admin.auth.admin.createUser({
    email: EMAIL, password: PASSWORD, email_confirm: true, user_metadata: { username: 'cavern' },
  });
  if (error) throw error;
  userId = data.user.id;
}
const demoSql = execSync(`node_modules/.bin/jiti scripts/demo/build.ts ${EMAIL} America/Edmonton`, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
await db.query(demoSql);
await db.query(`update profiles set is_admin = true where id = $1`, [userId]);

// The project deepest into production (call sheets, then crew, then scenes)
// shows the Studio at its fullest.
const one = async (sql, args = []) => (await db.query(sql, args)).rows[0] ?? {};
const project = await one(`
  select p.id, p.title, p.share_token from projects p
  where p.creator_id = $1
  order by (select count(*) from call_sheets cs where cs.project_id = p.id) * 100
         + (select count(*) from project_crew pc where pc.project_id = p.id) * 10
         + (select count(*) from scenes s join scripts sc on sc.id = s.script_id where sc.project_id = p.id) desc,
           p.created_at
  limit 1`, [userId]);
const script = await one(`select id from scripts where project_id = $1 order by updated_at desc nulls last limit 1`, [project.id]);
const sheet = await one(`select id from call_sheets where project_id = $1 order by shoot_date desc nulls last limit 1`, [project.id]);
const job = await one(`select id from jobs where created_by = $1 order by created_at limit 1`, [userId]);
const person = await one(`select user_id as id from project_crew where project_id = $1 and user_id <> $2 limit 1`, [project.id, userId]);
const portfolio = await one(`select share_token from portfolio_projects where user_id = $1 and share_token is not null limit 1`, [userId]).catch(() => ({}));
const sharedScript = await one(`select share_token from scripts where project_id = $1 and share_token is not null limit 1`, [project.id]);
// The sweep's two other states. The long title is put back at the end; the empty project is reused between runs.
const LONG_TITLE = 'The Extraordinarily Long Working Title of a Film About a Lighthouse Keeper, Her Three Estranged Daughters and the Sea'.padEnd(120, '!');
let empty;
if (SWEEP) {
  empty = await one(`select id from projects where creator_id = $1 and title = 'Sweep: empty'`, [userId]);
  if (!empty.id) empty = await one(`insert into projects (title, creator_id) values ('Sweep: empty', $1) returning id`, [userId]);
}
const retitle = (title) => db.query('update projects set title = $1 where id = $2', [title, project.id]);
const STATES = SWEEP ? ['dense', 'long', 'empty'] : [null];

// ── What to photograph ──────────────────────────────────────────────────────
const studio = (tab, view) => `/studio?tab=${tab}${view ? `&view=${view}` : ''}`;
const SIGNED_OUT = [
  ['landing', '/'],
  ['auth', '/auth'],
  ['showcase', '/showcase'],
  ['privacy', '/privacy'],
  ['terms', '/terms'],
  project.share_token && ['shared-project', `/shared/${project.share_token}`],
  portfolio.share_token && ['press-kit', `/p/${portfolio.share_token}`],
  sharedScript.share_token && ['shared-script', `/s/${sharedScript.share_token}`],
].filter(Boolean);
const SIGNED_IN = [
  ['home', '/'],
  ['community', '/community'],
  ['welcome', '/welcome'],
  ['projects', '/projects'],
  ['project-hub', `/projects/${project.id}`],
  ['studio-overview', studio('overview')],
  ['studio-library', studio('library')],
  ['studio-scenes', studio('scenes')],
  ['studio-pitch', studio('pitch')],
  ...['story', 'breakdown', 'readiness', 'schedule', 'onset', 'crew', 'locations', 'money', 'paperwork']
    .map((v) => [`studio-production-${v}`, studio('production', v)]),
  ['studio-post', studio('post')],
  ['studio-promos', studio('promos')],
  ['studio-share', studio('share')],
  script.id && ['editor', `/editor?script=${script.id}`],
  sheet.id && ['call-sheet', `/call/${sheet.id}`],
  ['split', '/split'],
  ['lounge', '/lounge'],
  ['crew', '/crew'],
  person.id && ['crew-profile', `/crew/${person.id}`],
  ['jobs', '/jobs'],
  job.id && ['job', `/jobs/${job.id}`],
  ['portfolio', '/portfolio'],
  ['portfolio-manage', '/portfolio/manage'],
  ['soundtrack', `/studio?project=${project.id}&tab=library&section=sound`],
  ['profile', '/profile'],
  ['settings', '/settings'],
  ['admin', '/admin'],
  ['admin-users', '/admin/users'],
  ['admin-analytics', '/admin/analytics'],
  ['admin-errors', '/admin/errors'],
  ['admin-audit-logs', '/admin/audit-logs'],
].filter(Boolean);
const pick = (list) => (SLICE ? list.filter((_, i) => i % SLICE[1] === SLICE[0] - 1) : list);
const routes = { out: pick(SIGNED_OUT), in: pick(SIGNED_IN) };

const SIZES = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
];
const MAX_HEIGHT = { desktop: 2400, phone: 3200 }; // long pages are cut, not shrunk

mkdirSync(OUT, { recursive: true });
if (!SWEEP && !ONLY.length) for (const f of readdirSync(OUT)) rmSync(`${OUT}/${f}`);

const browser = await chromium.launch(process.env.MC_LOCAL_CHROMIUM ? { executablePath: process.env.MC_LOCAL_CHROMIUM } : {});
const measure = () => {
  const text = document.body.innerText.split('\n').map((l) => l.trim()).filter(Boolean);
  return {
    overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    dashes: [...new Set(text.filter((l) => l.includes('\u2014') && l !== '\u2014'))].slice(0, 12),
    raw: [...new Set(text.filter((l) => /\b(not-started|in-progress|[a-z]+_[a-z_]+|undefined|NaN|null|\[object Object\])\b/.test(l)))].slice(0, 12),
  };
};
const shot = async (page, name, size) => {
  const png = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' });
  const img = sharp(png);
  const meta = await img.metadata();
  const { height } = meta;
  // A full-page capture on a phone can come out wider than the screen (off-screen items in a scrolling row):
  // the person only sees the viewport's width.
  const { viewport, deviceScaleFactor } = SIZES.find((s) => s.name === size);
  const width = Math.min(meta.width, viewport.width * deviceScaleFactor);
  const cut = Math.min(height, MAX_HEIGHT[size] * (size === 'phone' ? 2 : 1));
  await img.extract({ left: 0, top: 0, width, height: cut })
    .resize({ width: size === 'phone' ? 390 : 1440 })
    .webp({ quality: 58 })
    .toFile(`${OUT}/${name}--${size}.webp`);
};
const settle = async (page) => {
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  // Sections that reveal on scroll only render once seen: walk down the page,
  // then back to the top before the shot.
  await page.evaluate(async () => {
    const step = Math.max(400, window.innerHeight * 0.8);
    for (let y = 0; y < document.documentElement.scrollHeight && y < 12_000; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(900);
};

const taken = [];
for (const state of STATES) {
  if (state === 'long') await retitle(LONG_TITLE);
  const active = state === 'empty' ? empty.id : project.id;
  for (const size of SIZES) {
  // Signed-out pages have no project state of their own, so the sweep takes them once.
  for (const signedIn of state && state !== 'dense' ? [true] : [false, true]) {
    const ctx = await browser.newContext({ ...size, colorScheme: 'dark', reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message.split('\n')[0]));
    if (signedIn) {
      await page.goto(`${BASE}/auth`);
      await page.fill('input[name="email"]', EMAIL);
      await page.fill('input[name="password"]', PASSWORD);
      await page.locator('button[type="submit"]').click();
      await page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30_000 });
      await page.evaluate((id) => localStorage.setItem('mc_active_project', id), active);
    }
    for (const [slug0, path0] of signedIn ? routes.in : routes.out) {
      const path = path0.replaceAll(project.id, active);
      const slug = signedIn || slug0 === 'auth' ? slug0 : `public-${slug0}`;
      if (ONLY.length && !ONLY.includes(slug)) continue;
      try {
        errors.length = 0;
        await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
        await settle(page);
        await shot(page, state ? `${slug}--${state}` : slug, size.name);
        if (SWEEP) appendFileSync(`${OUT}/report.jsonl`, `${JSON.stringify({ slug, state, size: size.name, ...await page.evaluate(measure), errors: [...errors] })}\n`);
        taken.push({ slug, path, size: size.name, landed: new URL(page.url()).pathname });
        console.log(`${size.name.padEnd(7)} ${state ? `${state.padEnd(6)}` : ''}${slug}`);
      } catch (e) {
        console.warn(`${size.name.padEnd(7)} ${slug} FAILED: ${e.message.split('\n')[0]}`);
      }
    }
    await ctx.close();
  }
}
  if (state === 'long') await retitle(project.title);
}
await browser.close();

await db.end();

// ── Index ───────────────────────────────────────────────────────────────────
if (!SWEEP && !ONLY.length) {
  const slugs = [...new Set(taken.map((t) => t.slug))];
  const md = ['# Screens (generated)', '',
    `> Taken by \`npm run bible:shots\` on the demo world (project "${project.title}"), dark theme, ${new Date().toISOString().slice(0, 10)}. Desktop 1440 wide, phone 390; long pages are cut at ${MAX_HEIGHT.desktop}/${MAX_HEIGHT.phone}px. What each screen is for is in the chapters.`, '',
    '| Screen | Path | Desktop | Phone |', '|---|---|---|---|'];
  for (const slug of slugs) {
    const t = taken.find((x) => x.slug === slug);
    const redirected = t.landed !== t.path.split('?')[0] ? ` → \`${t.landed}\`` : '';
    const img = (s) => taken.some((x) => x.slug === slug && x.size === s) ? `<img src="${slug}--${s}.webp" width="${s === 'phone' ? 120 : 320}">` : '—';
    md.push(`| **${slug}** | \`${t.path.replace(/[0-9a-f-]{36}|[0-9a-f]{32}/g, '…')}\`${redirected} | ${img('desktop')} | ${img('phone')} |`);
  }
  writeFileSync(`${OUT}/README.md`, md.join('\n') + '\n');
  console.log(`${OUT}: ${taken.length} images, ${slugs.length} screens`);
}
