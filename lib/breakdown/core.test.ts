import { describe, it, expect } from 'vitest';
import {
  categoryKey, costByCategory, costByScene, costOfScenes, findMentions, groupForScene, indexMemory, nameKey, suggestForScene, titleCase,
  type BreakdownCategory, type BreakdownElement, type SceneElementTag,
} from './core';

const cat = (id: string, key: string, position: number, unit_cost = 0): BreakdownCategory =>
  ({ id, project_id: 'p', key, label: key, color: '#888888', position, unit_cost, created_at: '' });
const el = (id: string, name: string, category_id: string, cost: number | null = null): BreakdownElement =>
  ({ id, project_id: 'p', category_id, name, notes: null, status: 'needed', cost, assigned_to: null, created_by: null, created_at: '', updated_at: '' });
const tag = (scene_id: string, element_id: string): SceneElementTag => ({ scene_id, element_id, project_id: 'p', created_by: null, created_at: '' });

const CATS = [cat('c-props', 'props', 3, 50), cat('c-ward', 'wardrobe', 4), cat('c-sound', 'sound', 10), cat('c-cast', 'cast', 0)];

describe('findMentions', () => {
  it('finds whole words in any case, with plurals and possessives', () => {
    const text = "Maya grabs the REVOLVER. The revolver's chamber is empty. Two revolvers. Revolverish.";
    expect(findMentions(text, ['Revolver']).map((m) => text.slice(m.start, m.end))).toEqual(['REVOLVER', "revolver's", 'revolvers']);
  });

  it('prefers the longer name where names overlap, and spans line breaks in multi-word names', () => {
    const text = 'She ties the red\nscarf. The scarf flutters.';
    const found = findMentions(text, ['scarf', 'red scarf']);
    expect(found.map((m) => [m.name, text.slice(m.start, m.end)])).toEqual([['red scarf', 'red\nscarf'], ['scarf', 'scarf']]);
  });

  it('treats special characters in names literally', () => {
    expect(findMentions('A C-4 charge (live).', ['C-4', '(live)']).length).toBe(2);
  });
});

describe('suggestForScene', () => {
  const base = { characters: ['MAYA'], categories: CATS, dismissed: new Set<string>(), taggedElementIds: new Set<string>() };

  it('offers project elements the scene mentions but has not tagged', () => {
    const s = suggestForScene({ ...base, actionText: 'Maya checks the revolver.', elements: [el('e1', 'Revolver', 'c-props')] });
    expect(s).toEqual([{ name: 'Revolver', categoryId: 'c-props', reason: 'mentioned', elementId: 'e1' }]);
    expect(suggestForScene({ ...base, actionText: 'Maya checks the revolver.', elements: [el('e1', 'Revolver', 'c-props')], taggedElementIds: new Set(['e1']) })).toEqual([]);
  });

  it('offers CAPITALISED things the writer flagged, with a category hint, never characters', () => {
    const s = suggestForScene({ ...base, actionText: 'MAYA pulls on a LEATHER JACKET. A GUNSHOT echoes. She lifts the LANTERN.', elements: [] });
    const byName = Object.fromEntries(s.map((x) => [x.name, x.categoryId]));
    expect(byName).not.toHaveProperty('Maya');
    expect(s.every((x) => x.reason === 'detected')).toBe(true);
    expect(byName['Lantern']).toBe('c-props');
  });

  it('remembers how you filed things in other projects — by name, even when not in caps', () => {
    const memory = indexMemory([
      { name: 'Brass lantern', category_key: 'props', projects: 2 },
      { name: 'Trench coat', category_key: 'wardrobe', projects: 1 },
      { name: 'Maya', category_key: 'props', projects: 1 },
      { name: 'Hovercraft', category_key: 'vehicles', projects: 1 },
    ]);
    const s = suggestForScene({ ...base, actionText: 'Maya lights two brass lanterns. A TRENCH COAT hangs by the door.', elements: [], memory });
    expect(s).toEqual([
      { name: 'Brass lantern', categoryId: 'c-props', reason: 'remembered' },
      { name: 'Trench coat', categoryId: 'c-ward', reason: 'remembered' },
    ]);
  });

  it('a capitalised word is filed where you filed it before, not where the word list guesses', () => {
    const memory = indexMemory([{ name: 'Sparks', category_key: 'sound', projects: 3 }]);
    const s = suggestForScene({ ...base, actionText: 'SPARKS fly.', elements: [], memory });
    expect(s).toEqual([{ name: 'Sparks', categoryId: 'c-sound', reason: 'remembered' }]);
  });

  it('memory never overrides this project or what was dismissed', () => {
    const memory = indexMemory([{ name: 'Revolver', category_key: 'wardrobe', projects: 5 }, { name: 'Lantern', category_key: 'props', projects: 1 }]);
    const s = suggestForScene({
      ...base, actionText: 'Maya checks the revolver and the lantern.', memory,
      elements: [el('e1', 'Revolver', 'c-props')], dismissed: new Set([nameKey('Lantern')]),
    });
    expect(s).toEqual([{ name: 'Revolver', categoryId: 'c-props', reason: 'mentioned', elementId: 'e1' }]);
  });

  it('never re-offers what someone dismissed', () => {
    const s = suggestForScene({ ...base, actionText: 'She lifts the LANTERN.', elements: [], dismissed: new Set([nameKey('Lantern')]) });
    expect(s).toEqual([]);
  });

  it('offers nothing without categories or action', () => {
    expect(suggestForScene({ ...base, categories: [], actionText: 'The LANTERN.', elements: [] })).toEqual([]);
    expect(suggestForScene({ ...base, actionText: '   ', elements: [] })).toEqual([]);
  });
});

