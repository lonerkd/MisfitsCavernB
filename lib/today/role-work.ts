// Under each role card on Today: the person's own scenes and what they owe on that project (build pack slice 18).
// Pure: the loader reads only rows that already name the person (castings, assigned elements and tasks, post items,
// records naming them, unacknowledged plan changes, unconfirmed call sheets), all through RLS.
import { dueLabel } from './core';

export interface SceneRow { id: string; project_id: string; scene_number: number | null; heading: string | null }
export interface SceneSource { scene_id: string; why: string } // "as SAM", "your element", "named in a record"
export interface DaySlot { scene_id: string; day_number: number; date: string }
export interface OwedTask { id: string; title: string; due_date: string | null }
export interface OwedElement { id: string; name: string; status: string }
export interface OwedPost { id: string; label: string }
export interface PlanChange { id: string; title: string; scene_ids: string[] }

export interface RoleWorkInput {
  project_id: string;
  scenes: readonly SceneRow[];
  sources: readonly SceneSource[];
  days: readonly DaySlot[];
  tasks: readonly OwedTask[];
  elements: readonly OwedElement[];
  post: readonly OwedPost[];
  changes: readonly PlanChange[];
  acked: ReadonlySet<string>;
  unconfirmedSheets: number;
}

export interface RoleWork {
  scenes: { id: string; label: string; why: string; when: string | null }[];
  moreScenes: number;
  owe: { kind: 'task' | 'element' | 'post' | 'change'; id: string; label: string; due: string | null; overdue: boolean }[];
  moreOwe: number;
  sheetsToConfirm: number;
}

const CAP = 5;
const OPEN_ELEMENT = new Set(['needed', 'sourcing']);

export function roleWork(input: RoleWorkInput, today: string): RoleWork {
  const byId = new Map(input.scenes.filter((s) => s.project_id === input.project_id).map((s) => [s.id, s]));
  const why = new Map<string, string>();
  for (const s of input.sources) if (byId.has(s.scene_id) && !why.has(s.scene_id)) why.set(s.scene_id, s.why);
  const next = new Map<string, DaySlot>();
  for (const d of input.days) {
    if (d.date < today) continue;
    const had = next.get(d.scene_id);
    if (!had || d.date < had.date) next.set(d.scene_id, d);
  }
  const mine = [...why.keys()].map((id) => byId.get(id)!).sort((a, b) => {
    const da = next.get(a.id)?.date ?? '9999-12-31';
    const db = next.get(b.id)?.date ?? '9999-12-31';
    return da.localeCompare(db) || (a.scene_number ?? 1e9) - (b.scene_number ?? 1e9);
  });
  const scenes = mine.map((s) => {
    const d = next.get(s.id);
    return {
      id: s.id,
      label: `Sc ${s.scene_number ?? '?'} · ${s.heading?.trim() || 'No heading'}`,
      why: why.get(s.id)!,
      when: d ? `Day ${d.day_number}, ${d.date}` : null,
    };
  });

  const mineSet = new Set(why.keys());
  const owe: RoleWork['owe'] = [
    ...input.tasks.map((t) => {
      const due = dueLabel(t.due_date, today);
      return { kind: 'task' as const, id: t.id, label: t.title, due, overdue: !!due && due.startsWith('Overdue') };
    }),
    ...input.elements.filter((e) => OPEN_ELEMENT.has(e.status)).map((e) => ({ kind: 'element' as const, id: e.id, label: e.name, due: null, overdue: false })),
    ...input.post.map((p) => ({ kind: 'post' as const, id: p.id, label: p.label, due: null, overdue: false })),
    ...input.changes
      .filter((c) => !input.acked.has(c.id) && c.scene_ids.some((id) => mineSet.has(id)))
      .map((c) => ({ kind: 'change' as const, id: c.id, label: c.title, due: null, overdue: false })),
  ].sort((a, b) => Number(b.overdue) - Number(a.overdue));

  return {
    scenes: scenes.slice(0, CAP),
    moreScenes: Math.max(0, scenes.length - CAP),
    owe: owe.slice(0, CAP),
    moreOwe: Math.max(0, owe.length - CAP),
    sheetsToConfirm: input.unconfirmedSheets,
  };
}
