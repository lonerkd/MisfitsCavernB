// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import React, { useRef, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useMultiCursor } from './useMultiCursor';

afterEach(cleanup);

function Box({ initial, onAfter }: { initial: string; onAfter?: (text: string | null, caret: number) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [content, setContent] = useState(initial);
  const multi = useMultiCursor({ textareaRef: ref, content, setContent, afterEdit: onAfter });
  return (
    <>
      <textarea aria-label="Script" ref={ref} value={content} onChange={(e) => setContent(e.target.value)} onKeyDown={(e) => { multi.onKeyDown(e); }} />
      <output aria-label="carets">{multi.active ? multi.ranges.length : 1}</output>
    </>
  );
}

describe('useMultiCursor', () => {
  it('Ctrl+D twice within one frame still picks the word and then its next copy', () => {
    render(<Box initial="Maya pours coffee. Maya waits." />);
    const ta = screen.getByRole('textbox', { name: 'Script' }) as HTMLTextAreaElement;
    ta.focus();
    ta.setSelectionRange(1, 1);
    // No frame passes between the two presses (no requestAnimationFrame runs in between).
    fireEvent.keyDown(ta, { key: 'd', ctrlKey: true });
    expect([ta.selectionStart, ta.selectionEnd]).toEqual([0, 4]);
    fireEvent.keyDown(ta, { key: 'd', ctrlKey: true });
    expect(screen.getByRole('status', { name: 'carets' }).textContent).toBe('2');
  });

  it('tells the editor the new text and the box\'s own caret after a typed key, and null after a move', () => {
    const seen: Array<[string | null, number]> = [];
    render(<Box initial={'MA\nMA'} onAfter={(t, c) => seen.push([t, c])} />);
    const ta = screen.getByRole('textbox', { name: 'Script' }) as HTMLTextAreaElement;
    ta.focus();
    ta.setSelectionRange(2, 2);
    fireEvent.keyDown(ta, { key: 'ArrowDown', ctrlKey: true, altKey: true });
    expect(screen.getByRole('status', { name: 'carets' }).textContent).toBe('2');
    fireEvent.keyDown(ta, { key: 'Y' });
    expect(seen.at(-1)).toEqual(['MAY\nMAY', 7]);
    fireEvent.keyDown(ta, { key: 'ArrowLeft' });
    expect(seen.at(-1)).toEqual([null, 6]);
  });
});
