import type { StudioSection, StudioTab } from '@/lib/os/progress';

/**
 * The sections each Studio tab takes in its address. Data only, so the path
 * rule checker can validate a Studio address without pulling in the Studio's
 * address logic (it runs in the client brain on the project page, the
 * projects list and the Lounge).
 */
export const SECTIONS_BY_TAB: Partial<Record<StudioTab, readonly StudioSection[]>> = {
  story: ['characters', 'scenes'],
  library: ['find', 'boards', 'sound', 'pitch', 'promos'],
  post: ['pipeline', 'review', 'paper'],
  // The print suite hub lives in the Office drawer, on the Production tab.
  production: ['print'],
};
