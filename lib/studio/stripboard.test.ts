import { describe, it, expect } from 'vitest';
import { buildBoard, dayOutOfDays, isUnsplitBoard, unsplitCallSheetNote, pages, rehearsalDays, scheduleSummary, stripKind, type StripScene } from './stripboard';

/** Who is in each scene: the app reads this from the graph's links; here it is what the factory was given. */
const CAST = new Map<string, string[]>();
const castFor = (s: StripScene) => CAST.get(s.id) ?? [];
const sc = (n: number, day: number, heading: string, tod: string, eighths: number, cast = '', location = heading.split(/\.\s*/)[1]?.split(' - ')[0] ?? null): StripScene => {
  CAST.set(`s${n}`, cast.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean));
  return { id: `s${n}`, scene_number: n, heading, location, time_of_day: tod, est_duration: `${eighths}/8 pg`, shoot_day: day };
};

describe('stripKind', () => {
  it('reads interior/exterior and day/night the way a strip is coloured', () => {
    expect(stripKind({ heading: 'INT. CAVE - NIGHT', location: 'CAVE', time_of_day: 'NIGHT' })).toBe('int-night');
    expect(stripKind({ heading: 'EXT. RIDGE - DAWN', location: 'RIDGE', time_of_day: 'DAWN' })).toBe('ext-day');
    expect(stripKind({ heading: '12 EXT. ROAD - DUSK', location: 'ROAD', time_of_day: null })).toBe('ext-night');
    expect(stripKind({ heading: 'INT./EXT. CAR - DAY', location: 'CAR', time_of_day: 'DAY' })).toBe('int-day');
  });
});

describe('buildBoard', () => {
  const scenes = [
    sc(1, 1, 'INT. CAVE - NIGHT', 'NIGHT', 12, 'SAM, MAYA'),
    sc(2, 1, 'EXT. RIDGE - DAY', 'DAY', 30, 'SAM'),
    sc(3, 3, 'INT. CAVE - DAY', 'DAY', 6, 'Maya'),
  ];

  it('lays out days 1…last with page totals, locations, cast and overruns', () => {
    const board = buildBoard(scenes, 40, castFor);
    expect(board.map((d) => d.day)).toEqual([1, 2, 3]);
    expect(board[0]).toMatchObject({ eighths: 42, locations: ['CAVE', 'RIDGE'], cast: ['MAYA', 'SAM'], over: true });
    expect(board[1].scenes).toEqual([]);
    expect(board[2]).toMatchObject({ eighths: 6, locations: ['CAVE'], over: false });
  });

  it('takes the cast from the graph when given, not from the text', () => {
    const fromGraph = (s: StripScene) => (s.scene_number === 1 ? ['DEV'] : ['SAM']);
    const board = buildBoard(scenes, 40, fromGraph);
    expect(board[0].cast).toEqual(['DEV', 'SAM']);
  });

  it('builds the day out of days: SW start, H hold, WF finish, SWF same-day', () => {
    const dood = dayOutOfDays(buildBoard(scenes, 40, castFor));
    expect(dood).toEqual([
      { name: 'MAYA', cells: ['SW', 'H', 'WF'], worked: 2 },
      { name: 'SAM', cells: ['SWF', '', ''], worked: 1 },
    ]);
  });
});

describe('helpers', () => {
  it('writes pages the way schedules do', () => {
    expect([pages(8), pages(11), pages(7), pages(0)]).toEqual(['1', '1 3/8', '7/8', '0']);
  });
});

describe('the Schedule header line', () => {
  it('says a board still all on day 1 is not split into days yet', () => {
    expect(scheduleSummary([{ shoot_day: 1 }, { shoot_day: null }, { shoot_day: 1 }])).toBe('3 scenes · not split into days yet');
  });
  it('counts days once the scenes are spread, and says one day for one scene', () => {
    expect(scheduleSummary([{ shoot_day: 1 }, { shoot_day: 2 }, { shoot_day: 2 }])).toBe('3 scenes · 2 shoot days');
    expect(scheduleSummary([{ shoot_day: 1 }])).toBe('1 scene · 1 shoot day');
  });
});

describe('isUnsplitBoard', () => {
  it('is true only when two or more scenes all sit on day 1', () => {
    expect(isUnsplitBoard([{ shoot_day: 1 }, { shoot_day: null }])).toBe(true);
    expect(isUnsplitBoard([{ shoot_day: 1 }, { shoot_day: 2 }])).toBe(false);
    expect(isUnsplitBoard([{ shoot_day: 1 }])).toBe(false);
    expect(isUnsplitBoard([])).toBe(false);
  });
});

describe('unsplitCallSheetNote', () => {
  it('speaks only for a board still on day 1', () => {
    expect(unsplitCallSheetNote([{ shoot_day: 1 }, { shoot_day: null }])).toMatch(/still on day 1/);
    expect(unsplitCallSheetNote([{ shoot_day: 1 }, { shoot_day: 2 }])).toBeNull();
    expect(unsplitCallSheetNote([{ shoot_day: 1 }])).toBeNull();
  });
});

describe('rehearsalDays (4.10: R from rehearsals)', () => {
  const ids = new Map([['c-juno', 'JUNO'], ['c-tom', 'TOM']]);
  const cast = ['JUNO', 'TOM', 'ANNA'];
  it('calls a cast member by the character link or by a whole name in the Who line, dated days only, in date order', () => {
    const r = rehearsalDays([
      { date: '2027-02-03', character_id: 'c-juno', participants: '' },
      { date: '2027-02-01', participants: 'anna and Tom, the director' },
      { date: '', participants: 'JUNO' },
      { date: '2027-02-05', participants: 'JUNOESQUE' },
      { date: '2027-02-06', character_id: 'c-nobody', participants: 'an extra' },
    ], cast, ids);
    expect(r.dates).toEqual(['2027-02-01', '2027-02-03']);
    expect([...(r.called.get('JUNO') ?? [])]).toEqual(['2027-02-03']);
    expect([...(r.called.get('TOM') ?? [])]).toEqual(['2027-02-01']);
    expect([...(r.called.get('ANNA') ?? [])]).toEqual(['2027-02-01']);
  });
  it('gives nothing without dated rehearsals', () => {
    expect(rehearsalDays([], cast, ids)).toEqual({ dates: [], called: new Map() });
  });
});
