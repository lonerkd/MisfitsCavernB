'use client';

import React, { useEffect, useState } from 'react';
import { CalendarPlus, Copy, RefreshCw } from 'lucide-react';
import { createFeed, deleteFeed, getFeedToken, replaceFeedToken } from '@/lib/supabase/calendar';
import { useCurrentUser } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { LoadingText } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import css from '@/app/(suite)/settings/settings.module.css';

/** The person's calendar subscription link: their shoot days, issued call sheets and assigned tasks in any calendar app. The link is the secret, so it can be replaced (the old one stops) or switched off. */
export function CalendarFeed() {
  const { user } = useCurrentUser();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    getFeedToken(user.id).then(
      (tk) => { if (alive) setToken(tk); },
      (e: unknown) => { if (alive) { toast(e instanceof Error ? e.message : "Couldn't load your calendar link. Reload to try again.", 'error'); setToken(null); } },
    );
    return () => { alive = false; };
  }, [user, toast]);

  const url = token ? `${typeof window === 'undefined' ? '' : window.location.origin}/api/calendar/${token}.ics` : '';
  const webcal = url.replace(/^https?:/, 'webcal:');

  const run = async (action: () => Promise<string | null>, done?: string) => {
    setBusy(true);
    try { setToken(await action()); if (done) toast(done, 'success'); }
    catch (e) { toast(e instanceof Error ? e.message : "Couldn't change your calendar link. Try again.", 'error'); }
    finally { setBusy(false); }
  };
  const turnOn = () => { if (user) void run(() => createFeed(user.id)); };
  const replace = async () => {
    if (!user || !await confirm({ title: 'Replace the link?', message: 'Calendars using the old link stop updating until you add the new one.', confirmLabel: 'Replace' })) return;
    await run(() => replaceFeedToken(user.id), 'New link ready. Add it to your calendar again.');
  };
  const turnOff = async () => {
    if (!user || !await confirm({ title: 'Turn the calendar feed off?', message: 'The link stops working. You can make a new one any time.', confirmLabel: 'Turn off', danger: true })) return;
    await run(async () => { await deleteFeed(user.id); return null; });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast('Link copied', 'success'); }
    catch { toast("Couldn't copy. Select the link and copy it.", 'error'); }
  };

  if (token === undefined) return <p className={`${css.hint} ${css.pad}`}><LoadingText label="Loading your calendar link" /></p>;
  if (token === null) {
    return (
      <div className={`${css.stack} ${css.pad}`}>
        <p className={css.hint}>Your shoot days, issued call sheets (with your own call time) and the tasks assigned to you, in the calendar on your phone. Anyone with the link can read it, so keep it to yourself.</p>
        <div><Button type="button" variant="quiet" size="md" leftIcon={<CalendarPlus size={16} aria-hidden />} onClick={turnOn} isLoading={busy}>Make my calendar link</Button></div>
      </div>
    );
  }
  return (
    <div className={`${css.stack} ${css.pad}`}>
      <p className={css.hint}>Add this link to Apple Calendar, Google Calendar or Outlook as a subscription. It updates itself. Anyone with the link can read it.</p>
      <Input readOnly aria-label="Calendar link" value={url} size="sm" onFocus={(e) => e.currentTarget.select()} />
      <div className={css.wrap}>
        <Button type="button" variant="quiet" size="sm" leftIcon={<Copy size={14} aria-hidden />} onClick={() => void copy()}>Copy</Button>
        <Button external href={webcal} variant="quiet" size="sm" leftIcon={<CalendarPlus size={14} aria-hidden />}>Open in calendar</Button>
        <Button type="button" variant="quiet" size="sm" leftIcon={<RefreshCw size={14} aria-hidden />} onClick={() => void replace()} disabled={busy}>New link</Button>
        <Button type="button" variant="danger" size="sm" onClick={() => void turnOff()} disabled={busy}>Turn off</Button>
      </div>
    </div>
  );
}
