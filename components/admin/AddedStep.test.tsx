// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { addedStep } from '@/lib/os/rules/check';
import { AddedStepForm, type StepChoices } from './AddedStep';

const choices: StepChoices = { milestones: [{ id: 'call-sheet', label: 'Send the call sheet' }], workflows: [{ id: 'short', label: 'Short film' }, { id: 'feature', label: 'Feature film' }] };

afterEach(cleanup);

describe('adding a Guide step on Admin › Path', () => {
  it('saves a step the Guide can read: its phase, words, place and the milestone it follows', () => {
    const onSave = vi.fn();
    render(<AddedStepForm phase="pre-production" choices={choices} busy={false} onSave={onSave} onCancel={() => undefined} />);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Walk the set with the DP' } });
    fireEvent.change(screen.getByLabelText('The checklist line'), { target: { value: 'Walk each set and agree the first shot.' } });
    fireEvent.change(screen.getByLabelText('Ticks itself when'), { target: { value: 'call-sheet' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Add a step' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    const patch = onSave.mock.calls[0][0];
    expect(patch).toMatchObject({ phase: 'pre-production', title: 'Walk the set with the DP', hours: 2, milestone: 'call-sheet', text: { do: 'Walk each set and agree the first shot.' } });
    expect(patch.workflows).toBeUndefined();
    expect(addedStep('added-walk-the-set', patch)).toMatchObject({ ok: true });
  });

  it('does not save a step without its checklist line', () => {
    const onSave = vi.fn();
    render(<AddedStepForm phase="development" choices={choices} busy={false} onSave={onSave} onCancel={() => undefined} />);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Something' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Add a step' }));
    expect(onSave).not.toHaveBeenCalled();
  });
});
