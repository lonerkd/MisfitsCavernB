'use client';

import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import { useBreakdown } from '@/lib/breakdown';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';
import { sceneLabel } from '@/lib/studio/scene-label';

// The breakdown's categories each department reads (owner, 2026-12-05: each department shows its own). 'makeup' is the key the
// breakdown seeds for "Hair & makeup"; 'hair-makeup' is what a custom category of that name would get.
export const DEPARTMENT_CATEGORIES = {
  props: ['props', 'set-dressing', 'vehicles'],
  costume: ['wardrobe'],
  makeup: ['makeup', 'hair-makeup'],
} as const;

/** A department's breakdown elements, by scene in shooting order, each ticked when ready. Read-only: status lives in the Breakdown. */
export function useDepartmentElements(keys: readonly string[]) {
  const { project, scenes } = useStudio();
  const bd = useBreakdown(project.id);
  return useMemo(() => {
    const wanted = new Set(keys);
    const catById = new Map(bd.categories.rows.map((c) => [c.id, c]));
    const elements = bd.elements.rows.filter((e) => wanted.has(catById.get(e.category_id)?.key ?? ''));
    const byScene = new Map<string, typeof elements>();
    for (const el of elements) {
      for (const t of bd.tags.rows) {
        if (t.element_id !== el.id) continue;
        const list = byScene.get(t.scene_id) ?? [];
        if (!list.includes(el)) list.push(el);
        byScene.set(t.scene_id, list);
      }
    }
    const sorted = [...scenes.rows].sort((a, b) => (a.shoot_day ?? 999) - (b.shoot_day ?? 999) || a.scene_number - b.scene_number);
    return {
      loading: bd.status === 'loading',
      elements,
      ready: elements.filter((e) => e.status === 'ready').length,
      scenes: sorted.filter((sc) => (byScene.get(sc.id)?.length ?? 0) > 0).map((sc) => ({ scene: sc, elements: byScene.get(sc.id)! })),
      categoryLabel: (id: string) => catById.get(id)?.label ?? null,
    };
  }, [keys, bd.categories.rows, bd.elements.rows, bd.tags.rows, bd.status, scenes.rows]);
}

export function BreakdownByScene({ dept, showCategory = false }: { dept: ReturnType<typeof useDepartmentElements>; showCategory?: boolean }) {
  return (
    <>
      {dept.scenes.map(({ scene: sc, elements }) => (
        <section key={sc.id} className={s.panel} style={{ padding: 12 }}>
          <div className={s.row} style={{ gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: 'var(--display)', fontSize: '1.05rem' }}>Sc {sceneLabel(sc)}</span>
            <span className={s.hint}>{sc.heading ?? sc.title}</span>
            {sc.shoot_day && <span className={s.hint} style={{ marginLeft: 'auto' }}>Day {sc.shoot_day}</span>}
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {elements.map((el) => {
              const isReady = el.status === 'ready';
              const label = showCategory ? dept.categoryLabel(el.category_id) : null;
              return (
                <li key={el.id} className={s.row} style={{ gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ width: 18, height: 18, borderRadius: 4, border: '1px solid var(--border)', display: 'grid', placeItems: 'center', background: isReady ? 'var(--ok)' : undefined, flexShrink: 0 }} aria-label={isReady ? 'Ready' : 'Not ready'} role="img">
                    {isReady && <Check size={12} />}
                  </span>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13, textDecoration: isReady ? 'line-through' : undefined, opacity: isReady ? 0.6 : 1 }}>{el.name}</span>
                  {label && <span className={s.hint} style={{ fontSize: 11 }}>{label}</span>}
                  {el.notes && <span className={s.hint} style={{ fontSize: 11 }}>{el.notes}</span>}
                  {el.assigned_to && <span className={s.hint} style={{ fontSize: 11 }}>→ {el.assigned_to}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

/** The department's breakdown items above its own records (Costumes, Makeup): a heading, the scenes, or a line saying where they come from. */
export function FromTheBreakdown({ keys, what }: { keys: readonly string[]; what: string }) {
  const dept = useDepartmentElements(keys);
  if (dept.loading) return <p className={s.hint}>Loading the breakdown…</p>;
  return (
    <section aria-label={`${what} from the breakdown`} className={s.stack} style={{ gap: 8 }}>
      <div className={s.row} style={{ gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 13 }}>From the breakdown</strong>
        <span className={s.hint} style={{ fontSize: 12 }}>
          {dept.elements.length ? `${dept.ready} of ${dept.elements.length} ready · status is set in Production › Breakdown` : `No ${what.toLowerCase()} tagged in the breakdown yet.`}
        </span>
      </div>
      <BreakdownByScene dept={dept} />
    </section>
  );
}
