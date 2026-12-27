// The printed readiness board: "can we shoot it?", every scene against what it needs, grouped by shoot day, with what is
// still missing in words. Built on the print kit. Pure: the board's own readiness (lib/studio/readiness.ts) decides the state.
import type { PrintDoc } from '@/lib/print/kit';
import type { ReadinessDay, SceneState } from './readiness';

export interface ReadinessPrintInput {
  project: string;
  accent?: string | null;
  logo?: string | null;
  days: ReadinessDay[];
  /** The scene's number and heading, from the script. */
  sceneOf: (sceneId: string) => { number: string; heading: string };
  generated: string;
}

const STATE: Record<SceneState, string> = { ready: 'Ready', blocked: 'Blocked', shot: 'Shot', wrapped: 'Wrapped' };

export function readinessDoc(i: ReadinessPrintInput): PrintDoc {
  const all = i.days.flatMap((d) => d.scenes);
  const count = (s: SceneState[]) => all.filter((x) => s.includes(x.state)).length;
  const ready = count(['ready']);
  const blocked = count(['blocked']);
  const toShoot = ready + blocked;
  const rows = i.days.flatMap((d) => d.scenes.map((sc) => {
    const info = i.sceneOf(sc.sceneId);
    const missing = sc.checks.filter((c) => c.state === 'todo' && !c.optional).map((c) => c.detail || c.label);
    return {
      day: d.day > 0 ? d.day : 'Not scheduled', date: d.date ?? '', scene: info.number, heading: info.heading,
      state: STATE[sc.state], missing: missing.join('; '),
    };
  }));
  return {
    title: 'Readiness',
    kind: i.project,
    accent: i.accent, logo: i.logo,
    meta: [['Ready to shoot', toShoot ? `${ready} of ${toShoot}` : null], ['Blocked', blocked || null], ['Shot or wrapped', count(['shot', 'wrapped']) || null]],
    blocks: [{
      type: 'table',
      columns: [
        { key: 'day', label: 'Day', width: '10%' }, { key: 'date', label: 'Date', width: '13%' }, { key: 'scene', label: 'Sc', width: '6%' },
        { key: 'heading', label: 'Heading' }, { key: 'state', label: 'State', width: '11%' }, { key: 'missing', label: 'Still missing' },
      ],
      rows,
      empty: 'No scenes yet.',
    }],
    footer: i.project,
    generated: i.generated,
  };
}
