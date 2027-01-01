// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

let beats: Array<{ id: string; title: string; linked_scene_id: string | null }> = [];
let records: Map<string, Array<{ kind: string; label: string; count: number }>> = new Map();
vi.mock('@/components/studio/StudioContext', () => ({
  useStudio: () => ({
    scenes: { rows: [{ id: 's1', scene_number: 12, ordinal: 0, shoot_day: null }] },
    mediaByScene: new Map(),
    shots: { rows: [] },
    project: { id: 'p1', budget_items: [], beats },
    doubtfulSceneOrdinals: new Set(),
    recordsByScene: records,
  }),
}));
let arcs = new Map<string, Array<{ id: string; label: string; scene_id: string; position: number; character: string }>>();
vi.mock('@/lib/characters/useArcBeatsByScene', () => ({ useArcBeatsByScene: () => arcs }));
import { ScenePassport } from './ScenePassport';

afterEach(() => { cleanup(); records = new Map(); beats = []; arcs = new Map(); });

describe('ScenePassport records', () => {
  it('counts the role-tool records linked to the scene, and says which tools in its tooltip', () => {
    records = new Map([['s1', [{ kind: 'cameraReports', label: 'Camera reports', count: 2 }, { kind: 'makeup', label: 'Makeup', count: 1 }]]]);
    render(<ScenePassport sceneId="s1" compact />);
    const chip = screen.getByTitle('2 camera reports, 1 makeup');
    expect(chip.textContent).toContain('3');
  });

  it('shows no Records chip for a scene nothing links to', () => {
    render(<ScenePassport sceneId="s1" compact />);
    expect(screen.queryByTitle('Records')).toBeNull();
    expect(screen.getByTitle('Refs')).toBeTruthy();
  });

  it('counts the beats that name the scene, listing them in its tooltip', () => {
    beats = [{ id: 'b1', title: 'The match goes out', linked_scene_id: 's1' }, { id: 'b2', title: 'Elsewhere', linked_scene_id: null }];
    render(<ScenePassport sceneId="s1" compact />);
    expect(screen.getByTitle('The match goes out').textContent).toContain('1');
  });

  it('counts the character arc beats linked to the scene, naming whose arc each is', () => {
    arcs = new Map([['s1', [{ id: 'a1', label: 'The turn', scene_id: 's1', position: 0, character: 'MAYA' }, { id: 'a2', label: 'Where they end', scene_id: 's1', position: 1, character: 'JONAH' }]]]);
    render(<ScenePassport sceneId="s1" compact />);
    expect(screen.getByTitle('MAYA: The turn, JONAH: Where they end').textContent).toContain('2');
  });

  it('shows no Arcs chip when no beat names the scene', () => {
    render(<ScenePassport sceneId="s1" compact />);
    expect(screen.queryByTitle(/: The turn/)).toBeNull();
  });
});
