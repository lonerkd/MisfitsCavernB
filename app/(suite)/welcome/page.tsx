'use client';

// After sign-up: what you do, how you work (experience, time, team — it sets
// how deep the project guides go), what you came for, and — if it's to make
// something — what you are making (a film, music, a book, a game, design…:
// it picks the format), the project itself, where it's at in the words of
// that work, and the first few brief questions for its format. Every path ends in a real place: the tool for the project's first
// step, the Jobs board, the Lounge or the portfolio. Everything is optional
// and can be changed later where it lives.

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Briefcase, Clapperboard, Film, MessagesSquare } from 'lucide-react';
import { setMyCraft } from '@/lib/supabase/profiles';
import { useOSGate, useProject, awaitOSUser, useCurrentUser } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { CraftPicker } from '@/components/crafts/CraftPicker';
import { FormatPicker } from '@/components/formats/FormatPicker';
import { Question } from '@/components/brief/BriefPanel';
import { loadQuestions, visibleQuestions, type Answers, type BriefQuestion, type BriefValue } from '@/lib/brief';
import { startProject } from '@/lib/onboarding/onboarding';
import { splitAnswers } from '@/lib/onboarding/answers';
import { useConfirm } from '@/components/ui/Confirm';
import { PHASE_STATUS } from '@/lib/os/phases';
import { findFormat, useFormats } from '@/lib/formats/formats';
import { MAKING, formatForMaking, isFilmFormat, makingForFormat, phaseForStage, stagesFor } from './making';
import { useUiPrefs } from '@/lib/os/uiPrefs';
import { GuideSetup } from '@/components/guides/GuideSetup';
import type { GuideProfile } from '@/lib/guides/profile';
import w from './welcome.module.css';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { PillZone } from '@/components/island/PillZone';
import { PlainButton } from '@/components/ui/PlainButton';

type Step = 'craft' | 'guide' | 'why' | 'project';

const PATHS = [
  { id: 'make', icon: Clapperboard, title: 'Make something', body: 'Start a project: a film, an album, a book, a game, a brand, a show. The suite grows with it, stage by stage.' },
  { id: 'work', icon: Briefcase, title: 'Find work', body: 'Roles people are hiring for, matched to your craft.', href: '/jobs' },
  { id: 'meet', icon: MessagesSquare, title: 'Meet other creatives', body: 'The Lounge: start here, the FAQ, craft talk and calls for collaborators.', href: '/lounge' },
  { id: 'show', icon: Film, title: 'Show my work', body: 'Put finished work on your portfolio so the people you want to work with can find you.', href: '/portfolio/manage' },
] as const;

/** One choice in a radio group: the kind of work, and where it is now. */
function Choice({ checked, disabled, className, onClick, children }: { checked: boolean; disabled?: boolean; className: string; onClick: () => void; children: React.ReactNode }) {
  return <PlainButton type="button" role="radio" aria-checked={checked} className={className} disabled={disabled} onClick={onClick}>{children}</PlainButton>;
}

/** How many of the format's first brief questions to ask up front. */
const FIRST_QUESTIONS = 3;

