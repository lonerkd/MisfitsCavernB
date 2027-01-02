'use client';

import { LazyMotion, MotionConfig } from 'framer-motion';
import { useEffect, useState } from 'react';

// The animation features load after first paint, as their own chunk, so they are not in any page's first load. Every animated element is
// an `m.*` component; `strict` makes a stray `motion.*` (which would pull the features back into the page) fail loudly in development.
const loadFeatures = () => import('framer-motion').then((mod) => mod.domMax);

export const REDUCE_MOTION_KEY = 'mc_reduce_motion';
export const MOTION_PREF_EVENT = 'mc-motion-pref-change';

// "Reduce motion" (Settings, per device) applies everywhere: the body class
// stops CSS animations/transitions, MotionConfig stops framer-motion ones.
// No choice made → follow the OS setting.
export default function MotionPreference({ children }: { children: React.ReactNode }) {
  const [pref, setPref] = useState<string | null>(null);

  useEffect(() => {
    const read = () => {
      let p: string | null = null;
      try { p = localStorage.getItem(REDUCE_MOTION_KEY); } catch {}
      setPref(p);
      const reduce = p === 'on' || (p == null && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      document.body.classList.toggle('reduce-motion', reduce);
    };
    read();
    window.addEventListener(MOTION_PREF_EVENT, read);
    return () => window.removeEventListener(MOTION_PREF_EVENT, read);
  }, []);

  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion={pref === 'on' ? 'always' : 'user'}>{children}</MotionConfig>
    </LazyMotion>
  );
}
