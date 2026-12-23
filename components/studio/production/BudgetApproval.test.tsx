// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const name = vi.fn(async (): Promise<string | null> => 'sam');
vi.mock('@/lib/supabase/budget-approval', () => ({ budgetApproverName: () => name(), setBudgetApproved: vi.fn() }));
vi.mock('@/lib/supabase/progress', () => ({ announceProgressChange: vi.fn() }));
vi.mock('@/lib/os', () => ({ useProject: () => ({ refreshProject: vi.fn() }) }));
vi.mock('@/lib/studio', () => ({ money: (n: number) => `$${n}` }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));
import { BudgetApproval } from './BudgetApproval';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const show = (approvedBy: string | null) => render(
  <BudgetApproval projectId="p1" isOwner={false} lines={[{ amount: 100 } as never]} approvedAt="2026-11-22T12:00:00Z" approvedTotal={100} approvedLines={1} approvedBy={approvedBy} />,
);

describe('BudgetApproval says who approved', () => {
  it('names the approver', async () => {
    show('u1');
    expect(await screen.findByText(/^Approved .* by sam$/)).toBeTruthy();
  });
  it('names nobody when the stamp has no person', () => {
    show(null);
    expect(screen.getByText(/^Approved /).textContent).not.toContain(' by ');
    expect(name).not.toHaveBeenCalled();
  });
});
