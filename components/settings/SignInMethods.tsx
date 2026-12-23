'use client';

import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import type { UserIdentity } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
import { OAUTH_PROVIDERS, isOAuthProvider, startLinkProvider, type OAuthProvider } from '@/lib/auth/oauth';
import { canDisconnect, identityLabel } from '@/lib/auth/identities';
import { useEnabledProviders } from '@/components/auth/useEnabledProviders';
import { ProviderMark } from '@/components/auth/ProviderMarks';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/Confirm';
import { useToast } from '@/components/ui/Toast';
import { LoadingText } from '@/components/ui/Skeleton';
import { useSearchParam } from '@/lib/hooks/useSearchParam';

type RowProps = { label: string; hint?: string; keywords?: string; control: ReactNode };

/** Where a connect returns to: this section of Settings. */
export const SIGN_IN_METHODS_PATH = '/settings#settings-sign-in-methods';

/**
 * Settings › Sign-in methods: every way into this account. Each provider the
 * deployment has on shows as connected (with the account it is) or offers
 * Connect; a connected one can be disconnected while another way in remains,
 * so nobody locks themselves out. `Row` is the settings page's own row.
 */
export function SignInMethods({ Row }: { Row: ComponentType<RowProps> }) {
  const providers = useEnabledProviders();
  const confirm = useConfirm();
  const { toast } = useToast();
  const [identities, setIdentities] = useState<UserIdentity[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.auth.getUserIdentities();
    if (error) { setLoadError('Could not read your sign-in methods. Reload to try again.'); return; }
    setLoadError('');
    setIdentities(data.identities);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the account's identities, an external system
  useEffect(() => { void load(); }, [load]);

  // A connect that came back with a reason (the sign-in callback attaches it):
  // said once, then taken off the address so a reload doesn't say it again.
  const returnedError = useSearchParam('oauth_error');
  useEffect(() => {
    if (!returnedError) return;
    toast(returnedError, 'error');
    const url = new URL(window.location.href);
    url.searchParams.delete('oauth_error');
    window.history.replaceState(null, '', url);
  }, [returnedError, toast]);

  const connect = async (provider: OAuthProvider) => {
    setBusy(provider);
    const failed = await startLinkProvider(provider, SIGN_IN_METHODS_PATH);
    // On success the browser is on its way to the provider.
    if (failed) { setBusy(null); toast(failed, 'error'); }
  };

  const disconnect = async (identity: UserIdentity) => {
    if (!identities || !canDisconnect(identities, identity)) return;
    const name = identityLabel(identity.provider);
    const ok = await confirm({
      title: `Disconnect ${name}?`,
      message: `You will no longer be able to sign in with this ${name} account. Your other sign-in methods stay as they are, and you can connect it again here.`,
      confirmLabel: 'Disconnect',
      danger: true,
    });
    if (!ok) return;
    setBusy(identity.identity_id);
    const { error } = await supabase.auth.unlinkIdentity(identity);
    setBusy(null);
    if (error) { toast(`Could not disconnect ${name}: ${error.message}`, 'error'); return; }
    toast(`${name} disconnected.`, 'success');
    await load();
  };

  if (loadError) return <Row label="Sign-in methods" hint={loadError} control={null} />;
  if (!identities || !providers) return <Row label="Sign-in methods" control={<LoadingText label="Reading your sign-in methods" />} />;

  const email = identities.find((i) => i.provider === 'email');
  const linked = (p: OAuthProvider) => identities.filter((i) => i.provider === p);
  const extra = identities.filter((i) => i.provider !== 'email' && isOAuthProvider(i.provider) && !providers.includes(i.provider));

  const disconnectButton = (identity: UserIdentity) => (
    <Button
      variant="quiet"
      size="sm"
      aria-label={`Disconnect ${identityLabel(identity.provider)}`}
      disabled={busy !== null || !canDisconnect(identities, identity)}
      title={canDisconnect(identities, identity) ? undefined : 'Your only way to sign in. Connect another first.'}
      onClick={() => void disconnect(identity)}
    >
      {busy === identity.identity_id ? 'Disconnecting…' : 'Disconnect'}
    </Button>
  );

  return (
    <>
      {email && (
        <Row
          label="Email and password"
          hint={String(email.identity_data?.email ?? '')}
          keywords="sign in method login"
          control={<span style={{ fontSize: 12, color: 'var(--fg-dim)' }}>Connected</span>}
        />
      )}
      {[...providers, ...extra.map((i) => i.provider as OAuthProvider)].filter((p, i, all) => all.indexOf(p) === i).map((p) => {
        const mine = linked(p);
        const label = OAUTH_PROVIDERS[p];
        if (mine.length === 0) {
          return (
            <Row
              key={p}
              label={label}
              hint={`Sign in with your ${label} account too.`}
              keywords="sign in method login connect link account"
              control={
                <Button variant="quiet" size="sm" aria-label={`Connect ${label}`} leftIcon={<ProviderMark provider={p} />} disabled={busy !== null} isLoading={busy === p} onClick={() => void connect(p)}>
                  Connect
                </Button>
              }
            />
          );
        }
        return mine.map((identity) => (
          <Row
            key={identity.identity_id}
            label={label}
            hint={`Connected${identity.identity_data?.email ? ` as ${String(identity.identity_data.email)}` : ''}.`}
            keywords="sign in method login disconnect unlink account"
            control={disconnectButton(identity)}
          />
        ));
      })}
    </>
  );
}
