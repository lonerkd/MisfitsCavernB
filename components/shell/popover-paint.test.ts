import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The island's popovers are panels, not glass (the owner's shots, Dec 3, 2026): the projects list
// and the sound player painted var(--surface) inline, which under the frosted themes is a low-alpha
// tint — the page ghosted straight through them and their text collided with it. The notifications
// panel already carried the sanctioned recipe (solid --bg-3; under frost a 96% mix with a strong
// blur). These pins keep the three popovers on that one shared paint, in globals.css, never inline.
const css = readFileSync(join(process.cwd(), 'app', 'globals.css'), 'utf8');
const taskbar = readFileSync(join(process.cwd(), 'components', 'shell', 'EcosystemTaskbar.tsx'), 'utf8');
const audio = readFileSync(join(process.cwd(), 'components', 'shell', 'GlobalAudioWidget.tsx'), 'utf8');

describe('island popovers share the solid panel paint', () => {
  it('the shared class carries the panel recipe, frost included', () => {
    expect(css).toContain('.island-popover {');
    expect(css).toContain('background: var(--bg-3');
    expect(css).toContain('[data-frosted] .island-popover {');
    expect(css).toContain('background: color-mix(in srgb, var(--bg-3) 96%, transparent);');
  });

  it('the projects popover takes the class and no longer paints a surface inline', () => {
    expect(taskbar).toContain('className="island-popover"');
    expect(taskbar).not.toContain("background: 'var(--surface)'");
  });

  it('the sound popover takes the class and no longer paints a surface inline', () => {
    expect(audio).toContain('className="island-popover"');
    expect(audio).not.toContain("background: 'var(--surface)'");
    // The blur itself stays on the --frost token (S-D7): every frost switch governs it.
    expect(audio).toContain("backdropFilter: 'var(--frost, none)'");
  });
});
