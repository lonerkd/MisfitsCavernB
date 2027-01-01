'use client';

// What the editor tells the island's pill: the script's title, the scene it is in, words, pages and the save state. Moved out of the page unchanged.

import { usePillStage } from '@/lib/os/PillContext';

export function useEditorPill(p: { title: string | undefined; sceneCount: number; currentSceneIdx: number; wordCount: number; pageEst: number | string; saving: boolean; syncPending: boolean }) {
  const { title, sceneCount, currentSceneIdx, wordCount, pageEst, saving, syncPending } = p;
  usePillStage(
    {
      module: 'editor',
      title: title || 'Untitled',
      fields: [
        { label: 'Scene', value: sceneCount ? `${Math.max(0, currentSceneIdx) + 1} / ${sceneCount}` : '—', color: 'var(--accent)' },
        { label: 'Words', value: wordCount.toLocaleString(), color: 'var(--violet)' },
        { label: 'Pages', value: `${pageEst}` },
        { label: 'Save', value: saving ? 'Saving…' : syncPending ? 'On device — will sync' : 'Saved', color: saving || syncPending ? 'var(--warn)' : 'var(--ok)' },
      ],
      // No island controls (owner, 2026-12-11: the island switches, workflows control): Focus lives in the header (and the phone More
      // sheet), Find & replace in the header / phone strip / its chord, notes in the header and the rail's Notes tab, the sprint in the
      // Writing loop panel.
    }
  );
}

/** The places a script's headings name, most-used first (the analytics panel's list). */
export function uniqueLocationsOf(scenes: { text: string }[]): [string, number][] {
  const locs = new Map<string, number>();
  scenes.forEach((s) => {
    const match = s.text.toUpperCase().match(/(?:INT\.|EXT\.|INT\/EXT\.)\s*(.+?)(?:\s*-\s*|$)/);
    const loc = match ? match[1].trim() : s.text.trim();
    locs.set(loc, (locs.get(loc) || 0) + 1);
  });
  return Array.from(locs.entries()).sort((a, b) => b[1] - a[1]);
}
