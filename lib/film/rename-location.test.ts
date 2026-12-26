import { describe, expect, it } from 'vitest';
import { planPlaceChange } from './rename-location';

const places = [{ id: 'a', name: 'THE KITCHEN' }, { id: 'b', name: 'KITCHEN' }, { id: 'c', name: 'DOCK' }];

describe('planPlaceChange', () => {
  it('a new name renames the record', () => {
    expect(planPlaceChange(places, 'DOCK', 'HARBOR')).toEqual({ action: 'rename', id: 'c' });
  });
  it('a name the project already has is chosen: the old record is left, not deleted', () => {
    expect(planPlaceChange(places, 'THE KITCHEN', 'KITCHEN')).toEqual({ action: 'choose', existing: 'KITCHEN', leftBehind: 'THE KITCHEN' });
  });
  it('a place with no record yet is a text rewrite only', () => {
    expect(planPlaceChange(places, 'ATTIC', 'LOFT')).toEqual({ action: 'text-only' });
  });
  it('choosing an existing place from one with no record has nothing left behind', () => {
    expect(planPlaceChange(places, 'ATTIC', 'DOCK')).toEqual({ action: 'choose', existing: 'DOCK', leftBehind: null });
  });
  it('spelling and case do not matter', () => {
    expect(planPlaceChange(places, 'dock', 'Harbor').action).toBe('rename');
    expect(planPlaceChange(places, 'ATTIC', 'dock').action).toBe('choose');
  });
});

describe('rooms left behind by a place rename', () => {
  const places = [{ name: 'HOUSE' }, { name: 'HOUSE - KITCHEN' }, { name: 'HOUSEBOAT' }, { name: 'GARDEN' }];
  it('names the rooms kept as records under the place, not look-alikes', async () => {
    const { roomsLeftBehind } = await import('./rename-location');
    expect(roomsLeftBehind(places, 'house')).toEqual(['HOUSE - KITCHEN']);
    expect(roomsLeftBehind(places, 'GARDEN')).toEqual([]);
  });
  it('says so in one sentence, or nothing', async () => {
    const { roomsNote } = await import('./rename-location');
    expect(roomsNote([])).toBe('');
    expect(roomsNote(['HOUSE - KITCHEN'])).toContain('“HOUSE - KITCHEN” still sits in Locations with no scenes');
    expect(roomsNote(['A - B', 'A - C', 'A - D'])).toContain('3 rooms');
  });
});
