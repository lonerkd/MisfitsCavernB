import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// One voice for "next" at the top of a page (3.75): the Next press and the Path say what is next; the strip above a Prep tool and the
// phase panel only point at them.
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the strip above a Prep tool', () => {
  const lead = read('./ProductionLead.tsx');
  it('is one "Also open" line, not a second "Next up"', () => {
    expect(lead).not.toContain('Next up');
    expect(lead).toContain('Also open');
    expect(lead).toContain('all.slice(0, 1)');
  });
  it('is one whole-card button, the tool name only a cue', () => {
    expect(lead).not.toContain("components/ui/Button");
    expect(lead).toContain("onClick={() => onView(it.view)}");
    expect(lead.match(/<button/g)).toHaveLength(1);
    expect(lead).toContain("aria-hidden");
  });
});

describe('the phase panel when the Path lists every step', () => {
  const panel = read('../../progress/PhasePanel.tsx');
  it('keeps the count and the link, and draws no milestone of its own', () => {
    const branch = panel.slice(panel.indexOf('milestonesInPath && shown.milestones.length > 0'), panel.indexOf('<MilestoneList', panel.indexOf('milestonesInPath && shown.milestones.length > 0')));
    expect(branch).toContain('every step is in the Path below');
    expect(branch).not.toContain('only={new Set');
  });
});
