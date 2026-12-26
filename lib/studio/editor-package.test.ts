import { describe, it, expect } from 'vitest';
import { editorPackage, nextPackageVersion, packageAckId, packageReceipts, packageRecord, packageSummary, PACKAGE_BYTES, type PackageInput } from './editor-package';
import type { ScriptTake } from './lined-script';

const take = (id: string, extra: Partial<ScriptTake> = {}): ScriptTake => ({ id, take: id, circle: false, scene_ids: ['s1'], ...extra });
const base = (extra: Partial<PackageInput> = {}): PackageInput => ({
  scenes: [{ id: 's2', scene_number: 2, heading: 'EXT. ROOF - NIGHT' }, { id: 's1', scene_number: 1, heading: 'INT. KITCHEN - DAY' }, { id: 's3', scene_number: 3, heading: 'INT. HALL' }],
  shots: [{ id: 'a', scene_id: 's1', shot_number: '1A', description: 'Wide' }, { id: 'b', scene_id: 's1', shot_number: '1B' }],
  takes: [take('1', { shot_id: 'a', circle: true, slate: 'A-1' }), take('2', { shot_id: 'a' }), take('3', { shot_id: 'b', circle: true })],
  camera: [{ scene_ids: ['s1'], shot: '1A', camera: 'A' }],
  sound: [{ scene_ids: ['s1'], roomTone: 'yes', wildTrack: 'no', notes: 'Fridge hum on take 2' }],
  offloads: [{ card: 'A001', status: 'verified' }, { card: 'A002', status: 'archived' }],
  ...extra,
});

describe('editorPackage', () => {
  it('lists only the scenes that were shot, in order, with the selected take of each shot, and is ready when nothing is missing', () => {
    const p = editorPackage(base());
    expect(p.scenes.map((s) => s.scene_number)).toEqual([1]);
    expect(p.scenes[0].shots.map((s) => [s.shot, s.takes, s.selected?.id])).toEqual([['1A', 2, '1'], ['1B', 1, '3']]);
    expect(p.scenes[0]).toMatchObject({ cameraReports: 1, soundReports: 1, roomTone: true, wildTrack: false, soundNotes: ['Fridge hum on take 2'] });
    expect(p.offloads).toMatchObject({ total: 2, verified: 1, archived: 1, pending: [] });
    expect(p.attention).toEqual([]);
    expect(p.ready).toBe(true);
  });

  it('says what the editor cannot use: a shot with takes and none selected, no sound report, and cards not yet verified', () => {
    const p = editorPackage(base({
      takes: [take('1', { shot_id: 'a' }), take('2', { shot_id: 'a' }), take('4', { scene_ids: ['s2'], circle: true })],
      sound: [],
      offloads: [{ card: 'A001', status: 'pending' }, { card: 'A002', status: 'pending' }, { card: 'A003', status: 'verified' }],
    }));
    // Scene 2's one take is circled (no shot linked), so only its missing sound report is named.
    expect(p.attention).toEqual([
      'Scene 1, shot 1A: 2 takes logged, none selected.',
      'Scene 1: takes are logged but there is no sound report.',
      'Scene 2: takes are logged but there is no sound report.',
      '2 cards are not verified yet: A001, A002.',
    ]);
    expect(p.ready).toBe(false);
  });

  it('files a take with no shot (or a shot that is not planned) under "No shot linked", and matches an unlinked record by the scene number it names', () => {
    const p = editorPackage(base({
      takes: [take('9', { shot_id: null, circle: true }), take('10', { scene_ids: [], scene: '1, 3', circle: true, shot_id: 'gone' })],
      camera: [{ scene: '3', camera: 'B' }], sound: [{ scene: '1', notes: 'Wild line' }],
    }));
    const one = p.scenes.find((s) => s.scene_number === 1)!;
    expect(one.shots.map((s) => [s.shot, s.takes, s.selected?.id])).toEqual([['No shot linked', 2, '9']]);
    expect(p.scenes.map((s) => s.scene_number)).toEqual([1, 3]);
    expect(p.scenes[1].cameraReports).toBe(1);
  });

  it('is not ready, and says nothing is missing, when nothing was shot', () => {
    const p = editorPackage(base({ takes: [], camera: [], sound: [], offloads: [] }));
    expect(p.scenes).toEqual([]);
    expect(p.attention).toEqual([]);
    expect(p.ready).toBe(false);
  });

  it('lists the supervisor\'s selected takes per scene, with duration read defensively', () => {
    const notes = [
      take('1', { shot_id: 'a', circle: true, slate: 'A-1', lens: '35mm', from_line: 2, to_line: 4, off_camera: true, ...({ duration_s: 42 } as object) }),
      take('2', { shot_id: 'a' }),
      take('3', { shot_id: 'b', circle: true }),
    ];
    const p = editorPackage(base({ scriptNotes: notes }));
    expect(p.scenes[0].supervisor).toEqual([
      { id: '1', take: '1', slate: 'A-1', shot: '1A', lens: '35mm', from_line: 2, to_line: 4, off_camera: true, duration_s: 42 },
      { id: '3', take: '3', slate: '', shot: '1B', lens: '', from_line: null, to_line: null, off_camera: false, duration_s: null },
    ]);
  });

  it('reports a shot with supervisor takes and none circled, once, and leaves a scene with no takes alone', () => {
    const notes = [take('1', { shot_id: 'a' }), take('2', { shot_id: 'b', circle: true })];
    const p = editorPackage(base({ takes: [], scriptNotes: notes }));
    expect(p.attention).toContain("Scene 1, shot 1A has takes and none circled in the script supervisor's log.");
    expect(p.attention.filter((a) => a.includes('1B'))).toEqual([]);
    expect(p.scenes.map((s) => s.scene_number)).toEqual([1]);
    const same = editorPackage(base({ takes: notes, scriptNotes: notes }));
    expect(same.attention.filter((a) => a.includes('shot 1A'))).toHaveLength(1);
    expect(editorPackage(base({ takes: [], camera: [], sound: [], scriptNotes: [] })).scenes).toEqual([]);
  });
});

