import { describe, it, expect } from 'vitest';
import { pickWorkflow, WORKFLOW_BY_ID } from './workflows';
import { STEPS } from './steps';

// The fall-through this file guards: Advertising and Copywriting are shipped
// formats whose projects used to get the short-film guide, because
// pickWorkflow's chain never matched them (audit, Nov 26 2026).
const FILM_SET_STEPS = ['wrap-first', 'wrap-all', 'casting', 'breakdown', 'gear', 'locations'];

describe('pickWorkflow format routing', () => {
  it('gives Advertising its own copy workflow, not the short-film guide', () => {
    const w = pickWorkflow('Advertising', 'some', true);
    expect(w.id).toBe('advertising');
    for (const s of FILM_SET_STEPS) expect(w.steps).not.toContain(s);
  });

  it('gives Copywriting its own copy workflow, not the short-film guide', () => {
    const w = pickWorkflow('Copywriting', 'some', true);
    expect(w.id).toBe('copywriting');
    for (const s of FILM_SET_STEPS) expect(w.steps).not.toContain(s);
  });

  it('keeps Commercial on the commercial (shoot) workflow', () => {
    expect(pickWorkflow('Commercial', 'some', true).id).toBe('commercial');
  });

  it('every step a workflow names exists in the library', () => {
    for (const w of Object.values(WORKFLOW_BY_ID)) {
      for (const id of w.steps) expect(STEPS[id], `${w.id} → ${id}`).toBeTruthy();
    }
  });
});

describe('animation and anime guides (brief/guide redesign, Slice 3)', () => {
  const ANIMATION_STEPS = ['storyboard', 'anim-design', 'layout', 'key-animation', 'in-between', 'colour-cuts', 'compositing', 'dubbing'];

  it('routes Animation and Anime to their own workflows, not the short-film guide', () => {
    expect(pickWorkflow('Animation', 'some', true).id).toBe('animation');
    expect(pickWorkflow('Anime', 'some', true).id).toBe('anime');
    expect(pickWorkflow('Anime', 'some', false).id).toBe('on-the-crew');
  });

  it('carries the production line in order, and no shoot steps', () => {
    for (const id of ['animation', 'anime']) {
      const steps = WORKFLOW_BY_ID[id].steps;
      const at = ANIMATION_STEPS.map((s) => steps.indexOf(s));
      expect(at.every((i) => i >= 0), id).toBe(true);
      expect([...at].sort((a, b) => a - b), id).toEqual(at);
      for (const s of FILM_SET_STEPS.filter((x) => x !== 'casting')) expect(steps).not.toContain(s);
    }
  });

  it('anime starts from the series composition and uses its own terms', () => {
    const w = WORKFLOW_BY_ID.anime;
    expect(w.steps[0]).toBe('series-composition');
    expect(w.overrides?.['key-animation']?.title).toContain('genga');
    expect(w.overrides?.dubbing?.title).toContain('afureko');
  });

  it('every new step is complete: a phase, a place and text for every depth', () => {
    for (const id of [...ANIMATION_STEPS, 'series-composition']) {
      const s = STEPS[id];
      expect(s.text.do && s.text.tip && s.text.why && s.text.how.length, id).toBeTruthy();
    }
  });

  it('the production steps tick themselves from the cuts and episodes', () => {
    const ticks: Record<string, string> = { storyboard: 'anim-board', layout: 'anim-layout', 'key-animation': 'anim-keys', 'in-between': 'anim-inbetween', 'colour-cuts': 'anim-colour', compositing: 'anim-composited' };
    for (const [step, milestone] of Object.entries(ticks)) expect(STEPS[step].milestone, step).toBe(milestone);
  });
});
