'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Image as ImageIcon, Music, Video } from 'lucide-react';
import { getLatestScript } from '@/lib/supabase/audio';
import { loadReadingContext } from '@/lib/studio/reading-context';
import { readAnswers } from '@/lib/os/facts';
import { scriptBrief, REFERENCE_KIND_LABEL, type ReferenceKind, type SceneBrief, type ScriptBrief } from '@/lib/references/script-brief';
import { soundHref } from '@/lib/audio/links';
import { useSearchParam } from '@/lib/hooks/useSearchParam';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import s from '../studio.module.css';

/** One of a scene's searches, ready to run: the kind and its exact derived words. */
export interface BriefSearch {
  kind: Exclude<ReferenceKind, 'music'>;
  query: string;
  scene: number;
}

/**
 * From your script — the one panel Find and References share, so the
 * Library is one surface with one language: the scene in view, its mood,
 * place and people, and the five searches they make. Music goes to Sound
 * with the query in the address; the rest run through `onSearch` (in Find
 * itself, or routed into Find from References). The exact words are on
 * show — derived terms only, never dialogue or names: nothing from the
 * script's lines or its character names is ever sent to a search.
 */
export function FromYourScript({ projectId, onSearch }: {
  projectId: string;
  onSearch: (search: BriefSearch) => void;
}) {
  // The script brief: the project's latest script read into scenes, each with
  // its five searches. `&scene=<n>` (the editor's scene panel links here)
  // opens on that scene.
  const sceneParam = useSearchParam('scene');
  const [brief, setBrief] = useState<ScriptBrief | null>(null);
  const [briefState, setBriefState] = useState<'loading' | 'ready' | 'none' | 'error'>('loading');
  const [briefScene, setBriefScene] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    getLatestScript(projectId)
      .then(async (script) => {
        const context = script?.id ? await loadReadingContext(script.id).catch(() => undefined) : undefined;
        const answers = await readAnswers(projectId).catch(() => null);
        if (!live) return;
        const read = script?.content?.trim() ? scriptBrief(script.content, context, answers) : null;
        if (!read || read.scenes.length === 0) { setBriefState('none'); return; }
        setBrief(read);
        setBriefState('ready');
        const wanted = Number(sceneParam);
        setBriefScene(read.scenes.some((sc) => sc.number === wanted) ? wanted : read.scenes[0].number);
      })
      .catch(() => { if (live) setBriefState('error'); });
    return () => { live = false; };
    // sceneParam is read once, when the brief lands; changing it later is the picker's job.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);
  const scene: SceneBrief | null = brief?.scenes.find((sc) => sc.number === briefScene) ?? brief?.scenes[0] ?? null;

  return (
    <section aria-label="From your script" className={s.card} style={{ cursor: 'default', padding: 16, marginBottom: 16 }}>
      <div className={s.cardTitle} style={{ marginBottom: 6 }}>From your script</div>
      {briefState === 'loading' && <p className={s.hint}>Reading your script…</p>}
      {briefState === 'none' && <p className={s.hint}>No script with scenes yet. Once there is one, each scene brings its own searches for music, stills, clips, films and music videos — what you keep lands in References.</p>}
      {briefState === 'error' && <p className={s.hint}>Your script could not be read just now. Find still works by hand.</p>}
      {briefState === 'ready' && brief && scene && (
        <>
          <p className={s.hint} style={{ marginBottom: 10 }}>
            {brief.scenes.length} scenes · mostly {brief.topMood}
            {brief.locations[0] ? ` · ${brief.locations[0].name} ×${brief.locations[0].scenes}` : ''}
            {brief.characters.length ? ` · ${brief.characters.slice(0, 4).map((c) => c.name).join(', ')}` : ''}
          </p>
          <div className={s.row} style={{ flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <Select size="sm" aria-label="Scene" value={String(scene.number)} onChange={(e) => setBriefScene(Number(e.target.value))} style={{ flex: '1 1 260px' }}>
              {brief.scenes.map((sc) => (
                <option key={sc.number} value={sc.number}>{sc.number} · {sc.heading} · {sc.mood}</option>
              ))}
            </Select>
          </div>
          <p className={s.hint} style={{ marginBottom: 10 }}>
            <span aria-hidden style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: scene.moodColor, marginRight: 6 }} />
            {scene.mood}{scene.location ? ` · ${scene.location}` : ''}{scene.timeOfDay ? ` · ${scene.timeOfDay}` : ''}
            {scene.characters.length ? ` · ${scene.characters.join(', ')}` : ' · nobody speaks'}
          </p>
          <div className={s.row} style={{ flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Searches for this scene">
            <Link href={`${soundHref('search')}&q=${encodeURIComponent(scene.queries.music)}`} title={scene.queries.music}
              className={s.hint} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 12px', borderRadius: 14, border: '1px solid rgba(var(--ink-rgb), 0.14)', color: 'var(--fg)', textDecoration: 'none' }}>
              <Music size={12} aria-hidden /> {REFERENCE_KIND_LABEL.music}
            </Link>
            {(['stills', 'clips', 'films', 'music-videos'] as const).map((kind) => (
              <Button key={kind} variant="quiet" size="sm" title={scene.queries[kind]} onClick={() => onSearch({ kind, query: scene.queries[kind], scene: scene.number })}>
                {kind === 'stills' ? <ImageIcon size={12} aria-hidden /> : <Video size={12} aria-hidden />} {REFERENCE_KIND_LABEL[kind]}
              </Button>
            ))}
          </div>
          <p className={s.hint} style={{ marginTop: 8 }}>
            Searches run on derived words only — mood, place, time, how many people speak — shown on each button. Dialogue and names never leave the page. What you keep lands in References, with its credit.
          </p>
        </>
      )}
    </section>
  );
}
