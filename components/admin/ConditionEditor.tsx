'use client';

// Build a rule's "done when" from pickers, no typing of facts (Admin › Path). A flat list of clauses joined by "all of" or
// "any of": a count compared with a number, another count or a share of it, a yes-or-no fact, a word fact. A condition
// with deeper nesting is shown in words and edited as JSON, checked before it can be saved.

import React, { useState } from 'react';
import { COUNT_FACTS, FLAG_FACTS, WORD_FACTS, checkCondition } from '@/lib/os/rules/check';
import { describeCondition } from '@/lib/os/rules/describe';
import type { Condition, CountFact, Fact, FlagFact, WordFact } from '@/lib/os/rules/condition';
import { FACT_SOURCES } from '@/lib/os/fact-sources';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

type Clause = { op: 'gt' | 'gte' | 'eq' | 'share' | 'is' | 'in'; fact: string; value: string; of: string };
type Flat = { mode: 'all' | 'any'; clauses: Clause[] };

const OPS: { id: Clause['op']; label: string }[] = [
  { id: 'gt', label: 'is more than' }, { id: 'gte', label: 'is at least' }, { id: 'eq', label: 'is exactly' },
  { id: 'share', label: 'is at least this percent of' }, { id: 'is', label: 'is' }, { id: 'in', label: 'is one of' },
];
const name = (f: string) => FACT_SOURCES.signals[f as Fact]?.means ?? f;
const sel: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: '6px 8px', color: 'var(--fg-strong)', fontSize: 13, maxWidth: 260 };

function toClause(c: Condition): Clause | null {
  switch (c.op) {
    case 'gt': case 'gte': case 'eq': return typeof c.value === 'object' ? null : { op: c.op, fact: c.fact, value: String(c.value), of: '' };
    case 'share': return { op: 'share', fact: c.fact, value: String(c.percent), of: c.of };
    case 'is': return { op: 'is', fact: c.fact, value: c.value ? 'yes' : 'no', of: '' };
    case 'in': return { op: 'in', fact: c.fact, value: c.values.join(', '), of: '' };
    default: return null;
  }
}

/** The condition as a flat list, or null when it nests deeper than the pickers show. */
export function toFlat(c: Condition): Flat | null {
  if (c.op === 'all' || c.op === 'any') {
    const clauses = c.of.map(toClause);
    return clauses.every(Boolean) ? { mode: c.op, clauses: clauses as Clause[] } : null;
  }
  const one = toClause(c);
  return one ? { mode: 'all', clauses: [one] } : null;
}

export function fromFlat(f: Flat): unknown {
  const leaves = f.clauses.map((c): unknown => {
    switch (c.op) {
      case 'share': return { op: 'share', fact: c.fact, of: c.of, percent: Number(c.value) };
      case 'is': return { op: 'is', fact: c.fact, value: c.value === 'yes' };
      case 'in': return { op: 'in', fact: c.fact, values: c.value.split(',').map((w) => w.trim()).filter(Boolean) };
      default: return { op: c.op, fact: c.fact, value: COUNT_FACTS.includes(c.value as CountFact) ? c.value : Number(c.value) };
    }
  });
  return leaves.length === 1 ? leaves[0] : { op: f.mode, of: leaves };
}

