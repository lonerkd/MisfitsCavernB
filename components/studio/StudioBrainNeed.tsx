'use client';

// The brain's top need for this viewer, handed from the Studio page (which owns the read) to the Overview's
// Next press, so the need shows as that block's "Also open" line with its reason, not as a second block.

import { createContext, useContext } from 'react';
import type { BrainControl } from '@/lib/brain';

export interface StudioBrainNeed { control: BrainControl; isOwner: boolean }

const Ctx = createContext<StudioBrainNeed | null>(null);
export const StudioBrainNeedProvider = Ctx.Provider;
export const useStudioBrainNeed = () => useContext(Ctx);
