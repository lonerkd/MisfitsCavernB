'use client';

import React, { useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { breakdown, useBreakdownMemory, type BreakdownState } from '@/lib/breakdown';
import type { ProjectSuggestion } from '@/lib/breakdown/disperse';
import s from '../studio.module.css';
import v from './breakdownView.module.css';
import { Button } from '@/components/ui/Button';

/**
 * From your script (D-1): the elements the script's action names, computed
 * over the whole project by lib/breakdown/disperse and offered here, ranked
 * — certainty first, then coverage. Nothing is written until someone accepts:
 * accepting tags the element in every scene that named it, through the same
 * tag path a hand tag takes; dismissing files the name away for this project.
 */
export function ScriptSuggestions({ projectId, bd, scenes, sceneLines, castOf, doubtful }: {
  projectId: string;
  bd: BreakdownState;
  scenes: Array<{ id: string; ordinal: number | null }>;
  sceneLines: Map<string, Array<{ type: string; text: string }>>;
  castOf: (scene: { id: string }) => string[];
  doubtful: Set<number>;
}) {
  const { toast } = useToast();
  const memory = useBreakdownMemory(projectId);
  const [busy, setBusy] = useState<string | null>(null);
  // The dispersal engine loads on demand: the suggester's weight stays
  // out of the Studio page's first-load graph (the page sits at its
  // bundle cap), and the offers simply appear when the module lands.
  const [loaded, setLoaded] = useState<ProjectSuggestion[]>([]);
  const suggestions = bd.status === 'ready' ? loaded : [];
  useEffect(() => {
    if (bd.status !== 'ready') return;
    let alive = true;
    const dispersalScenes = scenes.map((row) => {
      const lines = sceneLines.get(row.id) ?? [];
      return {
        id: row.id,
        actionText: lines.filter((l) => l.type === 'action').map((l) => l.text).join('\n'),
        characters: castOf(row),
        confidence: row.ordinal != null && doubtful.has(row.ordinal) ? 40 : undefined,
      };
    });
    import('@/lib/breakdown/disperse')
      .then((m) => {
        if (!alive) return;
        setLoaded(m.suggestForProject({
          scenes: dispersalScenes,
          elements: bd.elements.rows,
          categories: bd.categories.rows,
          tags: bd.tags.rows,
          dismissed: bd.dismissed,
          memory,
        }));
      })
      .catch(() => { if (alive) setLoaded([]); });
    return () => { alive = false; };
  }, [bd.status, bd.elements.rows, bd.categories.rows, bd.tags.rows, bd.dismissed, scenes, sceneLines, castOf, doubtful, memory]);

  if (!suggestions.length) return null;
  const shown = suggestions.slice(0, 10);
  const sure = suggestions.filter((x) => x.reason !== 'detected' && x.reason !== 'noticed');
  const categoryLabel = (id: string) => bd.categoryById.get(id)?.label ?? '';

  const accept = async (one: ProjectSuggestion) => {
    setBusy(one.name);
    try {
      for (const sceneId of one.sceneIds) await breakdown.tag(sceneId, one.name, one.categoryId);
      toast(`${one.name} tagged in ${one.sceneIds.length} ${one.sceneIds.length === 1 ? 'scene' : 'scenes'}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not tag that', 'error');
    } finally { setBusy(null); }
  };
  const acceptSure = async () => {
    setBusy('*');
    try {
      for (const one of sure) {
        for (const sceneId of one.sceneIds) await breakdown.tag(sceneId, one.name, one.categoryId);
      }
      toast(`${sure.length} sure ones tagged from the script`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not tag those', 'error');
    } finally { setBusy(null); }
  };
  const dismiss = async (one: ProjectSuggestion) => {
    try { await breakdown.dismiss(projectId, one.name); } catch (e) { toast(e instanceof Error ? e.message : 'Could not dismiss that', 'error'); }
  };

  return (
    <section aria-label="From your script" style={{ marginBottom: 16, border: '1px solid rgba(var(--ink-rgb), 0.14)', borderRadius: 14, padding: '12px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <h3 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: 0 }}>From your script</h3>
        <span className={s.hint}>{suggestions.length} {suggestions.length === 1 ? 'element' : 'elements'} the script names, untagged</span>
        <span className={v.spacer} />
        {sure.length > 1 && (
          <Button type="button" variant="quiet" size="sm" disabled={busy != null} onClick={() => void acceptSure()}>
            {busy === '*' ? 'Tagging…' : `Accept the sure ones (${sure.length})`}
          </Button>
        )}
      </div>
      <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: 6 }}>
        {shown.map((one) => (
          <li key={one.name} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600 }}>{one.name}</span>
            <span className={s.hint}>{categoryLabel(one.categoryId)}</span>
            <span className={s.hint}>{one.sceneIds.length} {one.sceneIds.length === 1 ? 'scene' : 'scenes'}{one.reason === 'detected' || one.reason === 'noticed' ? ' · new in the script' : ''}</span>
            <span className={v.spacer} />
            <Button type="button" variant="quiet" size="sm" disabled={busy != null} onClick={() => void accept(one)}>
              {busy === one.name ? 'Tagging…' : 'Tag it'}
            </Button>
            <Button type="button" variant="quiet" size="sm" disabled={busy != null} onClick={() => void dismiss(one)}>Dismiss</Button>
          </li>
        ))}
      </ul>
      {suggestions.length > shown.length && <p className={s.hint} style={{ margin: '8px 0 0' }}>…and {suggestions.length - shown.length} more, as these are settled.</p>}
    </section>
  );
}
