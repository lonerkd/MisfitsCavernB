// A condition in words an admin can read (Project OS slice 2). "Places on the list marked confirmed is at least Places on
// the Locations list" — the fact names are the ones every surface uses (lib/os/fact-sources). Pure.

import { FACT_SOURCES } from '../fact-sources';
import type { Condition, Fact, Term } from './condition';

const name = (f: Fact) => FACT_SOURCES.signals[f]?.means ?? f;
const items = (kind: string, statuses?: readonly string[]) => `${kind.replace(/_/g, ' ')} items${statuses?.length ? ` marked ${statuses.join(' or ')}` : ''}`;
const term = (t: Term): string => (typeof t === 'number' ? String(t) : typeof t === 'string' ? name(t) : 'items' in t ? items(t.items, t.statuses) : `${name(t.minus[0])} less ${name(t.minus[1])}`);

export function describeCondition(c: Condition): string {
  switch (c.op) {
    case 'gt': return `${name(c.fact)} is more than ${term(c.value)}`;
    case 'gte': return `${name(c.fact)} is at least ${term(c.value)}`;
    case 'eq': return `${name(c.fact)} is exactly ${term(c.value)}`;
    case 'share': return `${name(c.fact)} is at least ${c.percent}% of ${name(c.of)}`;
    case 'is': return `${name(c.fact)} is ${c.value ? 'yes' : 'no'}`;
    case 'in': return `${name(c.fact)} is ${c.values.join(' or ')}`;
    case 'answered': return `the brief's “${c.key}” is answered`;
    case 'chose': return `the brief's “${c.key}” is ${c.values.join(' or ')}`;
    case 'atleast': return `the brief's “${c.key}” is at least ${c.value}`;
    case 'items': return `there are at least ${c.min} ${items(c.kind, c.statuses)}`;
    case 'items_all': return `every ${c.kind.replace(/_/g, ' ')} item is marked ${c.statuses.join(' or ')}`;
    case 'all': return c.of.map(describeCondition).join(', and ');
    case 'any': return c.of.map((x) => describeCondition(x)).join(', or ');
    case 'not': return `not: ${describeCondition(c.of)}`;
  }
}
