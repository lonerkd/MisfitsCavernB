// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PrintSuite } from './PrintSuite';
import { PrintSuiteDialog } from '@/components/ui/PrintSuiteDialog';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('PrintSuite hub', () => {
  it('lists every document grouped, whole card into its tool, local ones named', () => {
    render(<PrintSuite />);
    expect(screen.getByRole('heading', { name: 'Print suite' })).toBeTruthy();
    expect(screen.getByText('ScriptOS — prints in place')).toBeTruthy();
    expect(screen.getByText('The shoot — prints in place')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open the budget' }).getAttribute('href')).toBe('/studio?tab=production&view=money');
    expect(screen.getByRole('link', { name: 'Open the call sheet' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search documents'), { target: { value: 'cue sheet' } });
    expect(screen.getByRole('link', { name: /Open music cue sheet/i })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open the budget' })).toBeNull();
  });
});

describe('PrintSuiteDialog', () => {
  it('offers this document and the way to the hub', () => {
    const onPrint = vi.fn(); const onCsv = vi.fn();
    render(<PrintSuiteDialog label="the budget" onPrint={onPrint} onCsv={onCsv} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /^Print \/ PDF: the budget/i }));
    fireEvent.click(screen.getByRole('button', { name: /^CSV: the budget/i }));
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(onCsv).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /Open the print suite/ }).getAttribute('href')).toBe('/studio?tab=production&section=print');
  });
});
