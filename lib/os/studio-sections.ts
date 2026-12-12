import type { StudioSection, StudioTab } from '@/lib/os/progress';

/**
 * Which sections live inside which Studio tab. Data only, in a module of its
 * own, so the rule checker (shipped on the project page and the Lounge) can
 * validate a Studio address without pulling in the Studio's address logic.
 */
export const SECTIONS_BY_TAB: Partial<Record<StudioTab, readonly StudioSection[]>> = {
  story: ['characters', 'scenes', 'breakdown'],
  library: ['find', 'boards', 'sound', 'pitch', 'promos'],
  post: ['pipeline', 'review', 'paper'],
};
