// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const setViewAs = vi.hoisted(() => vi.fn());
vi.mock('@/lib/os/viewAs', async (orig) => ({ ...(await orig<object>()), setViewAs, useViewAs: () => 'owner', useViewAsRole: () => null, setViewAsRole: vi.fn() }));
vi.mock('@/components/crafts/CraftPicker', () => ({ CraftPicker: () => null }));
vi.mock('@/lib/roles/capabilities', () => ({ useRoleSentence: () => '' }));

import { ViewAsSwitch } from './ViewAs';

afterEach(cleanup);

describe('ViewAsSwitch', () => {
  it('shows the owner view as pressed and switches to another', () => {
    render(<ViewAsSwitch projectId="p1" />);
    const buttons = screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-pressed'));
    expect(buttons.length).toBe(3);
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(buttons[1]);
    expect(setViewAs).toHaveBeenCalledWith('p1', 'crew');
  });
});
