// Runs something that moves the page only once the pointer is up. The island grows back from its typing dot when a field
// loses focus, which a mouse press does between pointerdown and pointerup: it slid over the button being clicked and took
// the release, so the click was lost.
export function afterPress(win: EventTarget) {
  let pressed = false;
  let waiting: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  // A task later, never at once: the click (and a tap's compatibility events) are dispatched after the release.
  const soon = (fn: () => void) => { timer = setTimeout(fn, 0); };
  const down = () => { pressed = true; };
  const up = () => {
    pressed = false;
    if (waiting) soon(waiting);
    waiting = null;
  };
  const cancel = () => {
    waiting = null;
    if (timer) clearTimeout(timer);
  };
  win.addEventListener('pointerdown', down, true);
  win.addEventListener('pointerup', up, true);
  win.addEventListener('pointercancel', up, true);
  return {
    run(fn: () => void) {
      cancel();
      if (pressed) waiting = fn;
      else soon(fn);
    },
    cancel,
    dispose() {
      cancel();
      win.removeEventListener('pointerdown', down, true);
      win.removeEventListener('pointerup', up, true);
      win.removeEventListener('pointercancel', up, true);
    },
  };
}
