import { describe, expect, it } from 'vitest';
import { PRODUCTION_VIEWS, PRODUCTION_VIEW_LABELS } from '@/lib/os/progress';
import { findTools } from './tools';

// 3.75: the Production tab's own "Find a tool…" box lists the tools by name, as does the command palette (Ctrl K, and the More sheet's
// Search row on a phone). Before the two can be one, the palette has to reach every tool the Production tab opens. It does, but for the
// Wrap reports, which open the daily Production reports instead (the rail leaves them out too).
describe('the command palette finds every Production tool by its name', () => {
  it('reaches each view the Production tab opens', () => {
    const missing = PRODUCTION_VIEWS.filter((v) => v !== 'wrap').filter((v) => {
      const hits = findTools(PRODUCTION_VIEW_LABELS[v], 50);
      return !hits.some((p) => p.place.kind === 'studio' && (p.place as { view?: string }).view === v);
    });
    expect(missing).toEqual([]);
  });
});