describe('costByCategory', () => {
  it('uses each element’s cost, else the category unit cost, and counts what is unpriced', () => {
    const costs = costByCategory(CATS, [el('1', 'Revolver', 'c-props', 120), el('2', 'Lantern', 'c-props'), el('3', 'Jacket', 'c-ward')]);
    expect(costs.map((c) => [c.category.key, c.elements, c.amount, c.unpriced])).toEqual([
      ['props', 2, 170, 0],
      ['wardrobe', 1, 0, 1],
    ]);
  });

  it('reports the amount resting on the unit cost, not the number of elements', () => {
    const costs = costByCategory(CATS, [el('1', 'Revolver', 'c-props', 120), el('2', 'Lantern', 'c-props'), el('3', 'Anvil', 'c-props'), el('4', 'Jacket', 'c-ward')]);
    const props = costs.find((c) => c.category.key === 'props')!;
    expect(props.amount).toBe(120 + 2 * 50);
    expect(props.estimated).toBe(100);
    expect(costs.find((c) => c.category.key === 'wardrobe')!.estimated).toBe(0);
  });
});

describe('costByScene and costOfScenes', () => {
  const els = [el('1', 'Revolver', 'c-props', 120), el('2', 'Lantern', 'c-props'), el('3', 'Jacket', 'c-ward')];
  const tags = [tag('s1', '1'), tag('s1', '2'), tag('s2', '1'), tag('s2', '3')];
  it('prices what each scene needs, an element in two scenes counting in both', () => {
    const m = costByScene(['s1', 's2', 's3'], tags, els, CATS);
    expect(m.get('s1')).toEqual({ amount: 170, elements: 2, unpriced: 0 });
    expect(m.get('s2')).toEqual({ amount: 120, elements: 2, unpriced: 1 });
    expect(m.get('s3')).toEqual({ amount: 0, elements: 0, unpriced: 0 });
  });
  it('counts an element once on a day that shoots two scenes using it', () => {
    const m = costOfScenes([['day1', ['s1', 's2']], ['day2', ['s2']]], tags, els, CATS);
    expect(m.get('day1')).toEqual({ amount: 170, elements: 3, unpriced: 1 });
    expect(m.get('day2')).toEqual({ amount: 120, elements: 2, unpriced: 1 });
  });
});

describe('groupForScene', () => {
  it('groups a scene’s elements by category in project order', () => {
    const els = [el('1', 'Revolver', 'c-props'), el('2', 'Jacket', 'c-ward'), el('3', 'Anvil', 'c-props'), el('4', 'Elsewhere', 'c-props')];
    const groups = groupForScene('s1', [tag('s1', '1'), tag('s1', '2'), tag('s1', '3'), tag('s2', '4')], els, CATS);
    expect(groups.map((g) => [g.category.key, g.elements.map((e) => e.name)])).toEqual([['props', ['Anvil', 'Revolver']], ['wardrobe', ['Jacket']]]);
  });
});

describe('names and keys', () => {
  it('title-cases shouted names and keeps written ones', () => {
    expect(titleCase('LEATHER JACKET')).toBe('Leather Jacket');
    expect(titleCase('iPhone')).toBe('iPhone');
  });
  it('makes a unique category key from a label', () => {
    expect(categoryKey('Hair & Makeup', new Set())).toBe('hair-makeup');
    expect(categoryKey('Props', new Set(['props']))).toBe('props-2');
    expect(categoryKey('!!!', new Set())).toBe('category');
  });
});

