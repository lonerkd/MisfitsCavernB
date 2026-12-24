// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import React, { useRef, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useMultiCursor } from './useMultiCursor';

afterEach(cleanup);

function Box({ initial, onAfter, onTab }: { initial: string; onAfter?: (text: string | null, caret: number) => void; onTab?: (text: string, ranges: { anchor: number; head: number }[], reverse: boolean) => { text: string; ranges: { anchor: number; head: number }[] } | null }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [content, setContent] = useState(initial);
  const multi = useMultiCursor({ textareaRef: ref, content, setContent, afterEdit: onAfter, onTab });
  return (
    <>
      <textarea aria-label="Script" ref={ref} value={content} onChange={(e) => setContent(e.target.value)} onKeyDown={(e) => { multi.onKeyDown(e); }} />
      <button onClick={() => setContent((c) => `XYZ${c}`)}>cowrite top</button>
      <button onClick={() => setContent((c) => c.replace('MAY\nMAY\n', 'MAY'))}>cowrite delete</button>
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

  it('keeps the extra carets, moved to the right letters, when a co-writer\'s words arrive', () => {
    render(<Box initial={'MA\nMA\nMA'} />);
    const ta = screen.getByRole('textbox', { name: 'Script' }) as HTMLTextAreaElement;
    ta.focus();
    ta.setSelectionRange(2, 2);
    fireEvent.keyDown(ta, { key: 'ArrowDown', ctrlKey: true, altKey: true });
    fireEvent.keyDown(ta, { key: 'ArrowDown', ctrlKey: true, altKey: true });
    expect(screen.getByRole('status', { name: 'carets' }).textContent).toBe('3');
    fireEvent.click(screen.getByText('cowrite top'));
    expect(ta.value).toBe('XYZMA\nMA\nMA');
    expect(screen.getByRole('status', { name: 'carets' }).textContent).toBe('3');
    // The next key types at each caret, still after its own "MA".
    fireEvent.keyDown(ta, { key: 'Y' });
    expect(ta.value).toBe('XYZMAY\nMAY\nMAY');
  });

  it('merges carets that a co-writer\'s deletion brought together', () => {
    render(<Box initial={'MAY\nMAY\nxx'} />);
    const ta = screen.getByRole('textbox', { name: 'Script' }) as HTMLTextAreaElement;
    ta.focus();
    ta.setSelectionRange(3, 3);
    fireEvent.keyDown(ta, { key: 'ArrowDown', ctrlKey: true, altKey: true });
    expect(screen.getByRole('status', { name: 'carets' }).textContent).toBe('2');
    fireEvent.click(screen.getByText('cowrite delete'));
    // One caret is left: back to the box's own.
    expect(screen.getByRole('status', { name: 'carets' }).textContent).toBe('1');
  });

  it('hands Tab to the editor with every caret, and keeps them when it answers', () => {
    const tab = (text: string, ranges: { anchor: number; head: number }[], reverse: boolean) => ({ text: text.toUpperCase() + (reverse ? 'r' : ''), ranges: ranges.map((r) => ({ anchor: r.anchor, head: r.head })) });
    render(<Box initial={'ma\nma'} onTab={tab} />);
    const ta = screen.getByRole('textbox', { name: 'Script' }) as HTMLTextAreaElement;
    ta.focus();
    ta.setSelectionRange(2, 2);
    fireEvent.keyDown(ta, { key: 'ArrowDown', ctrlKey: true, altKey: true });
    fireEvent.keyDown(ta, { key: 'Tab' });
    expect(ta.value).toBe('MA\nMA');
    expect(screen.getByRole('status', { name: 'carets' }).textContent).toBe('2');
  });

  it('with no answer from the editor, Tab ends multi-caret mode as before', () => {
    render(<Box initial={'ma\nma'} onTab={() => null} />);
    const ta = screen.getByRole('textbox', { name: 'Script' }) as HTMLTextAreaElement;
    ta.focus();
    ta.setSelectionRange(2, 2);
    fireEvent.keyDown(ta, { key: 'ArrowDown', ctrlKey: true, altKey: true });
    fireEvent.keyDown(ta, { key: 'Tab' });
    expect(screen.getByRole('status', { name: 'carets' }).textContent).toBe('1');
  });
});
