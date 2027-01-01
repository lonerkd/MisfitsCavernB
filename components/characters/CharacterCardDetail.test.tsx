// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));
import { CharacterCardDetail, type CharacterDepth } from './CharacterCardDetail';

afterEach(cleanup);

const char = (name: string, id: string) => ({ name, color: 'var(--accent)', row: { id } }) as never;
const depth = {
  cards: [], status: 'ready', reload: async () => {},
  beats: [{ id: 'b1', character_id: 'm', label: 'The turn', note: null, scene_ref: null, position: 0, created_at: '' }],
  rels: [{ id: 'r1', character_id: 'm', other_id: 'l', kind: 'Friend' }],
} as unknown as CharacterDepth;

function open(canShape: boolean, withWeight = false) {
  render(<CharacterCardDetail canShape={canShape} projectId="p" userId="u" char={char('MAYA', 'm')} all={[char('MAYA', 'm'), char('LEO', 'l')]} depth={depth} ensureRow={async () => ({ id: 'm' }) as never} weight={withWeight ? { name: 'MAYA', scenes: 12, dialogue: 34, firstScene: 2, lastScene: 40, share: 0.3 } : undefined} />);
  fireEvent.click(screen.getByRole('button', { name: /Card, arc and relationships/ }));
}

describe('a character card', () => {
  it('opens with what the script proves about the character, when the weight is known', () => {
    open(false, true);
    expect(screen.getByText(/In the script: speaks in 12 scenes · 34 lines · first scene 2, last 40/)).toBeTruthy();
  });

  it('shows someone who cannot shape the project the card, arc and relationships with nothing to change them', () => {
    open(false);
    expect(screen.getByText('The turn')).toBeTruthy();
    expect(screen.getByTestId('named-relationship').textContent).toContain('LEO');
    expect(screen.getAllByRole('button')).toHaveLength(1); // only the one that opens the card
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
  });
  it('gives someone who can the controls', () => {
    open(true);
    expect(screen.getByRole('button', { name: 'Remove The turn' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fill the card' })).toBeTruthy();
  });

  it('reads a relationship from both sides when the other side was named, and lists the voice samples a reader may play but not change', () => {
    const rich = { ...depth, rels: [{ id: 'r1', character_id: 'm', other_id: 'l', kind: 'Mentor', kind_back: 'Student' }],
      voices: [{ id: 'v1', character_id: 'm', label: 'Angry, in the kitchen', duration_seconds: 75.4, storage_path: 'p/m/x.webm', created_at: '' }] } as unknown as CharacterDepth;
    render(<CharacterCardDetail canShape={false} projectId="p" userId="u" char={char('MAYA', 'm')} all={[char('MAYA', 'm'), char('LEO', 'l')]} depth={rich} ensureRow={async () => ({ id: 'm' }) as never} />);
    fireEvent.click(screen.getByRole('button', { name: /Card, arc and relationships/ }));
    expect(screen.getByTestId('named-relationship').textContent).toContain('Mentor · LEO');
    expect(screen.getByTestId('named-relationship').textContent).toContain('LEO is student to MAYA');
    const sample = screen.getByTestId('voice-sample');
    expect(sample.textContent).toContain('Angry, in the kitchen');
    expect(sample.textContent).toContain('1:15');
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Remove the voice sample/ })).toBeNull();
    expect(screen.queryByLabelText('A recording of MAYA')).toBeNull();
  });

  it('gives a writer the upload, the naming and the remove for a sample', () => {
    const rich = { ...depth, voices: [{ id: 'v1', character_id: 'm', label: 'Calm', duration_seconds: null, storage_path: 'p/m/x.webm', created_at: '' }] } as unknown as CharacterDepth;
    render(<CharacterCardDetail canShape projectId="p" userId="u" char={char('MAYA', 'm')} all={[char('MAYA', 'm'), char('LEO', 'l')]} depth={rich} ensureRow={async () => ({ id: 'm' }) as never} />);
    fireEvent.click(screen.getByRole('button', { name: /Card, arc and relationships/ }));
    expect(screen.getByLabelText('A recording of MAYA')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove the voice sample Calm' })).toBeTruthy();
    expect(screen.getByLabelText('What they are to you (optional)')).toBeTruthy();
  });

  it('names the linked scene of a beat by the label the scene carries now, and the typed text when it is not linked', () => {
    const linked = { ...depth, beats: [
      { id: 'b1', character_id: 'm', label: 'The turn', note: null, scene_ref: '12', scene_id: 's1', position: 0, created_at: '' },
      { id: 'b2', character_id: 'm', label: 'The end', note: null, scene_ref: '40', scene_id: null, position: 1, created_at: '' },
    ] } as unknown as CharacterDepth;
    render(<CharacterCardDetail canShape={false} projectId="p" userId="u" char={char('MAYA', 'm')} all={[char('MAYA', 'm')]} depth={linked} ensureRow={async () => ({ id: 'm' }) as never} sceneLabels={new Map([['s1', '12A']])} />);
    fireEvent.click(screen.getByRole('button', { name: /Card, arc and relationships/ }));
    const beats = screen.getAllByTestId('arc-beat').map((b) => b.textContent);
    expect(beats[0]).toContain('The turn · 12A');
    expect(beats[1]).toContain('The end · 40');
  });
});
