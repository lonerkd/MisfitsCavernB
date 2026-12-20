// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('@/lib/supabase/usage', () => ({
  getPlatformUsage: async () => ({ database_bytes: 450 * 1024 * 1024, storage_bytes: 2 * 1024 * 1024 * 1024, storage_objects: 9, users: 120, largest_tables: [{ name: 'scripts', bytes: 4096 }] }),
}));

import AdminHealthPage from './page';

describe('admin health', () => {
  it('sets usage against the free plan and says what it cannot read', async () => {
    render(<AdminHealthPage />);
    await waitFor(() => expect(screen.getByRole('meter', { name: 'Database size' })).toBeTruthy());
    expect(screen.getByText(/over/)).toBeTruthy(); // storage 2 GB of 1 GB
    expect(screen.getByText(/close/)).toBeTruthy(); // database 90%
    expect(screen.getByText('scripts')).toBeTruthy();
    expect(screen.getByText(/Egress and Realtime are not shown/)).toBeTruthy();
  });
});
