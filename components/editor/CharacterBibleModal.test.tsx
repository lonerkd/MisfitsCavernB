// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const arcs = vi.hoisted(() => ({
  listRelationships: vi.fn(),
  saveRelationship: vi.fn(),
  deleteRelationship: vi.fn(),
}));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@/lib/characters/arcs', () => arcs);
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
});

function modal(projectId: string | null = 'proj-1') {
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
