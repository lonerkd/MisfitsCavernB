// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const read = vi.fn();
vi.mock('@/lib/supabase/portfolio', () => ({ getPublicPortfolio: (t: string) => read(t) }));
vi.mock('@/lib/supabase/reports', () => ({ signedInUserId: async () => null }));
vi.mock('@/components/ui/ReportButton', () => ({ ReportButton: () => null }));
import { PortfolioView } from './PortfolioView';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('/p/[token]', () => {
  it('a link that leads nowhere is not found, and sends a visitor to the public directory', async () => {
    read.mockResolvedValue(null);
    render(<PortfolioView token="t" />);
    expect(await screen.findByText('PORTFOLIO NOT FOUND')).toBeTruthy();
    expect(screen.getByRole('link', { name: /browse portfolios/i }).getAttribute('href')).toBe('/portfolios');
    expect(screen.queryByText(/expired/i)).toBeNull();
  });

  it('a failed read says it could not load, and can be tried again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    read.mockRejectedValueOnce(new Error('down')).mockResolvedValue(null);
    render(<PortfolioView token="t" />);
    const retry = await screen.findByRole('button', { name: /try again/i });
    expect(screen.queryByText('PORTFOLIO NOT FOUND')).toBeNull();
    fireEvent.click(retry);
    expect(await screen.findByText('PORTFOLIO NOT FOUND')).toBeTruthy();
  });

  it('an image is shown as an image, never as a video or a clip to play', async () => {
    read.mockResolvedValue({ id: 'x', title: 'Stills', portfolio_blocks: [], profiles: null, portfolio_media: [{ id: 'm', title: 'Harbour', media_type: 'image', url: 'https://x/h.jpg' }] });
    render(<PortfolioView token="t" />);
    expect(await screen.findByText('1 PIECE')).toBeTruthy();
    expect(screen.queryByText('1 CLIP')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /view harbour/i }));
    expect(screen.getByRole('dialog').querySelector('img')?.getAttribute('src')).toBe('https://x/h.jpg');
    expect(screen.queryByText(/open media/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });

  it('a card is never blank: an image without an extension is its own thumbnail, and another link says what it is', async () => {
    read.mockResolvedValue({ id: 'x', title: 'Stills', portfolio_blocks: [], profiles: null, portfolio_media: [
      { id: 'a', title: '', media_type: 'image', url: 'https://cdn.x/abc123' },
      { id: 'b', title: '', media_type: 'gdrive', url: 'https://x/file.pdf' },
    ] });
    render(<PortfolioView token="t" />);
    await screen.findByText('2 PIECES');

    expect(document.querySelector('img[src="https://cdn.x/abc123"]')).toBeTruthy();
    expect(screen.getByText('MEDIA LINK')).toBeTruthy();
  });
});
