#!/usr/bin/env node
// Tool-switch timing on the phone (opt-in measurement; not part of CI).
//
//   (local stack up, app built and running: `npx next start -p 3000`, env as in the run-misfits-cavern skill)
//   node scripts/tool-switch-timing.mjs [--runs 7] [--cpu 4] [--width 393] [--json]
//
// Seeds a QA user and a project on the local stack, signs in through /auth, opens Studio › Production at 393 px with the
// CPU throttled (CDP Emulation.setCPUThrottlingRate), then clicks each tool's tab in the rail, one after another, `runs` rounds.
// A switch is timed from the click to the moment the page has been quiet for 150 ms (no DOM mutation, no long task)
// after the tab reads aria-selected. It also sums main-thread blocking (long tasks) per switch. Reports p50 / p95 per tool.
import { chromium } from 'playwright';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const RUNS = Number(arg('--runs', 7));
const CPU = Number(arg('--cpu', 4));
const WIDTH = Number(arg('--width', 393));
const BASE = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000';
const TOOLS = (arg('--tools', 'Breakdown,Readiness,Continuity,Shot list,Schedule,Day out of days,Locations,Location scouts,Permits,Cast,Crew,Rehearsals,Props,Costumes,Makeup / hair,Extras,Gear')).split(',');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !service) { console.error('Export the local stack env first (API_URL, SERVICE_ROLE_KEY).'); process.exit(1); }

const admin = createClient(url, service, { auth: { persistSession: false } });
const tag = Math.random().toString(36).slice(2, 7);
const user = { email: `qa.timing.${tag}@journey.test`, password: randomUUID(), username: `qatiming${tag}` };
const made = await admin.auth.admin.createUser({ email: user.email, password: user.password, email_confirm: true, user_metadata: { username: user.username } });
if (made.error) throw made.error;
const uid = made.data.user.id;
const proj = await admin.from('projects').insert({ title: `Timing ${tag}`, creator_id: uid, status: 'pre-production' }).select('id').single();
if (proj.error) throw proj.error;
const pid = proj.data.id;

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
const rows = new Map(); const skipped = new Set();
const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
try {
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/auth`);
  await page.fill('input[name="email"]', user.email);
  await page.fill('input[name="password"]', user.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30000 });
  await page.goto(`${BASE}/studio?project=${pid}&tab=production&view=schedule`);
  await page.getByRole('tab', { name: 'Schedule', exact: true }).first().waitFor({ timeout: 45000 });
  await page.evaluate(() => {
    window.__lt = 0; window.__last = performance.now();
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lt += Math.max(0, e.duration - 50); window.__last = performance.now(); } }).observe({ type: 'longtask', buffered: false });
    new MutationObserver(() => { window.__last = performance.now(); }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  if (process.argv.includes('--list')) { console.log(await page.getByRole('tab').allInnerTexts()); process.exit(0); }
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  for (let round = 0; round <= RUNS; round++) { // round 0 is a warm-up and is dropped
    for (const name of TOOLS) {
      const tab = page.getByRole('tab', { name, exact: true }).first();
      if (!(await tab.count())) { skipped.add(name); continue; }
      await page.waitForTimeout(400);
      await page.evaluate(() => { window.__lt = 0; });
      const t0 = await page.evaluate(() => performance.now());
      await tab.click();
      await page.waitForFunction((n) => [...document.querySelectorAll('[role=tab]')].some((t) => t.textContent?.trim().startsWith(n) && t.getAttribute('aria-selected') === 'true'), name, { timeout: 20000 });
      const res = await page.evaluate(async (start) => {
        const until = performance.now();
        await new Promise((r) => { const tick = () => (performance.now() - window.__last > 150 ? r() : setTimeout(tick, 25)); tick(); });
        return { ms: window.__last - start, block: window.__lt, selectedAt: until - start };
      }, t0);
      if (round === 0) continue;
      const r = rows.get(name) ?? { ms: [], block: [] };
      r.ms.push(Math.max(0, res.ms)); r.block.push(res.block); rows.set(name, r);
    }
  }
} finally {
  await browser.close();
  await admin.from('projects').delete().eq('id', pid);
  await admin.auth.admin.deleteUser(uid);
}
const out = [...rows].map(([tool, r]) => ({ tool, n: r.ms.length, p50: Math.round(pct(r.ms, 50)), p95: Math.round(pct(r.ms, 95)), min: Math.round(Math.min(...r.ms)), max: Math.round(Math.max(...r.ms)), blockP50: Math.round(pct(r.block, 50)) }));
if (process.argv.includes('--json')) console.log(JSON.stringify({ width: WIDTH, cpu: CPU, runs: RUNS, out, skipped: [...skipped] }, null, 1));
else {
  console.log(`tool switch to settled, ${WIDTH}px, ${CPU}x CPU, ${RUNS} runs each (ms)`);
  console.log('tool'.padEnd(12) + 'p50'.padStart(7) + 'p95'.padStart(7) + 'min'.padStart(7) + 'max'.padStart(7) + 'block p50'.padStart(11));
  for (const o of out) console.log(o.tool.padEnd(12) + String(o.p50).padStart(7) + String(o.p95).padStart(7) + String(o.min).padStart(7) + String(o.max).padStart(7) + String(o.blockP50).padStart(11));
  if (skipped.size) console.log(`not found in the rail: ${[...skipped].join(', ')}`);
}
