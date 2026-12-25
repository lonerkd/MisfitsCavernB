'use client';

// One question on /admin/brief-questions: its place in the phase (up / down
// buttons, real buttons so the keyboard moves a question too), an Edit panel
// (the words, when it is asked, and per option what it implies and how a
// script shows it) and Remove. The checks are lib/brief/rules.ts; the save and
// the move are the page's, which says whether the database took them.

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { BriefOption, BriefQuestion } from '@/lib/brief/core';
import { BRIEF_PHASES, NUMBER_KEYS, ONE_ANSWER_KEYS, canBecomeNumber, checkQuestion } from '@/lib/brief/check';
import {
  checkAskWhen, checkOptionLabel, checkOptionRules, checkWords, draftFromAskWhen, draftFromOption, newOptionId,
  type AskWhenDraft, type OptionRulesDraft, type RuleVocab,
} from '@/lib/brief/rules';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useToast } from '@/components/ui/Toast';
import { Select } from '@/components/ui/Select';
import { IconButton } from '@/components/ui/IconButton';

const field: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: '8px 12px', color: 'var(--fg-strong)', fontSize: 14 };
const labelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--fg-muted)' };

export type QuestionPatch = { label: string; hint: string; phase: string; options: unknown[]; ask_when: Record<string, unknown>; kind?: BriefQuestion['kind']; unit?: string | null; min_value?: number | null; max_value?: number | null };

