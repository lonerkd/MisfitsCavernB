import { describe, expect, it } from 'vitest';
import { noBudgetHint, noScriptHint } from './overview-hints';

describe('the Overview hints by pack', () => {
  it('keeps film\'s words', () => {
    expect(noBudgetHint(true)).toContain('Prep › Breakdown');
    expect(noScriptHint(true)).toContain('screenplay');
  });
  it('does not send a pack without a production layer to the Breakdown or a screenplay', () => {
    expect(noBudgetHint(false)).not.toMatch(/Breakdown|script/);
    expect(noScriptHint(false)).not.toMatch(/screenplay|scenes/i);
  });
});
