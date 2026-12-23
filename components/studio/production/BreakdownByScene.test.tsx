// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
afterEach(cleanup);

const scenes = [
  { id: 's1', scene_number: 1, heading: 'INT. PIER - NIGHT', shoot_day: 2 },
  { id: 's2', scene_number: 2, heading: 'EXT. BEACH - DAY', shoot_day: 1 },
];
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1' }, scenes: { rows: scenes }, scriptId: 'x' }) }));
vi.mock('@/lib/breakdown', () => ({
  useBreakdown: () => ({
    status: 'ready',
    categories: { rows: [{ id: 'c-props', key: 'props', label: 'Props' }, { id: 'c-ward', key: 'wardrobe', label: 'Wardrobe' }, { id: 'c-mk', key: 'makeup', label: 'Hair & makeup' }] },
    elements: { rows: [
      { id: 'e1', category_id: 'c-props', name: 'Lantern', status: 'ready' },
      { id: 'e2', category_id: 'c-ward', name: 'Blue coat', status: 'needed' },
      { id: 'e3', category_id: 'c-mk', name: 'Bruise', status: 'needed' },
    ] },
    tags: { rows: [{ element_id: 'e1', scene_id: 's1' }, { element_id: 'e2', scene_id: 's1' }, { element_id: 'e2', scene_id: 's2' }, { element_id: 'e3', scene_id: 's2' }] },
  }),
}));

import { DEPARTMENT_CATEGORIES, FromTheBreakdown } from './BreakdownByScene';
import { PropsView } from './PropsView';

describe('each department shows its own breakdown items', () => {
  it('Props lists props only, not wardrobe or makeup', () => {
    render(<PropsView />);
    expect(screen.getByText('Lantern')).toBeTruthy();
    expect(screen.queryByText('Blue coat')).toBeNull();
    expect(screen.queryByText('Bruise')).toBeNull();
  });
  it('Costumes gets the wardrobe, by scene in shooting order, with how many are ready', () => {
    const { container } = render(<FromTheBreakdown keys={DEPARTMENT_CATEGORIES.costume} what="Wardrobe" />);
    expect(screen.getAllByText('Blue coat')).toHaveLength(2);
    expect(screen.queryByText('Lantern')).toBeNull();
    expect(screen.getByText(/0 of 1 ready/)).toBeTruthy();
    const headings = Array.from(container.querySelectorAll('section section')).map((x) => x.textContent ?? '');
    expect(headings[0]).toMatch(/Sc 2/);
  });
  it('Makeup with nothing tagged says so', () => {
    render(<FromTheBreakdown keys={['hair-makeup']} what="Hair and makeup" />);
    expect(screen.getByText('No hair and makeup tagged in the breakdown yet.')).toBeTruthy();
  });
});