export function ConditionEditor({ value, onChange }: { value: Condition; onChange: (c: Condition | null, error: string | null) => void }) {
  const [flat, setFlat] = useState<Flat | null>(() => toFlat(value));
  const [json, setJson] = useState(() => JSON.stringify(value, null, 2));
  const [error, setError] = useState<string | null>(null);

  const emit = (raw: unknown) => {
    const r = checkCondition(raw);
    setError(r.ok ? null : r.error);
    onChange(r.ok ? r.value : null, r.ok ? null : r.error);
    return r;
  };
  const update = (next: Flat) => { setFlat(next); emit(fromFlat(next)); };
  const setClause = (i: number, patch: Partial<Clause>) => update({ ...flat!, clauses: flat!.clauses.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const defaults = (op: Clause['op']): Partial<Clause> =>
    op === 'is' ? { fact: FLAG_FACTS[0], value: 'yes', of: '' } : op === 'in' ? { fact: WORD_FACTS[0], value: 'link, public', of: '' } : op === 'share' ? { fact: COUNT_FACTS[0], value: '80', of: COUNT_FACTS[0] } : { fact: COUNT_FACTS[0], value: '1', of: '' };
  const factsFor = (op: Clause['op']): string[] => (op === 'is' ? FLAG_FACTS : op === 'in' ? WORD_FACTS : COUNT_FACTS);

  if (!flat) {
    return (
      <div style={{ display: 'grid', gap: 6 }}>
        <p style={{ fontSize: 12, color: 'var(--fg-muted)', margin: 0 }}>Done when: {describeCondition(value)}. It nests deeper than the pickers show, so edit it as JSON.</p>
        <textarea aria-label="Done when, as JSON" rows={8} value={json} style={{ ...sel, maxWidth: 'none', fontFamily: 'var(--mono)', fontSize: 12 }}
          onChange={(e) => { setJson(e.target.value); try { emit(JSON.parse(e.target.value)); } catch { setError('That is not valid JSON.'); onChange(null, 'That is not valid JSON.'); } }} />
        {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 12, margin: 0 }}>{error}</p>}
      </div>
    );
  }
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {flat.clauses.length > 1 && (
        <label style={{ fontSize: 12, color: 'var(--fg-muted)', display: 'flex', alignItems: 'center', gap: 8 }}>It is done when{' '}
          <Select size="sm" style={{ width: 220 }} aria-label="Join the conditions with" value={flat.mode} onChange={(e) => update({ ...flat, mode: e.target.value as 'all' | 'any' })}>
            <option value="all">all of these hold</option><option value="any">any of these holds</option>
          </Select>
        </label>
      )}
      {flat.clauses.map((c, i) => (
        <div key={i} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <Select size="sm" style={{ flex: '1 1 240px', maxWidth: 420 }} aria-label="Fact" value={c.fact} onChange={(e) => setClause(i, { fact: e.target.value })}>
            {factsFor(c.op).map((f) => <option key={f} value={f}>{name(f)}</option>)}
          </Select>
          <Select size="sm" style={{ width: 200 }} aria-label="Compared how" value={c.op} onChange={(e) => setClause(i, { op: e.target.value as Clause['op'], ...defaults(e.target.value as Clause['op']) })}>
            {OPS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </Select>
          {c.op === 'is' ? (
            <Select size="sm" style={{ width: 90 }} aria-label="Yes or no" value={c.value} onChange={(e) => setClause(i, { value: e.target.value })}><option value="yes">yes</option><option value="no">no</option></Select>
          ) : c.op === 'share' ? (
            <>
              <Input size="sm" aria-label="Percent" type="number" min={1} max={100} value={c.value} style={{ width: 80 }} onChange={(e) => setClause(i, { value: e.target.value })} />
              <Select size="sm" style={{ flex: '1 1 200px', maxWidth: 320 }} aria-label="Of this count" value={c.of} onChange={(e) => setClause(i, { of: e.target.value })}>{COUNT_FACTS.map((f) => <option key={f} value={f}>{name(f)}</option>)}</Select>
            </>
          ) : c.op === 'in' ? (
            <Input size="sm" style={{ flex: '1 1 240px', maxWidth: 420 }} aria-label="Words" value={c.value} onChange={(e) => setClause(i, { value: e.target.value })} />
          ) : (
            <>
              <Input size="sm" aria-label="A number" type="number" min={0} value={COUNT_FACTS.includes(c.value as CountFact) ? '' : c.value} placeholder="number" style={{ width: 100 }} onChange={(e) => setClause(i, { value: e.target.value })} />
              <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>or</span>
              <Select size="sm" style={{ flex: '1 1 200px', maxWidth: 320 }} aria-label="Another count" value={COUNT_FACTS.includes(c.value as CountFact) ? c.value : ''} onChange={(e) => setClause(i, { value: e.target.value || '1' })}>
                <option value="">another count…</option>{COUNT_FACTS.map((f) => <option key={f} value={f}>{name(f)}</option>)}
              </Select>
            </>
          )}
          {flat.clauses.length > 1 && <Button type="button" variant="quiet" size="sm" onClick={() => update({ ...flat, clauses: flat.clauses.filter((_, j) => j !== i) })}>Remove</Button>}
        </div>
      ))}
      <div><Button type="button" variant="quiet" size="sm" onClick={() => update({ ...flat, clauses: [...flat.clauses, { op: 'gt', fact: COUNT_FACTS[0], value: '0', of: '' }] })}>Add a condition</Button></div>
      {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 12, margin: 0 }}>{error}</p>}
    </div>
  );
}

export type { FlagFact, WordFact };
