// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { INDUSTRY_RULES } from '@/lib/industry/rules';

const toast = vi.fn();
const patchSettings = vi.fn().mockResolvedValue({});
const refreshProject = vi.fn().mockResolvedValue(undefined);

let isOwner = true;
let savedRules: Record<string, number> | null = null;

vi.mock('../StudioContext', () => ({
  useStudio: () => ({ project: { id: 'p1', settings: savedRules ? { industry_rules: savedRules } : null }, isOwner }),
}));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/os', () => ({ useProject: () => ({ refreshProject }) }));
vi.mock('@/lib/supabase/progress', () => ({ patchProjectSettings: (...a: unknown[]) => patchSettings(...a) }));

import { ProductionRulesSection } from './ProductionRulesSection';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  isOwner = true;
  savedRules = null;
});

describe('ProductionRulesSection', () => {
  it('shows the guild defaults when no project overrides are set', () => {
    render(<ProductionRulesSection />);
    // Click the summary to open the details
    const summary = screen.getByText(/production rules/i);
    fireEvent.click(summary);
    expect(screen.getByText(String(INDUSTRY_RULES.turnaroundHours))).toBeTruthy();
    expect(screen.getAllByText(String(INDUSTRY_RULES.mealAfterHours)).length).toBeGreaterThan(0);
    expect(screen.getByText(String(INDUSTRY_RULES.mealPenaltyLaterAmount))).toBeTruthy();
  });

  it('shows Edit rules button when owner', () => {
    render(<ProductionRulesSection />);
    const summary = screen.getByText(/production rules/i);
    fireEvent.click(summary);
    expect(screen.getByText('Edit rules')).toBeTruthy();
  });

  it('hides Edit rules when not owner', () => {
    isOwner = false;
    render(<ProductionRulesSection />);
    const summary = screen.getByText(/production rules/i);
    fireEvent.click(summary);
    expect(screen.queryByText('Edit rules')).toBeNull();
  });

  it('opens edit mode and saves with patchProjectSettings', async () => {
    render(<ProductionRulesSection />);
    fireEvent.click(screen.getByText(/production rules/i));
    fireEvent.click(screen.getByText('Edit rules'));

    const input = screen.getByLabelText('Turnaround') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => expect(patchSettings).toHaveBeenCalledWith('p1', expect.objectContaining({ industry_rules: { turnaroundHours: 12 } })));
    await waitFor(() => expect(refreshProject).toHaveBeenCalledWith('p1'));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Production rules saved', 'success'));
  });

  it('strips back fields equal to the global default on save', async () => {
    render(<ProductionRulesSection />);
    fireEvent.click(screen.getByText(/production rules/i));
    fireEvent.click(screen.getByText('Edit rules'));

    // Change nothing — clicking Save should store null (no overrides)
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => expect(patchSettings).toHaveBeenCalledWith('p1', { industry_rules: null }));
  });

  it('marks overridden fields with an asterisk', () => {
    savedRules = { turnaroundHours: 12 };
    render(<ProductionRulesSection />);
    // The summary itself should carry *
    expect(screen.getByText(/production rules \*/i)).toBeTruthy();
  });
});
