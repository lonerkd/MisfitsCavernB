'use client';

import type { ReactNode } from 'react';
import { useFlag } from '@/components/Flag';
import { GoogleAccount } from './GoogleAccount';

/**
 * Settings › Google behind its flag. Loaded lazily by the settings page, so the flag check and the Google code stay
 * out of the chunks every page shares; `frame` is the page's own section around it.
 */
export function GoogleSection({ frame }: { frame: (body: ReactNode) => ReactNode }) {
  const on = useFlag('google');
  return on ? <>{frame(<GoogleAccount />)}</> : null;
}
