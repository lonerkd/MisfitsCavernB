// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { parseScript } from '@/lib/scriptos/parser';

const push = vi.fn();
let rows: { name: string }[] | null = [{ name: 'Dock Office' }];
let stored: Array<Record<string, unknown>> | null = null;
let omitted: Array<Record<string, unknown>> | null = [];
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('./StudioContext', () => ({ useStudio: () => ({ scriptId: 'scr1', project: { id: 'p1' }, scenes: { rows: stored }, omittedScenes: { rows: omitted } }) }));
vi.mock('@/lib/studio', () => ({ useProjectLocations: () => ({ rows }) }));

import { CharacterDialogue } from './CharacterDialogue';
import { ProjectConsistency } from './ProjectConsistency';

const r = parseScript(`INT. FERRY - NIGHT

MAYA stands at the rail.

MAYA
Do you remember the harbour?

LUIS
Every winter.

EXT. DOCK - DAY

MAYA
No.
`, 'screenplay');

beforeEach(() => { push.mockClear(); rows = [{ name: 'Dock Office' }]; cleanup(); });

describe('CharacterDialogue', () => {
  it('lists the speeches of the first speaker, switches character, and jumps to the line', () => {
    render(<CharacterDialogue reading={r} />);
    expect(screen.getAllByTestId('dialogue-speech')).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: /in the editor/ })[0]);
    expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/editor\?script=scr1&line=\d+$/));
    fireEvent.change(screen.getByTestId('dialogue-picker'), { target: { value: 'LUIS' } });
    expect(screen.getAllByTestId('dialogue-speech')).toHaveLength(1);
  });
  it('says so when no one speaks', () => {
    const q = parseScript('INT. ROOM - DAY\n\nSilence.', 'screenplay');
    render(<CharacterDialogue reading={q} />);
    expect(screen.getByText('No one speaks in this script yet.')).toBeTruthy();
  });
});

describe('ProjectConsistency', () => {
  const chars = [
    { name: 'MAYA', color: '', row: { id: '1' } },
    { name: 'ZED', color: '', row: { id: '2' } },
  ] as never;
  it('flags a saved character in no scene and a place missing from Locations', () => {
    render(<ProjectConsistency chars={chars} scenes={r.scenes} />);
    const rules = screen.getAllByTestId('consistency-finding').map((e) => e.getAttribute('data-rule'));
    expect(rules).toContain('cast-without-scene');
    expect(rules).toContain('location-not-in-tool');
  });
  it('also flags a cut scene still on a shoot day when the stored scenes are read', () => {
    stored = [];
    omitted = [{ id: 's1', scene_number: 4, ordinal: 3, omitted: true, shoot_day: 2, story_day: null, story_layer: null, removed_at: null }];
    render(<ProjectConsistency chars={chars} scenes={r.scenes} />);
    expect(screen.getAllByTestId('consistency-finding').map((e) => e.getAttribute('data-rule'))).toContain('cut-scene-scheduled');
    stored = null;
    omitted = [];
  });
  it('claims nothing about places until Locations has loaded', () => {
    rows = null;
    render(<ProjectConsistency chars={[]} scenes={r.scenes} />);
    expect(screen.queryAllByTestId('consistency-finding')).toHaveLength(0);
    expect(screen.getByText('Reading the Locations tool…')).toBeTruthy();
  });
});
