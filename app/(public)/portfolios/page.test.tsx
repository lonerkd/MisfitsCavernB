// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const crafts = vi.fn();
vi.mock('@/lib/supabase/public', () => ({ publicClient: () => null, listCraftNames: () => crafts(), listPublicPortfolios: async () => [] }));
import PortfoliosPage from './page';

afterEach(() => { cleanup(); vi.resetAllMocks(); });
const show = async () => render(await PortfoliosPage({ searchParams: Promise.resolve({}) }));

describe('/portfolios', () => {
  it('a failed craft read is said, with a way to try again; the directory still shows', async () => {
    crafts.mockResolvedValue(null);
    await show();
    expect(screen.getByRole('alert').textContent).toMatch(/could not load the craft filter/i);
    expect(screen.getByRole('link', { name: /try again/i }).getAttribute('href')).toBe('/portfolios');
    expect(screen.getByRole('heading', { name: 'Portfolios' })).toBeTruthy();
  });

  it('says nothing about crafts when there simply are none', async () => {
    crafts.mockResolvedValue([]);
    await show();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
