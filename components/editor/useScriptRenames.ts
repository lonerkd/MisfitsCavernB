'use client';

// Renaming a character or a place from the editor (BACKLOG 3.92, out of app/(suite)/editor/page.tsx): the graph row first, then every
// cue or heading in the text as one edit through the shared text, then the project's other scripts, so a name is never half changed.
// Each returns a problem to show beside the field, or null when it is done (or there was nothing to change).

import type { ScriptReading } from '@/lib/scriptos/read-script';
import type { StoredScript } from '@/lib/scriptos/storage';
import { renameCharacterInText, renamePlaceInText, validCharacterName, validPlaceName } from '@/lib/scriptos/rename';
import { renameLocationRecord, roomsNote } from '@/lib/film/rename-location';
import { renameCharacterRow } from '@/lib/film/rename-character';
import { renameCharacterInOtherScripts, renamePlaceInOtherScripts, type OtherScriptsRename } from '@/lib/film/rename-in-other-scripts';

type Toast = (message: string, kind?: 'success' | 'error' | 'info') => void;

export interface ScriptRenamesInput {
  content: string;
  lines: ScriptReading['lines'];
  charStats: ScriptReading['charStats'];
  currentScript: Pick<StoredScript, 'id' | 'project_id'> | null;
  setContent: (text: string) => void;
  toast: Toast;
}

// What a rename says about the project's other scripts.
const alsoIn = (others: OtherScriptsRename | null) => (others?.renamed ? `, and ${others.renamed} other ${others.renamed === 1 ? 'script' : 'scripts'}` : '');

export function useScriptRenames({ content, lines, charStats, currentScript, setContent, toast }: ScriptRenamesInput) {
  const reportUnchanged = (others: OtherScriptsRename | null, from: string) => {
    if (!others || others.failed?.length === 0) return;
    toast(`${others.failed ? others.failed.map((t) => `“${t}”`).join(', ') : 'The other scripts'} could not be changed. Rename ${from} there too, or the old name comes back.`, 'error');
  };

  // A character: the graph row first (castings and calls follow by id), then every cue in the text as one edit through the shared
  // text, so a co-writer's typing merges with it and the next scene sync keeps the new name.
  const renameCharacter = async (from: string, to: string): Promise<string | null> => {
    const invalid = validCharacterName(to);
    if (invalid) return invalid;
    const next = to.trim().replace(/\s+/g, ' ').toUpperCase();
    if (next === from.trim().toUpperCase()) return null;
    if (charStats.some((c) => c.name.toUpperCase() === next)) return `${next} is already a character in this script. Merging two characters is not supported: choose another name.`;
    // Work out the text edit first: if it finds nothing to rename, the graph is left alone too.
    const out = renameCharacterInText(content, lines, from, next);
    if (out.changed === 0) return `No cue for ${from} was found to rename.`;
    if (currentScript?.project_id) {
      const problem = await renameCharacterRow(currentScript.project_id, from, next);
      if (problem) return problem;
    }
    setContent(out.text);
    // The project's other scripts hold the name in their words too; one left behind brings the old character back.
    const others = currentScript?.project_id ? await renameCharacterInOtherScripts(currentScript.project_id, currentScript.id, from, next) : null;
    const cues = `${out.changed} ${out.changed === 1 ? 'cue' : 'cues'}`;
    toast(`${from} is now ${next} (${cues}${alsoIn(others)})`, 'success');
    reportUnchanged(others, from);
    return null;
  };

  // The same for a place: the location record first (scenes, the stripboard and the call sheet follow), then every heading naming it.
  const renamePlace = async (from: string, to: string): Promise<string | null> => {
    const invalid = validPlaceName(to);
    if (invalid) return invalid;
    const next = to.trim().replace(/\s+/g, ' ').toUpperCase();
    if (next === from.trim().toUpperCase()) return null;
    const out = renamePlaceInText(content, lines, from, next);
    if (out.changed === 0) return `No scene heading for ${from} was found to rename.`;
    let chose: { existing: string; leftBehind: string | null } | null = null;
    let rooms: string[] = [];
    if (currentScript?.project_id) {
      const res = await renameLocationRecord(currentScript.project_id, from, next);
      if ('problem' in res) return res.problem;
      if (res.change.action === 'choose') chose = res.change;
      rooms = res.rooms;
    }
    setContent(out.text);
    const others = currentScript?.project_id ? await renamePlaceInOtherScripts(currentScript.project_id, currentScript.id, from, next) : null;
    const n = `${out.changed} ${out.changed === 1 ? 'heading' : 'headings'}${alsoIn(others)}`;
    toast(chose
      ? `${from} is now ${chose.existing} (${n}).${chose.leftBehind ? ` The record “${chose.leftBehind}” is still in Locations: merge or delete it there.` : ''}${roomsNote(rooms)}`
      : `${from} is now ${next} (${n})${roomsNote(rooms)}`, 'success');
    reportUnchanged(others, from);
    return null;
  };

  return { renameCharacter, renamePlace };
}
