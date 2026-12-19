// Project formats, pure: rows of public.project_formats and what they mean
// for a project. No Supabase import, so it's safe anywhere (and in tests).

import { type FormatRules, type PhaseDef, phasesFor, toFormatRules } from '@/lib/os/phases';
import { toCustomKinds, type FormatKinds, type KindDef } from '@/lib/os/kinds';
import { composeShape, FULL_SHAPE, toPackShape, type PackShape } from '@/lib/os/studio-sections';
import { toPacks } from '@/lib/os/packs';
import { DEFAULT_SCRIPT_FORMAT, isScriptFormat, type ScriptFormat } from './script-formats';

export interface ProjectFormat {
  name: string;
  blurb: string;
  icon: string;
  script_format: ScriptFormat;
  rules: FormatRules;
  position: number;
  /** The kinds of thing a project in this format keeps (`project_formats.kinds`); empty: the built-in pack of its name, if any. */
  kinds: KindDef[];
  /** The layers it takes, the tools it shows and its words for them (`layers`, `tools`, `words`; creative core B). */
  shape: PackShape;
}

/** A database row → a format, with anything malformed read as the default. */
export function toProjectFormat(row: {
  name: string; blurb: string; icon: string; script_format: string;
  phase_labels: unknown; skip_phases: string[]; skip_milestones: string[]; approval_gates?: string[]; phased?: boolean; position: number; kinds?: unknown;
  layers?: unknown; tools?: unknown; words?: unknown;
}): ProjectFormat {
  return {
    name: row.name,
    blurb: row.blurb,
    icon: row.icon,
    script_format: isScriptFormat(row.script_format) ? row.script_format : DEFAULT_SCRIPT_FORMAT,
    rules: toFormatRules(row) ?? { phase_labels: {}, skip_phases: [], skip_milestones: [], approval_gates: [] },
    position: row.position,
    kinds: toCustomKinds(row.kinds),
    // A server without the columns yet (the app deployed before the migration) reads as today's Studio.
    shape: 'layers' in row || 'tools' in row || 'words' in row ? toPackShape(row) : FULL_SHAPE,
  };
}

/**
 * The Studio shape of a project: its format's, with its companion packs alongside (`settings.packs`). A project whose format
 * is not on the list (or the list has not loaded) gets today's whole Studio, never less.
 */
export function shapeForProject(formats: ReadonlyArray<ProjectFormat>, projectType: string | null | undefined, packs?: unknown): PackShape {
  const main = findFormat(formats as ProjectFormat[], projectType);
  if (!main) return FULL_SHAPE;
  const companions = toPacks(packs, main.name).map((n) => findFormat(formats as ProjectFormat[], n)?.shape).filter((x): x is PackShape => !!x);
  return composeShape(main.shape, companions);
}

/** The formats' own kinds by lower-cased name, for `kindsFor`. */
export function formatKindsOf(formats: ReadonlyArray<ProjectFormat>): FormatKinds {
  const out: Record<string, KindDef[]> = {};
  for (const f of formats) if (f.kinds.length) out[f.name.trim().toLowerCase()] = f.kinds;
  return out;
}

export function findFormat(formats: ProjectFormat[], name: string | null | undefined): ProjectFormat | null {
  if (!name) return null;
  return formats.find((f) => f.name === name) ?? formats.find((f) => f.name.toLowerCase() === name.toLowerCase()) ?? null;
}

/** The phases a project in this format goes through, in order. */
export function formatPhases(format: ProjectFormat | null): PhaseDef[] {
  return phasesFor(format?.rules);
}

/** The script format a new script in this project starts in. */
export function defaultScriptFormat(format: ProjectFormat | null, override?: string | null): ScriptFormat {
  if (isScriptFormat(override)) return override;
  return format?.script_format ?? DEFAULT_SCRIPT_FORMAT;
}
