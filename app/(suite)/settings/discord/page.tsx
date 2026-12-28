'use client';

// Settings › Discord: link a Discord account to this Cavern account. The
// person gets a short-lived code here and types it into /link in Discord, so
// Discord itself says which Discord account it is. From then on /post, /meet
// and the Cavern's bot post into the Lounge under their name. They can see
// whether they are linked, and unlink.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOSGate } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { Button } from '@/components/ui/Button';
import { PanelLoading } from '@/components/ui/Loading';
import { myDiscordLink, unlinkDiscord } from '@/lib/supabase/channels';

export default function DiscordSettingsPage() {
  const { isLoading, user } = useOSGate();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [linked, setLinked] = useState<boolean | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let live = true;
    myDiscordLink()
      .then((l) => { if (live) setLinked(!!l); })
      .catch(() => { if (live) { setLinked(false); toast('Your Discord link couldn’t be read. Reload to try again.', 'error'); } });
    return () => { live = false; };
  }, [user, toast]);

  const getCode = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/discord/link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'code' }) });
      const body = await res.json().catch(() => ({})) as { ok?: boolean; code?: string; error?: string };
      if (!res.ok || !body.code) { toast(body.error ?? 'A code couldn’t be made. Try again.', 'error'); return; }
      setCode(body.code);
    } catch {
      toast('A code couldn’t be made. Check your connection and try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!code) return;
    try { await navigator.clipboard.writeText(`/link code:${code}`); toast('Copied. Paste it into Discord', 'success'); }
    catch { toast('Copying didn’t work here. Select the code and copy it instead.', 'error'); }
  };

  const unlink = async () => {
    if (!await confirm({ title: 'Unlink Discord?', message: 'Commands and messages from Discord will stop posting into the Lounge as you.', confirmLabel: 'Unlink' })) return;
    setBusy(true);
    const e = await unlinkDiscord();
    setBusy(false);
    if (e) { toast('Discord couldn’t be unlinked. Try again.', 'error'); return; }
    toast('Discord unlinked', 'success');
    setLinked(false);
  };

  if (isLoading || (user && linked === null)) return <PanelLoading label="Loading your Discord link" />;

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '48px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h1 style={{ fontSize: 22, margin: 0 }}>Discord and the Lounge</h1>
      <p style={{ margin: 0, color: 'var(--fg-muted)', fontSize: 14, lineHeight: 1.5 }}>
        A linked Discord account posts into the Lounge as you: <code>/post</code> and <code>/meet</code> in a connected Discord channel and,
        once the Cavern’s bot is running, anything you type there. You only post where you could post in the Lounge itself.
      </p>
      <p style={{ margin: 0, fontSize: 14 }}>{linked ? 'Your Discord account is linked.' : 'No Discord account is linked yet.'}</p>
      {code ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 13 }}>Type this in the Cavern’s Discord server within 15 minutes:</span>
          <code style={{ fontSize: 13, padding: '8px 10px', borderRadius: 8, background: 'var(--surface-2)', wordBreak: 'break-all', userSelect: 'all' }}>/link code:{code}</code>
          <div><Button size="sm" onClick={() => void copy()}>Copy</Button></div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" onClick={() => void getCode()} isLoading={busy} disabled={busy}>{linked ? 'Link another Discord account' : 'Get a link code'}</Button>
          {linked && <Button variant="quiet" size="sm" onClick={() => void unlink()} disabled={busy}>Unlink</Button>}
        </div>
      )}
      <p style={{ margin: 0, fontSize: 13 }}><Link href="/settings">Back to Settings</Link></p>
    </div>
  );
}
