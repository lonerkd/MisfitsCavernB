import { expect, type Locator } from '@playwright/test';

/**
 * Step a stepped disc (`SteppedDisc`, role slider; components/ui/DiscSwitch.tsx) on to the stop named `label`.
 * A click is one step forward from the stored value, and the disc follows the stored value once it is saved, so each
 * step waits for the disc to read its new stop before the next click: two quick clicks would race the save.
 */
export async function stepDiscTo(disc: Locator, label: string, { timeout = 15_000 }: { timeout?: number } = {}): Promise<void> {
  const max = Number(await disc.getAttribute('aria-valuemax')) + 1 || 8;
  for (let i = 0; i < max; i++) {
    const now = await disc.getAttribute('aria-valuetext');
    if (now === label) return;
    await disc.click();
    await expect(disc).not.toHaveAttribute('aria-valuetext', now ?? '', { timeout });
  }
  await expect(disc).toHaveAttribute('aria-valuetext', label, { timeout });
}
