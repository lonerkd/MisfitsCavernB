'use client';

// /admin/brief-questions — the questions every project's brief asks
// (public.brief_questions): a phase, the words, and the choices or the number
// range. Admins add and remove them without a deploy. Removing one deletes
// every project's answer to it, so the page says how many before it asks (and
// the database writes an audit-log entry). Admins also edit a question's words,
// reorder questions inside a phase, and set what each choice implies for the
// suite (`implies`, `detect`) and when a question is asked (`ask_when`).

import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useLoad } from '@/lib/hooks/useLoad';
import { loadQuestions, resetQuestions } from '@/lib/brief';
import { addQuestion, countAnswers, loadRuleVocab, moveQuestion, removeOption, removeQuestion, updateQuestion } from '@/lib/supabase/admin-brief';
import { BriefQuestionRow, type QuestionPatch } from '@/components/admin/BriefQuestionRow';
import type { RuleVocab } from '@/lib/brief/rules';
import { BRIEF_KINDS, BRIEF_PHASES, checkQuestion, type QuestionInput } from '@/lib/brief/check';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Select } from '@/components/ui/Select';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

const field: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: '8px 12px', color: 'var(--fg-strong)', fontSize: 14 };
const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--fg-muted)' };
const EMPTY: QuestionInput = { key: '', phase: 'development', label: '', hint: '', kind: 'one', optionsText: '', unit: '', min: '', max: '' };

