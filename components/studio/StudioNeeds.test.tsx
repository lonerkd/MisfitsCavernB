// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StudioNeeds } from './StudioNeeds';

describe('StudioNeeds', () => {
  it('shows nothing when the brain has no need', () => {
    const { container } = render(<StudioNeeds controls={[]} isOwner onOpen={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });
  it('opens the need where it is fixed', () => {
    const onOpen = vi.fn();
    const c = { id: 'need:x', label: 'Read the brief', place: { kind: 'studio', tab: 'overview' }, need: { id: 'x' } } as never;
    render(<StudioNeeds controls={[c]} isOwner onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Read the brief' }));
    expect(onOpen).toHaveBeenCalledWith(c);
  });
});
