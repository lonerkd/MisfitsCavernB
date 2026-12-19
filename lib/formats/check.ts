// Checks a project format (public.project_formats, admin-written) before it is
// saved. The database enforces the same limits; this says them in words. Pure.

import { toCustomKinds, type KindDef } from '@/lib/os/kinds';
import { PHASES, type Phase } from '@/lib/os/phases';
import { MILESTONE_RULES } from '@/lib/os/rules/milestones';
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
}

/** Every milestone a pack can switch off, for the pack editor's list. */
export const PACK_MILESTONES: readonly { id: string; label: string; stage: Phase }[] = MILESTONE_RULES.map((m) => ({ id: m.id, label: m.label, stage: m.stage }));
export type FormatCheck = { ok: true; value: FormatInput } | { ok: false; error: string };

export function checkFormat(input: FormatInput, existing: string[] = []): FormatCheck {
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
  return {
    ok: true,
    value: {
      name, blurb, icon: input.icon, script_format: input.script_format, skip_phases: skip, approval_gates: gates,
      phase_labels: labels, skip_milestones: skipMilestones, phased: input.phased === false ? false : true,
      ...(input.kinds ? { kinds: toCustomKinds(input.kinds) } : {}),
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
