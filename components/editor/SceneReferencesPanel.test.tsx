// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/lib/studio', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useProjectMedia: () => ({ rows: [], status: 'ready' }),
  useSceneMedia: () => ({ rows: [], status: 'ready', removeLocal: () => {}, upsertLocal: () => {} }),
  useSignedUrls: () => ({}),
}));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: () => {} }) }));

import { SceneReferencesPanel } from './SceneReferencesPanel';
import { CARD_COLORS } from '@/lib/scriptos/sceneVisuals';

afterEach(cleanup);

function panel(over: Partial<React.ComponentProps<typeof SceneReferencesPanel>> = {}) {
  return render(
    <SceneReferencesPanel
      projectId="proj-1" userId="user-1" sceneNumber={3} heading="INT. KITCHEN - DAY"
      row={{ id: 'scene-3' } as never} note="old note" color={null}
      onNote={async () => true} onTag={async () => true} syncState={'synced' as never}
      {...over}
    />,
  );
}

describe('SceneReferencesPanel scene label (4.9)', () => {
  it('names the scene by its locked number, and by its position when it has none', () => {
    panel({ sceneLabel: '3A' });
    expect(screen.getByText('Scene 3A')).toBeTruthy();
    cleanup();
    panel();
    expect(screen.getByText('Scene 3')).toBeTruthy();
  });
});

describe('SceneReferencesPanel save state + swatches (3.70)', () => {
  it('note says Unsaved while edited, Saved after the write lands', async () => {
    const onNote = vi.fn(async () => true);
    panel({ onNote });
    const box = screen.getByPlaceholderText(/What this scene needs/);
    fireEvent.change(box, { target: { value: 'new note' } });
    expect(screen.getByText('Unsaved')).toBeTruthy();
    fireEvent.blur(box);
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(onNote).toHaveBeenCalledWith('new note');
  });

  it('a failed note write says Couldn’t save', async () => {
    panel({ onNote: async () => false });
    const box = screen.getByPlaceholderText(/What this scene needs/);
    fireEvent.change(box, { target: { value: 'new note' } });
    fireEvent.blur(box);
    expect(await screen.findByText(/Couldn.t save/)).toBeTruthy();
  });

  it('swatches are named colours, pressed when tagged, and clear on re-tap via onTag', async () => {
    const onTag = vi.fn(async () => true);
    panel({ onTag, color: CARD_COLORS[0] });
    const ember = screen.getByRole('button', { name: 'Colour Ember' });
    expect(ember.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/Ember — tap again to clear/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Colour Sky' }));
    expect(onTag).toHaveBeenCalledWith(CARD_COLORS[1]);
  });
});
