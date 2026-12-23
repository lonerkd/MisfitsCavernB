// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const list = vi.fn();
vi.mock('@/lib/supabase/portfolio', () => ({ getPortfolioProjects: (id: string) => list(id) }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'u1' }) }));
vi.mock('@/lib/formats/formats', () => ({ useFormats: () => ({ formats: [] }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));
vi.mock('@/components/portfolio/PagePublishSetting', () => ({ PagePublishSetting: () => null }));
vi.mock('@/components/portfolio/CoverPicker', () => ({ CoverField: () => null }));
vi.mock('@/components/portfolio/LaurelsEditor', () => ({ LaurelsEditor: () => null }));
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
});
