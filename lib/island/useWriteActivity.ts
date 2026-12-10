'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useSession } from '@/lib/os/hooks';
import { WRITES_EVENT, loadWrites } from '@/lib/offline/write-queue';
import { WRITES_RESULT_EVENT } from '@/lib/offline/write-sync';
import type { FlushResult } from '@/lib/offline/write-queue';
import { useActivity } from './activities';
import { writeActivity, writeNotices } from './writeActivity';

const subscribe = (cb: () => void) => {
  for (const e of [WRITES_EVENT, 'online', 'offline', 'storage']) window.addEventListener(e, cb);
  return () => { for (const e of [WRITES_EVENT, 'online', 'offline', 'storage']) window.removeEventListener(e, cb); };
};

/** Holds the count of changes waiting on this device on the island, and says what happened when they were sent. */
export function useWriteActivity(): void {
  const { userId } = useSession();
  const { toast } = useToast();
  const waiting = useSyncExternalStore(subscribe, () => (userId ? loadWrites(userId).length : 0), () => 0);
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

  useEffect(() => {
    const onResult = (e: Event) => { for (const n of writeNotices((e as CustomEvent<FlushResult>).detail)) toast(n.text, n.tone); };
    window.addEventListener(WRITES_RESULT_EVENT, onResult);
    return () => window.removeEventListener(WRITES_RESULT_EVENT, onResult);
  }, [toast]);

  useActivity(writeActivity(waiting, online, () => window.dispatchEvent(new Event('online'))));
}
