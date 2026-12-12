'use client';

import React, { useEffect, useState } from 'react';
import { Link2, Unlink } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { LoadingText } from '@/components/ui/Skeleton';
import { connectGoogle, disconnectGoogle, googleOutcomeMessage, useGoogleStatus } from '@/lib/google/client';
import { FEATURE_LABEL, GOOGLE_FEATURES, type GoogleFeature } from '@/lib/google/scopes';

const mono: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' };
const hint: React.CSSProperties = { fontSize: 11, color: 'var(--fg-dim)', lineHeight: 1.5, margin: 0 };

/**
 * Settings › Google: connect a Google account, see which one and what it may do, add a feature's permission, or
 * disconnect (which also removes the permission at Google). Each feature asks for its own permission, once.
 */
export function GoogleAccount() {
  const { status, reload } = useGoogleStatus();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);

  // Back from Google: say what happened once, then take the marker out of the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const said = googleOutcomeMessage(url.searchParams.get('google'));
    if (!said) return;
    toast(said.text, said.kind);
    url.searchParams.delete('google');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, [toast]);

  const connect = async (features: GoogleFeature[]) => {
    setBusy(true);
    try { await connectGoogle(features); }
    catch (e) { toast(e instanceof Error ? e.message : 'Google sign-in could not start.', 'error'); setBusy(false); }
  };
  const disconnect = async () => {
    if (!await confirm({ title: 'Disconnect Google?', message: 'The Cavern stops using your Google account and asks Google to remove its permission. Nothing in your Google account is deleted.', confirmLabel: 'Disconnect', danger: true })) return;
    setBusy(true);
    try { await disconnectGoogle(); toast('Google disconnected.', 'success'); reload(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not disconnect Google.', 'error'); }
    finally { setBusy(false); }
  };

  if (status === undefined) return <p style={hint}><LoadingText label="Loading your Google connection" /></p>;
  if (status === null) return <p style={hint}>Couldn’t check your Google connection. Reload to try again.</p>;
  if (!status.configured) return <p style={hint}>Google isn’t set up on this site yet.</p>;

  const account = status.account;
  if (!account) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        <p style={hint}>Use your Google account in the Cavern: pick people from your Contacts, make Meet links, and send mail from your own Gmail. Each one asks Google for its own permission the first time you use it.</p>
        <div><Button variant="quiet" size="sm" leftIcon={<Link2 aria-hidden />} onClick={() => void connect([])} disabled={busy}>{busy ? 'Opening Google…' : 'Connect Google'}</Button></div>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <p style={{ ...hint, color: 'var(--fg)' }}>Connected as <strong>{account.email}</strong></p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
        {GOOGLE_FEATURES.map((f) => {
          const on = account.features.includes(f);
          return (
            <li key={f} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, color: 'var(--fg)' }}>{FEATURE_LABEL[f].name}</div>
                <div style={hint}>{FEATURE_LABEL[f].what}</div>
              </div>
              {on
                ? <span style={{ ...mono, color: 'var(--fg-muted)' }}>ALLOWED</span>
                : <Button variant="quiet" size="sm" onClick={() => void connect([f])} disabled={busy}>Allow<span className="sr-only"> {FEATURE_LABEL[f].name}</span></Button>}
            </li>
          );
        })}
      </ul>
      <div><Button variant="danger" size="sm" leftIcon={<Unlink aria-hidden />} onClick={() => void disconnect()} disabled={busy}>Disconnect</Button></div>
    </div>
  );
}
