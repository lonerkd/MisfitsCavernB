import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The password-reset journeys read their email from the local mail catcher. While `db:start` left it out, all four
// skipped on every nightly and the run stayed green.
describe('the local stack used by the browser journeys', () => {
  it('starts the mail catcher', () => {
    const { scripts } = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
    expect(scripts['db:start']).toContain('supabase start');
    expect(scripts['db:start']).not.toMatch(/mailpit|inbucket/);
  });
});
