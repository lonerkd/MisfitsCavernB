import { describe, it, expect } from 'vitest';
import { suggestForProject, type DispersalScene } from './disperse';
import { EMPTY_MEMORY, type BreakdownCategory, type BreakdownElement, type SceneElementTag } from './core';

// D-1: the project's script-derived breakdown suggestions, aggregated.
// The suggester's per-scene knowledge, ranked for the board: certainty
// first, then coverage — and never an element for a scene it's already
// tagged in, never a dismissed name.
const cat = (id: string, key: string, position = 0): BreakdownCategory => ({
  id, project_id: 'p1', key, label: key, color: '#fff', position, unit_cost: 0, created_at: '',
});
const el = (id: string, name: string, category_id: string): BreakdownElement => ({
  id, project_id: 'p1', category_id, name, notes: null, status: 'needed', cost: null,
  assigned_to: null, created_by: null, created_at: '', updated_at: '',
});
const tag = (scene_id: string, element_id: string): SceneElementTag => ({
  scene_id, element_id, project_id: 'p1', created_by: null, created_at: '',
});
const scene = (id: string, actionText: string, characters: string[] = []): DispersalScene => ({ id, actionText, characters });

const categories = [cat('c-props', 'props', 0), cat('c-wardrobe', 'wardrobe', 1)];

describe('suggestForProject (D-1 dispersal)', () => {
  it('an existing element mentioned in scenes it is not tagged in is offered for exactly those scenes', () => {
    const glass = el('e1', 'Glass', 'c-props');
    const out = suggestForProject({
      scenes: [scene('s1', 'She lifts the glass to the light.'), scene('s2', 'A quiet room.'), scene('s3', 'The glass again, empty now.')],
      elements: [glass], categories, tags: [tag('s3', 'e1')], dismissed: new Set(),
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ name: 'Glass', reason: 'mentioned', sceneIds: ['s1'] });
  });

  it('a capitalised newcomer is detected once, with every scene it appears in', () => {
    const out = suggestForProject({
      scenes: [scene('s1', 'He opens the LEDGER.'), scene('s2', 'Rain. The LEDGER stays shut.')],
      elements: [], categories, tags: [], dismissed: new Set(),
    });
    const ledger = out.find((s) => s.name === 'Ledger');
    expect(ledger).toBeTruthy();
    expect(ledger!.sceneIds).toEqual(['s1', 's2']);
    expect(ledger!.reason).toBe('detected');
  });

  it('certainty outranks raw coverage: a mentioned element beats a detected one in more scenes', () => {
    const coat = el('e1', 'Coat', 'c-wardrobe');
    const out = suggestForProject({
      scenes: [
        scene('s1', 'Her coat drips on the floorboards. A SUITCASE by the door.'),
        scene('s2', 'The SUITCASE again.'),
        scene('s3', 'SUITCASE, still unopened.'),
      ],
      elements: [coat], categories, tags: [], dismissed: new Set(),
    });
    expect(out[0].name).toBe('Coat');
    // …by tier, not by weight: the detected Suitcase outweighs it on coverage alone.
    expect(out.find((s) => s.name === 'Suitcase')!.weight).toBeGreaterThan(out[0].weight);
  });

  it('dismissed names never come back, in any scene', () => {
    const out = suggestForProject({
      scenes: [scene('s1', 'He opens the LEDGER.')],
      elements: [], categories, tags: [], dismissed: new Set(['ledger']),
    });
    expect(out.find((s) => s.name === 'Ledger')).toBeUndefined();
  });

  it('a doubtful scene offers no detected newcomers', () => {
    const out = suggestForProject({
      scenes: [{ id: 's1', actionText: 'He opens the LEDGER.', characters: [], confidence: 40 }],
      elements: [], categories, tags: [], dismissed: new Set(),
    });
    expect(out).toEqual([]);
  });

  it('no categories or no action, no suggestions', () => {
    expect(suggestForProject({ scenes: [scene('s1', 'He opens the LEDGER.')], elements: [], categories: [], tags: [], dismissed: new Set() })).toEqual([]);
    expect(suggestForProject({ scenes: [scene('s1', '  ')], elements: [], categories, tags: [], dismissed: new Set(), memory: EMPTY_MEMORY })).toEqual([]);
  });
});
