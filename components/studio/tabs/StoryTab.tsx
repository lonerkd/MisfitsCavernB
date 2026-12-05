'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { Archive, BookOpen, Globe } from 'lucide-react';
import { PRODUCTION_VIEW_LABELS, type Place, type StoryToolView } from '@/lib/os/progress';
import { useStudio } from '../StudioContext';
import { TabHeader } from '../TabHeader';
import { ToolFindProvider, ToolHereContext } from '../toolFind';
import { cx } from '../ui';
import s from '../studio.module.css';

// The story and its world (lib/os/progress.ts, STORY_VIEWS): built as Production views, opened here in a tab of their own,
// one tap from the Library that holds their references (boards, Pinterest, uploads). Each loads when it is opened.
const toolLoading = () => <div style={{ minHeight: 240, display: 'grid', placeItems: 'center' }} aria-busy="true"><span className={s.spinner} role="status" aria-label="Loading" /></div>;
const StoryView = dynamic(() => import('../production/StoryView').then((m) => m.StoryView), { loading: toolLoading });
const WorldView = dynamic(() => import('../production/WorldView').then((m) => m.WorldView), { loading: toolLoading });

/** The story first, then the world it happens in. */
export const STORY_TOOLS: Array<{ id: StoryToolView; icon: React.ReactNode }> = [
  { id: 'story', icon: <BookOpen size={12} /> },
  { id: 'world', icon: <Globe size={12} /> },
];

/** The story by act, scene and story day, and the world bible: places, rules and lore, with the Library beside them for references. */
export function StoryTab({ view, onView, onNavigate }: { view: StoryToolView; onView: (view: StoryToolView) => void; onNavigate?: (place: Place) => boolean }) {
  const { project } = useStudio();
  return (
    <section aria-labelledby="story-title">
      <TabHeader id="story-title" title="Story & World" tool={{ icon: <BookOpen size={16} />, eyebrow: 'Studio', accent: project.accent_color, purpose: 'The story laid out by act, scene and story day, and the world it happens in. References live in the Library.' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
        <div className={s.chips} role="tablist" aria-label="Story views" style={{ marginBottom: 0 }}>
          {STORY_TOOLS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={view === t.id} className={cx(s.chip, view === t.id && s.chipOn)} onClick={() => onView(t.id)}>{t.icon} {PRODUCTION_VIEW_LABELS[t.id]}</button>
          ))}
        </div>
        {onNavigate && (
          <button type="button" className={s.chip} onClick={() => onNavigate({ kind: 'studio', tab: 'library' })}>
            <Archive size={12} aria-hidden /> References in the Library
          </button>
        )}
      </div>
      <ToolHereContext.Provider value={`production:${view}`}>
        <ToolFindProvider key={view}>
          {view === 'story' && <StoryView />}
          {view === 'world' && <WorldView />}
        </ToolFindProvider>
      </ToolHereContext.Provider>
    </section>
  );
}
