// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ lineScrollTop: vi.fn(() => 600) }));
vi.mock('./WriteView', () => ({ lineScrollTop: mocks.lineScrollTop }));

import { useTypewriterScroll } from './useTypewriterScroll';

function setup(over: Record<string, unknown> = {}) {
  const ta = document.createElement('textarea');
  ta.value = 'one\ntwo\nthree';
  document.body.appendChild(ta);
  Object.defineProperty(ta, 'clientHeight', { configurable: true, get: () => 300 });
  ta.scrollTo = vi.fn();
  const highlight = document.createElement('div');
  ta.focus();
  ta.setSelectionRange(4, 4); // caret on line 1 ("two")
  const props = {
    typewriterMode: true, activeView: 'write', content: ta.value,
    textareaRef: { current: ta }, highlightRef: { current: highlight }, ...over,
  };
  const hook = renderHook((p: typeof props) => useTypewriterScroll(p), { initialProps: props });
  return { ta, highlight, hook, props };
}

beforeEach(() => { mocks.lineScrollTop.mockClear(); });
afterEach(() => { cleanup(); document.body.innerHTML = ''; });

describe('useTypewriterScroll', () => {
  it('keeps the caret line near the top third while writing in typewriter mode', () => {
    const { ta, highlight } = setup();
    expect(mocks.lineScrollTop).toHaveBeenCalledWith(highlight, 1, 25.6, 0);
    expect(ta.scrollTo).toHaveBeenCalledWith({ top: 510, behavior: 'smooth' });
  });

  it('does nothing when typewriter mode is off', () => {
    setup({ typewriterMode: false });
    expect(mocks.lineScrollTop).not.toHaveBeenCalled();
  });

  it('does nothing outside the write view', () => {
    setup({ activeView: 'preview' });
    expect(mocks.lineScrollTop).not.toHaveBeenCalled();
  });

  it('does nothing while the writer is not in the script box (a remote edit must not scroll them)', () => {
    const { ta, hook, props } = setup();
    mocks.lineScrollTop.mockClear();
    (ta.scrollTo as ReturnType<typeof vi.fn>).mockClear();
    ta.blur();
    hook.rerender({ ...props, content: 'one\ntwo changed\nthree' });
    expect(mocks.lineScrollTop).not.toHaveBeenCalled();
  });
});
