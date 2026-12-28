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
    expect(taskbar).toContain('!(latchRef.current || peekRef.current || (keymap.capsLock && capsLockOn(kbActiveRef.current, e)))');
  });

  it('search is the ~ key; E is Library now, no silent alias', () => {
    expect(taskbar).toContain('const key = deckKeyForEvent(e);');
    expect(taskbar).toContain('key === verbs.search');
    expect(taskbar).not.toContain('FIND_ALIAS_KEY');
    expect(taskbar).toContain('aria-label="Search (Caps Lock, then tilde)"');
    expect(taskbar).not.toContain("key === '/'");
  });

  it('the Caps layer is Tab project, Q–P apps, 1–9 zone digits (owner, 2026-12-12)', () => {
    expect(taskbar).toContain('key === verbs.project && !e.shiftKey');
    expect(taskbar).toContain('SUITE_APPS.find((a) => keymap.appKeys[a.id] === key)');
    expect(taskbar).toContain('d?.key === key && d.shift === e.shiftKey');
    expect(taskbar).not.toContain("key === 'p'");
    expect(taskbar).not.toContain("key === 'w'");
  });

  it('the deck handler is not subscribed conditionally on the Caps Lock state any more', () => {
    expect(taskbar).not.toContain('if (noDock || !kbActive || capsDismissed) return;');
    expect(taskbar).toContain("window.addEventListener('keydown', handler)");
  });
});
