import { describe, expect, it } from 'vitest';
import { assemblyList, assemblyTable, markerText, timecode } from './assembly';
import type { ScriptTake } from './lined-script';

const take = (id: string, over: Partial<ScriptTake>): ScriptTake => ({ id, take: id, circle: true, ...over });
const scenes = [{ id: 's3', scene_number: 3 }, { id: 's1', scene_number: 1 }, { id: 's5', scene_number: 5 }];
const shots = [
  { id: 'a', scene_id: 's1', shot_number: '1A', order_index: 2 },
  { id: 'b', scene_id: 's1', shot_number: '1B', order_index: 1 },
  { id: 'c', scene_id: 's3', shot_number: '3A', order_index: null },
];

describe('assemblyList', () => {
  const takes = [
    take('t1', { scene_ids: ['s3'], shot_id: 'c', take: '2', slate: '3A-2', duration_s: 40, from_line: 2, to_line: 6 }),
    take('t2', { scene_ids: ['s1'], shot_id: 'a', take: '4', slate: '1A-4', duration_s: 75, from_line: 1, to_line: 1, media_id: 'm1' }),
    take('t3', { scene_ids: ['s1'], shot_id: 'b', take: '10', slate: '1B-10', duration_s: null, off_camera: true }),
    take('t4', { scene_ids: ['s1'], shot_id: 'b', take: '3', slate: '1B-3', circle: false, duration_s: 20 }),
    take('t5', { scene_ids: ['s5'], take: '1', circle: false }),
    take('t6', { scene: '9', take: '1', slate: '9-1', duration_s: 10 }),
  ];
  const a = assemblyList(takes, scenes, shots, (id) => (id === 'm1' ? 'Cup on the left' : null));

  it('lists only circled takes, in scene, then planned shot, then take order', () => {
    expect(a.rows.map((r) => r.take_id)).toEqual(['t3', 't2', 't1', 't6']);
    expect(a.rows.map((r) => `${r.scene}/${r.shot}/${r.take}`)).toEqual(['1/1B/10', '1/1A/4', '3/3A/2', '9//1']);
  });

  it('carries the lines, the off-camera mark and the photo title', () => {
    expect(a.rows[0]).toMatchObject({ lines: '', off_camera: true, duration_s: null });
    expect(a.rows[1]).toMatchObject({ lines: 'line 1', photo: 'Cup on the left' });
    expect(a.rows[2].lines).toBe('lines 2–6');
  });

  it('totals the run time, counts takes with no length, and names scenes with takes but none circled', () => {
    expect(a.takes).toBe(4);
    expect(a.runTime).toBe(125);
    expect(a.unlogged).toBe(1);
    expect(a.uncircledScenes).toEqual([5]);
  });

  it('is empty with no circled take', () => {
    expect(assemblyList([take('x', { circle: false, scene_ids: ['s1'] })], scenes, shots)).toEqual({ rows: [], takes: 0, runTime: 0, unlogged: 0, uncircledScenes: [1] });
  });
});

describe('timecode and markerText', () => {
  it('starts at one hour and counts whole seconds', () => {
    expect(timecode(0)).toBe('01:00:00:00');
    expect(timecode(3725)).toBe('02:02:05:00');
  });

  it('writes one tab-separated line per take with a running timecode, under a header that says it is estimated', () => {
    const a = assemblyList([
      take('t1', { scene_ids: ['s1'], shot_id: 'b', take: '1', slate: '1B-1', duration_s: 65 }),
      take('t2', { scene_ids: ['s1'], shot_id: 'a', take: '2', slate: '1A-2', duration_s: 30 }),
      take('t3', { scene_ids: ['s3'], shot_id: 'c', take: '1', slate: '3A-1' }),
    ], scenes, shots);
    expect(markerText(a, 'Cut 2\nrough')).toBe([
      '# Cut 2 rough: selected takes. Timecode estimated from logged durations.',
      '01:00:00:00\t1/1B/1\t1B-1',
      '01:01:05:00\t1/1A/2\t1A-2',
      '01:01:35:00\t3/3A/1\t3A-1',
    ].join('\n') + '\n');
  });
});

describe('assemblyTable', () => {
  it('gives the print kit a table with a totals row', () => {
    const a = assemblyList([take('t1', { scene_ids: ['s1'], shot_id: 'a', take: '1', slate: '1A-1', duration_s: 90, off_camera: true, from_line: 3 })], scenes, shots);
    const t = assemblyTable(a);
    expect(t.columns.map((c) => c.label)).toEqual(['Scene', 'Shot', 'Take', 'Slate', 'Length', 'Lines', 'Photo']);
    expect(t.rows[0]).toEqual({ scene: '1', shot: '1A', take: '1', slate: '1A-1', duration: '1:30', lines: 'line 3, off camera', photo: '' });
    expect(t.totals.scene).toBe('1 take');
    expect(t.totals.duration).toBe('1:30');
  });
});
