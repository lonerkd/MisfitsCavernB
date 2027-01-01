// Checks a project format (public.project_formats, admin-written) before it is
// saved. The database enforces the same limits; this says them in words. Pure.

import { toCustomKinds, type KindDef } from '@/lib/os/kinds';
import { PHASES, type FormatStage, type Phase } from '@/lib/os/phases';
import { MILESTONE_RULES, type MilestoneRule } from '@/lib/os/rules/milestones';
import { packShapeRow, packToolList, toPackShape, type PackLayer, type PackWords } from '@/lib/os/studio-sections';

export const FORMAT_ICONS = ['film', 'clapperboard', 'tv', 'globe', 'music', 'video', 'megaphone', 'mic', 'sparkles', 'notebook-pen', 'book-open', 'palette'] as const;
export const FORMAT_SCRIPTS = ['screenplay', 'teleplay', 'stage-play', 'treatment', 'podcast', 'doc-outline', 'copy', 'video-script', 'prose', 'game-script', 'lyrics'] as const;
export const SKIPPABLE_PHASES = ['pre-production', 'production', 'post-production'] as const;
/** Phases whose exit can wait for the client's approval (not the last one). */
export const GATEABLE_PHASES = ['development', 'pre-production', 'production', 'post-production'] as const;

export interface FormatInput {
  name: string;
  blurb: string;
  icon: (typeof FORMAT_ICONS)[number];
  script_format: (typeof FORMAT_SCRIPTS)[number];
  skip_phases: (typeof SKIPPABLE_PHASES)[number][];
  approval_gates?: (typeof GATEABLE_PHASES)[number][];
  /** What this pack calls a phase, over the standard name (the pack editor). */
  phase_labels?: Partial<Record<Phase, { label: string; abbr: string }>>;
  /** Milestones that do not apply to this pack (ids in `lib/os/rules/milestones`). */
  skip_milestones?: string[];
  /** Crew roles a project in this format is asked to confirm (a hint, never a blocker; `project_formats.required_roles`). Left out: the column is not touched. */
  required_roles?: string[];
  /** False for a pack with no phases at all: no checklist, every tool open. Absent means true. */
  phased?: boolean;
  /** The kinds of thing a project in this format keeps (open entity kinds, `lib/os/kinds`). Left out: the column is not touched. */
  kinds?: KindDef[];
  /** The Studio layers it takes (core is always there). Left out with `tools` and `words`: the shape columns are not touched. */
  layers?: PackLayer[];
  /** Empty: every tool of its layers; otherwise exactly these tool keys. */
  tools?: string[];
  /** What it calls its sections and tools. */
  words?: PackWords;
  /** Stages it adds inside the phases, in order, each closed by milestones. Left out: the column is not touched. */
  stages?: FormatStage[];
}

/** Every milestone a pack can switch off, for the pack editor's list. */
export const PACK_MILESTONES: readonly { id: string; label: string; stage: Phase }[] = MILESTONE_RULES.map((m) => ({ id: m.id, label: m.label, stage: m.stage }));
export const MAX_STAGES = 12;
/** The database's cap on the column (`project_formats_stages_check`). */
const MAX_STAGES_BYTES = 6000;

/** The milestones a stage of this format can be closed by: everyone's, plus the format's own pack. `rules` are those in
 * force (Admin › Path edits laid over the shipped ones); left out, the shipped ones. */
export function stageMilestones(formatName: string, rules: readonly MilestoneRule[] = MILESTONE_RULES): readonly { id: string; label: string; stage: Phase }[] {
  const name = formatName.trim().toLowerCase();
  return rules.filter((m) => !m.formats?.length || m.formats.some((f) => f.toLowerCase() === name)).map((m) => ({ id: m.id, label: m.label, stage: m.stage }));
}

