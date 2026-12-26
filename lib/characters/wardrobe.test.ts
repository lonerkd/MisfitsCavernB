import { describe, expect, it } from 'vitest';
import { wardrobeOf } from './wardrobe';

const categories = [{ id: 'cw', key: 'wardrobe' }, { id: 'cp', key: 'props' }];
const elements = [
  { id: 'e1', name: 'Trench coat', category_id: 'cw' },
  { id: 'e2', name: 'Revolver', category_id: 'cp' },
  { id: 'e3', name: 'Hat', category_id: 'cw' },
];
const scenes = [
  { id: 's1', scene_number: '1', ordinal: 0 },
  { id: 's2', scene_number: '2', ordinal: 1 },
  { id: 's3', scene_number: null, ordinal: 2 },
];

describe('wardrobeOf', () => {
  it('lists wardrobe elements tagged on the character\'s scenes, with their scene numbers', () => {
    const tags = [
      { scene_id: 's2', element_id: 'e1' }, { scene_id: 's1', element_id: 'e1' },
      { scene_id: 's1', element_id: 'e2' }, { scene_id: 's3', element_id: 'e3' },
    ];
    expect(wardrobeOf(['s1', 's2', 's3'], scenes, categories, elements, tags)).toEqual([
      { id: 'e3', name: 'Hat', scenes: ['?'] },
      { id: 'e1', name: 'Trench coat', scenes: ['1', '2'] },
    ]);
  });
  it('ignores scenes the character is not in, and other categories', () => {
    const tags = [{ scene_id: 's2', element_id: 'e1' }, { scene_id: 's1', element_id: 'e2' }];
    expect(wardrobeOf(['s1'], scenes, categories, elements, tags)).toEqual([]);
  });
  it('is empty with no wardrobe category or no scenes', () => {
    expect(wardrobeOf(['s1'], scenes, [{ id: 'cp', key: 'props' }], elements, [])).toEqual([]);
    expect(wardrobeOf([], scenes, categories, elements, [])).toEqual([]);
  });
});
