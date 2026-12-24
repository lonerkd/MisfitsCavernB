// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const goTo = vi.fn();
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p' }, goTo }) }));

import { LinkedRecords, viewOfKind } from './LinkedRecords';

afterEach(() => { cleanup(); goTo.mockClear(); });

describe('LinkedRecords', () => {
  it('counts each tool that names the row and opens that tool', () => {
    render(<LinkedRecords name="Ana" counts={[{ kind: 'safety', label: 'Safety', count: 2 }, { kind: 'risks', label: 'Risk register', count: 1 }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Risk register: 1 record naming Ana' }));
    expect(goTo).toHaveBeenCalledWith('production', 'risk');
    expect(screen.getByRole('button', { name: 'Open Safety: 2 records naming Ana' }).textContent).toBe('Safety: 2');
  });

  it('shows nothing for a row no record names', () => {
    const { container } = render(<LinkedRecords name="Ana" counts={undefined} />);
    expect(container.firstChild).toBeNull();
  });

  it('sends a retired tool’s records to the view that took them over', () => {
    expect(viewOfKind('wraps')).toBe('reports');
    expect(viewOfKind('permits')).toBe('paperwork');
    expect(viewOfKind('purchaseOrders')).toBe('po');
    expect(viewOfKind('nonsense')).toBeNull();
  });
});
