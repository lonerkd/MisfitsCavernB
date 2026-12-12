// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CueCardOverlay } from './CueCardOverlay';

afterEach(cleanup);
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as never;

function overlay(width: number) {
  const layer = document.createElement('div');
  Object.defineProperty(layer, 'clientWidth', { value: width });
  Object.defineProperty(layer, 'clientHeight', { value: 600 });
  const row = document.createElement('div');
  Object.defineProperty(row, 'offsetTop', { value: 100 });
  layer.appendChild(row);
  const ta = document.createElement('textarea');
  const onOpenBible = vi.fn(); const onFirstLine = vi.fn();
  render(
    <CueCardOverlay
      card={{ name: 'MAYA', actor: 'sam', look: null, speeches: 3, scenes: 2 }}
      line={0} onOpenBible={onOpenBible} onFirstLine={onFirstLine}
      highlightRef={{ current: layer }} textareaRef={{ current: ta }} content="MAYA"
    />,
  );
  return { onOpenBible, onFirstLine };
}

describe('CueCardOverlay verbs + phone form (3.70)', () => {
  it('desk card carries Bible and First line verbs', () => {
    const { onOpenBible, onFirstLine } = overlay(900);
    fireEvent.click(screen.getByRole('button', { name: 'Open MAYA in the Character Bible' }));
    expect(onOpenBible).toHaveBeenCalledWith('MAYA');
    fireEvent.click(screen.getByRole('button', { name: "Jump to MAYA's first line" }));
    expect(onFirstLine).toHaveBeenCalledWith('MAYA');
  });

  it('phone width gets the strip, not nothing — same facts, same verbs', () => {
    const { onOpenBible } = overlay(390);
    expect(screen.getByText('Played by sam')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open MAYA in the Character Bible' }));
    expect(onOpenBible).toHaveBeenCalledWith('MAYA');
  });
});
