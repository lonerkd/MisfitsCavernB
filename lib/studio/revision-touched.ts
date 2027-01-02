// The scenes one locked revision touched, read from two stored snapshots (the previous lock and this one). Pure: the rows are the
// Studio's stored scenes, matched to a snapshot's scenes by their order (a stored scene's `ordinal`), which is how the sync keeps them.
import { parseScript } from '@/lib/scriptos/parser';
import { REVISION_COLORS, diffSnapshots } from '@/lib/scriptos/revisions';
import { revisionNoteDraft, scenesTouched, type RevisionNoteDraft, type TouchedScene } from './change-impact';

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

/**
 * The "Changes the plan" note the latest lock proposes, against the lock before it (null with fewer than two locks, or when
 * nothing scene-shaped changed). One reader for every place that offers it: Script revisions in the Studio, and the editor's
 * Revisions panel right after a lock. `stored` is the script's own stored scenes (matched by order, as the sync keeps them).
 */
export function latestRevisionDraft(
  revisions: ReadonlyArray<{ id: string; colorIndex: number; snapshot: string }>,
  stored: ReadonlyArray<StoredSceneLite>,
  format?: string | null,
): RevisionNoteDraft | null {
  if (revisions.length < 2) return null;
  const latest = revisions[revisions.length - 1];
  const before = revisions[revisions.length - 2];
  return revisionNoteDraft({
    revisionId: latest.id,
    colour: REVISION_COLORS[latest.colorIndex % REVISION_COLORS.length].name,
    touched: touchedByRevision(before.snapshot, latest.snapshot, stored, format),
    headingOf: (id) => stored.find((r) => r.id === id)?.heading ?? '',
  });
}
