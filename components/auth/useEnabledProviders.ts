'use client';

import { useEffect, useState } from 'react';
import type { OAuthProvider } from '@/lib/auth/oauth';
import { enabledProviders } from '@/lib/auth/providers';

/**
 * The sign-in providers this deployment has switched on (lib/auth/providers.ts).
 * Null until known, so a page draws nothing rather than a button that may not work.
 */
export function useEnabledProviders(): OAuthProvider[] | null {
  const [list, setList] = useState<OAuthProvider[] | null>(null);
  useEffect(() => {
    let live = true;
    void enabledProviders().then((l) => { if (live) setList(l); });
    return () => { live = false; };
  }, []);
  return list;
}
