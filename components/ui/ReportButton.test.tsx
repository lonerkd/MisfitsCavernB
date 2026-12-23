// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const reportItem = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({ error: null, again: false })));
vi.mock('@/lib/supabase/reports', () => ({ REASON_MAX: 500, KIND_NOUN: { portfolio: 'portfolio piece', media: 'media item' }, reportItem }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { ReportButton } from './ReportButton';

afterEach(() => { cleanup(); reportItem.mockClear(); });

describe('ReportButton for pieces and media', () => {
  it.each([['portfolio', 'portfolio piece'], ['media', 'media item']] as const)('names a %s in words and sends it', async (kind, noun) => {
    render(<ReportButton kind={kind} targetId="t1" />);
    fireEvent.click(screen.getByRole('button', { name: `Report this ${noun}` }));
    expect(screen.getByRole('dialog', { name: `Report this ${noun}` })).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Not theirs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(reportItem).toHaveBeenCalledWith(kind, 't1', 'Not theirs'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
