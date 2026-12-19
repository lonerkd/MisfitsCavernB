'use client';
import React, { useEffect, useRef, useState } from 'react';
import { INTERVIEW_QUESTIONS, answeredCount, firstUnanswered, isComplete, writesPlaces, buildSkeleton, type InterviewAnswers, type SkeletonScene } from '@/lib/story/interview';
import { interviewQuestions } from '@/lib/story/interview-forms';
import { defaultStructure, getStructure } from '@/lib/story/structures';
import { FORM_WORDS } from '@/lib/story/forms';
import { StructurePicker } from '@/components/story/StructurePicker';
import { getInterview, saveInterview } from '@/lib/supabase/story';
import type { StoryChoice } from '@/lib/story/useStoryChoice';
import { useToast } from '@/components/ui/Toast';
import { ProgressBar } from '@/components/ui/ProgressBar';

const field: React.CSSProperties = { background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: 10, width: '100%', font: 'inherit' };
const primary: React.CSSProperties = { padding: '8px 14px', borderRadius: 8, border: 'none', background: 'var(--accent)', color: 'var(--on-accent)', cursor: 'pointer', fontWeight: 600 };
const quiet: React.CSSProperties = { padding: '8px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg)', cursor: 'pointer' };

type Saved = 'idle' | 'saving' | 'saved';

/**
 * A guided path from idea to skeleton, one question at a time, each with the reason it is asked.
 * Answers save to the project (resumable); the skeleton is applied to the script by the caller.
 */
