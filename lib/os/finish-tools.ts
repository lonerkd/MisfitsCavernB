// The two finishing tools that had none (BACKLOG 3.63, film launch checklist §4): the colour looks and the credit roll. Each is a
// kind of `project_items` (`lib/os/kinds.ts`), so nothing new is stored: a look is a named grade with the scenes it covers, its LUT
// and its approval; a credit is a name against a role in a section of the roll. The roll is built from them as plain text, which
// is what an editor or a title designer takes. Pure.

import type { FieldDef, Fields, KindDef } from './kinds';

export const LOOK_KIND = 'look';
export const CREDIT_KIND = 'credit';

export const LOOK_STATUSES = ['Planned', 'Test graded', 'Graded', 'Approved'] as const;
export const CREDIT_SECTIONS = ['Opening', 'Cast', 'Crew', 'Music', 'Thanks', 'Legal'] as const;

const f = (key: string, label: string, type: FieldDef['type'], options?: string[]): FieldDef => ({ key, label, type, ...(options ? { options } : {}) });

export const LOOK_DEF: KindDef = {
  kind: LOOK_KIND, label: 'Look', plural: 'Looks',
  fields: [f('scenes', 'Scenes or sequence', 'text'), f('status', 'Status', 'select', [...LOOK_STATUSES]), f('lut', 'LUT / reference', 'text'), f('notes', 'Notes', 'longtext')],
};
export const CREDIT_DEF: KindDef = {
  kind: CREDIT_KIND, label: 'Credit', plural: 'Credits',
  fields: [f('role', 'Role', 'text'), f('section', 'Section', 'select', [...CREDIT_SECTIONS])],
};

export interface Row { id: string; label: string; fields: Fields; sort_order: number; [extra: string]: unknown }
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** "2 of 4 approved", or what is left to say when there are no looks. */
export function lookSummary(looks: ReadonlyArray<Row>): string {
  if (looks.length === 0) return 'No looks yet';
  const done = looks.filter((l) => str(l.fields.status) === 'Approved').length;
  return `${done} of ${looks.length} approved`;
}

/** Whether a look names its scenes and a status; what is missing, in words, so the tool can say it. */
export function lookGaps(l: Row): string[] {
  const gaps: string[] = [];
  if (!str(l.fields.scenes)) gaps.push('which scenes it covers');
  if (!str(l.fields.status)) gaps.push('its status');
  return gaps;
}

const sectionOf = (c: Row): string => { const s = str(c.fields.section); return (CREDIT_SECTIONS as readonly string[]).includes(s) ? s : 'Crew'; };

/** The roll as sections in the order of CREDIT_SECTIONS, each credit in its saved order. Empty sections are left out. */
export function creditSections(credits: ReadonlyArray<Row>): Array<{ section: string; credits: Row[] }> {
  return CREDIT_SECTIONS
    .map((section) => ({ section, credits: credits.filter((c) => sectionOf(c) === section).sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label)) }))
    .filter((s) => s.credits.length > 0);
}

/** The roll as text: a section heading, then "Role — Name" (or the name alone) one to a line. */
export function creditRollText(credits: ReadonlyArray<Row>): string {
  return creditSections(credits).map(({ section, credits: cs }) => [
    section.toUpperCase(),
    ...cs.map((c) => (str(c.fields.role) ? `${str(c.fields.role)} — ${c.label}` : c.label)),
  ].join('\n')).join('\n\n');
}

/** People on the project who have no credit yet, as credits to offer (their craft as the role). Matching is by name, ignoring case. */
export function proposeCredits(team: ReadonlyArray<{ name: string; role: string }>, existing: ReadonlyArray<Row>): Array<{ label: string; fields: Fields }> {
  const have = new Set(existing.map((c) => c.label.trim().toLowerCase()));
  const seen = new Set<string>();
  const out: Array<{ label: string; fields: Fields }> = [];
  for (const m of team) {
    const key = m.name.trim().toLowerCase();
    if (!key || have.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push({ label: m.name.trim(), fields: { role: m.role === 'Crew' || m.role === 'Lead' ? '' : m.role, section: 'Crew' } });
  }
  return out;
}
