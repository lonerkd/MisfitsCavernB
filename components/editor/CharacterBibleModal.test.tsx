// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const arcs = vi.hoisted(() => ({
  listRelationships: vi.fn(),
  saveRelationship: vi.fn(),
  deleteRelationship: vi.fn(),
}));
const toast = vi.hoisted(() => vi.fn());
const bible = vi.hoisted(() => ({ saveCharacterProfiles: vi.fn(async () => true) }));

vi.mock('@/lib/characters/arcs', () => arcs);
vi.mock('@/lib/scriptos/bible', async (importOriginal) => ({ ...(await importOriginal<object>()), saveCharacterProfiles: bible.saveCharacterProfiles }));
vi.mock('@/lib/os', () => ({ awaitOSUser: vi.fn(async () => ({ id: 'user-1' })) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/editor/CharacterWarnings', () => ({ CharacterWarnings: () => null }));
vi.mock('@/components/editor/ReadingCorrections', () => ({
  NotCharacterButton: () => null,
  RejectedNames: () => null,
}));

import { CharacterBibleModal } from './CharacterBibleModal';

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  arcs.listRelationships.mockResolvedValue([]);
  arcs.saveRelationship.mockResolvedValue(undefined);
  arcs.deleteRelationship.mockResolvedValue(undefined);
  bible.saveCharacterProfiles.mockResolvedValue(true);
});

function modal(projectId: string | null = 'proj-1', over: Record<string, unknown> = {}) {
  return render(
    <CharacterBibleModal
      open
      onClose={() => {}}
      chars={['MAYA', 'JO']}
      charProfiles={[]}
      setCharProfiles={() => {}}
      charStats={[]}
      castings={{}}
      projectCrew={[]}
      nameToId={new Map([['MAYA', 'char-maya'], ['JO', 'char-jo']])}
      onCastCharacter={() => {}}
      currentScript={{ id: 'script-1', project_id: projectId } as never}
      corrections={{ rows: [], upsertLocal: () => {}, removeLocal: () => {} } as never}
      onRefreshWriterMemory={() => {}}
      lines={[]}
      scenes={[]}
      onJumpToLine={() => {}}
      {...over}
    />,
  );
}

describe('CharacterBibleModal relationships (S5: no lying UI)', () => {
  it('adding a relationship writes a real character_relationships row', async () => {
    modal();
    fireEvent.change(screen.getByPlaceholderText('Character A'), { target: { value: 'MAYA' } });
    fireEvent.change(screen.getByPlaceholderText('Character B'), { target: { value: 'JO' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(arcs.saveRelationship).toHaveBeenCalledWith({
      projectId: 'proj-1', characterId: 'char-maya', otherId: 'char-jo',
      userId: 'user-1', kind: 'ally', note: '',
    }));
  });

  it('saved rows come back on open (they survive reload)', async () => {
    arcs.listRelationships.mockResolvedValue([
      { id: 'rel-1', character_id: 'char-maya', other_id: 'char-jo', kind: 'rival', note: null },
    ]);
    modal();
    expect(await screen.findByText('rival')).toBeTruthy();
    expect(arcs.listRelationships).toHaveBeenCalledWith('proj-1');
  });

  it('a name that is not a script character is refused with a toast, not saved', async () => {
    modal();
    fireEvent.change(screen.getByPlaceholderText('Character A'), { target: { value: 'MAYA' } });
    fireEvent.change(screen.getByPlaceholderText('Character B'), { target: { value: 'GHOST' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('GHOST is not'), 'error'));
    expect(arcs.saveRelationship).not.toHaveBeenCalled();
  });

  it('without a project it says so instead of offering a form that forgets', () => {
    modal(null);
    expect(screen.getByText(/open this script from a project/)).toBeTruthy();
    expect(screen.queryByPlaceholderText('Character A')).toBeNull();
  });
});

describe('CharacterBibleModal cast chips, first line, save state (3.70)', () => {
  const lines = [
    { id: '1', type: 'slug', text: 'INT. KITCHEN - DAY' },
    { id: '2', type: 'character', text: 'MAYA' },
    { id: '3', type: 'dialogue', text: 'Is it ready?' },
    { id: '4', type: 'character', text: 'JO (V.O.)' },
    { id: '5', type: 'dialogue', text: 'Not yet.' },
  ] as never;

  it('cast chips open a profile; the chip names who plays them', () => {
    modal('proj-1', { lines, castings: { MAYA: { username: 'sam', crew_user_id: 'u1' } } });
    fireEvent.click(screen.getByRole('button', { name: 'Open MAYA, played by sam' }));
    expect(screen.getByLabelText('Cast as')).toBeTruthy();
  });

  it('first-line jump lands on the first spoken line and closes', () => {
    const onJumpToLine = vi.fn(); const onClose = vi.fn();
    modal('proj-1', { lines, onJumpToLine, onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Open JO' }));
    fireEvent.click(screen.getByRole('button', { name: "Jump to JO's first line" }));
    expect(onJumpToLine).toHaveBeenCalledWith(4);
    expect(onClose).toHaveBeenCalled();
  });

  it('profile edits say Saving then Saved only when the write lands', async () => {
    modal('proj-1', { lines });
    fireEvent.click(screen.getByRole('button', { name: 'Open MAYA' }));
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: 'Tired.' } });
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(bible.saveCharacterProfiles).toHaveBeenCalled();
  });

  it('a failed profile write says so, not Saved', async () => {
    bible.saveCharacterProfiles.mockResolvedValue(false);
    modal('proj-1', { lines });
    fireEvent.click(screen.getByRole('button', { name: 'Open MAYA' }));
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: 'Tired.' } });
    expect(await screen.findByText(/Couldn.t save/)).toBeTruthy();
  });
});

describe('CharacterBibleModal with an unread crew', () => {
  it('shows the error with Retry, not "No crew on this project yet"', () => {
    const onRetryCrew = vi.fn();
    modal('proj-1', { crewKnown: false, crewFailed: true, onRetryCrew, initialSelected: 'MAYA' });
    expect(screen.queryByText(/No crew on this project yet/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetryCrew).toHaveBeenCalled();
  });
});
