// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NEXT_NOT_FOUND'); } }));

import PrimitiveMatrixPage from './page';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('the primitive state matrix page', () => {
  it('shows each primitive in its states', () => {
    render(<PrimitiveMatrixPage />);
    expect(screen.getByRole('heading', { name: 'Primitive state matrix' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^primary (sm|md|lg)$/ })).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: 'disabled' }).every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    expect(screen.getByLabelText('Disabled field')).toHaveProperty('disabled', true);
    expect(screen.getByLabelText('Disabled select')).toHaveProperty('disabled', true);
    expect(screen.getByLabelText('Disabled text')).toHaveProperty('disabled', true);
  });
  it('shows cards, segments and opens the dialog in both shapes', () => {
    render(<PrimitiveMatrixPage />);
    expect(screen.getByRole('button', { name: /Acts as a button/ })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Segments md' })).toBeTruthy();
    for (const name of ['Open modal', 'Open sheet']) {
      fireEvent.click(screen.getByRole('button', { name }));
      expect(screen.getByRole('dialog')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    }
  });
  it('answers not found on a production deploy', () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(() => render(<PrimitiveMatrixPage />)).toThrow('NEXT_NOT_FOUND');
  });
});
