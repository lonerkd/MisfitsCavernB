// The shoot day as a held activity: where the day is, a way to the On set tools, Wrap, and stepping out. Pure; the hook is beside it.
import type { Activity } from './activities';
import type { OnSet } from './useOnSet';

/** Held only while the day is running: crew called and not yet wrapped. */
export function onSetActivity(onSet: OnSet | null, open: (() => void) | undefined, wrap: () => void): Activity | null {
  if (!onSet?.wrap || !onSet.line) return null;
  return {
    id: 'onset',
    kind: 'timer',
    tone: 'info',
    title: onSet.label,
    detail: onSet.line.full,
    controls: [
      ...(open ? [{ id: 'open', label: 'Open', run: open }] : []),
      { id: 'wrap', label: 'Wrap', run: wrap },
      // The pill's own × is not drawn while the day is held, so stepping out is here.
      { id: 'away', label: 'Step out', run: onSet.away },
    ],
  };
}