export function BriefQuestionRow({ q, all, vocab, first, last, moving, onMove, onRemove, onRemoveOption, onSave }: {
  q: BriefQuestion;
  all: BriefQuestion[];
  vocab: RuleVocab;
  first: boolean;
  last: boolean;
  moving: boolean;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  /** Asks, then removes one option and clears the answers that chose it; the page says whether it happened. */
  onRemoveOption: (optionId: string, label: string) => Promise<void>;
  onSave: (patch: QuestionPatch) => Promise<string | null>;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [label, setLabel] = useState(q.label);
  const [hint, setHint] = useState(q.hint);
  const [when, setWhen] = useState<AskWhenDraft>(() => draftFromAskWhen(q.ask_when));
  const [phase, setPhase] = useState<string>(q.phase);
  const [kind, setKind] = useState(q.kind);
  const [rules, setRules] = useState<Record<string, OptionRulesDraft>>(() => Object.fromEntries(q.options.map((o) => [o.id, draftFromOption(o)])));
  const [optLabels, setOptLabels] = useState<Record<string, string>>(() => Object.fromEntries(q.options.map((o) => [o.id, o.label])));
  // Options typed in this panel and not saved yet; they take their id when saved.
  const [added, setAdded] = useState<{ tid: number; label: string }[]>([]);
  const [nextTid, setNextTid] = useState(1);
  const [range, setRange] = useState({ min: '', max: '', unit: '' });
  const choice = kind !== 'number';
  const kindChanges = q.kind === 'number' ? !NUMBER_KEYS.includes(q.key) : !ONE_ANSWER_KEYS.includes(q.key);
  const numberOffered = q.kind === 'number' || canBecomeNumber(q, all);

  const reset = () => {
    setLabel(q.label); setHint(q.hint); setPhase(q.phase); setKind(q.kind); setWhen(draftFromAskWhen(q.ask_when));
    setRules(Object.fromEntries(q.options.map((o) => [o.id, draftFromOption(o)])));
    setOptLabels(Object.fromEntries(q.options.map((o) => [o.id, o.label])));
    setAdded([]); setRange({ min: '', max: '', unit: '' });
  };

  const save = async () => {
    const words = checkWords(label, hint);
    if (!words.ok) { toast(words.error, 'error'); return; }
    const askWhen = checkAskWhen(when, all, q.key, vocab);
    if (!askWhen.ok) { toast(askWhen.error, 'error'); return; }
    // A new number needs its range, checked as on the add form; it has no options.
    let shape: Partial<QuestionPatch> = kind !== q.kind ? { kind } : {};
    if (kind === 'number' && q.kind !== 'number') {
      const made = checkQuestion({ key: q.key, phase: q.phase, label: words.value.label, hint: words.value.hint, kind, optionsText: '', ...range });
      if (!made.ok) { toast(made.error, 'error'); return; }
      shape = { kind, unit: made.value.unit, min_value: made.value.min_value, max_value: made.value.max_value };
    }
    if (kind !== 'number' && q.kind === 'number') shape = { kind, unit: null, min_value: null, max_value: null };
    const options: BriefOption[] = [];
    for (const o of choice ? q.options : []) {
      const text = checkOptionLabel(optLabels[o.id] ?? o.label);
      if (!text.ok) { toast(text.error, 'error'); return; }
      const checked = checkOptionRules({ ...o, label: text.value }, rules[o.id] ?? draftFromOption(o), vocab);
      if (!checked.ok) { toast(checked.error, 'error'); return; }
      options.push(checked.value);
    }
    for (const a of choice ? added : []) {
      const text = checkOptionLabel(a.label);
      if (!text.ok) { toast(text.error, 'error'); return; }
      options.push({ id: newOptionId(text.value, options.map((o) => o.id)), label: text.value });
    }
    const dupe = options.find((o, i) => options.findIndex((p) => p.label.toLowerCase() === o.label.toLowerCase()) !== i);
    if (dupe) { toast(`Two options are called “${dupe.label}”: make each one different.`, 'error'); return; }
    if (choice && q.kind === 'number' && options.length < 2) { toast('Give at least two options.', 'error'); return; }
    setSaving(true);
    const error = await onSave({ ...words.value, phase, options, ask_when: askWhen.value, ...shape });
    setSaving(false);
    if (error) { toast(`Could not save it: ${error}`, 'error'); return; }
    toast('Question saved', 'success');
    setAdded([]);
    setOpen(false);
  };

  const removeSaved = async (o: BriefOption) => {
    setRemoving(o.id);
    await onRemoveOption(o.id, o.label);
    setRemoving(null);
  };

  const setRule = (id: string, patch: Partial<OptionRulesDraft>) => setRules((r) => ({ ...r, [id]: { ...r[id], ...patch } }));

  return (
    <li style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '8px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14 }}>{q.label} <span style={{ color: 'var(--fg-muted)', fontSize: 12 }}>· {q.key} · {q.kind === 'number' ? `${q.min_value}–${q.max_value}${q.unit ? ` ${q.unit}` : ''}` : `${q.options.length} options`}</span></div>
          {q.hint && <div style={{ fontSize: 13, color: 'var(--fg-muted)' }}>{q.hint}</div>}
        </div>
        <IconButton label={`Move ${q.label} up`} disabled={first || moving} onClick={() => onMove(-1)} size="sm" tone="outline"><ArrowUp size={14} aria-hidden /></IconButton>
        <IconButton label={`Move ${q.label} down`} disabled={last || moving} onClick={() => onMove(1)} size="sm" tone="outline"><ArrowDown size={14} aria-hidden /></IconButton>
        <IconButton label={`Edit ${q.label}`} aria-expanded={open} onClick={() => { reset(); setOpen(!open); }} size="sm" tone="outline"><Pencil size={14} aria-hidden /></IconButton>
        <Button type="button" variant="danger" size="sm" aria-label={`Remove ${q.label}`} onClick={onRemove}><Trash2 size={14} aria-hidden /> Remove</Button>
      </div>

      {open && (
        <form aria-label={`Edit ${q.label}`} onSubmit={(e) => { e.preventDefault(); void save(); }} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 0 4px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <label style={labelStyle}>Question
              <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} style={{ ...field, minWidth: 280 }} />
            </label>
            <label style={labelStyle}>Hint (optional)
              <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={300} style={{ ...field, minWidth: 260 }} />
            </label>
            <label style={labelStyle}>Phase
              <Select value={phase} onChange={(e) => setPhase(e.target.value)} size="sm">{BRIEF_PHASES.map((p) => <option key={p} value={p}>{p}</option>)}</Select>
            </label>
            {kindChanges && (
              <label style={labelStyle}>Answer is
                <Select value={kind} onChange={(e) => setKind(e.target.value as BriefQuestion['kind'])} size="sm">
                  <option value="one">one choice</option>
                  <option value="many">several choices</option>
                  {numberOffered && <option value="number">a number</option>}
                </Select>
              </label>
            )}
            {kind === 'number' && q.kind !== 'number' && (
              <>
                <label style={labelStyle}>Lowest
                  <Input type="number" value={range.min} onChange={(e) => setRange({ ...range, min: e.target.value })} style={{ width: 90 }} />
                </label>
                <label style={labelStyle}>Highest
                  <Input type="number" value={range.max} onChange={(e) => setRange({ ...range, max: e.target.value })} style={{ width: 90 }} />
                </label>
                <label style={labelStyle}>Unit (optional)
                  <Input value={range.unit} onChange={(e) => setRange({ ...range, unit: e.target.value })} maxLength={20} style={{ width: 120 }} />
                </label>
              </>
            )}
          </div>

          <fieldset style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: 10, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <legend style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Ask only when (leave empty to ask every project)</legend>
            <label style={labelStyle}>Only for formats
              <input value={when.formats} onChange={(e) => setWhen({ ...when, formats: e.target.value })} placeholder="Feature film, Short" style={{ ...field, minWidth: 200 }} />
            </label>
            <label style={labelStyle}>Never for formats
              <input value={when.notFormats} onChange={(e) => setWhen({ ...when, notFormats: e.target.value })} placeholder="Podcast" style={{ ...field, minWidth: 200 }} />
            </label>
            <label style={labelStyle}>After an earlier answer, one line each: question_key: option, option
              <textarea value={when.answer} onChange={(e) => setWhen({ ...when, answer: e.target.value })} rows={2} placeholder="goal: festivals" style={{ ...field, minWidth: 260, resize: 'vertical' }} />
            </label>
            <label style={labelStyle}>Only for crafts (the owner sees every question)
              <Input value={when.roles} onChange={(e) => setWhen({ ...when, roles: e.target.value })} placeholder="Director, Editor" style={{ minWidth: 200 }} />
            </label>
            <label style={labelStyle}>Only when the project has, one line each: characters &gt;= 4
              <Textarea value={when.facts} onChange={(e) => setWhen({ ...when, facts: e.target.value })} rows={2} placeholder="shoot_days >= 1" style={{ minWidth: 260 }} />
            </label>
            <label style={labelStyle}>Skip after an earlier answer, one line each: question_key: option, option
              <Textarea value={when.notAnswer} onChange={(e) => setWhen({ ...when, notAnswer: e.target.value })} rows={2} placeholder="goal: private" style={{ minWidth: 260 }} />
            </label>
          </fieldset>

          {choice && q.options.map((o) => {
            const d = rules[o.id] ?? draftFromOption(o);
            return (
              <fieldset key={o.id} style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: 10, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <legend style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{o.label}</legend>
                <label style={labelStyle}>Option label
                  <input value={optLabels[o.id] ?? o.label} onChange={(e) => setOptLabels((l) => ({ ...l, [o.id]: e.target.value }))} maxLength={80} style={{ ...field, minWidth: 200 }} />
                </label>
                <label style={labelStyle}>Roles it calls for
                  <input value={d.crafts} onChange={(e) => setRule(o.id, { crafts: e.target.value })} placeholder="Gaffer, Electrician" style={{ ...field, minWidth: 200 }} />
                </label>
                <label style={labelStyle}>Breakdown categories
                  <input value={d.breakdown} onChange={(e) => setRule(o.id, { breakdown: e.target.value })} placeholder="props, vehicles" style={{ ...field, minWidth: 160 }} />
                </label>
                <label style={labelStyle}>Lounge channels
                  <input value={d.channels} onChange={(e) => setRule(o.id, { channels: e.target.value })} placeholder="dailies" style={{ ...field, minWidth: 140 }} />
                </label>
                <label style={labelStyle}>Pages per day
                  <input value={d.pagesPerDay} onChange={(e) => setRule(o.id, { pagesPerDay: e.target.value })} inputMode="decimal" style={{ ...field, width: 90 }} />
                </label>
                <label style={labelStyle}>Found in a script by these words
                  <input value={d.words} onChange={(e) => setRule(o.id, { words: e.target.value })} placeholder="fight, punch" style={{ ...field, minWidth: 220 }} />
                </label>
                <label style={labelStyle}>A character younger than
                  <input value={d.agesUnder} onChange={(e) => setRule(o.id, { agesUnder: e.target.value })} inputMode="numeric" style={{ ...field, width: 90 }} />
                </label>
                <span style={{ ...labelStyle, flexDirection: 'row', alignItems: 'center' }}>
                  <DiscSwitch compact hideState label="Night exteriors" text="Night exteriors" on={d.nightExteriors} onChange={(next) => setRule(o.id, { nightExteriors: next })} />
                </span>
                <Button type="button" variant="ghost" disabled={q.options.length <= 2 || removing !== null || saving} onClick={() => void removeSaved(o)} aria-label={`Remove option ${o.label}`}>
                  <Trash2 size={14} aria-hidden /> Remove option
                </Button>
              </fieldset>
            );
          })}

          {choice && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {added.map((a) => (
                <div key={a.tid} style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
                  <label style={labelStyle}>New option
                    <input value={a.label} onChange={(e) => setAdded((list) => list.map((x) => (x.tid === a.tid ? { ...x, label: e.target.value } : x)))} maxLength={80} style={{ ...field, minWidth: 200 }} />
                  </label>
                  <IconButton label="Discard new option" onClick={() => setAdded((list) => list.filter((x) => x.tid !== a.tid))} size="sm" tone="outline"><X size={14} aria-hidden /></IconButton>
                </div>
              ))}
              <div><Button type="button" variant="ghost" onClick={() => { setAdded((list) => [...list, { tid: nextTid, label: '' }]); setNextTid(nextTid + 1); }}><Plus size={14} aria-hidden /> Add option</Button></div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save question'}</Button>
            <Button type="button" variant="ghost" onClick={() => { reset(); setOpen(false); }}>Cancel</Button>
          </div>
        </form>
      )}
    </li>
  );
}
