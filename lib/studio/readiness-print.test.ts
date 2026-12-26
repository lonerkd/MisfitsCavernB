import { describe, it, expect } from 'vitest';
import { readinessDoc } from './readiness-print';
import { printHtml } from '@/lib/print/kit';
import type { ReadinessDay, SceneReadiness } from './readiness';

const scene = (sceneId: string, state: SceneReadiness['state'], todo: string[] = []): SceneReadiness => ({
  sceneId, state, done: 0, total: 0, blocker: null,
  checks: todo.map((detail) => ({ id: 'cast' as const, label: 'Cast', state: 'todo' as const, detail })),
});
const sceneOf = (id: string) => ({ number: id.toUpperCase(), heading: `INT. ${id.toUpperCase()} - DAY` });

describe('the printed readiness board', () => {
  it('lists each scene with its state and what is still missing, and counts what is ready', () => {
    const days: ReadinessDay[] = [
      { day: 1, date: '2026-03-02', ready: 1, blocked: 1, scenes: [scene('a', 'ready'), scene('b', 'blocked', ['Cast MAYA, DEV'])] },
      { day: 0, date: null, ready: 0, blocked: 0, scenes: [scene('c', 'shot')] },
    ];
    const html = printHtml(readinessDoc({ project: 'The Pier', generated: 'd', days, sceneOf }));
    for (const s of ['Cast MAYA, DEV', 'Blocked', 'INT. B - DAY', 'Not scheduled', '<dt>Ready to shoot</dt><dd>1 of 2</dd>', '<dt>Shot or wrapped</dt><dd>1</dd>']) expect(html).toContain(s);
  });
  it('leaves out an optional check from what is missing, and says so when there are no scenes', () => {
    const optional: SceneReadiness = { ...scene('a', 'ready'), checks: [{ id: 'refs', label: 'References', state: 'todo', detail: 'No references', optional: true }] };
    const html = printHtml(readinessDoc({ project: 'P', generated: 'd', days: [{ day: 1, date: null, ready: 1, blocked: 0, scenes: [optional] }], sceneOf }));
    expect(html).not.toContain('No references');
    expect(printHtml(readinessDoc({ project: 'P', generated: 'd', days: [], sceneOf }))).toContain('No scenes yet.');
  });
});
