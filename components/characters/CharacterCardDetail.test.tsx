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

function open(canShape: boolean) {
  render(<CharacterCardDetail canShape={canShape} projectId="p" userId="u" char={char('MAYA', 'm')} all={[char('MAYA', 'm'), char('LEO', 'l')]} depth={depth} ensureRow={async () => ({ id: 'm' }) as never} />);
  fireEvent.click(screen.getByRole('button', { name: /Card, arc and relationships/ }));
}

describe('a character card', () => {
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
});
