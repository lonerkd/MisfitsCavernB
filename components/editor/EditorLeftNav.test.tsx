// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EditorLeftNav, type EditorLeftNavProps } from './EditorLeftNav';
import { sceneTypeColor } from '@/lib/scriptos/sceneVisuals';
import type { ScriptLine } from '@/lib/scriptos/types';

afterEach(cleanup);

const scene = (text: string, i: number): ScriptLine => ({ id: `s${i}`, index: i, text, type: 'slug', confidence: 1 } as ScriptLine);

function props(over: Partial<EditorLeftNavProps> = {}): EditorLeftNavProps {
  const scenesList = [
    scene('EXT. HOTEL SERVICE STREET - REAR ENTRANCE - NIGHT', 0),
    scene('INT. STUDIO FLOOR - CONTINUOUS', 1),
    scene('INT. KITCHEN - EVENING', 2),
  ];
  return {
    onCreateScript: vi.fn(), onImportScript: vi.fn(), onTitlePage: vi.fn(),
    templateChoices: [{ key: 'tv-cold-open', label: 'TV cold open', description: 'Cold open into main titles', content: 'COLD OPEN' }],
    fileInputRef: { current: null }, handleImportFile: vi.fn(),
    scenesList, sceneWordCounts: [215, 40, 90], sceneRuntimes: [40, 12, 30], sceneEighths: [3, 1, 2],
    currentSceneIdx: 0, sceneTypeColor,
    sceneCharMap: [['INTERVIEWER', 'CÉCILE DUBOIS'], ['MAYA'], []],
    actStructure: { act2Start: 99, act3Start: 100 },
    jumpToScene: vi.fn(), reorderScenes: vi.fn(),
    dragSceneIdx: null, setDragSceneIdx: vi.fn(), dropSceneIdx: null, setDropSceneIdx: vi.fn(),
    ...over,
  };
}

describe('EditorLeftNav — the panel is Scenes (Dec 12)', () => {
  it('leads with Scenes and a New menu, not a creation block or script list', () => {
    const p = props();
    render(<EditorLeftNav {...p} />);
    expect(screen.getByText('Scenes · 3')).toBeTruthy();
    expect(screen.queryByText('Story Map')).toBeNull();
    expect(screen.queryByText('Screenplays')).toBeNull();
    expect(screen.queryByText('Templates')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /New/ }));
    expect(screen.getByRole('menu', { name: 'New script' })).toBeTruthy();
    expect(screen.getByText(/TV cold open/)).toBeTruthy();
    expect(screen.getByText(/Cold open into main titles/)).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: /Blank script/ }));
    expect(p.onCreateScript).toHaveBeenCalledWith('Untitled Script');
  });

  it('scene cards carry number, location with qualifier, INT · NIGHT in words, pages/runtime', () => {
    render(<EditorLeftNav {...props()} />);
    const card = screen.getByRole('button', { name: /Scene 1:/ });
    expect(card.textContent).toContain('1');
    expect(card.textContent).toContain('REAR ENTRANCE');
    expect(card.textContent).toContain('EXT · NIGHT');
    expect(card.textContent).toContain('pg');
    expect(card.textContent).not.toContain('E/N');
    expect(card.textContent).not.toContain('215w');
    // Chips at natural width: INTERVIEWER is not INTERVI…
    expect(screen.getByText('INTERVIEWER')).toBeTruthy();
  });

  it('CONTINUOUS and EVENING never render as ?', () => {
    render(<EditorLeftNav {...props()} />);
    expect(screen.getByRole('button', { name: /Scene 2:/ }).textContent).toContain('INT · NIGHT');
    expect(screen.getByRole('button', { name: /Scene 3:/ }).textContent).toContain('INT · NIGHT');
    expect(document.body.textContent).not.toContain('/?');
  });

  it('jump matches characters and reports the count', () => {
    const scenesList = Array.from({ length: 20 }, (_, i) => scene(`INT. ROOM ${i + 1} - DAY`, i));
    render(<EditorLeftNav {...props({
      scenesList,
      sceneWordCounts: scenesList.map(() => 10),
      sceneCharMap: scenesList.map((_, i) => (i === 4 ? ['MAYA'] : [])),
    })} />);
    fireEvent.change(screen.getByLabelText('Jump to scene'), { target: { value: 'maya' } });
    expect(screen.getByText('1 of 20 scenes')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Scene 5:/ })).toBeTruthy();
  });

  it('filters by INT/EXT and Day/Night, says how many, and clears', () => {
    render(<EditorLeftNav {...props()} />);
    fireEvent.click(screen.getByRole('button', { name: 'EXT' }));
    expect(screen.getByText('1 of 3 scenes')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Scene 2:/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Day' }));
    expect(screen.getByText('No scene matches that filter.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('button', { name: /Scene 2:/ })).toBeTruthy();
  });

  it('compact density drops chips and meta and is remembered on the device', () => {
    localStorage.clear();
    const { unmount } = render(<EditorLeftNav {...props()} />);
    expect(screen.getByText('INTERVIEWER')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show compact scene cards' }));
    expect(screen.queryByText('INTERVIEWER')).toBeNull();
    expect(localStorage.getItem('mc_scene_density')).toBe('compact');
    unmount();
    render(<EditorLeftNav {...props()} />);
    expect(screen.queryByText('INTERVIEWER')).toBeNull();
    localStorage.clear();
  });
});
