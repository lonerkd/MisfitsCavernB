// One short tick when a hold lands (the zone press, lib/os/PillContext).
//
// Android and most other browsers take navigator.vibrate. Safari on iPhone
// has no vibrate at all, so a hold there used to land in silence; since
// iOS 18 the one haptic a web page can ask for is the tick a switch-style
// checkbox gives when it is toggled, so a hidden switch is flipped instead.
// Neither is promised: a device without haptics, a phone in silent mode or
// an older iOS simply gives none, and the ring on the thing has already
// said the hold was heard. Nothing here may throw or move focus.

let iosSwitch: HTMLLabelElement | null = null;

function iosTick(doc: Document): boolean {
  if (!iosSwitch || !iosSwitch.isConnected) {
    const label = doc.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.dataset.mcHaptic = '';
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;';
    const input = doc.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    doc.body.appendChild(label);
    iosSwitch = label;
  }
  const active = doc.activeElement as HTMLElement | null;
  iosSwitch.click();
  // A label click can move focus to its input; put it back where it was.
  if (active && doc.activeElement !== active) active.focus?.({ preventScroll: true });
  return true;
}

/** True when this browser looks like Safari on iPhone/iPad (which has no navigator.vibrate). */
export function isIosWebKit(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> | undefined = typeof navigator !== 'undefined' ? navigator : undefined): boolean {
  if (!nav) return false;
  const ua = nav.userAgent ?? '';
  return /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
}

/** A short tick for a hold that landed. Returns which way it tried (for tests), or null. */
export function pressHaptic(): 'vibrate' | 'ios-switch' | null {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
      return 'vibrate';
    }
    if (typeof document !== 'undefined' && document.body && isIosWebKit()) {
      iosTick(document);
      return 'ios-switch';
    }
  } catch { /* no haptics on this device: the ring already said it */ }
  return null;
}
