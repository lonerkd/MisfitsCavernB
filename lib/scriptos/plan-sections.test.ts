import { describe, expect, it } from 'vitest';
import { ScriptParser } from './parser';
import { canPlanSections, MAX_PLANNED, planSections } from './plan-sections';

const read = (text: string, format: string) => new ScriptParser(text, format as never).parse().lines.map((l) => ({ type: l.type, text: l.text }));

describe('planSections', () => {
  it('makes a scene of each block of an ad with three spots and no headings', () => {
    const ad = 'Open on a kettle. It whistles.\nSteam fills the frame.\n\nVO: Mornings, sorted.\n\nSuper: Kettle Co. Available now.';
    const lines = read(ad, 'copy');
    expect(canPlanSections('copy', lines)).toBe(true);
    expect(planSections('copy', lines).scenes).toEqual([
      { heading: '1. Open on a kettle.', eighths: 1 },
      { heading: '2. VO: Mornings, sorted.', eighths: 1 },
      { heading: '3. Super: Kettle Co.', eighths: 1 },
    ]);
  });

  it('plans an article with no headings by its paragraphs', () => {
    const article = ['Calgary built bridges over its streets.', '', 'Workers use them at rush hour.', '', 'At night the doors lock.', '', 'Who are they for?'].join('\n');
    expect(planSections('prose', read(article, 'prose')).scenes.map((s) => s.heading)).toEqual([
      '1. Calgary built bridges over its streets.', '2. Workers use them at rush hour.', '3. At night the doors lock.', '4. Who are they for?',
    ]);
  });

  it('leaves a script alone when the reader already finds its sections', () => {
    const article = '# The Plus 15\nCalgary built bridges.\n\n## Who uses them\nWorkers do.';
    expect(canPlanSections('prose', read(article, 'prose'))).toBe(false);
    expect(planSections('prose', read(article, 'prose')).scenes).toEqual([]);
    const video = 'Intro\nHey everyone.\n\n0:30 - The build\nWe start here.';
    expect(canPlanSections('video-script', read(video, 'video-script'))).toBe(false);
  });

  it('is only for ads, articles and video scripts, and not for an empty script', () => {
    expect(canPlanSections('screenplay', [{ type: 'action', text: 'A' }])).toBe(false);
    expect(canPlanSections('copy', [{ type: 'empty', text: '' }])).toBe(false);
  });

  it('makes at most fifty scenes and keeps the rest in the last one', () => {
    const many = Array.from({ length: 55 }, (_, i) => ({ type: 'action', text: `Block ${i + 1}.` })).flatMap((l) => [l, { type: 'empty', text: '' }]);
    const out = planSections('copy', many);
    expect(out.scenes).toHaveLength(MAX_PLANNED);
    expect(out.overflow).toBe(5);
    expect(out.scenes[49].heading).toBe('50. Block 50.');
  });

  it('cuts a long first sentence', () => {
    const out = planSections('copy', [{ type: 'action', text: 'x'.repeat(100) }]);
    expect(out.scenes[0].heading.length).toBeLessThanOrEqual(64);
    expect(out.scenes[0].heading.endsWith('…')).toBe(true);
  });
});
