// The Path's condition language (Project OS slice 2, BACKLOG 3.63): what a rule
// reads, as data. A condition is a small tree over the project's facts
// (`ProjectSignals`, described in ../fact-sources): compare a fact with a
// number or with another fact, test a yes/no fact or a word fact, and combine
// with all / any / not. There is no expression text and nothing is ever run as
// code, so a rule an admin edits cannot break a page or run anything: it is
// checked (./check) before it is used. Because every leaf names a fact, the
// facts a rule reads are computed from the rule itself (`factsOf`), and the
// evaluator can say what it read (`explain`). Pure.

import type { ProjectSignals } from '../progress';
import type { Answers } from '../../brief/core';

type KeysOfType<T, V> = { [K in keyof T]-?: T[K] extends V ? K : never }[keyof T];

/** The facts that are counts. */
export type CountFact = KeysOfType<ProjectSignals, number>;
/** The facts that are yes or no. */
export type FlagFact = KeysOfType<ProjectSignals, boolean>;
/** The facts that are a word (or nothing). */
export type WordFact = 'status' | 'project_type' | 'visibility';
export type Fact = CountFact | FlagFact | WordFact;

/** A number a condition or a progress count uses: a fact, a constant, or one fact less another. */
export type Term = CountFact | number | { minus: [CountFact, CountFact] };

export type Condition =
  /** A count compared with a number or with another count. */
  | { op: 'gt' | 'gte' | 'eq'; fact: CountFact; value: number | CountFact }
  /** A count is at least this percent of another count (scenes read of scenes), in whole numbers so it is exact. */
  | { op: 'share'; fact: CountFact; of: CountFact; percent: number }
  /** A yes/no fact. */
  | { op: 'is'; fact: FlagFact; value: boolean }
  /** A word fact is one of these words. */
  | { op: 'in'; fact: WordFact; values: string[] }
  /** The brief's question (by key) has been answered (intent, Project OS slice 3). */
  | { op: 'answered'; key: string }
  /** The answer to a choice question is, or includes, one of these option ids. Unanswered reads as no. */
  | { op: 'chose'; key: string; values: string[] }
  /** The answer to a number question is at least this. Unanswered reads as no. */
  | { op: 'atleast'; key: string; value: number }
  | { op: 'all' | 'any'; of: Condition[] }
  | { op: 'not'; of: Condition };

/** Partial progress toward a rule: a count of a target. `cap` stops the count at the target (three beats of three, not seven). */
export interface Progress { value: Term; of: Term; cap?: boolean }

export function termValue(t: Term, s: ProjectSignals): number {
  if (typeof t === 'number') return t;
  if (typeof t === 'string') return Number(s[t]) || 0;
  return (Number(s[t.minus[0]]) || 0) - (Number(s[t.minus[1]]) || 0);
}

const NO_ANSWERS: Answers = {};

/** `answers` are the brief's answers by question key; left out, every question reads as unanswered. */
export function evaluate(c: Condition, s: ProjectSignals, answers: Answers = NO_ANSWERS): boolean {
  switch (c.op) {
    case 'gt': return termValue(c.fact, s) > termValue(c.value, s);
    case 'gte': return termValue(c.fact, s) >= termValue(c.value, s);
    case 'eq': return termValue(c.fact, s) === termValue(c.value, s);
    case 'share': return termValue(c.fact, s) * 100 >= termValue(c.of, s) * c.percent;
    case 'is': return Boolean(s[c.fact]) === c.value;
    case 'in': { const v = s[c.fact]; return typeof v === 'string' && c.values.includes(v); }
    case 'answered': return answers[c.key] != null;
    case 'chose': {
      const a = answers[c.key];
      return Array.isArray(a) ? a.some((v) => c.values.includes(v)) : typeof a === 'string' && c.values.includes(a);
    }
    case 'atleast': { const a = answers[c.key]; return typeof a === 'number' && a >= c.value; }
    case 'all': return c.of.every((x) => evaluate(x, s, answers));
    case 'any': return c.of.some((x) => evaluate(x, s, answers));
    case 'not': return !evaluate(c.of, s, answers);
  }
}

export function progressOf(p: Progress, s: ProjectSignals): { value: number; of: number } {
  const of = termValue(p.of, s);
  const value = termValue(p.value, s);
  return { value: p.cap ? Math.min(value, of) : value, of };
}

function termFacts(t: Term): Fact[] {
  if (typeof t === 'number') return [];
  if (typeof t === 'string') return [t];
  return [...t.minus];
}

/** Every fact a condition (and, if given, its progress count) reads, in the order first read, once each. */
export function factsOf(c: Condition | null | undefined, progress?: Progress | null): Fact[] {
  const out: Fact[] = [];
  const add = (f: Fact) => { if (!out.includes(f)) out.push(f); };
  const walk = (x: Condition) => {
    switch (x.op) {
      case 'gt': case 'gte': case 'eq': add(x.fact); termFacts(x.value).forEach(add); break;
      case 'share': add(x.fact); add(x.of); break;
      case 'is': case 'in': add(x.fact); break;
      case 'all': case 'any': x.of.forEach(walk); break;
      case 'not': walk(x.of); break;
    }
  };
  if (c) walk(c);
  if (progress) { termFacts(progress.value).forEach(add); termFacts(progress.of).forEach(add); }
  return out;
}

/** What a rule read and the values it saw, for "why this?". */
export function explain(facts: readonly Fact[], s: ProjectSignals): { fact: Fact; value: number | boolean | string | null }[] {
  return facts.map((fact) => ({ fact, value: s[fact] as number | boolean | string | null }));
}

/** The brief questions a condition reads, once each, in the order first read. */
export function answersOf(c: Condition | null | undefined): string[] {
  const out: string[] = [];
  const walk = (x: Condition) => {
    switch (x.op) {
      case 'answered': case 'chose': case 'atleast': if (!out.includes(x.key)) out.push(x.key); break;
      case 'all': case 'any': x.of.forEach(walk); break;
      case 'not': walk(x.of); break;
      default: break;
    }
  };
  if (c) walk(c);
  return out;
}

/** What a rule read from the brief and what the answer was, for "why this?". Unanswered reads as null. */
export function explainAnswers(keys: readonly string[], answers: Answers): { question: string; value: string | string[] | number | null }[] {
  return keys.map((question) => ({ question, value: answers[question] ?? null }));
}
