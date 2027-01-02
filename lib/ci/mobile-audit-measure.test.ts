// Proof that the phone audit still catches the faults it is for: the measure runs in a real Chromium against small pages with a known fault.
// Skipped where no Chromium is available (set MC_LOCAL_CHROMIUM, or have Playwright's own installed).
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { measure } from '../../scripts/mobile-audit-measure.mjs';

const path = process.env.MC_LOCAL_CHROMIUM || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
let browser: Browser | null = null;
beforeAll(async () => { try { browser = await chromium.launch(path ? { executablePath: path, args: ['--no-sandbox'] } : {}); } catch { browser = null; } });
afterAll(async () => { await browser?.close(); });

async function run(html: string) {
  const page = await browser!.newPage({ viewport: { width: 360, height: 740 } });
  await page.setContent(`<!doctype html><body style="margin:0">${html}</body>`);
  const r = await page.evaluate(measure);
  await page.close();
  return r as { counts: { controlOverlap: number; hiddenUnderBar: number } };
}
const btn = (style: string, label: string) => `<button style="position:absolute;${style}">${label}</button>`;

describe('the phone audit measure', () => {
  it('stays quiet on a clean page', async (ctx) => {
    if (!browser) return ctx.skip();
    const r = await run(btn('left:10px;top:10px;width:120px;height:48px', 'A') + btn('left:150px;top:10px;width:120px;height:48px', 'B'));
    expect(r.counts.controlOverlap).toBe(0);
    expect(r.counts.hiddenUnderBar).toBe(0);
  });
  it('flags one button over another', async (ctx) => {
    if (!browser) return ctx.skip();
    const r = await run(btn('left:10px;top:10px;width:120px;height:48px', 'A') + btn('left:60px;top:30px;width:120px;height:48px', 'B'));
    expect(r.counts.controlOverlap).toBe(1);
  });
  it('lets a card action sit inside its card link, as designed', async (ctx) => {
    if (!browser) return ctx.skip();
    const r = await run('<a href="#" style="position:absolute;left:10px;top:10px;width:300px;height:80px;display:block">Card</a>' + btn('left:250px;top:20px;width:48px;height:48px', 'X'));
    expect(r.counts.controlOverlap).toBe(0);
  });
  it('flags a control a sticky bar covers at rest', async (ctx) => {
    if (!browser) return ctx.skip();
    const r = await run('<div style="position:sticky;top:0;z-index:10;height:56px;background:#222">bar</div>' + btn('left:10px;top:20px;width:120px;height:48px', 'Hidden') + '<div style="height:2000px"></div>');
    expect(r.counts.hiddenUnderBar).toBe(1);
  });
  it('flags a control a fixed bar covers', async (ctx) => {
    if (!browser) return ctx.skip();
    const r = await run('<div style="position:fixed;left:0;right:0;bottom:0;z-index:10;height:56px;background:#222">bar</div>' + btn('left:10px;top:680px;width:120px;height:48px', 'Hidden'));
    expect(r.counts.hiddenUnderBar).toBe(1);
  });
});