describe('nameKey', () => {
  it('keeps letters in any script and drops case, spaces and punctuation', () => {
    expect(nameKey("The Revolver's")).toBe('therevolvers');
    expect(nameKey('Катана')).toBe('катана');
    expect(nameKey('刀')).not.toBe(nameKey('剣'));
  });
});

describe('accents (composed and decomposed)', () => {
  const composed = 'café';
  const decomposed = 'café';
  const base = { characters: ['MAYA'], categories: CATS, dismissed: new Set<string>(), taggedElementIds: new Set<string>() };

  it('nameKey gives one key for both spellings and keeps accented names apart from plain ones', () => {
    expect(nameKey(decomposed)).toBe(nameKey(composed));
    expect(nameKey('Naïve')).toBe(nameKey('naïve'));
    expect(nameKey(composed)).not.toBe(nameKey('cafe'));
    expect(nameKey('naïve')).not.toBe(nameKey('naive'));
  });

  it('findMentions finds a name in either spelling, with the original offsets', () => {
    for (const written of [composed, decomposed]) {
      const text = `Maya orders a ${written}.`;
      for (const name of [composed, decomposed]) {
        expect(findMentions(text, [name]).map((m) => text.slice(m.start, m.end))).toEqual([written]);
      }
    }
  });

  it('a plain name is not found inside an accented word, in either spelling', () => {
    expect(findMentions(`A ${composed} sign.`, ['cafe'])).toEqual([]);
    expect(findMentions(`A ${decomposed} sign.`, ['cafe'])).toEqual([]);
    expect(findMentions('A naïve plan.', ['naive'])).toEqual([]);
  });

  it('memory: a decomposed accent in the script finds the remembered name, and the plain name does not collide', () => {
    const memory = indexMemory([{ name: 'Café sign', category_key: 'props', projects: 1 }, { name: 'Cafe', category_key: 'wardrobe', projects: 1 }]);
    expect(suggestForScene({ ...base, actionText: `Maya passes the ${decomposed} sign.`, elements: [], memory }))
      .toEqual([{ name: 'Café sign', categoryId: 'c-props', reason: 'remembered' }]);
    expect(suggestForScene({ ...base, actionText: 'Maya passes the cafe.', elements: [], memory }))
      .toEqual([{ name: 'Cafe', categoryId: 'c-ward', reason: 'remembered' }]);
  });

  it('a project element matches either spelling and a dismissal holds for both', () => {
    const elements = [el('e1', composed, 'c-props')];
    const actionText = `Maya enters the ${decomposed}.`;
    expect(suggestForScene({ ...base, actionText, elements }))
      .toEqual([{ name: composed, categoryId: 'c-props', reason: 'mentioned', elementId: 'e1' }]);
    expect(suggestForScene({ ...base, actionText, elements, dismissed: new Set([nameKey(decomposed)]) })).toEqual([]);
  });
});

describe('suggestForScene: elements named in plain words', () => {
  const STUNT_CATS = [...CATS, cat('c-stunts', 'stunts', 2)];
  const base = { characters: ['BEN'], dismissed: new Set<string>(), taggedElementIds: new Set<string>(), elements: [] };

  it('offers them as noticed, in their category, with the word when it is not the name', () => {
    const s = suggestForScene({ ...base, categories: STUNT_CATS, actionText: 'Ben punches the guard and grabs his revolver.' });
    expect(s).toEqual(expect.arrayContaining([
      { name: 'Fight', categoryId: 'c-stunts', reason: 'noticed', word: 'punches' },
      { name: 'Revolver', categoryId: 'c-props', reason: 'noticed' },
    ]));
  });

  it('skips a category the project does not have, rather than calling a stunt a prop', () => {
    const s = suggestForScene({ ...base, categories: CATS, actionText: 'Ben punches the guard.' });
    expect(s.find((x) => x.name === 'Fight')).toBeUndefined();
  });

  it('does not repeat what is already in the project, flagged in capitals, or dismissed', () => {
    const s = suggestForScene({ ...base, categories: STUNT_CATS, actionText: 'Ben lifts the REVOLVER. A revolver. A lantern.', elements: [el('e1', 'Lantern', 'c-props')], dismissed: new Set(['fight']) });
    expect(s.filter((x) => x.name === 'Revolver')).toEqual([{ name: 'Revolver', categoryId: 'c-props', reason: 'detected' }]);
    expect(s.filter((x) => x.name === 'Lantern').map((x) => x.reason)).toEqual(['mentioned']);
  });

  it('is held back when the scene is read with low confidence', () => {
    expect(suggestForScene({ ...base, categories: STUNT_CATS, actionText: 'Ben punches the guard.', confidence: 40 })).toEqual([]);
  });
});
