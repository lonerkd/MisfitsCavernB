import { describe, expect, it } from 'vitest';
import { makeCave } from '@/lib/cavern/cave';
import { WARM } from '@/lib/cavern/palette';
import { newRunner, NO_INPUT, stepRunner } from '@/lib/cavern/runner';
import { makeSpores } from '@/lib/cavern/spores';
import { drawScene, poseOf, RUNNER_AT } from './cavernScene';

// A canvas that records what it was asked to do, so the drawing can be checked without a browser.
function fakeCtx() {
  const calls: string[] = [];
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => gradient : (...a: unknown[]) => { calls.push(k + (typeof a[0] === 'number' && Number.isNaN(a[0]) ? ':NaN' : '')); }),
    set: (t, k: string, v) => { t[k] = v; return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

const cave = makeCave(9);
const scene = (r = newRunner(cave)) => ({ cave, far: makeCave(1), mid: makeCave(2), runner: r, t: 1.5, energy: 1, tint: WARM, spores: makeSpores(30, cave, r.x, 3, 1) });

describe('drawing the cavern', () => {
  it('draws the walls, the light, the specks and the runner, with no NaN anywhere', () => {
    const { ctx, calls } = fakeCtx();
    drawScene(ctx, 1280, 720, scene());
    expect(calls.filter((c) => c === 'fill').length).toBeGreaterThan(8);
    expect(calls.filter((c) => c === 'stroke').length).toBeGreaterThan(5);
    expect(calls.some((c) => c.endsWith(':NaN'))).toBe(false);
  });

  it('cuts the headings in view into the rock, and none that are far off', () => {
    const texts: string[] = [];
    const { ctx } = fakeCtx();
    ctx.fillText = (t: string) => { texts.push(t); };
    drawScene(ctx, 1280, 720, { ...scene(), carvings: [{ x: 0.2, text: 'Int. cave - night' }, { x: 40, text: 'Ext. far - day' }] });
    expect(new Set(texts)).toEqual(new Set(['INT. CAVE - NIGHT']));
  });

  it('draws a firefly for each character in view, and holds it still when asked', () => {
    const arcs = (extra: Partial<Parameters<typeof drawScene>[3]>) => {
      const seen: string[] = [];
      const { ctx } = fakeCtx();
      ctx.arc = (x: number, y: number) => { seen.push(`${x.toFixed(2)},${y.toFixed(2)}`); };
      drawScene(ctx, 1280, 720, { ...scene(), spores: [], ...extra });
      return seen;
    };
    const fireflies = [{ x: 0.4, at: 0.3, seed: 12, name: 'MARA' }, { x: 40, at: 0.3, seed: 13, name: 'FAR' }];
    const bare = arcs({}).length;
    expect(arcs({ fireflies }).length - bare).toBe(3);
    expect(arcs({ fireflies, still: true, t: 1 })).toEqual(arcs({ fireflies, still: true, t: 1 }));
    expect(arcs({ fireflies, t: 1 })).not.toEqual(arcs({ fireflies, t: 2 }));
    // the firefly's own arcs: what is drawn with it and not without it
    const own = (t: number) => { const without = arcs({ t }); return arcs({ fireflies, still: true, t }).filter((p) => !without.includes(p)); };
    expect(own(1)).toHaveLength(3);
    expect(own(9)).toEqual(own(1));
  });

  it('gives the canvas only colours it can parse (a var() throws in a browser and stops the frame)', () => {
    const stops: string[] = [];
    const { ctx } = fakeCtx();
    const gradient = { addColorStop: (_: number, c: string) => { stops.push(c); } };
    ctx.createLinearGradient = ctx.createRadialGradient = () => gradient as unknown as CanvasGradient;
    drawScene(ctx, 1280, 720, scene());
    expect(stops.length).toBeGreaterThan(20);
    expect(stops.filter((c) => c.includes('var('))).toEqual([]);
  });

  it('keeps drawing through a whole run, leaping, crouching and paused music', () => {
    const { ctx } = fakeCtx();
    let r = newRunner(cave);
    for (let i = 0; i < 600; i++) {
      r = stepRunner(r, 1 / 60, i % 200 < 20 ? { ...NO_INPUT, up: true } : NO_INPUT, cave, i < 500);
      drawScene(ctx, 800, 450, { ...scene(r), energy: i < 500 ? 1 : 0.15 });
    }
    expect(r.x).toBeGreaterThan(5);
  });

  it('draws with the music: loud, a bass hit and a beat, with no NaN', () => {
    const { ctx, calls } = fakeCtx();
    for (const [level, bass, pulse] of [[0, 0, 0], [0.6, 0.8, 1], [1, 1, 1], [0.2, 0.1, 0.3]]) drawScene(ctx, 900, 500, { ...scene(), level, bass, pulse });
    expect(calls.some((c) => c.endsWith(':NaN'))).toBe(false);
    expect(calls.filter((c) => c === 'fill').length).toBeGreaterThan(30);
  });

  it('hangs stalactites and raises stalagmites at places the song seed picks: the same song, the same formations, another song, others', () => {
    const shape = (seed: number) => { const { ctx, calls } = fakeCtx(); drawScene(ctx, 1280, 720, { ...scene(), seed }); return calls.filter((c) => c === 'quadraticCurveTo').length; };
    expect(shape(7)).toBeGreaterThan(10);                 // there are formations at all
    expect(shape(7)).toBe(shape(7));                      // the same seed draws the same
    const counts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(shape));
    expect(counts.size).toBeGreaterThan(1);               // another song does not draw the very same
  });

  it('draws the traveller as one filled silhouette that the lantern lights, with no outline-only limbs left', () => {
    const { ctx, calls } = fakeCtx();
    drawScene(ctx, 1280, 720, { ...scene(), seed: 3 });
    expect(calls.some((c) => c === 'clip')).toBe(true);   // the lantern's light is clipped to the figure's shape
    expect(calls.some((c) => c.endsWith(':NaN'))).toBe(false);
  });

  it('puts the runner left of centre on the ground, with the lantern ahead of it and above the feet', () => {
    const r = newRunner(cave);
    const p = poseOf(r, 1000, 600, 0);
    expect(p.feet[0]).toBeCloseTo(1000 * RUNNER_AT);
    expect(p.feet[1]).toBeCloseTo(r.y * 600);
    expect(p.lantern[0]).toBeGreaterThan(p.hip[0]);
    expect(p.lantern[1]).toBeLessThan(p.hip[1]);
    expect(p.head[1]).toBeLessThan(p.hip[1]);
  });

  it('keeps every joint on screen and finite through the run cycle, in the air and crouched', () => {
    for (const patch of [{}, { grounded: false, vy: -1 }, { crouch: 1 }]) {
      for (let k = 0; k < 40; k++) {
        const r = { ...newRunner(cave), ...patch, phase: k * 0.4 };
        const p = poseOf(r, 1000, 600, k * 0.1);
        for (const pt of [p.hip, p.neck, p.head, p.kneeA, p.footA, p.kneeB, p.footB, p.hand, p.lantern]) {
          expect(Number.isFinite(pt[0]) && Number.isFinite(pt[1])).toBe(true);
          expect(pt[1]).toBeLessThanOrEqual(p.feet[1] + p.unit * 0.1); // nothing sinks through the ground
        }
      }
    }
  });

  it('draws a death — the figure mid-fall and its breath of spores — with no NaN anywhere', () => {
    const { ctx, calls } = fakeCtx();
    const dead = { ...newRunner(cave), death: { cause: 'teeth' as const, t: 0.3 }, grounded: false, vy: 1 };
    const burst = [
      { x: dead.x, y: dead.y - 0.07, age: 0.2, size: 2 },
      { x: dead.x + 0.1, y: dead.y - 0.02, age: 0.7, size: 1 },
    ];
    drawScene(ctx, 1280, 720, { ...scene(dead), burst });
    expect(calls.some((c) => c.endsWith(':NaN'))).toBe(false);
    expect(calls.filter((c) => c === 'fill').length).toBeGreaterThan(8);
  });

  it('crumples a dying figure: every joint stays finite, and the head sinks as the death plays out', () => {
    for (const t of [0, 0.3, 0.9]) {
      const p = poseOf({ ...newRunner(cave), death: { cause: 'head' as const, t } }, 1000, 600, 0);
      for (const pt of [p.hip, p.neck, p.head, p.kneeA, p.footA, p.kneeB, p.footB, p.hand, p.lantern]) {
        expect(Number.isFinite(pt[0]) && Number.isFinite(pt[1])).toBe(true);
      }
    }
    const standing = poseOf(newRunner(cave), 1000, 600, 0);
    const crumpled = poseOf({ ...newRunner(cave), death: { cause: 'head' as const, t: 0.9 } }, 1000, 600, 0);
    expect(crumpled.head[1]).toBeGreaterThan(standing.head[1]);
  });
});
