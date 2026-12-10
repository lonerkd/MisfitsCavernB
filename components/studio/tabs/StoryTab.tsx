'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Archive, BookOpen, Clapperboard, Globe, Tags } from 'lucide-react';
import { PRODUCTION_VIEW_LABELS, type Place, type StoryToolView } from '@/lib/os/progress';
import { getProjectCrew } from '@/lib/supabase/crew-management';
import { useStudio } from '../StudioContext';
import { TabHeader } from '../TabHeader';
import { ToolFindProvider, ToolHereContext } from '../toolFind';
import { cx } from '../ui';
import { Chip } from '@/components/ui/Chip';
import s from '../studio.module.css';

// The Story surface (owner, 2026-12-10): the script's story, scenes,
// characters, breakdown and world canon on one tab. Each part loads when it
// is opened, so the tab stays light on a phone. References and inspiration
// are material, not canon — they live in the Library, one door away.
const toolLoading = () => <div style={{ minHeight: 240, display: 'grid', placeItems: 'center' }} aria-busy="true"><span className={s.spinner} role="status" aria-label="Loading" /></div>;
const StoryView = dynamic(() => import('../production/StoryView').then((m) => m.StoryView), { loading: toolLoading });
const WorldView = dynamic(() => import('../production/WorldView').then((m) => m.WorldView), { loading: toolLoading });
const ScenesSection = dynamic(() => import('./ScenesTab').then((m) => m.ScenesTab), { loading: toolLoading });
const BreakdownView = dynamic(() => import('../production/BreakdownView').then((m) => m.BreakdownView), { loading: toolLoading });

/** The parts of the Story surface, in the order the work flows: story, scenes, breakdown, world. */
export type StorySection = 'story' | 'scenes' | 'breakdown' | 'world';
export const STORY_SECTIONS: Array<{ id: StorySection; label: string; icon: React.ReactNode }> = [
  { id: 'story', label: PRODUCTION_VIEW_LABELS.story, icon: <BookOpen size={12} /> },
  { id: 'scenes', label: 'Scenes', icon: <Clapperboard size={12} /> },
  { id: 'breakdown', label: PRODUCTION_VIEW_LABELS.breakdown, icon: <Tags size={12} /> },
  { id: 'world', label: PRODUCTION_VIEW_LABELS.world, icon: <Globe size={12} /> },
];

/**
 * Story: beats and characters, every scene with its references and shots,
 * the breakdown, and the world bible — places, rules and lore the story
 * obeys. World references and inspiration live in the Library.
 */
export function StoryTab({ view, section, onView, onSection, onNavigate }: {
  view: StoryToolView;
  section: 'scenes' | 'breakdown' | null;
  onView: (view: StoryToolView) => void;
  onSection: (section: 'scenes' | 'breakdown' | null) => void;
  onNavigate?: (place: Place) => boolean;
}) {
  const { project } = useStudio();
  const open: StorySection = section ?? view;
  const pick = (id: StorySection) => {
    if (id === 'scenes' || id === 'breakdown') onSection(id);
    else { onSection(null); onView(id); }
  };
  return (
    <ToolHereContext.Provider value={section ? `studio:story:${section}` : `production:${view}`}>
    <section aria-labelledby="story-title">
      <TabHeader id="story-title" title="Story" tool={{ icon: <BookOpen size={16} />, eyebrow: 'Studio', accent: project.accent_color, purpose: 'The story, its scenes and characters, the breakdown, and the world it obeys. References live in the Library.' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
        <div className={s.chips} role="tablist" aria-label="Story sections" style={{ marginBottom: 0 }}>
          {STORY_SECTIONS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={open === t.id} className={cx(s.chip, open === t.id && s.chipOn)} onClick={() => pick(t.id)}>{t.icon} {t.label}</button>
          ))}
        </div>
        {onNavigate && (
          <Chip onClick={() => onNavigate({ kind: 'studio', tab: 'library' })}>
            <Archive size={12} aria-hidden /> References in the Library
          </Chip>
        )}
      </div>
      <ToolFindProvider key={open}>
        {open === 'story' && <StoryView />}
        {open === 'scenes' && <ScenesSection />}
        {open === 'breakdown' && <BreakdownSection onNavigate={onNavigate} />}
        {open === 'world' && (
          <>
            <WorldView />
            {onNavigate && (
              <button
                type="button"
                className={s.panel}
                style={{ display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', marginTop: 16, padding: 16 }}
                onClick={() => onNavigate({ kind: 'studio', tab: 'library', section: 'boards' })}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <Archive size={14} aria-hidden /> World references in the Library
                </span>
                <span className={s.hint} style={{ display: 'block', marginTop: 4 }}>
                  Canon lives here — the places, rules and lore the story obeys. The photos, boards and inspiration for that world are material: they live in the Library&apos;s mood boards.
                </span>
              </button>
            )}
          </>
        )}
      </ToolFindProvider>
    </section>
    </ToolHereContext.Provider>
  );
}

/** The breakdown on the Story surface: the same tool Production's chip opens, with the crew it assigns to. */
function BreakdownSection({ onNavigate }: { onNavigate?: (place: Place) => boolean }) {
  const { project } = useStudio();
  const [crew, setCrew] = useState<Array<{ user_id: string; username: string }>>([]);
  const loadCrew = useCallback(
    () => getProjectCrew(project.id)
      .then((rows) => setCrew((rows as Array<{ user_id: string; profiles?: { username?: string | null } | null }>).map((c) => ({ user_id: c.user_id, username: c.profiles?.username ?? 'Crew' }))))
      .catch(() => { /* the breakdown still works; assignment names just stay empty */ }),
    [project.id],
  );
  const crewSignature = (project.crew ?? []).map((c) => `${c.id}:${c.role}`).join(',');
  useEffect(() => { void loadCrew(); }, [loadCrew, crewSignature]);
  return (
    <BreakdownView
      crew={crew}
      onNavigate={(v) => { onNavigate?.({ kind: 'studio', tab: 'production', view: v as never }); }}
    />
  );
}
