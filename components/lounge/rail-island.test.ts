import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

// Held sideways the Lounge's rail sits beside the conversation, and its foot (Settings) went under the island
// (e2e/phone-core-surfaces proves it in a browser).
describe('the Lounge rail clears the island in the split view', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  const rail = readFileSync('components/lounge/ChannelRail.tsx', 'utf8');

  it('pads the rail by the island’s height, and not while the keyboard hides the island', () => {
    expect(css).toContain(".mc-lounge-body[data-split='true'] .mc-lounge-channels { padding-bottom: var(--taskbar-height, 0px); }");
    expect(css).toContain("html[data-typing='true'] .mc-lounge-body[data-split='true'] .mc-lounge-channels { padding-bottom: 0; }");
  });

  it('shortens the foot it pads', () => {
    expect(css).toContain(".mc-lounge-body[data-split='true'] .mc-lounge-me {");
    expect(rail).toContain('className="mc-lounge-me"');
  });
});