/** An upper bound on `pg_column_size` of a jsonb value: headers, one entry per child, the text itself and alignment. */
function jsonbSize(v: unknown): number {
  if (typeof v === 'string') return new TextEncoder().encode(v).length;
  if (Array.isArray(v)) return 8 + v.reduce<number>((n, x) => n + 4 + jsonbSize(x), 0);
  if (v && typeof v === 'object') return 8 + Object.entries(v).reduce((n, [k, x]) => n + 8 + jsonbSize(k) + jsonbSize(x), 0);
  return 12;
}

/** An id from a stage's name: lower-case, starts with a letter, not one already taken. */
function stageId(label: string, taken: Set<string>): string {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+/, '').slice(0, 27).replace(/-+$/, '') || 'stage';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** The stages as they will be stored. An existing id is kept when the stage is renamed; a new stage gets one from its name. */
export function checkStages(stages: FormatStage[], format: { name: string; skip_phases: readonly string[]; skip_milestones: readonly string[] }, rules: readonly MilestoneRule[] = MILESTONE_RULES): { ok: true; value: FormatStage[] } | { ok: false; error: string } {
  if (stages.length > MAX_STAGES) return { ok: false, error: `A format can have at most ${MAX_STAGES} stages.` };
  const usable = new Set(stageMilestones(format.name, rules).map((m) => m.id).filter((id) => !format.skip_milestones.includes(id)));
  const taken = new Set(stages.map((s) => s.id).filter(Boolean));
  const seen = new Set<string>();
  const out: FormatStage[] = [];
  for (const [i, s] of stages.entries()) {
    const label = s.label.trim().replace(/\s+/g, ' ');
    if (!label) return { ok: false, error: `Give stage ${i + 1} a name.` };
    if (label.length > 30) return { ok: false, error: `Keep the stage name “${label.slice(0, 30)}…” under 30 characters.` };
    const phase = PHASES.find((p) => p.id === s.phase);
    if (!phase) return { ok: false, error: `Pick the phase “${label}” belongs to.` };
    if (format.skip_phases.includes(s.phase)) return { ok: false, error: `“${label}” is in ${phase.label}, which this format skips.` };
    const id = s.id || stageId(label, taken);
    if (!/^[a-z][a-z0-9-]{0,30}$/.test(id) || seen.has(id)) return { ok: false, error: `“${label}” has an id that cannot be saved. Remove it and add it again.` };
    taken.add(id);
    seen.add(id);
    const milestones = [...new Set(s.milestones)];
    if (!milestones.length) return { ok: false, error: `Pick at least one milestone that closes “${label}”.` };
    // One that is switched off or gone stays listed, but cannot be the only thing closing the stage.
    if (!milestones.some((m) => usable.has(m))) return { ok: false, error: `None of the milestones of “${label}” apply to this format, so it would never show.` };
    out.push({ id, label, phase: s.phase, milestones });
  }
  if (jsonbSize(out) > MAX_STAGES_BYTES) return { ok: false, error: 'The stages are too large to save. Use fewer stages or milestones.' };
  return { ok: true, value: out };
}

/** The roles a format asks for: trimmed, one per name (case ignored), at most eight, each under 40 characters. */
export function checkRoles(input: string[]): { ok: true; value: string[] } | { ok: false; error: string } {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input) {
    const r = raw.trim().replace(/\s+/g, ' ');
    if (!r || seen.has(r.toLowerCase())) continue;
    if (r.length > 40) return { ok: false, error: `Keep each required role under 40 characters (“${r.slice(0, 20)}…”).` };
    seen.add(r.toLowerCase());
    out.push(r);
  }
  if (out.length > 8) return { ok: false, error: 'Ask for at most eight roles.' };
  return { ok: true, value: out };
}

/** The roles a person typed, one per line or separated by commas. */
export const parseRoles = (text: string): string[] => text.split(/[\n,]/).map((r) => r.trim()).filter(Boolean);

export type FormatCheck = { ok: true; value: FormatInput } | { ok: false; error: string };

