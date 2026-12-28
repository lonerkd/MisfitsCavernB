                                                                    'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { ensureProfile } from '@/lib/supabase/profiles';
import { clearAuthNextCookie, recalledAuthTarget } from '@/lib/auth/redirect';
import { leaveAfterAuth } from '@/lib/auth/navigate';
import type { Session } from '@supabase/supabase-js';
import { AUTH_LINKING_KEY, AUTH_PROVIDER_KEY, OAUTH_PROVIDERS, callbackError, isOAuthProvider, oauthErrorMessage, type OAuthProvider } from '@/lib/auth/oauth';

/** A brand-new account: its first sign-in is its creation. */
function isFirstSignIn(session: Session): boolean {
  const created = Date.parse(session.user.created_at ?? '');
  const signedIn = Date.parse(session.user.last_sign_in_at ?? '');
  return Number.isFinite(created) && Number.isFinite(signedIn) && Math.abs(signedIn - created) < 60_000;
}

/** `path` with the sign-in error attached for the page it lands on to show. */
function withOAuthError(path: string, message: string): string {
  const url = new URL(path, 'https://cavern.invalid');
  url.searchParams.set('oauth_error', message);
  return `${url.pathname}${url.search}${url.hash}`;
}

export default function AuthCallback() {
  const router = useRouter();

  useEffect(() => {

    // Where the person was actually headed, remembered in a cookie by the
    // sign-in page (or Settings › Sign-in methods) before the provider hop and
    // recalled — once — here.
    const target = recalledAuthTarget(document.cookie);
    document.cookie = clearAuthNextCookie();
    let provider: OAuthProvider | null = null;
    let linking = false;
    try {
      const p = window.sessionStorage.getItem(AUTH_PROVIDER_KEY);
      linking = window.sessionStorage.getItem(AUTH_LINKING_KEY) === '1';
      window.sessionStorage.removeItem(AUTH_PROVIDER_KEY);
      window.sessionStorage.removeItem(AUTH_LINKING_KEY);
      provider = isOAuthProvider(p) ? p : null;
    } catch { /* storage off */ }

    let done = false;
    const finish = (path: string, session?: Session) => {
      if (done) return;
      done = true;
      (async () => {
        if (session) {
          try { await ensureProfile(session); } catch (e) { console.error('Failed to ensure profile:', e); }
          // This sign-in was with Discord: link that Discord account (only when the person has no link yet), so Discord can post into the Lounge as them.
          if (provider === 'discord') {
            void fetch('/api/discord/link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'sign-in' }) }).catch(() => undefined);
          }
        }
        leaveAfterAuth(router, session && isFirstSignIn(session) && !path.startsWith('/settings') ? '/welcome' : path);
      })();
    };
    // A failure lands where it can be read: back where the person was when
    // they are still signed in (a connect from Settings that failed), else the
    // sign-in page. Never a silent bounce.
    const fail = async (raw: string | null) => {
      if (done) return;
      const message = oauthErrorMessage(raw, provider) ?? 'The sign-in didn’t finish. Try again.';
      const { data: { session } } = await supabase.auth.getSession();
      if (done) return;
      done = true;
      leaveAfterAuth(router, withOAuthError(session ? target : target === '/' ? '/auth' : `/auth?redirect=${encodeURIComponent(target)}`, message));
    };

    // The provider (or Supabase) said no: say why instead of waiting. Read
    // before listening, so a session that was already here (a connect from
    // Settings that failed) cannot carry the person on as if it worked.
    const providerError = callbackError(window.location.href);
    if (providerError) {
      void fail(providerError);
      return;
    }

    // A connect from Settings starts signed in, so a session here proves nothing: that path is decided below, after the
    // provider is checked on the account. A sign-in may finish as soon as a session arrives.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && !linking) finish(target, session);
    });

    (async () => {

      // The client finishes the exchange itself when it loads (detectSessionInUrl). Its own result says why it failed
      // (signups closed, the provider already on another account), so that is what is shown; trying the code again
      // here would only fail on the spent verifier and hide the reason.
      const { error: initError } = await supabase.auth.initialize();
      if (initError) { await fail(initError.message); return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (session && linking && provider) {
        const { data, error } = await supabase.auth.getUserIdentities();
        if (error || !data?.identities.some((i) => i.provider === provider)) {
          await fail(error?.message ?? `The ${OAUTH_PROVIDERS[provider]} account wasn’t connected. Try again.`);
          return;
        }
      }
      if (session) { finish(target, session); return; }
      const code = new URL(window.location.href).searchParams.get('code');
      if (code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (data?.session) { finish(target, data.session); return; }
        await fail(error?.message ?? null);
        return;
      }
      await fail(null);
    })();

    // A slow phone network can take a while; after this the person is told, not left waiting.
    const timeout = setTimeout(() => { void fail('The sign-in is taking too long. Check your connection and try again.'); }, 20000);

    return () => { subscription.unsubscribe(); clearTimeout(timeout); };
  }, [router]);

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--display)', fontSize: 'clamp(1.8rem, 5vw, 2.6rem)', letterSpacing: '-0.02em', marginBottom: 24 }}>
          MISFITS<br /><span style={{ color: 'var(--accent)' }}>CAVERN</span>
        </div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)' }}>AUTHENTICATING...</div>
        <div style={{ marginTop: 24, width: 120, height: 2, background: 'var(--fill-strong)', borderRadius: 4, margin: '24px auto 0', overflow: 'hidden' }}>
          <div style={{ width: '40%', height: '100%', background: 'var(--accent)', borderRadius: 4, animation: 'authSlide 1.2s ease-in-out infinite' }} />
        </div>
        <style>{`
          @keyframes authSlide {
            0% { transform: translateX(-100%); }
            50% { transform: translateX(200%); }
            100% { transform: translateX(-100%); }
          }
        `}</style>
      </div>
    </div>
  );
}
