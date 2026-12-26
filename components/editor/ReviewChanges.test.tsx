// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReviewChanges, reviewOf } from './ReviewChanges';

afterEach(cleanup);
beforeAll(() => {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false, onchange: null })) as unknown as typeof window.matchMedia;
});

const DRAFT = 'INT. KITCHEN - DAY\n\nMARA\nMorning, sunshine.\n\nEXT. ROOF - NIGHT\n\nLeo waits by the ledge.';
const OLD = 'INT. KITCHEN - DAY\n\nMARA\nMorning.\n\nEXT. ROOF - NIGHT\n\nLeo waits.';

describe('Review mode', () => {
  it('offers every difference as its own change, none of them a clash', () => {
    const { offered, result } = reviewOf(DRAFT, OLD);
    expect(offered).toHaveLength(2);
    expect(result.clashes).toBe(0);
  });

  it('takes nothing until a change is ticked, then takes only the ticked ones as one edit', () => {
    const onApply = vi.fn();
    const toast = vi.fn();
    const onClose = vi.fn();
    render(<ReviewChanges draft={DRAFT} otherTitle="Blue revision" otherText={OLD} onApply={onApply} onClose={onClose} toast={toast} />);
    const take = screen.getByRole('button', { name: 'Take changes' });
    expect(take).toHaveProperty('disabled', true);
    expect(screen.getByRole('switch', { name: 'Take change 2, in EXT. ROOF - NIGHT' }).getAttribute('aria-checked')).toBe('false');

    fireEvent.click(screen.getByRole('switch', { name: 'Take change 2, in EXT. ROOF - NIGHT' }));
    fireEvent.click(screen.getByRole('button', { name: 'Take 1 change' }));
    expect(onApply).toHaveBeenCalledWith(DRAFT.replace('Leo waits by the ledge.', 'Leo waits.'));
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/Took 1 change from “Blue revision”/), 'success');
    expect(onClose).toHaveBeenCalled();
  });

  it('takes every change at once', () => {
    const onApply = vi.fn();
    render(<ReviewChanges draft={DRAFT} otherTitle="Blue revision" otherText={OLD} onApply={onApply} onClose={() => {}} toast={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Take every change' }));
    fireEvent.click(screen.getByRole('button', { name: 'Take 2 changes' }));
    expect(onApply).toHaveBeenCalledWith(OLD);
  });

  it('refuses when the draft changed while the review was open', () => {
    const onApply = vi.fn();
    const toast = vi.fn();
    const { rerender } = render(<ReviewChanges draft={DRAFT} otherTitle="Blue" otherText={OLD} onApply={onApply} onClose={() => {}} toast={toast} />);
    fireEvent.click(screen.getByRole('button', { name: 'Take every change' }));
    rerender(<ReviewChanges draft={DRAFT + '\n\nMore.'} otherTitle="Blue" otherText={OLD} onApply={onApply} onClose={() => {}} toast={toast} />);
    fireEvent.click(screen.getByRole('button', { name: 'Take 2 changes' }));
    expect(onApply).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/draft changed while the review was open/), 'error');
  });

  it('says so when there is nothing to take', () => {
    render(<ReviewChanges draft={DRAFT} otherTitle="Same" otherText={DRAFT} onApply={() => {}} onClose={() => {}} toast={() => {}} />);
    expect(screen.getByText(/already reads the same/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Take/ })).toBeNull();
  });

  it('offers a scene the other version moved as one change, taken or left whole', () => {
    const A = 'INT. KITCHEN - DAY\n\nMara pours coffee.\n\nEXT. ROOF - NIGHT\n\nLeo waits by the ledge.\n\nINT. HALL - DAY\n\nA door slams.';
    // The other version has the roof scene last.
    const B = 'INT. KITCHEN - DAY\n\nMara pours coffee.\n\nINT. HALL - DAY\n\nA door slams.\n\nEXT. ROOF - NIGHT\n\nLeo waits by the ledge.';
    expect(reviewOf(A, B).offered).toHaveLength(1);
    const onApply = vi.fn();
    const toast = vi.fn();
    render(<ReviewChanges draft={A} otherTitle="Blue revision" otherText={B} onApply={onApply} onClose={() => {}} toast={toast} />);
    fireEvent.click(screen.getByRole('switch', { name: /Take change 1, in Moved: EXT\. ROOF - NIGHT/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Take 1 change' }));
    expect(onApply).toHaveBeenCalledWith(B);
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/Took 1 change/), 'success');
  });
});
