// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

// ProductionLead pulls the data layer in; this test only needs the lead-ownership pair.
vi.mock('../StudioContext', () => ({ useStudio: () => ({}) }));
vi.mock('@/lib/brain/assemble', () => ({ fetchBrainInput: async () => null }));
import { OwnLeadContext, useOwnsLead } from './ProductionLead';

afterEach(cleanup);

function Host({ active, show = true }: { active: boolean; show?: boolean }) {
  const [own, setOwn] = useState(false);
  return (
    <OwnLeadContext.Provider value={{ own, setOwn }}>
      <output data-testid="own">{String(own)}</output>
      {show && <Tool active={active} />}
    </OwnLeadContext.Provider>
  );
}
function Tool({ active }: { active: boolean }) { useOwnsLead(active); return null; }

describe('the strip above a tool does not stack on the tool’s own lead', () => {
  it('a tool with its own lead on screen takes the strip down, and gives it back when it goes', () => {
    const { getByTestId, rerender } = render(<Host active />);
    expect(getByTestId('own').textContent).toBe('true');
    rerender(<Host active show={false} />);
    expect(getByTestId('own').textContent).toBe('false');
  });
  it('a tool whose lead is still loading leaves the strip alone', () => {
    const { getByTestId } = render(<Host active={false} />);
    expect(getByTestId('own').textContent).toBe('false');
  });
});
