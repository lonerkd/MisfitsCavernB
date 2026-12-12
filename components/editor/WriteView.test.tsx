// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { HighlightLine, type HighlightLineProps } from './WriteView';

afterEach(cleanup);

const base: HighlightLineProps = {
  index: 3,
  text: 'INT. KITCHEN - NIGHT',
  type: 'slug',
  revisionMode: false,
  isCurrent: false,
  isReading: false,
  annotations: [],
  marks: undefined,
  draft: null,
  onRemoveAnnotation: vi.fn(),
  setAnnotationDraft: vi.fn(),
  submitAnnotation: vi.fn(),
};

describe('HighlightLine (S4 render cost)', () => {
  it('is memoised — unchanged lines bail out of a keystroke render', () => {
    // React.memo is the mechanism; the parent keeps prop identities stable
    // (annotationsByLine/contentLines useMemo, draft only on the caret line).
    expect((HighlightLine as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for('react.memo'));
  });

  it('re-renders when its own text changes', () => {
    const { rerender, container } = render(<HighlightLine {...base} />);
    rerender(<HighlightLine {...base} text="EXT. PIER - DAY" />);
    expect(container.textContent).toContain('EXT. PIER - DAY');
  });

  it('the caret line carries the add-note affordance, others do not', () => {
    const { container, rerender } = render(<HighlightLine {...base} />);
    expect(container.querySelector('[title="Add margin note"]')).toBeNull();
    rerender(<HighlightLine {...base} isCurrent />);
    expect(container.querySelector('[title="Add margin note"]')).toBeTruthy();
  });
});
