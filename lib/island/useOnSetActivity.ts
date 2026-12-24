'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useConfirm } from '@/components/ui/Confirm';
import { useToast } from '@/components/ui/Toast';
import { studio } from '@/lib/studio';
import { useActivity } from './activities';
import { ON_SET_HREF } from './onset';
import { onSetActivity } from './onSetActivity';
import { ON_SET_EVENT, useOnSet } from './useOnSet';

/** Holds the running shoot day on the island, on every page. */
export function useOnSetActivity(): void {
  const onSet = useOnSet();
  const router = useRouter();
  const pathname = usePathname();
  const view = useSearchParams()?.get('view');
  const confirm = useConfirm();
  const { toast } = useToast();
  const open = pathname === '/studio' && view === 'onset' ? undefined : () => router.push(ON_SET_HREF);

  const wrap = async () => {
    const target = onSet?.wrap;
    if (!target) return;
    try {
      if (!(await confirm({ title: 'Wrap the day?', message: 'This stamps the wrap time now. You can correct the time on the On set page.', confirmLabel: 'Wrap', danger: false }))) return;
      await studio.addSetLog({ project_id: target.projectId, kind: 'wrap', call_sheet_id: target.sheetId, at: new Date().toISOString() });
      toast('Wrapped', 'success');
      window.dispatchEvent(new Event(ON_SET_EVENT));
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not stamp the wrap', 'error');
    }
  };

  useActivity(onSetActivity(onSet, open, () => void wrap()));
}
