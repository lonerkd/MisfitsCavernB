'use client';

import { useEffect, useMemo, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { Users, Check, X } from 'lucide-react';
import { useStudio } from '../StudioContext';
import { useScriptCharacters } from './useScriptCharacters';
import { useCharacters, useSceneCharacters, useCastings } from '@/lib/studio';
import { castByScene } from '@/lib/film/cast';
import { castingName, nameMapOf } from '@/lib/film/casting-names';
import { weightsByName } from '@/lib/characters/weight';
import { PrintButton } from '@/components/ui/PrintButton';
import { castDoc } from '@/lib/studio/cast-print';
import { ToolHeader } from '../ToolHeader';
import { CastingBoard } from '../CastingBoard';
import { countNewTapes } from '@/lib/supabase/casting';
import { BriefHints } from '@/components/brief/BriefHints';
import type { CrewRow } from './CrewView';
import { VerticalFadeScroller } from '@/components/ui/fades';
import { LongListNav, longListKeyDown, useLongListChoice } from '@/components/ui/LongListNav';
import { findJumpTarget } from '@/lib/ui/long-list';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';

/** Casting's one home (owner, 2026-12-05: Cast is casting, Crew is people): who plays each character, with scenes and days,
 *  and the Casting Board (candidates, auditions, casting a person). */
export function CastBreakdownView({ crew, crewUnknown }: { crew: CrewRow[]; crewUnknown?: boolean }) {
  const { project, userId, isOwner, scriptId, scriptFormat, scenes, sceneLines } = useStudio();
  const { chars, status } = useScriptCharacters(scriptId, userId, scriptFormat);
  const storyChars = useCharacters(project.id);
  const sceneLinks = useSceneCharacters(project.id);
  const castings = useCastings(project.id);

  const castByScn = useMemo(() => castByScene(sceneLinks.rows, storyChars.rows), [sceneLinks.rows, storyChars.rows]);

  const sceneCountByChar = useMemo(() => {
    const m = new Map<string, number>();
    for (const sc of scenes.rows) {
      const cast = castByScn.get(sc.id) ?? [];
      for (const name of cast) {
        m.set(name, (m.get(name) ?? 0) + 1);
      }
    }
    return m;
  }, [scenes.rows, castByScn]);

  const daysByChar = useMemo(() => {
    const m = new Map<string, Set<number>>();
    for (const sc of scenes.rows) {
      if (sc.shoot_day == null) continue;
      const cast = castByScn.get(sc.id) ?? [];
      for (const name of cast) {
        if (!m.has(name)) m.set(name, new Set());
        m.get(name)!.add(sc.shoot_day);
      }
    }
    return m;
  }, [scenes.rows, castByScn]);

  const nameById = useMemo(() => nameMapOf(storyChars.rows), [storyChars.rows]);
  const castingByChar = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of castings.rows) {
      m.set(castingName(c, nameById), c.crew_user_id);
    }
    return m;
  }, [castings.rows, nameById]);

  const crewById = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of crew) {
      m.set(c.user_id, c.profiles?.username ?? c.user_id);
    }
    return m;
  }, [crew]);

  // Character weight (D-4): the script's own measure — who speaks, how
  // much, and where their span runs — computed from the parsed lines.
  // The board ranks by it (speaking scenes, then dialogue); a character
  // with no lines keeps the presence order the link table gives.
  const weightByName = useMemo(
    () => weightsByName(scenes.rows.map((row) => ({ sceneNumber: row.scene_number, lines: sceneLines.get(row.id) ?? [] }))),
    [scenes.rows, sceneLines],
  );

  const [density, setDensity] = useLongListChoice('mc_longlist_density', ['comfortable', 'compact'], 'comfortable');
  const [newTapes, setNewTapes] = useState(0);
  useEffect(() => {
    let alive = true;
    countNewTapes(project.id).then((m) => { if (alive) setNewTapes(Object.values(m).reduce((a, b) => a + b, 0)); }, (e) => console.error('Could not count new self-tapes:', e));
    return () => { alive = false; };
  }, [project.id]);
  if (status === 'loading') {
    return <div className={s.stack}><p className={s.hint}>Loading characters…</p></div>;
  }

  if (chars.length === 0) {
    return (
      <div className={s.stack} style={{ gap: 32 }}>
        <BriefHints projectId={project.id} projectTitle={project.title} accent={project.accent_color} ids={['casting']} place="cast" isOwner={isOwner} />
        <EmptyState
          icon={<Users size={26} />}
          title="No characters yet"
          subtitle="Characters appear here and on the Casting Board once the script has dialogue. Audition days can be planned now."
        />
        <CastingBoard crew={crew} crewUnknown={crewUnknown} />
      </div>
    );
  }

  const sorted = [...chars].sort((a, b) => {
    const wa = weightByName.get(a.name.toUpperCase());
    const wb = weightByName.get(b.name.toUpperCase());
    if (wa && wb) return wb.scenes - wa.scenes || wb.dialogue - wa.dialogue;
    if (wa) return -1;
    if (wb) return 1;
    return (sceneCountByChar.get(b.name) ?? 0) - (sceneCountByChar.get(a.name) ?? 0);
  });
  // A long cast gets the shared bar: jump to a character by name, then focus their row.
  const jumpToCharacter = (query: string): boolean => {
    const at = findJumpTarget(sorted.map((c) => ({ label: c.name, heading: c.name })), query);
    if (at < 0) return false;
    const el = document.getElementById('cast-' + sorted[at].name.replace(/[^A-Za-z0-9]+/g, '-'));
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
    return true;
  };
  const compact = density === 'compact';
  const castCount = sorted.filter((c) => castingByChar.has(c.name.toUpperCase())).length;

  return (
    <div className={s.stack} style={{ gap: 32 }}>
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <BriefHints projectId={project.id} projectTitle={project.title} accent={project.accent_color} ids={['casting']} place="cast" isOwner={isOwner} />
      <ToolHeader icon={<Users size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.cast} title="Cast" purpose="Who plays each character, with their scenes and shoot days. Cast them on the Casting Board below." summary={<>{castCount} of {sorted.length} cast · {scenes.rows.length} scenes{newTapes > 0 && <> · <strong data-testid="new-tapes">{newTapes} new self-tape{newTapes === 1 ? '' : 's'}</strong></>}</>} actions={<><PrintButton label="the cast breakdown" build={() => castDoc({
          project: project.title, accent: project.accent_color, logo: project.logo_url,
          rows: sorted.map((c) => {
            const crewId = castingByChar.get(c.name.toUpperCase());
            const days = daysByChar.get(c.name);
            return { character: c.name, actor: crewId ? (crewById.get(crewId) ?? 'Unknown') : null, scenes: sceneCountByChar.get(c.name) ?? 0, days: days ? Array.from(days).sort((x, y) => x - y) : [], arc: c.row?.arc ?? null };
          }),
          generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
        })} /></>} />

      {sorted.length >= 8 && (
        <LongListNav label="Character list" jumpLabel="Jump to character" jumpPlaceholder="Jump to character…" missLabel="No character matches"
          onJump={jumpToCharacter} density={density} onDensity={setDensity} />
      )}
      {(() => {
        const renderRow = (c: (typeof sorted)[number]) => {
          const crewId = castingByChar.get(c.name.toUpperCase());
          const actorName = crewId ? (crewById.get(crewId) ?? 'Unknown') : null;
          const scenes = sceneCountByChar.get(c.name) ?? 0;
          const days = daysByChar.get(c.name);
          const dayList = days ? Array.from(days).sort((a, b) => a - b) : [];
          return (
            <li key={c.name} id={'cast-' + c.name.replace(/[^A-Za-z0-9]+/g, '-')} tabIndex={-1} data-longlist-row className={s.panel} style={{ padding: compact ? '6px 12px' : 12 }}>
              <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: c.color, flexShrink: 0 }} aria-hidden />
                <span style={{ fontFamily: 'var(--display)', fontSize: '1.05rem', flex: 1, minWidth: 0 }}>{c.name}</span>
                {actorName ? (
                  <span className={s.row} style={{ gap: 4 }}>
                    <Check size={12} style={{ color: 'var(--ok)' }} />
                    <span style={{ fontSize: 13 }}>{actorName}</span>
                  </span>
                ) : (
                  <span className={s.row} style={{ gap: 4, color: 'var(--warn)' }}>
                    <X size={12} />
                    <span style={{ fontSize: 13 }}>Uncast</span>
                  </span>
                )}
              </div>
              {!compact && <div className={s.row} style={{ gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
                <span className={s.hint}>{scenes} scene{scenes === 1 ? '' : 's'}</span>
                {(() => {
                  const w = weightByName.get(c.name.toUpperCase());
                  return w ? <span className={s.hint}>Speaks in {w.scenes} of them · {w.dialogue} line{w.dialogue === 1 ? '' : 's'} · first scene {w.firstScene}, last {w.lastScene}</span> : null;
                })()}
                {dayList.length > 0 && <span className={s.hint}>Day{dayList.length === 1 ? '' : 's'} {dayList.join(', ')}</span>}
                {c.row?.arc && <span className={s.hint} style={{ fontStyle: 'italic' }}>{c.row.arc}</span>}
              </div>}
            </li>
          );
        };
        const listStyle = { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: compact ? 2 : 6 } as const;
        if (sorted.length <= 8) return <ul onKeyDown={longListKeyDown} style={listStyle}>{sorted.map(renderRow)}</ul>;
        // A long cast: the few who carry the most scenes stay on show; everyone else scrolls inside a fading window.
        const pull = (name: string) => Math.max(sceneCountByChar.get(name) ?? 0, weightByName.get(name.toUpperCase())?.scenes ?? 0);
        const top = Math.max(...sorted.map((c) => pull(c.name)));
        const leadCount = Math.min(5, sorted.filter((c) => pull(c.name) >= Math.max(2, top / 2)).length);
        const lead = sorted.slice(0, leadCount);
        const rest = sorted.slice(leadCount);
        return (
          <div onKeyDown={longListKeyDown} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {lead.length > 0 && <ul style={listStyle} aria-label="Leads">{lead.map(renderRow)}</ul>}
            <div className={s.hint} style={{ fontWeight: 700 }}>{lead.length > 0 ? `Everyone else (${rest.length})` : `All characters (${rest.length})`}</div>
            <VerticalFadeScroller maxHeight="60dvh" aria-label="More characters">
              <ul style={listStyle}>{rest.map(renderRow)}</ul>
            </VerticalFadeScroller>
          </div>
        );
      })()}

      <p className={s.hint} style={{ fontSize: 11 }}>
        Cast a character on the Casting Board below. Scene counts and shoot days come from the schedule; who speaks, and how much, comes from the script itself, and that orders the board.
      </p>
    </div>
    <CastingBoard crew={crew} crewUnknown={crewUnknown} />
    </div>
  );
}