describe('a numbered package', () => {
  it('numbers the next package past the highest one sent, ignoring editorial rows that are not packages', () => {
    expect(nextPackageVersion([])).toBe(1);
    expect(nextPackageVersion([{ version: '2', package: {} }, { version: 'v9' }, { version: 'v3', package: {} }])).toBe(4);
  });

  it('keeps a compact summary and the record a send writes', () => {
    const pkg = editorPackage(base());
    const s = packageSummary(pkg, 2, '2026-12-26T10:00:00Z');
    expect(s.told).toBe(2);
    expect(s.scenes.every((x) => typeof x.id === 'string' && x.shots >= x.selected)).toBe(true);
    const rec = packageRecord({ version: 3, summary: s });
    expect(rec).toMatchObject({ item: 'Package v3', version: '3', recipient: 'Editorial', status: 'sent' });
    expect(rec.scene_ids).toEqual(s.scenes.map((x) => x.id));
  });

  it('stays under the size bound however long the package', () => {
    const pkg = editorPackage(base());
    const big = { ...pkg, attention: Array.from({ length: 400 }, (_, i) => `${'x'.repeat(190)} ${i}`), scenes: Array.from({ length: 400 }, (_, i) => ({ ...pkg.scenes[0], scene_id: `scene-${i}-${'y'.repeat(30)}`, scene_number: i })) };
    const s = packageSummary(big, 1, '2026-12-26T10:00:00Z');
    expect(new TextEncoder().encode(JSON.stringify(s)).length).toBeLessThanOrEqual(PACKAGE_BYTES);
    expect(s.scenes.length).toBeGreaterThan(0);
  });

  it('keys the acknowledgement and says who has it', () => {
    expect(packageAckId('abc')).toBe('pkg:abc');
    expect(packageAckId('x'.repeat(100)).length).toBe(80);
    const acks = [{ note_id: 'pkg:abc', user_id: 'u1' }, { note_id: 'pkg:abc', user_id: 'u1' }, { note_id: 'pkg:old', user_id: 'u2' }];
    expect(packageReceipts(acks, 'abc', 3, (id) => (id === 'u1' ? 'Rae' : '?'))).toEqual({ received: ['Rae'], waiting: 2 });
  });
});
