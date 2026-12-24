// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ThreadPanel } from './ThreadPanel';
import type { Lounge } from './useLounge';

afterEach(cleanup);

function open() {
  const handleThreadSend = vi.fn(), setThreadInput = vi.fn();
  const l = {
    threadParent: { id: 'm1', user: 'sam', text: 'hello' }, setThreadParent: vi.fn(), threadInput: 'hi', setThreadInput,
    currentUser: { id: 'u1' }, threadReplies: [], handleThreadSend,
  } as unknown as Lounge;
  render(<ThreadPanel l={l} />);
  return { box: screen.getByRole('textbox', { name: 'Reply' }), handleThreadSend, setThreadInput };
}

describe('ThreadPanel reply box', () => {
  it('shows the draft and placeholder, and reports typing', () => {
    const { box, setThreadInput } = open();
    expect(box).toHaveProperty('value', 'hi');
    expect(box.getAttribute('placeholder')).toBe('Reply…');
    fireEvent.change(box, { target: { value: 'hi there' } });
    expect(setThreadInput).toHaveBeenCalledWith('hi there');
  });

  it('sends on Enter but not on Shift+Enter', () => {
    const { box, handleThreadSend } = open();
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(handleThreadSend).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(handleThreadSend).toHaveBeenCalledTimes(1);
  });
});