export default function AdminBriefQuestionsPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const loaded = useLoad('brief-questions', async () => { resetQuestions(); return loadQuestions(); });
  const waiting = useLoadingHold(loaded.loading && !loaded.data);
  const questions = useMemo(() => loaded.data ?? [], [loaded.data]);
  const [draft, setDraft] = useState<QuestionInput>({ ...EMPTY });
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const vocabLoad = useLoad('brief-rule-vocab', loadRuleVocab);
  // Unknown until read: a name is then only checked for its shape, never refused for a catalogue we could not load.
  const vocab: RuleVocab = vocabLoad.data ?? {};

  const add = async () => {
    const checked = checkQuestion(draft, questions.map((q) => q.key));
    if (!checked.ok) { toast(checked.error, 'error'); return; }
    setBusy(true);
    const error = await addQuestion(checked.value, questions.length + 1);
    setBusy(false);
    if (error) { toast(`Could not add it: ${error}`, 'error'); return; }
    toast('Question added', 'success');
    setDraft({ ...EMPTY });
    loaded.reload();
  };

  const remove = async (key: string, text: string) => {
    const answers = await countAnswers(key);
    const warn = answers == null
      ? 'We could not count the answers. Removing it deletes every project’s answer to it.'
      : answers === 0 ? 'No project has answered it yet.'
      : `This deletes ${answers} project ${answers === 1 ? 'answer' : 'answers'} to it. It cannot be undone.`;
    if (!(await confirm({ title: `Remove “${text}”?`, message: warn, confirmLabel: 'Remove' }))) return;
    const error = await removeQuestion(key);
    if (error) { toast(`Could not remove it: ${error}`, 'error'); return; }
    toast('Question removed', 'success');
    loaded.reload();
  };

  const move = async (key: string, direction: -1 | 1) => {
    setMoving(true);
    const error = await moveQuestion(key, direction);
    setMoving(false);
    if (error) { toast(`Could not move it: ${error}`, 'error'); return; }
    loaded.reload();
  };

  const removeChoice = async (key: string, optionId: string, optionLabel: string) => {
    const answers = await countAnswers(key, optionId);
    const warn = answers == null
      ? 'We could not count the answers. Projects that chose it lose that choice.'
      : answers === 0 ? 'No project has chosen it.'
      : `This clears ${answers} project ${answers === 1 ? 'answer' : 'answers'} that chose it (a project that picked several keeps its other choices). It cannot be undone.`;
    if (!(await confirm({ title: `Remove the option “${optionLabel}”?`, message: warn, confirmLabel: 'Remove option' }))) return;
    const { error, cleared } = await removeOption(key, optionId);
    if (error) { toast(`Could not remove it: ${error}`, 'error'); return; }
    toast(cleared ? `Option removed; ${cleared} ${cleared === 1 ? 'answer' : 'answers'} cleared` : 'Option removed', 'success');
    loaded.reload();
  };

  const save = async (key: string, patch: QuestionPatch) => {
    const current = questions.find((q) => q.key === key);
    // A question moved to another phase goes to the end of it.
    const position = current && current.phase !== patch.phase
      ? Math.max(0, ...questions.filter((q) => q.phase === patch.phase).map((q) => q.position)) + 10
      : undefined;
    const error = await updateQuestion(key, position == null ? patch : { ...patch, position });
    if (!error) loaded.reload();
    return error;
  };

  const isNumber = draft.kind === 'number';

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 24px', maxWidth: '60ch' }}>What every project’s brief asks, phase by phase. New questions appear on every project. Edit a question to set what each answer implies and when it is asked.</p>

      <form onSubmit={(e) => { e.preventDefault(); void add(); }} aria-label="Add a question" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 32 }}>
        <label style={label}>Question
          <input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} maxLength={120} style={{ ...field, minWidth: 280 }} />
        </label>
        <label style={label}>Hint (optional)
          <input value={draft.hint} onChange={(e) => setDraft({ ...draft, hint: e.target.value })} maxLength={300} style={{ ...field, minWidth: 220 }} />
        </label>
        <label style={label}>Phase
          <Select value={draft.phase} onChange={(e) => setDraft({ ...draft, phase: e.target.value as QuestionInput['phase'] })} size="sm">{BRIEF_PHASES.map((p) => <option key={p} value={p}>{p}</option>)}</Select>
        </label>
        <label style={label}>Answer is
          <Select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as QuestionInput['kind'] })} size="sm">
            {BRIEF_KINDS.map((k) => <option key={k} value={k}>{k === 'one' ? 'one choice' : k === 'many' ? 'several choices' : 'a number'}</option>)}
          </Select>
        </label>
        {isNumber ? (
          <>
            <label style={label}>Lowest<input type="number" value={draft.min} onChange={(e) => setDraft({ ...draft, min: e.target.value })} style={{ ...field, width: 90 }} /></label>
            <label style={label}>Highest<input type="number" value={draft.max} onChange={(e) => setDraft({ ...draft, max: e.target.value })} style={{ ...field, width: 90 }} /></label>
            <label style={label}>Unit (optional)<input value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} maxLength={20} style={{ ...field, width: 110 }} /></label>
          </>
        ) : (
          <label style={label}>Options, one per line
            <textarea value={draft.optionsText} onChange={(e) => setDraft({ ...draft, optionsText: e.target.value })} rows={4} style={{ ...field, minWidth: 220, resize: 'vertical' }} />
          </label>
        )}
        <Button type="submit" disabled={busy}><Plus size={14} aria-hidden /> {busy ? 'Adding…' : 'Add question'}</Button>
      </form>

      {loaded.error ? (
        <p role="alert" style={{ color: 'var(--danger)' }}>Could not load the questions. <Button type="button" onClick={loaded.reload} variant="ghost" size="sm">Try again</Button></p>
      ) : waiting ? (
        <SkeletonList label="Loading the brief questions" rows={5} height={44} />
      ) : (
        BRIEF_PHASES.map((phase) => {
          const inPhase = questions.filter((q) => q.phase === phase).sort((a, b) => a.position - b.position || a.key.localeCompare(b.key));
          if (!inPhase.length) return null;
          return (
            <section key={phase} aria-label={phase} style={{ marginBottom: 24 }}>
              <h2 style={{ fontSize: 13, fontWeight: 700, color: 'var(--fg-muted)', textTransform: 'capitalize', margin: '0 0 8px' }}>{phase}</h2>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {inPhase.map((q, i) => (
                  <BriefQuestionRow key={q.key} q={q} all={questions} vocab={vocab} first={i === 0} last={i === inPhase.length - 1} moving={moving}
                    onMove={(d) => void move(q.key, d)} onRemove={() => void remove(q.key, q.label)} onRemoveOption={(id, text) => removeChoice(q.key, id, text)} onSave={(patch) => save(q.key, patch)} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </>
  );
}
