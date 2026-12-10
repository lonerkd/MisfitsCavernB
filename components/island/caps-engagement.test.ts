import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The deck's keys used to be subscribed only while Caps Lock was already on: the subscription ran in
// an effect keyed on the Caps Lock state, so it landed after the render that showed the deck — and a
// key dispatched in between (a fast P after Caps Lock, exactly what island-projects-keys sends) reached
// no handler. First cold attempt failed, warm retry passed, three nightly runs in a row. These pins keep
// the engagement deterministic: the handler is registered on mount and gates inside itself, on state
// the pill context writes synchronously in its own key listener.
const pill = readFileSync(join(process.cwd(), 'lib', 'os', 'PillContext.tsx'), 'utf8');
const taskbar = readFileSync(join(process.cwd(), 'components', 'shell', 'EcosystemTaskbar.tsx'), 'utf8');

describe('the deck’s keys engage deterministically', () => {
  it('the pill context writes the Caps Lock ref inside its key listener, not in an effect after it', () => {
    expect(pill).toContain("kbRef.current = e.getModifierState('CapsLock')");
    expect(pill).toContain('kbActiveRef: kbRef');
  });

  it('the deck handler gates inside itself on that ref', () => {
    expect(taskbar).toContain('!capsLockOn(kbActiveRef.current, e)');
  });

  it('search is the ~ key, with E kept only as Find’s silent alias', () => {
    expect(taskbar).toContain('const key = deckKeyForEvent(e);');
    expect(taskbar).toContain("key === SLOT_KEYS.find || (key === FIND_ALIAS_KEY && findControl)");
    expect(taskbar).toContain('aria-label="Search (Caps Lock, then tilde)"');
    expect(taskbar).not.toContain("key === '/'");
  });

  it('the deck handler is not subscribed conditionally on the Caps Lock state any more', () => {
    expect(taskbar).not.toContain('if (noDock || !kbActive || capsDismissed) return;');
    expect(taskbar).toContain("window.addEventListener('keydown', handler)");
  });
});