export function StoryInterview({ projectId, choice, onApply, scriptFormat }: { projectId: string; choice: StoryChoice; onApply: (scenes: SkeletonScene[]) => void; /** The script's reading format: a screenplay's skeleton has places to fill in, other formats have headings. */ scriptFormat?: string | null }) {
  const { toast } = useToast();
  const [answers, setAnswers] = useState<Partial<InterviewAnswers>>({ turningPoints: [] });
  // The project's one choice, shared with the Outline. Never chosen reads as the form's first structure (three-act for film).
  const structureId = choice.shown ?? defaultStructure(choice.form);
  const questions = interviewQuestions(choice.form);
  const words = FORM_WORDS[choice.form];
  const firstStructure = choice.loaded && choice.stored === null ? structureId : undefined;
  const { noteSaved } = choice;
  const [step, setStep] = useState(0); // 0..n-1 a question, n the review
  const [loaded, setLoaded] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [saved, setSaved] = useState<Saved>('idle');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const dirty = useRef(false);
  // Counts this person's changes: a save only clears "dirty" when nothing was typed after it started.
  const revision = useRef(0);
  const last = INTERVIEW_QUESTIONS.length;

  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    getInterview(projectId).then((r) => {
      if (!alive) return;
      if (r) { setAnswers({ turningPoints: [], ...r.answers }); setStep(Math.min(firstUnanswered(r.answers), last)); }
      setLoadError(null);
      setLoaded(true);
      // Unread answers are never shown as empty ones: typing over them would replace what is stored.
    }, (e) => { if (alive) { const message = e instanceof Error ? e.message : 'Could not load the interview'; toast(message, 'error'); setLoadError(message); } });
    return () => { alive = false; };
  }, [projectId, toast, last, attempt]);

  // Save a moment after the last change. Only a change by this person is saved, never the load itself.
  useEffect(() => {
    if (!loaded || !dirty.current || readOnly || !projectId) return;
    setSaved('saving');
    const t = setTimeout(() => {
      const sent = revision.current;
      saveInterview(projectId, answers, firstStructure).then(
        () => { if (revision.current === sent) { dirty.current = false; setSaved('saved'); } noteSaved({ structureId: firstStructure, answered: answeredCount(answers) > 0 }); },
        (e) => {
          setSaved('idle');
          setReadOnly(true);
          toast(`Not saved: ${e instanceof Error ? e.message : 'unknown error'}. Only the project owner can change the interview.`, 'error');
        },
      );
    }, 600);
    return () => clearTimeout(t);
  }, [projectId, firstStructure, answers, loaded, readOnly, toast, noteSaved]);

  const pickStructure = (id: string) => {
    choice.choose(id).catch((e) => toast(`Structure not saved: ${e instanceof Error ? e.message : 'unknown error'}. Only the project owner can change it.`, 'error'));
  };

  const change = (next: Partial<InterviewAnswers>) => { dirty.current = true; revision.current += 1; setAnswers((a) => ({ ...a, ...next })); };

  if (!projectId) return <p style={{ color: 'var(--fg-muted)' }}>The interview belongs to a project. Open a script that is part of a project to use it.</p>;
  if (loadError || choice.error) {
    return (
      <div role="alert" style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
        <p style={{ margin: 0, color: 'var(--fg-muted)' }}>Could not load the interview: {loadError ?? choice.error}</p>
        <button type="button" style={quiet} onClick={() => { setLoadError(null); setAttempt((n) => n + 1); choice.retry(); }}>Retry</button>
      </div>
    );
  }
  if (!loaded || !choice.loaded) return <p style={{ color: 'var(--fg-muted)' }}>Loading the interview…</p>;

  const complete = isComplete(answers);
  const structure = getStructure(structureId) ?? getStructure('none')!;
  const skeleton = complete ? buildSkeleton(answers, structure.beats) : [];
  const q = questions[step];
  const done = answeredCount(answers);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Story interview</h2>
        <span aria-live="polite" style={{ fontSize: 11, color: 'var(--fg-muted)' }}>
          {readOnly ? 'Read only' : saved === 'saving' ? 'Saving…' : saved === 'saved' ? 'Saved' : ''}
        </span>
      </div>
      <ProgressBar value={done} max={last} label="Interview progress" />
      <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
        {step < last ? `Question ${step + 1} of ${last}` : 'Review'} · {done} of {last} answered{readOnly ? ' · you can read this, only the owner can change it' : ''}
      </div>

      {step < last ? (
        <>
          <label style={{ display: 'grid', gap: 6 }}>
            <span style={{ fontWeight: 600 }}>{q.question}</span>
            {q.id === 'turningPoints' ? (
              <textarea
                value={(answers.turningPoints ?? []).join('\n')}
                onChange={(e) => change({ turningPoints: e.target.value.split('\n') })}
                rows={6} placeholder={q.placeholder} readOnly={readOnly} style={field}
              />
            ) : (
              <textarea
                value={(answers[q.id] as string | undefined) ?? ''}
                onChange={(e) => change({ [q.id]: e.target.value } as Partial<InterviewAnswers>)}
                rows={3} placeholder={q.placeholder} readOnly={readOnly} style={field}
              />
            )}
          </label>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}><strong>Why we ask:</strong> {q.why}</p>
        </>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          <label style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontWeight: 600 }}>Structure to lay the story over</span>
            <StructurePicker value={structureId} onChange={pickStructure} form={choice.form} />
            <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{structure.description}</span>
          </label>
          {complete ? (
            <>
              <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 4, fontSize: 13 }}>
                {skeleton.map((s) => <li key={s.beat}><strong>{s.beat}</strong>: {s.title}</li>)}
              </ol>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>
                {writesPlaces(scriptFormat, choice.form)
                  ? <>Each becomes a scene heading in your script with its beat in a note; you replace &ldquo;TBD&rdquo; with the real place.</>
                  : <>Each becomes a {words.unit} heading in your script with its beat in a note.</>}
                {' '}Nothing you have written is changed, and a beat already in the script is skipped.
              </p>
              <div><button type="button" style={primary} onClick={() => onApply(skeleton)}>Add {skeleton.length} {skeleton.length === 1 ? words.unit : words.units} to the script</button></div>
            </>
          ) : (
            <p style={{ margin: 0, color: 'var(--fg-muted)' }}>Answer every question to build the skeleton ({last - done} left).</p>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
        <button type="button" style={quiet} disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</button>
        {step < last && <button type="button" style={primary} onClick={() => setStep((s) => s + 1)}>{step === last - 1 ? 'Review' : 'Next'}</button>}
      </div>
    </div>
  );
}
