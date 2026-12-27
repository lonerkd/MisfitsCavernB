// The scenes one locked revision touched, read from two stored snapshots (the previous lock and this one). Pure: the rows are the
// Studio's stored scenes, matched to a snapshot's scenes by their order (a stored scene's `ordinal`), which is how the sync keeps them.
import { parseScript } from '@/lib/scriptos/parser';
import { diffSnapshots } from '@/lib/scriptos/revisions';
import { scenesTouched, type TouchedScene } from './change-impact';

export interface StoredSceneLite { id: string; ordinal: number; scene_number: number; heading?: string | null }

/** Each parsed scene with the line its heading sits on in the text (found by walking the lines, so a reader that drops blank lines cannot shift it). */
function sceneStarts(text: string, format: string | null | undefined): Array<{ heading: string; startLine: number }> {
  const lines = text.split('\n');
  const read = parseScript(text, (format as Parameters<typeof parseScript>[1]) ?? 'screenplay');
  const out: Array<{ heading: string; startLine: number }> = [];
  let from = 0;
  for (const sc of read.scenes) {
    const want = sc.heading.trim().toLowerCase();
    let at = -1;
    for (let i = from; i < lines.length; i++) {
      const l = lines[i].trim().replace(/^\./, '').toLowerCase();
      if (l === want || (want && l.includes(want))) { at = i; break; }
    }
    if (at < 0) at = Math.min(sc.startIndex, Math.max(lines.length - 1, 0));
    out.push({ heading: sc.heading, startLine: at });
    from = at + 1;
  }
  return out;
}

/** The scenes that changed, were added or were removed between two snapshots; each carries the stored scene's id when its order matches one. */
export function touchedByRevision(prevText: string, nextText: string, stored: readonly StoredSceneLite[], format?: string | null): TouchedScene[] {
  const byOrdinal = new Map(stored.map((s) => [s.ordinal, s]));
  const next = sceneStarts(nextText, format).map((s, i) => ({ id: byOrdinal.get(i)?.id ?? null, scene_number: byOrdinal.get(i)?.scene_number ?? i + 1, startLine: s.startLine }));
  const before = sceneStarts(prevText, format).map((_, i) => byOrdinal.get(i)).filter((s): s is StoredSceneLite => !!s);
  return scenesTouched(diffSnapshots(prevText, nextText), next, before.map((s) => ({ id: s.id, scene_number: s.scene_number })));
}