export default function WelcomePage() {
  useOSGate();
  const router = useRouter();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { setActiveProject } = useProject();
  const me = useCurrentUser().user;

  const [step, setStep] = useState<Step>('craft');
  const [craft, setCraft] = useState<string | null>(null);
  const [savingCraft, setSavingCraft] = useState(false);

  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('Feature');
  const [logline, setLogline] = useState('');
  const [answers, setAnswers] = useState<Answers>({});
  const [catalogue, setCatalogue] = useState<BriefQuestion[]>([]);
  const [creating, setCreating] = useState(false);
  const [stage, setStage] = useState('idea');
  const [making, setMaking] = useState<string | null>(null);
  const { formats } = useFormats();
  const { prefs, save: savePrefs } = useUiPrefs();

  // Where it is now, in the words of the work: a film keeps its shoot, everything else reads idea · making · finishing · sharing.
  const rules = findFormat(formats, format)?.rules ?? null;
  const stages = stagesFor(format, rules);
  const kind = MAKING.find((k) => k.id === making) ?? null;

  const chooseMaking = (id: string) => {
    const k = MAKING.find((x) => x.id === id);
    if (!k) return;
    setMaking(id);
    const name = formatForMaking(k, formats);
    if (name) setFormat(name);
    setStage('idea');
  };
  // A kind chosen before the formats list arrived takes its format once the list is there.
  useOnChange(formats.length, (n) => {
    const k = MAKING.find((x) => x.id === making);
    if (!n || !k || makingForFormat(format)?.id === k.id) return;
    const name = formatForMaking(k, formats);
    if (!name) return;
    setFormat(name);
    if (!stagesFor(name, findFormat(formats, name)?.rules).some((x) => x.id === stage)) setStage('idea');
  });
  // A format picked by hand moves the kind of work with it, and a stage that the new format does not have goes back to the start.
  const chooseFormat = (name: string) => {
    setFormat(name);
    const k = makingForFormat(name);
    if (k) setMaking(k.id);
    if (!stagesFor(name, findFormat(formats, name)?.rules).some((x) => x.id === stage)) setStage('idea');
  };

  useOnChange(me?.role, (role) => { if (role) setCraft((c) => c ?? role); });
  useEffect(() => { loadQuestions().then(setCatalogue).catch(() => setCatalogue([])); }, []);

  // The format's first development questions, in the catalogue's order.
  const questions = useMemo(
    () => visibleQuestions(catalogue, answers, format).filter((q) => q.phase === 'development').slice(0, FIRST_QUESTIONS),
    [catalogue, answers, format],
  );

  const saveCraft = async () => {
    const user = await awaitOSUser();
    if (!user) { toast('Sign in first', 'error'); return; }
    if (craft !== (me?.role ?? null)) {
      setSavingCraft(true);
      const error = await setMyCraft(user.id, craft).then(() => null, (e: unknown) => e);
      setSavingCraft(false);
      if (error) { toast('Could not save your craft — you can set it on your profile later', 'error'); }
    }
    setStep('guide');
  };

  const saveGuide = async (p: GuideProfile) => {
    try {
      await savePrefs({ guide: p });
      setStep('why');
    } catch {
      toast('Could not save that — you can set it from any project’s guide', 'error');
    }
  };

  const answer = (q: BriefQuestion, v: BriefValue | null) =>
    setAnswers((a) => { const next = { ...a }; if (v == null) delete next[q.key]; else next[q.key] = v; return next; });

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || creating) return;
    const user = await awaitOSUser();
    if (!user) { toast('Sign in first', 'error'); return; }
    // Only answers to questions still asked for the chosen format are saved;
    // say so before discarding any, and let the person back out.
    const { kept, dropped } = splitAnswers(answers, questions, catalogue);
    if (dropped.length > 0) {
      const ok = await confirm({
        title: 'Some answers don’t apply',
        message: `These answers are for questions that aren’t asked for ${format}, so they won’t be saved: ${dropped.map((d) => d.label).join(', ')}.`,
        confirmLabel: 'CLEAR THEM & CREATE',
        cancelLabel: 'GO BACK',
        danger: false,
      });
      if (!ok) return;
      setAnswers(kept);
    }
    setCreating(true);
    try {
      const phase = phaseForStage(stages, stage, rules);
      const { project, unsaved, href } = await startProject(user.id, { title: title.trim(), format, logline: logline.trim(), answers: kept, status: PHASE_STATUS[phase] });
      setActiveProject(project as never);
      toast(unsaved ? 'Project created — some answers didn’t save; add them on the project page' : `“${project.title}” is ready`, unsaved ? 'info' : 'success');
      router.push(href);
    } catch {
      toast('Could not create the project', 'error');
      setCreating(false);
    }
  };

  const stepNo = ['craft', 'guide', 'why', 'project'].indexOf(step) + 1;

  return (
    <div className={w.page}>
      <div className={w.frame}>
        <p className={w.eyebrow}>Welcome to the cavern · step {stepNo} of 4</p>

        {step === 'craft' && (
          <section aria-labelledby="welcome-craft">
            <h1 id="welcome-craft" className={w.title}>What do you do?</h1>
            <p className={w.lead}>Your craft goes on your profile. Jobs are matched to it, and the people you want to work with can find you by it.</p>
            <div className={w.field}>
              <CraftPicker id="welcome-craft-picker" label="Your craft" value={craft} onChange={setCraft} placeholder="Choose your craft" noneLabel="Not sure yet" />
            </div>
            <div className={w.actions}>
              <Button onClick={saveCraft} isLoading={savingCraft} disabled={savingCraft}>Continue <ArrowRight size={14} aria-hidden /></Button>
              <PlainButton type="button" className={w.skip} onClick={() => setStep('guide')}>Skip this step</PlainButton>
            </div>
          </section>
        )}

        {step === 'guide' && (
          <section aria-labelledby="welcome-guide">
            <h1 id="welcome-guide" className={w.title}>How do you work?</h1>
            <p className={w.lead}>Every project gets a guide. These answers set how much it explains and how it paces the work — every step walked through for a first project, a checklist for a seasoned team. Change them any time.</p>
            <GuideSetup initial={prefs.guide} onSave={saveGuide} idPrefix="welcome-guide"
              saveLabel={<>Continue <ArrowRight size={14} aria-hidden /></>} onCancel={() => setStep('why')} cancelLabel="Skip this step" />
            <div className={w.actions}>
              <PlainButton type="button" className={w.skip} onClick={() => setStep('craft')}><ArrowLeft size={12} aria-hidden /> Back</PlainButton>
            </div>
          </section>
        )}

        {step === 'why' && (
          <section aria-labelledby="welcome-why">
            <h1 id="welcome-why" className={w.title}>What brings you here?</h1>
            <p className={w.lead}>Pick one to start. Everything else stays a click away.</p>
            <ul className={w.paths}>
              {PATHS.map((p) => {
                const Icon = p.icon;
                const inner = (
                  <>
                    <span className={w.pathIcon} aria-hidden><Icon size={16} /></span>
                    <span className={w.pathText}>
                      <span className={w.pathTitle}>{p.title}</span>
                      <span className={w.pathBody}>{p.body}</span>
                    </span>
                    <ArrowRight size={14} className={w.pathArrow} aria-hidden />
                  </>
                );
                return (
                  <PillZone key={p.id} descriptor={{ module: 'welcome', title: p.title, fields: [{ label: 'Start', value: p.body }], actions: [{ id: `welcome-${p.id}`, slot: 'create', label: `→ ${p.title}`, onClick: () => { if ('href' in p) router.push(p.href); else setStep('project'); } }] }}>
                  <li>
                    {'href' in p
                      ? <Link href={p.href} className={w.path}>{inner}</Link>
                      : <PlainButton type="button" className={w.path} onClick={() => setStep('project')}>{inner}</PlainButton>}
                  </li>
                  </PillZone>
                );
              })}
            </ul>
            <div className={w.actions}>
              <PlainButton type="button" className={w.skip} onClick={() => setStep('guide')}><ArrowLeft size={12} aria-hidden /> Back</PlainButton>
            </div>
          </section>
        )}

        {step === 'project' && (
          <section aria-labelledby="welcome-project">
            <h1 id="welcome-project" className={w.title}>What are you making?</h1>
            <p className={w.lead}>Pick the kind of work. The project takes its shape from it: its stages, its first questions and the tools it opens with. Everything can change later.</p>
            <div className={w.kinds} role="radiogroup" aria-labelledby="welcome-project">
              {MAKING.map((k) => (
                <Choice key={k.id} checked={making === k.id} className={w.kind} disabled={creating} onClick={() => chooseMaking(k.id)}>
                  <span className={w.kindLabel}>{k.label}</span>
                  <span className={w.kindHint}>{k.hint}</span>
                </Choice>
              ))}
            </div>
            {kind && (
            <form onSubmit={create} className={w.form} style={{ marginTop: 24 }}>
              <Input autoFocus label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A working title is fine" required />
              <FormatPicker value={format} onChange={chooseFormat} />
              {stages.length > 0 && (
              <fieldset className={w.stage}>
                <legend className={w.stageLabel}>Where is it now?</legend>
                <div className={w.stageChips} role="radiogroup" aria-label="Where is it now?">
                  {stages.map((x) => (
                    <Choice key={x.id} checked={stage === x.id} className={w.stageChip} disabled={creating} onClick={() => setStage(x.id)}>{x.label}</Choice>
                  ))}
                </div>
              </fieldset>
              )}
              <Textarea label={isFilmFormat(format) ? 'Logline (optional)' : 'In one sentence (optional)'} value={logline} onChange={(e) => setLogline(e.target.value)} placeholder={kind.pitch} rows={2} />
              {questions.length > 0 && (
                <div className={w.brief}>
                  <h2 className={w.briefTitle}>A few quick choices <span className={w.optional}>(optional)</span></h2>
                  <div className={w.questions}>
                    {questions.map((q) => (
                      <Question key={q.key} q={q} value={answers[q.key]} disabled={creating} onAnswer={(v) => answer(q, v)} />
                    ))}
                  </div>
                </div>
              )}
              <div className={w.actions}>
                <Button type="submit" isLoading={creating} disabled={creating || !title.trim()}>
                  {logline.trim().length >= 10 ? (isFilmFormat(format) ? 'Create & start writing' : 'Create & start') : 'Create project'} <ArrowRight size={14} aria-hidden />
                </Button>
              </div>
            </form>
            )}
            <div className={w.actions}>
              <PlainButton type="button" className={w.skip} onClick={() => setStep('why')}><ArrowLeft size={12} aria-hidden /> Back</PlainButton>
            </div>
          </section>
        )}

        <p className={w.later}>
          <Link href="/projects">Skip for now</Link> — you can start a project or change your craft any time.
        </p>
      </div>
    </div>
  );
}
