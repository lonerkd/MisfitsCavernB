'use client';

import React from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { Archive, BookOpen, Clapperboard, Globe, Users } from 'lucide-react';
import { PRODUCTION_VIEW_LABELS, type Place, type StoryToolView } from '@/lib/os/progress';
import { TabHeader } from '../TabHeader';
import { StudioBriefAsk } from '../StudioBriefAsk';
import { UnderTabHeaderContext } from '../ToolHeader';
import { ToolFindProvider, ToolHereContext } from '../toolFind';
import { TabStrip } from '@/components/ui/TabStrip';
import { Button } from '@/components/ui/Button';
import { usePackShape } from '../StudioSections';
import { sectionLabel, shapeShows, toolLabel } from '@/lib/os/studio-sections';
import s from '../studio.module.css';
import { PanelLoading } from '@/components/ui/Loading';
import { ToolGuidance } from '@/components/guides/ToolGuidance';

// The Write section (owner, 2026-12-12; the Story tab since 2026-12-10): the
// story, its characters and scenes, and the world canon. The breakdown moved
// on to Prep, where the work it starts is done. Each part loads when it
// is opened, so the tab stays light on a phone. References and inspiration
// are material, not canon — they live in the Library, one door away.
const toolLoading = () => <PanelLoading />;
const StoryView = lazyPanel(() => import('../production/StoryView').then((m) => m.StoryView), { loading: toolLoading });
const WorldView = lazyPanel(() => import('../production/WorldView').then((m) => m.WorldView), { loading: toolLoading });
const ScenesSection = lazyPanel(() => import('./ScenesTab').then((m) => m.ScenesTab), { loading: toolLoading });
const CharacterBible = lazyPanel(() => import('../CharacterBible').then((m) => m.CharacterBible), { loading: toolLoading });

/** The parts of the Story surface, in the order the work flows: story, characters, scenes, world. Characters is its own place (owner, 2026-12-11: "like world n scenes"), not a panel buried under the beat board. */
export type StorySection = 'story' | 'characters' | 'scenes' | 'world';
export const STORY_SECTIONS: Array<{ id: StorySection; label: string; icon: React.ReactNode }> = [
  { id: 'story', label: PRODUCTION_VIEW_LABELS.story, icon: <BookOpen size={12} /> },
  { id: 'characters', label: 'Characters', icon: <Users size={12} /> },
  { id: 'scenes', label: 'Scenes', icon: <Clapperboard size={12} /> },
  { id: 'world', label: PRODUCTION_VIEW_LABELS.world, icon: <Globe size={12} /> },
];

/**
 * Story: beats and characters, every scene with its references and shots,
 * and the world bible — places, rules and lore the story
 * obeys. World references and inspiration live in the Library.
 */
export function StoryTab({ view, section, onView, onSection, onNavigate }: {
  view: StoryToolView;
  section: 'characters' | 'scenes' | null;
  onView: (view: StoryToolView) => void;
  onSection: (section: 'characters' | 'scenes' | null) => void;
  onNavigate?: (place: Place) => boolean;
}) {
  const open: StorySection = section ?? view;
  // Only the parts the project's pack shows (creative core B); a story section's tool key is its id.
  const pack = usePackShape();
  const shows = (id: StorySection) => shapeShows(pack, id);
  const pick = (id: StorySection) => {
    if (id === 'characters' || id === 'scenes') onSection(id);
    else { onSection(null); onView(id); }
  };
  return (
    <ToolHereContext.Provider value={section ? `studio:story:${section}` : `production:${view}`}>
    <section aria-labelledby="story-title">
      <TabHeader id="story-title" title={sectionLabel('write', pack)} tool={{ icon: <BookOpen size={16} />, eyebrow: 'Studio', purpose: 'The story, its characters and scenes, and the world it obeys. References live in the Library.' }} />
      <StudioBriefAsk place="story" />
      {open === 'scenes' && <ToolGuidance key="scenes" tab="story" section="scenes" />}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
        <TabStrip
          label="Story sections"
          value={open}
          onChange={pick}
          className={s.narrowOnly}
          style={{ flex: '1 1 auto' }}
          options={STORY_SECTIONS.filter((t) => shows(t.id)).map((t) => ({ value: t.id, label: <>{t.icon} {toolLabel(t.id, t.label, pack)}</> }))}
        />
        {onNavigate && (
          <Button type="button" variant="quiet" size="sm" leftIcon={<Archive aria-hidden />} onClick={() => onNavigate({ kind: 'studio', tab: 'library' })}>
            Open references in the Library
          </Button>
        )}
      </div>
      <UnderTabHeaderContext.Provider value>
      <ToolFindProvider key={open}>
        {open === 'story' && <StoryView onOpenCharacters={() => pick('characters')} />}
        {open === 'characters' && <CharacterBible />}
        {open === 'scenes' && <ScenesSection />}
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
      </UnderTabHeaderContext.Provider>
    </section>
    </ToolHereContext.Provider>
  );
}
