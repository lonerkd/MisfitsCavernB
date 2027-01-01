'use client';

import React, { useEffect, useRef, useState } from 'react';
import { pitchDoc } from '@/lib/studio/pitch-print';
import { pitchPlan, planIsEmpty, type PitchPlan } from '@/lib/studio/pitch-plan';
import { readState } from '@/lib/os/facts';
import { getProjectTeam } from '@/lib/supabase/crew-management';
import { listShootDates } from '@/lib/supabase/shoot-dates';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { printDocument } from '@/lib/print/print';
import { createPortal } from 'react-dom';
import { listScriptCharacters } from '@/lib/supabase/scripts';
import { fetchScriptContent } from '@/lib/studio';
import { parseScript } from '@/lib/scriptos/parser';
import { loadReadingContext } from '@/lib/studio/reading-context';
import { ChevronLeft, ChevronRight, Maximize2, Play, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { lockScroll } from '@/lib/ui/scrollLock';
import { focusDialogOnOpen } from '@/lib/ui/dialogFocus';
import { ToolHeader } from './ToolHeader';
import { ErrorBar } from './ui';
import { useToast } from '@/components/ui/Toast';
import s from './pitchDeck.module.css';
import type { Beat, Project } from '@/lib/os';

export interface PitchImage { id: string; image_url: string; title: string | null }

/** Live pitch deck: logline, look (library images), characters, story beats. */
export function ProjectPitchDeck({ project, concepts, beats, scriptId }: { project: Project; concepts: PitchImage[]; beats: Beat[]; scriptId: string | null }) {
  const [characters, setCharacters] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { toast } = useToast();
  const [present, setPresent] = useState(false);
  const [idx, setIdx] = useState(0);
  const caps = useMyCapabilities(project.id);
  const canSeeBudget = !caps.loading && caps.can('budget.read');
  const [plan, setPlan] = useState<PitchPlan | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!scriptId) { setCharacters([]); return; }
      const [content, saved] = await Promise.all([fetchScriptContent(scriptId), listScriptCharacters(scriptId)]);
      let names = saved.map((r) => r.full_name || r.name);
      if (names.length === 0 && content) {
        // Read with the project's own verdicts and cast, as the editor does (BACKLOG 3.22).
        const context = await loadReadingContext(scriptId);
        names = parseScript(content, undefined, undefined, { context }).characters.map((c) => c.name).filter(Boolean);
      }
      if (alive) { setCharacters(names.slice(0, 12)); setFailed(false); }
    })().catch(() => { if (alive) { setCharacters([]); setFailed(true); } });
    return () => { alive = false; };
  }, [scriptId, attempt]);

  // The budget top line, the shoot schedule and the team, from the project's own data; the budget only for those who may read it.
  useEffect(() => {
    if (caps.loading) return;
    let alive = true;
    (async () => {
      const [state, days, team] = await Promise.all([
        readState(project.id),
        listShootDates(project.id),
        getProjectTeam(project.id, project.creator_id),
      ]);
      const m = state?.money;
      const lines = Number(m?.budget_lines ?? 0);
      const next = pitchPlan({
        budget: canSeeBudget && m && lines > 0 ? { planned: Number(m.budget_planned ?? 0), lines, approved: m.budget_approved === true } : null,
        shootDates: days.filter((d): d is string => !!d), shootDays: days.length,
        team: team.map((t) => ({ name: t.name, role: t.role })),
      });
      if (alive) setPlan(next);
    })().catch(() => { if (alive) setPlan(null); });
    return () => { alive = false; };
  }, [project.id, project.creator_id, canSeeBudget, caps.loading]);

  const visual = concepts[0]?.image_url;
  const printDeck = () => {
    if (failed) { toast('The characters could not be read, so the deck would print without them. Retry first.', 'error'); return; }
    printDocument(pitchDoc({
      title: project.title,
      accent: project.accent_color, logo: project.logo_url,
      logline: project.description || null,
      concepts: concepts.map((c) => ({ url: c.image_url, title: c.title || null })),
      characters,
      beats: beats.map((b) => b.title),
      plan,
      generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    }));
  };
  const planSlide = plan && !planIsEmpty(plan) ? [{ label: 'The Plan', bg: undefined as string | undefined, body: (
    <>
      <h4 className={s.title}>The plan</h4>
      <div className={s.beats}>
        {plan.budget && <div>Budget: {plan.budget}</div>}
        {plan.schedule && <div>Schedule: {plan.schedule}</div>}
        {plan.team.length > 0 && <div>Team: {plan.team.join(' · ')}</div>}
      </div>
    </>
  ) }] : [];
  const slides = [
    { label: 'Logline & Title', bg: undefined as string | undefined, body: (
      <>
        <h4 className={s.title}>{project.title}</h4>
        <p className={s.text}>{project.description || 'Add a logline in the project summary.'}</p>
      </>
    ) },
    { label: 'The Visual World', bg: visual, body: (
      <>
        <h4 className={s.title}>The visual world</h4>
        <div className={s.note}>{concepts.length > 0 ? `${concepts.length} concept reference${concepts.length === 1 ? '' : 's'}` : 'Add images in the Library'}</div>
      </>
    ) },
    { label: 'The Characters', bg: undefined, body: (
      <>
        <h4 className={s.title}>The characters</h4>
        {characters.length > 0
          ? <p className={s.cast}>{characters.join(' · ')}</p>
          : <span className={s.note}>{failed ? 'The characters could not be read.' : 'Develop the Character Bible to populate the cast.'}</span>}
      </>
    ) },
    { label: 'Story Engine', bg: undefined, body: (
      <>
        <h4 className={s.title}>Story engine</h4>
        {beats.length > 0
          ? <div className={s.beats}>{beats.slice(0, 5).map((b) => <div key={b.id}>{b.title}</div>)}</div>
          : <span className={s.note}>Add story beats in Write.</span>}
      </>
    ) },
    ...planSlide,
  ];

  const last = slides.length - 1;
  const slide = (n: number) => {
    const { label, bg, body } = slides[n];
    return (
      <>
        {/* A picture that will not load leaves the slide's text on a plain card, never a broken-image mark. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage URL or a linked image on any host */}
        {bg && <img key={bg} src={bg} alt="" className={s.art} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
        <div className={s.body}>
          <div className={s.label}>Slide {n + 1} · {label}</div>
          {body}
        </div>
      </>
    );
  };

  return (
    <section aria-labelledby="pitch-deck-title">
      <ToolHeader
        id="pitch-deck-title"
        icon={<Maximize2 size={16} />}
        title="Pitch deck"
        purpose="Built from your logline, the Library, the Character Bible and story beats. Change them and this changes."
        actions={
          <>
            <Button variant="quiet" size="sm" leftIcon={<Printer aria-hidden />} onClick={printDeck}>Export PDF</Button>
            <Button size="sm" leftIcon={<Play aria-hidden />} onClick={() => { setIdx(0); setPresent(true); }}>Present</Button>
          </>
        }
      />
      {failed && <ErrorBar message="Could not read the characters for the deck." onRetry={() => setAttempt((n) => n + 1)} />}
      <div className={s.slides}>
        {slides.map((x, i) => <div key={x.label} className={s.slide}>{slide(i)}</div>)}
      </div>

      {/* Portalled above the Studio header and the suite dock. */}
      {present && typeof document !== 'undefined' && createPortal(
        <Presentation onClose={() => setPresent(false)} onStep={(d) => setIdx((i) => Math.min(last, Math.max(0, i + d)))}>
          <div className={s.stage}>{slide(idx)}</div>
          <Button variant="icon" size="sm" className={s.exit} aria-label="Exit presentation" onClick={() => setPresent(false)}><X aria-hidden /></Button>
          <div className={s.controls}>
            <Button variant="icon" size="sm" aria-label="Previous slide" aria-disabled={idx === 0} onClick={() => setIdx(Math.max(0, idx - 1))}><ChevronLeft aria-hidden /></Button>
            <span className={s.count} role="status">{idx + 1} / {slides.length}</span>
            <Button variant="icon" size="sm" aria-label="Next slide" aria-disabled={idx === last} onClick={() => setIdx(Math.min(last, idx + 1))}><ChevronRight aria-hidden /></Button>
          </div>
        </Presentation>,
        document.body)}
    </section>
  );
}

/** The full-screen dialog: arrows step, Escape leaves, Tab stays inside, focus goes back to Present. */
function Presentation({ children, onClose, onStep }: { children: React.ReactNode; onClose: () => void; onStep: (delta: 1 | -1) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onClose, onStep });
  useEffect(() => { handlers.current = { onClose, onStep }; });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const el = ref.current;
    focusDialogOnOpen(el);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); handlers.current.onClose(); return; }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); handlers.current.onStep(e.key === 'ArrowRight' ? 1 : -1); return; }
      if (e.key !== 'Tab') return;
      const list = Array.from(el?.querySelectorAll<HTMLButtonElement>('button') ?? []);
      if (!list.length) return;
      const first = list[0];
      const end = list[list.length - 1];
      if (!el?.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? end : first).focus(); }
      else if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); end.focus(); }
      else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    const unlock = lockScroll();
    return () => { document.removeEventListener('keydown', onKey, true); unlock(); opener?.focus?.(); };
  }, []);

  return <div ref={ref} className={s.present} role="dialog" aria-modal="true" aria-label="Pitch deck presentation" tabIndex={-1}>{children}</div>;
}
