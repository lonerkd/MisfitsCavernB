import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The Projects page opens with a head of its own, like Home's (it had an invisible title and a lone button).
const page = readFileSync(join(process.cwd(), 'app/(suite)/projects/page.tsx'), 'utf8');

describe('the projects page head', () => {
  it('shows its title in the display voice instead of hiding it', () => {
    expect(page).not.toContain('<h1 className="sr-only">Projects</h1>');
    expect(page).toMatch(/<h1 style=\{\{ fontFamily: 'var\(--display\)'[^}]*\}\}>Projects<\/h1>/);
  });

  it('says how much is in flight once the list has loaded, and keeps the one action on desk and phone alike', () => {
    expect(page).toContain('in flight,');
    // New Project is the header's verb on every size (owner, Dec 11 2026:
    // the island no longer carries it, so the phone must not lose it).
    expect(page).toMatch(/onClick=\{handleNewProject\}/);
    expect(page).not.toMatch(/className="mc-desk-only"\s+onClick=\{handleNewProject\}/);
  });
});
