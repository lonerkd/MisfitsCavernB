'use client';

// Links a Discord account to the signed-in Cavern account. /link in Discord
// gives the person a link here with a short-lived code; with it they press
// Link, and from then on /post, /meet and the Cavern's bot post into the
// Lounge under their own name. Without a code the page shows the link they
// have, and lets them remove it.

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useOSGate } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { Button } from '@/components/ui/Button';
import { PanelLoading } from '@/components/ui/Loading';
import { myDiscordLink, unlinkDiscord } from '@/lib/supabase/channels';

export default function DiscordLinkPage() {
  return <Suspense fallback={<PanelLoading label="Loading your Discord link" />}><DiscordLink /></Suspense>;
}

function DiscordLink() {
  const { isLoading, user } = useOSGate();
  const code = useSearchParams().get('code');
  const { toast } = useToast();
  const confirm = useConfirm();
  const [linked, setLinked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => setLinked(!!(await myDiscordLink())), []);
  useEffect(() => {
    if (!user) return;
    let live = true;
    myDiscordLink().then((l) => { if (live) setLinked(!!l); }).catch(() => { if (live) setLinked(false); });
    return () => { live = false; };
  }, [user]);

  const link = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/discord/link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const body = await res.json().catch(() => ({})) as { ok?: boolean; error?: string };
      if (!res.ok || !body.ok) { toast(body.error ?? 'The link couldn’t be saved. Try again.', 'error'); return; }
      toast('Your Discord account is linked', 'success');
      await refresh();
    } catch {
      toast('The link couldn’t be saved. Check your connection and try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const unlink = async () => {
    if (!await confirm({ title: 'Unlink Discord?', message: 'Commands and messages from Discord will stop posting into the Lounge as you.', confirmLabel: 'Unlink' })) return;
    setBusy(true);
    const e = await unlinkDiscord();
    setBusy(false);
    if (e) { toast('Discord couldn’t be unlinked. Try again.', 'error'); return; }
    toast('Discord unlinked', 'success');
    await refresh();
  };

  if (isLoading || (user && linked === null)) return <PanelLoading label="Loading your Discord link" />;

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '48px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h1 style={{ fontSize: 22, margin: 0 }}>Discord and the Lounge</h1>
      <p style={{ margin: 0, color: 'var(--fg-muted)', fontSize: 14, lineHeight: 1.5 }}>
        A linked Discord account posts into the Lounge as you: <code>/post</code> and <code>/meet</code> in a connected Discord channel, and,
        once the Cavern’s bot is running, anything you type there. You only post where you could post in the Lounge itself.
      </p>
      {linked ? (
        <>
          <p style={{ margin: 0, fontSize: 14 }}>Your Discord account is linked.</p>
          <div style={{ display: 'flex', gap: 8 }}>
            {code && <Button size="sm" onClick={() => void link()} isLoading={busy} disabled={busy}>Link this Discord account instead</Button>}
            <Button variant="quiet" size="sm" onClick={() => void unlink()} disabled={busy}>Unlink</Button>
          </div>
        </>
      ) : code ? (
        <div><Button onClick={() => void link()} isLoading={busy} disabled={busy}>Link my Discord account</Button></div>
      ) : (
        <p style={{ margin: 0, fontSize: 14 }}>Type <code>/link</code> in the Cavern’s Discord server to get a link for your account. It works for 15 minutes.</p>
      )}
      <p style={{ margin: 0, fontSize: 13 }}><Link href="/lounge">Back to the Lounge</Link></p>
    </div>
  );
}
