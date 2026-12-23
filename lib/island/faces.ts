// The editor's three identity faces on the Caps deck (BACKLOG Caps-layer remainder): PROJECT, SCRIPT, SCENES.
// Their keys are the ones the registry already gives them, so no new key is taken: Tab opens the project picker,
// Shift+Tab the script picker, and Shift+W (Write's secondary door) is the Scenes list. The conflict check in
// faces.test.ts proves none of them collides with an app-row key, an island verb or a zone digit.
import { SUITE_APPS } from './keymap';

export interface IdentityFace { id: 'project' | 'script' | 'scenes'; label: string; key: string; shift: boolean }

export const IDENTITY_FACES: readonly IdentityFace[] = [
  { id: 'project', label: 'Project', key: 'tab', shift: false },
  { id: 'script', label: 'Script', key: 'tab', shift: true },
  { id: 'scenes', label: 'Scenes', key: SUITE_APPS.find((a) => a.id === 'write')!.key, shift: true },
];

/** Two faces collide when they need the same key with the same Shift state. */
export function faceConflicts(faces: readonly IdentityFace[] = IDENTITY_FACES): string[] {
  const seen = new Map<string, string>();
  const out: string[] = [];
  for (const f of faces) {
    const k = `${f.shift ? 'shift+' : ''}${f.key}`;
    const prev = seen.get(k);
    if (prev) out.push(`${f.id} and ${prev} both use ${k}`);
    else seen.set(k, f.id);
  }
  return out;
}
