// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const list = vi.fn(), create = vi.fn(), del = vi.fn();
vi.mock('@/lib/supabase/portfolio', () => ({ getPortfolioProjects: (id: string) => list(id), createPortfolioProject: (...a: unknown[]) => create(...a), deletePortfolioProject: (id: string) => del(id) }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'u1' }) }));
vi.mock('@/lib/formats/formats', () => ({ useFormats: () => ({ formats: [] }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));
vi.mock('@/components/portfolio/PagePublishSetting', () => ({ PagePublishSetting: () => null }));
vi.mock('@/components/portfolio/CoverPicker', () => ({ CoverField: () => null }));
vi.mock('@/components/portfolio/LaurelsEditor', () => ({ LaurelsEditor: () => null }));
vi.mock('@/lib/os/undo-rows', () => ({ undoableDelete: async (o: { remove: () => Promise<unknown> }) => { await o.remove(); } }));
import ManagePortfolioPage from './page';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('/portfolio/manage', () => {
  it('a failed read stops loading, says so and can be tried again; it is never “no projects yet”', async () => {
    list.mockRejectedValueOnce(new Error('down')).mockResolvedValue([]);
    render(<ManagePortfolioPage />);
    const retry = await screen.findByRole('button', { name: /try again/i });
    expect(screen.queryByText('No portfolio projects yet')).toBeNull();
    fireEvent.click(retry);
    expect(await screen.findByText('No portfolio projects yet')).toBeTruthy();
  });

  it('Try again shows that it is reading, not the same message', async () => {
    list.mockRejectedValueOnce(new Error('down')).mockReturnValue(new Promise(() => {}));
    render(<ManagePortfolioPage />);
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    expect(screen.queryByRole('button', { name: /try again/i })).toBeNull();
    expect(screen.queryByText('No portfolio projects yet')).toBeNull();
  });

  it('a piece added after a failed read is shown, not hidden behind the error', async () => {
    list.mockRejectedValueOnce(new Error('down')).mockResolvedValue([{ id: 'p1', title: 'Pier', visibility: 'private', portfolio_media: [] }]);
    create.mockResolvedValue({ id: 'p1', title: 'Pier', visibility: 'private' });
    render(<ManagePortfolioPage />);
    await screen.findByRole('button', { name: /try again/i });
    fireEvent.click(screen.getByRole('button', { name: /new project/i }));
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: 'Pier' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
    expect(await screen.findByLabelText('Delete Pier')).toBeTruthy();
    expect(screen.queryByText(/could not load your portfolio/i)).toBeNull();
  });

  it('a piece header wraps its buttons under the title instead of squeezing it (3.89)', async () => {
    list.mockResolvedValue([{ id: 'p1', title: 'Pier', visibility: 'private', portfolio_media: [] }]);
    render(<ManagePortfolioPage />);
    await screen.findByLabelText('Delete Pier');
    const head = screen.getByTestId('portfolio-piece-head');
    expect(head.style.flexWrap).toBe('wrap');
    const title = head.firstElementChild as HTMLElement;
    expect(title.style.flex).toBe('1 1 200px');
    expect(title.style.minWidth).toBe('0px');
  });

  it('a refused delete reads the list again, so a piece already gone elsewhere does not stay', async () => {
    list.mockResolvedValueOnce([{ id: 'p1', title: 'Pier', visibility: 'private', portfolio_media: [] }]).mockResolvedValue([]);
    del.mockRejectedValue(new Error('nothing was removed'));
    render(<ManagePortfolioPage />);
    fireEvent.click(await screen.findByLabelText('Delete Pier'));
    expect(await screen.findByText('No portfolio projects yet')).toBeTruthy();
  });
});
