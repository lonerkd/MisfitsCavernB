# Session - 2026-11-28: the brief's phase tabs say what they show (#731)

The nightly's `accessibility` spec failed on the project page: each brief tab showed "Development 0/5 brief" but its `aria-label` read "Development brief: 0 of 5 answered", so the visible text was not in the accessible name (WCAG 2.5.3; voice control cannot match it). The override is gone: the name is what is shown, and the full sentence stays in the tooltip.

Also: `mobile.spec`'s contrast check ran while the home hero was still fading in, and read the half-faded subtitle (and once the On set pill) as too faint. It now waits for the page to rest, as `admin-sweep` does. No colour changed.

**Verified** against a local stack and a production build: `accessibility` passes (every page); the phone test gets past its contrast check and still fails later on an expectation from before the compact island (#793). Typecheck.
