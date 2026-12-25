// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const toast = vi.fn();
const print = vi.fn();
const save = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/print/print', () => ({ printDocument: (...a: unknown[]) => print(...a) }));
vi.mock('@/lib/print/download', () => ({ downloadCsv: (...a: unknown[]) => save(...a) }));
import { PrintButton } from './PrintButton';

const withTable = { title: 'T', kind: 'K', blocks: [{ type: 'table' as const, columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] }] };
const noTable = { title: 'T', kind: 'K', blocks: [{ type: 'text' as const, text: 'hi' }] };
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('PrintButton', () => {
  it('routes into the print suite, which prints and saves a CSV when the page has a table', () => {
    print.mockReturnValue(true); save.mockReturnValue(true);
    render(<PrintButton label="the budget" build={() => withTable} />);
    expect(screen.queryByRole('button', { name: /^Print \/ PDF:/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Print suite: the budget/i }));
    expect(screen.getByRole('link', { name: /Open the print suite/ }).getAttribute('href')).toBe('/studio?tab=production&section=print');
    fireEvent.click(screen.getByRole('button', { name: /^Print \/ PDF: the budget/i }));
    fireEvent.click(screen.getByRole('button', { name: /^CSV:/ }));
    expect(print).toHaveBeenCalledWith(withTable);
    expect(save).toHaveBeenCalledWith(withTable);
    expect(toast).not.toHaveBeenCalled();
  });
  it('says so when there is no table to save, when saving or printing fails, and when the page cannot be built', () => {
    render(<PrintButton local label="x" build={() => noTable} />);
    fireEvent.click(screen.getByRole('button', { name: /^CSV:/ }));
    expect(toast).toHaveBeenCalledWith('There is nothing in a table to save yet.', 'info');
    cleanup(); toast.mockClear();
    save.mockReturnValue(false); print.mockReturnValue(false);
    render(<PrintButton local label="x" build={() => withTable} />);
    fireEvent.click(screen.getByRole('button', { name: /^CSV:/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Print \/ PDF: x/i }));
    expect(toast).toHaveBeenCalledWith('Could not save the file.', 'error');
    expect(toast).toHaveBeenCalledWith('Could not open the print dialog.', 'error');
    cleanup(); toast.mockClear();
    render(<PrintButton local label="x" build={() => { throw new Error('nope'); }} />);
    fireEvent.click(screen.getByRole('button', { name: /^CSV:/ }));
    expect(toast).toHaveBeenCalledWith('nope', 'error');
  });
  it('local can leave the CSV button out', () => {
    render(<PrintButton local label="x" csv={false} build={() => withTable} />);
    expect(screen.queryByRole('button', { name: /^CSV:/ })).toBeNull();
  });

  it('names each button with the text it shows (WCAG label in name)', () => {
    render(<PrintButton local label="the budget" build={() => withTable} />);
    for (const b of screen.getAllByRole('button')) expect(b.getAttribute('aria-label')).toContain((b.textContent ?? '').trim());
  });
});

describe('PrintButton where one view prints two documents', () => {
  it('says which sheet on the button, and stays plain otherwise', () => {
    const build = () => { throw new Error('not pressed'); };
    render(<><PrintButton label="the wardrobe sheet" sheet="Wardrobe" build={build} /><PrintButton label="the call sheet" build={build} /></>);
    expect(screen.getByRole('button', { name: 'Print suite: Wardrobe' }).textContent).toContain('Print suite: Wardrobe');
    expect(screen.getByRole('button', { name: 'Print suite: the call sheet' }).textContent?.trim()).toBe('Print suite');
  });
});