export function checkFormat(input: FormatInput, existing: string[] = [], rules?: readonly MilestoneRule[]): FormatCheck {
  const name = input.name.trim().replace(/\s+/g, ' ');
  const blurb = input.blurb.trim();
  if (!name) return { ok: false, error: 'Give the format a name.' };
  if (name.length > 40) return { ok: false, error: 'Keep the name under 40 characters.' };
  if (existing.some((n) => n.toLowerCase() === name.toLowerCase())) return { ok: false, error: `“${name}” is already a format.` };
  if (blurb.length > 140) return { ok: false, error: 'Keep the one-line description under 140 characters.' };
  if (!FORMAT_ICONS.includes(input.icon) || !FORMAT_SCRIPTS.includes(input.script_format)) return { ok: false, error: 'Pick an icon and a script format.' };
  const skip = SKIPPABLE_PHASES.filter((p) => input.skip_phases.includes(p));
  // A gate on a phase the format skips would never be reached.
  const gates = GATEABLE_PHASES.filter((p) => (input.approval_gates ?? []).includes(p) && !skip.includes(p as never));
  const labels: NonNullable<FormatInput['phase_labels']> = {};
  for (const ph of PHASES) {
    const l = input.phase_labels?.[ph.id]?.label?.trim().replace(/\s+/g, ' ') ?? '';
    if (!l) continue;
    if (l.length > 30) return { ok: false, error: `Keep the name for ${ph.label} under 30 characters.` };
    labels[ph.id] = { label: l, abbr: input.phase_labels?.[ph.id]?.abbr?.trim() || l.slice(0, 5).toUpperCase() };
  }
  const known = new Set(PACK_MILESTONES.map((m) => m.id));
  const skipMilestones = PACK_MILESTONES.map((m) => m.id).filter((id) => (input.skip_milestones ?? []).includes(id) && known.has(id));
  const roles = input.required_roles ? checkRoles(input.required_roles) : null;
  if (roles && !roles.ok) return roles;
  const stages = input.stages ? checkStages(input.stages, { name, skip_phases: skip, skip_milestones: skipMilestones }, rules) : null;
  if (stages && !stages.ok) return stages;
  return {
    ok: true,
    value: {
      name, blurb, icon: input.icon, script_format: input.script_format, skip_phases: skip, approval_gates: gates,
      phase_labels: labels, skip_milestones: skipMilestones, phased: input.phased === false ? false : true,
      ...(input.kinds ? { kinds: toCustomKinds(input.kinds) } : {}),
      ...(stages ? { stages: stages.value } : {}),
      ...(roles ? { required_roles: roles.value } : {}),
      // The shape is read the way the app reads the row, so what is saved is what shows (unknown tools and empty words dropped).
      ...(input.layers || input.tools || input.words ? packShapeRow(toPackShape({ layers: input.layers ?? ['core', 'story', 'production'], tools: input.tools ?? [], words: input.words ?? {} })) : {}),
    },
  };
}

/** A pack's tool names as the pack editor shows them: one `Standard name = Its name` per line. */
export function toolWordsText(words: PackWords['tools']): string {
  const list = packToolList();
  return Object.entries(words).map(([key, w]) => `${list.find((t) => t.key === key)?.label ?? key} = ${w}`).join('\n');
}

/**
 * The pack editor's tool names, read back: each line names a tool by its standard name or its key, then `=` and the pack's
 * word for it. A line that names no tool is an error, so a typo never saves silently.
 */
export function parseToolWords(text: string): { words: PackWords['tools'] } | { error: string } {
  const list = packToolList();
  const words: PackWords['tools'] = {};
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const at = line.indexOf('=');
    if (at < 1) return { error: `Write each tool name as “Schedule = Recording sessions” (this line has no =: ${line.slice(0, 40)}).` };
    const name = line.slice(0, at).trim().toLowerCase();
    const word = line.slice(at + 1).trim().replace(/\s+/g, ' ');
    const tool = list.find((t) => t.key === name || t.label.toLowerCase() === name);
    if (!tool) return { error: `There is no tool called “${line.slice(0, at).trim()}”.` };
    if (!word) continue;
    if (word.length > 30) return { error: `Keep the name for ${tool.label} under 30 characters.` };
    words[tool.key] = word;
  }
  return { words };
}
