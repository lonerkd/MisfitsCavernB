// Content into the graph (Project OS slice 6): what a script already says about a project's people, turned into the project's own
// kinds. A podcast rundown names its speakers; the host is the show, everyone else is a guest. A documentary outline's speakers are its
// interview subjects. The scenes themselves (a podcast's segments) are already read by the script reader, so this only proposes the
// people, linked to the scenes they speak in. Pure: a proposal is shown and the person decides; nothing is created here.

import { packOf, type Fields } from './kinds';

export interface IntakeInput {
  format: string | null | undefined;
  characters: ReadonlyArray<{ id: string; name: string }>;
  sceneCharacters: ReadonlyArray<{ scene_id: string; character_id: string }>;
  sceneIds: ReadonlyArray<string>;
  /** What the project already has: kind and label, and the subject an interview is about. */
  items: ReadonlyArray<{ kind: string; label: string; fields?: Fields }>;
}

export interface IntakeProposal { kind: string; label: string; fields: Fields; sceneIds: string[] }

const HOSTISH = /^(host|co-?host|co host|narrator|announcer|producer|voice ?over|v\.?o\.?|intro|outro|ad|sponsor|music)\b/i;
const PLAYERISH = /^(player|you|protagonist|hero|system|ui|tutorial)\b/i;
const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const titleCase = (s: string) => s.trim().toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());

/** The kind a script's speakers become in a project's pack, or null when the pack does not read people from scripts. */
export function intakeKind(format: string | null | undefined): 'guest' | 'interview' | 'npc' | null {
  const p = packOf(format);
  return p === 'podcast' ? 'guest' : p === 'documentary' ? 'interview' : p === 'game' ? 'npc' : null;
}

export function proposeFromScript(input: IntakeInput): IntakeProposal[] {
  const kind = intakeKind(input.format);
  if (!kind) return [];
  const scenes = new Set(input.sceneIds);
  const inScenes = new Map<string, Set<string>>();
  for (const l of input.sceneCharacters) {
    if (!scenes.has(l.scene_id)) continue;
    const set = inScenes.get(l.character_id) ?? new Set<string>();
    set.add(l.scene_id);
    inScenes.set(l.character_id, set);
  }
  const have = new Set(input.items.filter((i) => i.kind === kind).flatMap((i) => [key(i.label), ...(typeof i.fields?.subject === 'string' ? [key(i.fields.subject)] : [])]));
  const out: IntakeProposal[] = [];
  for (const c of input.characters) {
    const spoken = inScenes.get(c.id);
    if (!spoken || spoken.size === 0 || !c.name.trim()) continue;
    // The show's own voice: named like one, or in nearly every segment of a rundown with a few segments.
    if (HOSTISH.test(c.name.trim()) || (kind === 'npc' && PLAYERISH.test(c.name.trim())) || (scenes.size >= 3 && spoken.size / scenes.size >= 0.8)) continue;
    const name = titleCase(c.name);
    const label = kind === 'interview' ? `Interview with ${name}` : name;
    if (have.has(key(label)) || have.has(key(name))) continue;
    out.push({ kind, label, fields: kind === 'interview' ? { subject: name } : {}, sceneIds: [...spoken] });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}
