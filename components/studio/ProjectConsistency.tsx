'use client';

// Consistency checks that need a second source (BACKLOG 3.58, Consistency, slice 3): the script against the project's characters and
// its Locations tool. Shown beside the script's own character warnings; read-only, derived, nothing stored. A source that has not
// loaded is never read as empty (it would flag everything), so the check simply waits.
import { VerticalFadeScroller } from '@/components/ui/fades';
import React, { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { checkConsistency, CONSISTENCY_LABELS } from '@/lib/scriptos/consistency-checks';
import { useProjectLocations } from '@/lib/studio';
import { Button } from '@/components/ui/Button';
import { characterAnchor } from '@/lib/os/anchors';
import { placeHref } from '@/lib/os/place-href';
import { useStudio } from './StudioContext';
import type { ScriptCharacter } from './production/useScriptCharacters';
import type { Scene } from '@/lib/scriptos/types';
import s from './studio.module.css';

export function ProjectConsistency({ chars, scenes }: { chars: ScriptCharacter[]; scenes: Scene[] }) {
  const { project, scriptId, scenes: live, omittedScenes } = useStudio();
  // The live scenes leave the omitted ones out, and a cut scene still on a shoot day is exactly one of those: read both.
  const stored = useMemo(() => ({ rows: live.rows && omittedScenes.rows ? [...live.rows, ...omittedScenes.rows] : null }), [live.rows, omittedScenes.rows]);
  const router = useRouter();
  const places = useProjectLocations(project.id);
  const findings = useMemo(() => checkConsistency({
    scenes: scenes.map((sc) => ({ id: sc.id, sceneNumber: sc.sceneNumber, location: sc.location, characters: sc.characters, frame: sc.frame })),
    // A saved character with no scene: the bible knows them and the script does not.
    cast: chars.filter((c) => c.row).map((c) => c.name),
    locations: places.rows ? places.rows.map((l: { name: string }) => l.name) : null,
    stored: stored.rows ? stored.rows.map((r) => ({ id: r.id, scene_number: r.scene_number, ordinal: r.ordinal, omitted: r.omitted, shoot_day: r.shoot_day, story_day: r.story_day, story_layer: r.story_layer, removed_at: r.removed_at })) : null,
  }), [scenes, chars, places.rows, stored.rows]);

  return (
    <section data-testid="project-consistency" aria-label="Checks across the project" style={{ marginTop: 20, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
      <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--fg-strong)', margin: '0 0 4px' }}>
        Across the project {findings.length > 0 && <span style={{ color: 'var(--fg-muted)', fontWeight: 400 }}>· {findings.length}</span>}
      </h3>
      <p className={s.hint} style={{ margin: '0 0 10px' }}>The script read against the characters you saved, the Locations tool, the schedule and the story days.</p>
      {findings.length === 0 ? (
        <p className={s.hint} style={{ margin: 0 }}>{places.rows ? 'Nothing disagrees: every saved character is in a scene and every place is in Locations, no cut scene is scheduled and the story days run forward.' : 'Reading the Locations tool…'}</p>
      ) : (
        <VerticalFadeScroller maxHeight={findings.length > 4 ? '55dvh' : 'none'} aria-label={findings.length > 4 ? 'All findings' : undefined}>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {findings.map((f) => (
            <li key={f.id} data-testid="consistency-finding" data-rule={f.rule} style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 11, color: f.severity === 'warn' ? 'var(--warn)' : 'var(--fg-muted)' }}>{CONSISTENCY_LABELS[f.rule]}</div>
              <div style={{ fontSize: 13, color: 'var(--fg)' }}>{f.message}</div>
              <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{f.reason}</div>
              {f.character && (
                <div>
                  <Button variant="quiet" size="sm" type="button"
                    onClick={() => router.push(placeHref({ kind: 'studio', tab: 'story', section: 'characters', anchor: characterAnchor(f.character!) }, project.id))}>
                    Open {f.character} in Characters
                  </Button>
                </div>
              )}
              {f.scene !== null && scriptId && scenes[f.scene] && (
                <div>
                  <Button variant="quiet" size="sm" type="button"
                    onClick={() => router.push(`/editor?script=${scriptId}&line=${scenes[f.scene!].startIndex}`)}>
                    Open the scene in the editor
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
        </VerticalFadeScroller>
      )}
    </section>
  );
}
