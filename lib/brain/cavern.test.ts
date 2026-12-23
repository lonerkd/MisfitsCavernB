import { describe, it, expect } from 'vitest';
import type { ReadinessScene } from '../studio/readiness';
import { cavernRooms, domainsRead } from './cavern';
import { projectNeeds, type ProjectNeed, type ProjectNeedsInput } from './needs';

const need = (patch: Partial<ProjectNeed> & { id: string; domain: ProjectNeed['domain'] }): ProjectNeed => ({
  label: 'Cast', detail: 'Something is missing', capability: null, unblocks: 0, count: 1,
  place: { kind: 'studio', tab: 'production', view: 'cast' },
  ...patch,
});

const input = (patch: Partial<ProjectNeedsInput> = {}): ProjectNeedsInput => ({
  cast: new Set(),
  elementsByScene: new Map(),
  shotsByScene: new Map(),
  refsByScene: new Map(),
  dateOfDay: new Map(),
  ...patch,
});

describe('domainsRead — which rooms a read reached', () => {
  it('scenes are always read; the rest only when their data was assembled', () => {
    expect(Array.from(domainsRead(input()))).toEqual(['scenes']);
  });

  it('each assembled domain joins the read', () => {
    const read = domainsRead(input({
      candidates: [],
      paperwork: { docs: [], locations: [], castings: [], crew: [] },
      budget: { lines: [], spend: [], hours: [], approved: true },
      brief: { questions: [], answers: {}, format: null },
    }));
    expect(read.has('casting')).toBe(true);
    expect(read.has('paperwork')).toBe(true);
    expect(read.has('budget')).toBe(true);
    expect(read.has('brief')).toBe(true);
    expect(read.has('guide')).toBe(false);
  });

  it('a null guide is not a read guide', () => {
    expect(domainsRead(input({ guide: null })).has('guide')).toBe(false);
    expect(domainsRead(input({ guide: undefined })).has('guide')).toBe(false);
  });
});

describe('cavernRooms — the project drawn as rooms', () => {
  it('walks the rooms in the cavern order', () => {
    const rooms = cavernRooms([], new Set(['scenes']));
    expect(rooms.map((r) => r.domain)).toEqual(['scenes', 'casting', 'paperwork', 'budget', 'brief', 'guide', 'staffing']);
  });

  it('a read room with no needs is flowing (lit)', () => {
    const rooms = cavernRooms([], new Set(['scenes', 'budget']));
    expect(rooms.find((r) => r.domain === 'budget')).toMatchObject({ state: 'flowing', top: null, needs: [] });
  });

  it('a room the read never reached is unlit, never flowing', () => {
    const rooms = cavernRooms([], new Set(['scenes']));
    for (const domain of ['casting', 'paperwork', 'budget', 'brief', 'guide', 'staffing'] as const) {
      expect(rooms.find((r) => r.domain === domain)?.state).toBe('unlit');
    }
  });

  it('a room with needs is blocked, its needs ranked, its top the most unblocking', () => {
    const leaf = need({ id: 'budget:unestimated', domain: 'budget', unblocks: 0, detail: '2 lines with no amount' });
    const gate = need({ id: 'budget:timesheets', domain: 'budget', unblocks: 0, detail: '3h waiting' });
    const rooms = cavernRooms([leaf, gate], new Set(['scenes', 'budget']));
    const budget = rooms.find((r) => r.domain === 'budget');
    expect(budget?.state).toBe('blocked');
    expect(budget?.needs).toHaveLength(2);
    expect(budget?.top).toBe(budget?.needs[0]);
  });

  it('ranking inside a room follows unblock value, not arrival order', () => {
    const small = need({ id: 'scenes:shots', domain: 'scenes', unblocks: 1 });
    const big = need({ id: 'scenes:cast', domain: 'scenes', unblocks: 4 });
    const rooms = cavernRooms([small, big], new Set(['scenes']));
    const scenes = rooms.find((r) => r.domain === 'scenes');
    expect(scenes?.top?.id).toBe('scenes:cast');
    expect(scenes?.needs.map((n) => n.id)).toEqual(['scenes:cast', 'scenes:shots']);
  });

  it('a need marks its room even when the read set forgot the domain', () => {
    const rooms = cavernRooms([need({ id: 'paperwork:signing', domain: 'paperwork' })], new Set(['scenes']));
    expect(rooms.find((r) => r.domain === 'paperwork')?.state).toBe('blocked');
  });

  it('an all-clear full read lights every room', () => {
    const all = new Set(['scenes', 'casting', 'paperwork', 'budget', 'brief', 'guide', 'staffing'] as const);
    const rooms = cavernRooms([], all);
    expect(rooms.every((r) => r.state === 'flowing')).toBe(true);
  });
});

describe('the cavern over a real read', () => {
  const scene = (id: string): ReadinessScene => ({ id, status: 'planned', shoot_day: 1 });

  it('uncast scenes mark the Scenes room; unloaded domains stay dark', () => {
    const assembled = input({
      castOf: () => ['MAYA'],
      elementsByScene: new Map([['a', [{ name: 'Lantern', status: 'ready' as const }]]]),
      shotsByScene: new Map([['a', 2]]),
      dateOfDay: new Map([[1, '2026-10-03']]),
    });
    const r = projectNeeds([scene('a')], assembled);
    const rooms = cavernRooms(r.needs, domainsRead(assembled));
    expect(rooms.find((x) => x.domain === 'scenes')).toMatchObject({ state: 'blocked' });
    expect(rooms.find((x) => x.domain === 'scenes')?.top?.id).toBe('scenes:cast');
    expect(rooms.find((x) => x.domain === 'casting')?.state).toBe('unlit');
    expect(rooms.find((x) => x.domain === 'budget')?.state).toBe('unlit');
  });
});
