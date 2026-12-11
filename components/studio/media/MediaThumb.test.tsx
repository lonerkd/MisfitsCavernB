// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MediaThumbVisual, THUMB_SRC_TIMEOUT_MS } from './MediaThumb';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const media = (kind: string, extra: Record<string, unknown> = {}) =>
  ({ kind, title: 'Femme Fatale Draft 1', external_url: null, storage_path: 'proj/file', ...extra }) as never;

describe('MediaThumbVisual — no infinite spinner', () => {
  it('a PDF with a storage path and no signed URL shows its cover immediately', () => {
    // Grids sign only image/video paths, so a document's src stays null
    // forever — the card must not wait on it (owner photo, Dec 11 2026).
    render(<MediaThumbVisual media={media('document')} src={null} />);
    expect(screen.getByText('PDF')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('audio and link files likewise never wait on a signed URL', () => {
    const { rerender } = render(<MediaThumbVisual media={media('audio')} src={null} />);
    expect(screen.getByText('Audio')).toBeTruthy();
    rerender(<MediaThumbVisual media={media('link', { external_url: 'https://example.com/x' })} src={null} />);
    expect(screen.getByText('example.com')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('an image waiting on its signed URL shows a skeleton, then the image', () => {
    const { rerender } = render(<MediaThumbVisual media={media('image')} src={null} />);
    expect(screen.getByRole('status')).toBeTruthy();
    rerender(<MediaThumbVisual media={media('image')} src="https://signed.example/i.jpg" />);
    expect(screen.getByAltText('Femme Fatale Draft 1')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('an image whose signed URL never arrives falls back to its cover', () => {
    vi.useFakeTimers();
    render(<MediaThumbVisual media={media('image')} src={null} />);
    expect(screen.getByRole('status')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(THUMB_SRC_TIMEOUT_MS); });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Image')).toBeTruthy();
  });

  it('an image that fails to load falls back to its cover', () => {
    render(<MediaThumbVisual media={media('image')} src="https://signed.example/i.jpg" />);
    fireEvent.error(screen.getByAltText('Femme Fatale Draft 1'));
    expect(screen.getByText('Image')).toBeTruthy();
  });

  it('uploaded video waits, then plays its poster frame', () => {
    const { rerender, container } = render(<MediaThumbVisual media={media('video')} src={null} />);
    expect(screen.getByRole('status')).toBeTruthy();
    rerender(<MediaThumbVisual media={media('video')} src="https://signed.example/v.mp4" />);
    expect(container.querySelector('video')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
