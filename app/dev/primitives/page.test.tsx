// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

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
  it('answers not found on a production deploy', () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(() => render(<PrimitiveMatrixPage />)).toThrow('NEXT_NOT_FOUND');
  });
});
