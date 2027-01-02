'use client';

import React from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { Activity as ActivityIcon, DollarSign } from 'lucide-react';
import { ActivityList, useProjectActivity } from './RecentActivity';
import { PhasePanel } from '@/components/progress/PhasePanel';
import { useStudioBrainNeed } from '../StudioBrainNeed';
import { NextPress } from '@/components/progress/NextPress';
import { useGuidance } from '@/lib/guides/useGuidance';
import { useProgressContext } from '@/components/progress/LockedTool';
import type { Place } from '@/lib/os/progress';
import { useStudio } from '../StudioContext';
import { NotesPanel } from '@/components/notes/NotesPanel';
import { NotesOverview } from './NotesOverview';
import { usePackShape } from '../StudioSections';
import { noBudgetHint, noScriptHint } from '@/lib/os/overview-hints';
// Loaded when the Overview opens, not with the page: it is the one part that needs the kinds, the item editor and the intake reader.
const ThingsPanel = lazyPanel(() => import('./ThingsPanel').then((m) => m.ThingsPanel));
const SparksPanel = lazyPanel(() => import('../SparksPanel').then((m) => m.SparksPanel));
import { TabHeader } from '../TabHeader';
import s from '../studio.module.css';
import { PlainButton } from '@/components/ui/PlainButton';

type TabId = 'library' | 'production' | 'share';

/** The project at a glance — every number here is counted from live data. */
export function OverviewTab({ onOpen, onNavigate }: { onOpen: (tab: TabId) => void; onNavigate: (place: Place) => boolean }) {
  const { project, media, scenes, links, scripts, isOwner, userId } = useStudio();
  const brainNeed = useStudioBrainNeed();
  const progressState = useProgressContext();
  const guidance = useGuidance(project.id, project.settings?.guidanceOff === true);
  const activity = useProjectActivity(project.id);
  // A pack without the production layer (a song, a book, a post) has no Breakdown to push a budget from, and its text is not a screenplay.
  const withProduction = usePackShape().layers.includes('production');

  const budget = (project.budget_items ?? []).reduce((sum, b) => sum + Number(b.amount || 0) + Number(b.fringe_amount || 0), 0);
  const linkedScenes = new Set(links.rows.map((l) => l.scene_id)).size;
  const shared = media.rows.filter((m) => m.shared).length;
  const crew = project.crew?.length ?? 0;
  const wrapped = scenes.rows.filter((sc) => sc.status === 'wrapped').length;

  // A notes project (no phases) gets its own notes-first Overview (NotesOverview) instead of the film counts below.
  const notesOnly = progressState?.progress?.phased === false;
  const stats: Array<{ label: string; value: string; tab?: TabId; place?: Place }> = [
    { label: 'Scenes', value: String(scenes.rows.length), place: { kind: 'studio', tab: 'story', section: 'scenes' } },
    { label: 'With references', value: scenes.rows.length ? `${linkedScenes}/${scenes.rows.length}` : '0', place: { kind: 'studio', tab: 'story', section: 'scenes' } },
    { label: 'Library items', value: String(media.rows.length), tab: 'library' },
    { label: 'In share link', value: String(shared), tab: 'share' },
    { label: 'Wrapped', value: scenes.rows.length ? `${wrapped}/${scenes.rows.length}` : '0', tab: 'production' },
    { label: 'Crew', value: String(crew), tab: 'production' },
  ];

  if (notesOnly) {
    return (
      <section aria-labelledby="overview-title" className={s.stack} style={{ gap: 28 }}>
        <TabHeader
          id="overview-title"
          title={project.title}
          tool={{ icon: <ActivityIcon size={16} />, eyebrow: 'Overview' }}
          subtitle={project.description || undefined}
        />
        <NotesOverview onOpen={onOpen} />
        <ThingsPanel />
        <SparksPanel />
        <div className={s.panel}>
          <div className={s.panelTitle}><ActivityIcon size={14} /> Recent activity</div>
          <ActivityList activity={activity} emptyText="Nothing yet. Notes, documents and shares show up here for the whole team." />
        </div>
        {progressState && (
          <PhasePanel projectId={project.id} state={progressState} isOwner={isOwner} accent={project.accent_color} onNavigate={onNavigate} />
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby="overview-title" className={s.stack} style={{ gap: 28 }}>
      <TabHeader
        id="overview-title"
        title={project.title}
        tool={{ icon: <ActivityIcon size={16} />, eyebrow: 'Overview' }}
        subtitle={project.description || undefined}
      />
      {progressState?.signals && progressState.progress && !guidance.state.off && (
        <NextPress projectId={project.id} signals={progressState.signals} progress={progressState.progress} accent={project.accent_color} onNavigate={onNavigate} brain={brainNeed ? { label: brainNeed.control.label, place: brainNeed.control.place, need: brainNeed.control.need, isOwner: brainNeed.isOwner } : null} />
      )}
      {progressState && (
        <PhasePanel projectId={project.id} state={progressState} isOwner={isOwner} accent={project.accent_color} onNavigate={onNavigate} />
      )}

      <div className={s.stats}>
        {stats.map((st) => (
          <PlainButton key={st.label} type="button" className={s.stat} style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }} onClick={() => { if (st.place) onNavigate(st.place); else if (st.tab) onOpen(st.tab); }}>
            <div className={s.statValue}>{st.value}</div>
            <div className={s.statLabel}>{st.label}</div>
          </PlainButton>
        ))}
      </div>

      <div className="mc-collapse" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 20 }}>
        <div className={s.panel}>
          <div className={s.panelTitle}><DollarSign size={14} /> Budget</div>
          {(project.budget_items ?? []).length ? (
            <>
              <div className={s.statValue}>${budget.toLocaleString()}</div>
              <div className={s.stack} style={{ gap: 6, marginTop: 14 }}>
                {(project.budget_items ?? []).slice(0, 5).map((b) => (
                  <div key={b.id} className={s.row} style={{ justifyContent: 'space-between', fontFamily: 'var(--mono)', fontSize: 11 }}>
                    <span className={s.muted}>{b.category}</span>
                    <span>${Number(b.amount || 0).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className={s.hint}>{noBudgetHint(withProduction)}</p>
          )}
        </div>

        <div className={s.panel}>
          <div className={s.panelTitle}><ActivityIcon size={14} /> Recent activity</div>
          <ActivityList activity={activity} emptyText="Nothing yet. Beats, casting, schedule changes and shares show up here for the whole team." />
        </div>
      </div>

      <ThingsPanel />
      <SparksPanel />

      <div className={s.panel}>
        <div className={s.panelTitle}>Notes</div>
        <NotesPanel projectId={project.id} userId={userId} isProjectOwner={isOwner} />
      </div>

      {scripts.length === 0 && (
        <p className={s.hint}>{noScriptHint(withProduction)}</p>
      )}
    </section>
  );
}
