// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { PostModal } from './PostModal';

vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/supabase/jobs', () => ({ postJob: vi.fn(), RATE_TYPE_OPTIONS: [{ value: 'hourly', label: 'Per hour' }, { value: 'fixed', label: 'Flat' }] }));
vi.mock('@/lib/supabase/audit', () => ({ logAuditAction: vi.fn() }));
vi.mock('@/lib/supabase/activity', () => ({ logActivity: vi.fn() }));
vi.mock('@/components/crafts/CraftPicker', () => ({ CraftPicker: () => null }));

afterEach(cleanup);

describe('PostModal rate unit', () => {
  it('paints the chosen unit with a paired token, so its text reads in every theme', () => {
    render(<PostModal onClose={vi.fn()} onCreated={vi.fn()} userId="u" projectId={null} projectTitle={null} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Flat' }));
    const chosen = screen.getByRole('radio', { name: 'Flat' });
    expect(chosen.getAttribute('aria-checked')).toBe('true');
    expect(chosen.style.background).toBe('var(--violet)');
    expect(chosen.style.color).toBe('var(--on-violet)');
  });
});

describe('PostModal rate amount', () => {
  it('is a number field that holds what is typed', () => {
    render(<PostModal onClose={vi.fn()} onCreated={vi.fn()} userId="u" projectId={null} projectTitle={null} />);
    const amount = screen.getByRole('spinbutton', { name: 'Rate amount' }) as HTMLInputElement;
    fireEvent.change(amount, { target: { value: '250' } });
    expect(amount.value).toBe('250');
    expect(amount.placeholder).toBe('0.00');
  });
});
