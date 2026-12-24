'use client';
import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { clearSharedBrainReads } from '@/lib/brain/assemble';
import { useSyncActivity } from '@/lib/island/useSyncActivity';
import { useWriteActivity } from '@/lib/island/useWriteActivity';
import { useCallActivity } from '@/lib/island/useCallActivity';
import { useMusicActivity } from '@/lib/island/useMusicActivity';
import { useOnSetActivity } from '@/lib/island/useOnSetActivity';

/**
 * What is running (the offline queue, a voice call, the music) is held on the island by hooks that watch things
 * which change often: a track's progress moves every second, a call's speaking ring several times a second, a
 * retry countdown every second. Each is subscribed here, in a component that renders nothing, so those changes
 * re-render this and not the whole island. The island itself re-renders only when what is held actually changes
 * (the activity store).
 */
export function ActivityBridges() {
  useSyncActivity();
  useWriteActivity();
  useCallActivity();
  useMusicActivity();
  return (
    <Suspense fallback={null}>
      <OnSetBridge />
      <ForgetReadsOnNavigation />
    </Suspense>
  );
}

/** Reads the query too (is this the On set page?), so it sits in the same Suspense boundary. */
function OnSetBridge(): null {
  useOnSetActivity();
  return null;
}

/**
 * The brain's shared reads (Home's lines, the island) live for one page view: a save on a tool must show up on the next one.
 * A page view is the path and the query: the Studio moves between its tools with `?tab=` and `?view=` alone.
 * (Its own component, in a Suspense boundary, because reading the query opts a page out of static rendering.)
 */
function ForgetReadsOnNavigation(): null {
  const pathname = usePathname();
  const search = useSearchParams()?.toString() ?? '';
  useEffect(() => () => clearSharedBrainReads(), [pathname, search]);
  return null;
}
