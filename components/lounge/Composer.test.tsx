// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Composer } from './Composer';
import type { Lounge } from './useLounge';

vi.mock('@/lib/os/usePhone', () => ({ usePhoneLayout: () => ({ phone: false, landscape: false }) }));
afterEach(cleanup);

function open() {
  const handleSend = vi.fn(), setInput = vi.fn(), broadcastTyping = vi.fn();
  const l = {
    activeChannel: { name: 'general' }, dmTarget: null, input: 'hi', setInput, showEmoji: false, setShowEmoji: vi.fn(),
    typingUsers: [], canPost: true, broadcastTyping, handleSend,
  } as unknown as Lounge;
  render(<Composer l={l} />);
  return { box: screen.getByPlaceholderText('Message #general...'), handleSend, setInput, broadcastTyping };
}

describe('Composer message box', () => {
  it('reports typing', () => {
    const { box, setInput, broadcastTyping } = open();
    fireEvent.change(box, { target: { value: 'hi all' } });
    expect(setInput).toHaveBeenCalledWith('hi all');
    expect(broadcastTyping).toHaveBeenCalled();
  });

  it('sends on Enter but not on Shift+Enter', () => {
    const { box, handleSend } = open();
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(handleSend).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(handleSend).toHaveBeenCalledTimes(1);
  });
});
