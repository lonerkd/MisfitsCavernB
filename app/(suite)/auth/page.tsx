'use client';

import { signInMessage } from '@/lib/auth/errors';
import { authHeading, type AuthMode } from '@/lib/auth/heading';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useSearchParam } from '@/lib/hooks/useSearchParam';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { DUR, EASE_EXPO } from '@/lib/ui/motion';
import { ArrowLeft, Loader } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import GrainOverlay from '@/components/ui/GrainOverlay';
import { useToast } from '@/components/ui/Toast';
import { osSignIn as signIn, osSignUp as signUp, useSession } from '@/lib/os';
import { withTimeout } from '@/lib/supabase/withTimeout';
import { checkPasswordWeakness, checkHibpBreach } from '@/lib/account/password-strength';
import { logPasswordBreach } from '@/lib/logging';
import { RECOVERY_PATH, recoveryErrorMessage } from '@/lib/auth/recovery';
import { safeRedirectTarget } from '@/lib/auth/redirect';
import { OAUTH_PROVIDERS, oauthErrorMessage, startOAuthSignIn, type OAuthProvider } from '@/lib/auth/oauth';
import { leaveAfterAuth } from '@/lib/auth/navigate';
import { supabase } from '@/lib/supabase/client';
import { ProviderMark } from '@/components/auth/ProviderMarks';
import { useEnabledProviders } from '@/components/auth/useEnabledProviders';

type Mode = AuthMode;

interface Field {
  name: string;
  label: string;
  type: string;
  placeholder: string;
  show?: boolean;
}

/** What the form's fields hold right now; a field that isn't on screen (username, signing in) is left out. */
function readFields(form: HTMLFormElement | null): Partial<Record<'email' | 'username' | 'password', string>> {
  const out: Partial<Record<'email' | 'username' | 'password', string>> = {};
  for (const name of ['email', 'username', 'password'] as const) {
    const el = form?.elements.namedItem(name);
    if (el instanceof HTMLInputElement) out[name] = el.value;
  }
  return out;
}

export default function AuthPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [mode, setMode] = useState<Mode>('signin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // A calm confirmation (the reset link was sent) — not an error, so not red.
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState({ email: '', username: '', password: '' });
  const [hydrated, setHydrated] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    // Keep what was typed (or autofilled) before the page became interactive:
    // the fields are controlled, so the first re-render would blank them.
    const { email, password } = readFields(formRef.current);
    if (email || password) setForm((prev) => ({ ...prev, email: email || prev.email, password: password || prev.password }));
    setHydrated(true);
  }, []);

  // ── Where to land after auth ─────────────────────────────────────
  // proxy.ts sends gated visitors here as /auth?redirect=<the whole address,
  // query included>. Honour it (safeRedirectTarget: same-origin absolute paths
  // only — never a protocol-relative or /auth-loop target), instead of dumping
  // everyone on /projects.
  const { status } = useSession();
  const raw = useSearchParam('redirect') || '';
  // /auth?forgot=1 opens straight on the reset form (the expired-link page links here).
  const wantsForgot = useSearchParam('forgot') === '1';
  // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the URL, an external system
  useEffect(() => { if (wantsForgot) setMode('forgot'); }, [wantsForgot]);
  // New accounts land on surfaces that work without projects: /welcome, /community, /hub.
  // Everything else requires at least one project and will bounce.
  // Existing accounts honour the redirect param (e.g. /studio after a gated visit).
  const redirectTo = safeRedirectTarget(raw);
  // The providers this deployment has switched on in Supabase Auth: a button
  // appears exactly when its sign-in works (lib/auth/providers.ts).
  const providers = useEnabledProviders();
  const [startingProvider, setStartingProvider] = useState<OAuthProvider | null>(null);
  // Coming back with the browser's Back button from the provider's page restores this page as it was: free the buttons again.
  useEffect(() => {
    const restored = (e: PageTransitionEvent) => { if (e.persisted) setStartingProvider(null); };
    window.addEventListener('pageshow', restored);
    return () => window.removeEventListener('pageshow', restored);
  }, []);
  // A sign-in that came back from a provider with a reason (the callback sends it here).
  const oauthError = useSearchParam('oauth_error');
  useEffect(() => {
    if (!oauthError) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the URL, an external system
    setError(oauthError);
    // Shown once: a reload or a return to this address does not bring an old reason back.
    const url = new URL(window.location.href);
    url.searchParams.delete('oauth_error');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [oauthError]);
  const isNewSurface = redirectTo === '/welcome' || redirectTo === '/' || redirectTo === '/community' || redirectTo === '/hub';

  // Navigate when the session is actually established in the OS store — not on a
  // timer. osSignIn/osSignUp mark the store 'authed' before returning, so the
  // destination page's gate cannot bounce them back here. This also forwards
  // someone who is already signed in and lands on /auth.
  // A new account with nowhere particular to go starts at /welcome.
  const isNewAccount = useRef(false);
  // New accounts only land on surfaces that work without projects.
  // Existing accounts honour their redirect target (e.g. /studio after gating).
  const landingTarget = useCallback(() => {
    if (isNewAccount.current && !isNewSurface) return '/';
    return isNewAccount.current && isNewSurface ? '/welcome' : redirectTo;
  }, [redirectTo, isNewSurface]);
  // Once, whichever of the two notices first (leaveAfterAuth falls back to a
  // full page load if the router leaves this page standing).
  const left = useRef(false);
  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    leaveAfterAuth(router, landingTarget());
  }, [router, landingTarget]);
  useEffect(() => {
    if (status === 'authed') leave();
  }, [status, leave]);

  // Every change (and the submit) takes all the fields from the form itself, not
  // just the one that changed: an input event can be lost while the page
  // hydrates, and the next re-render would then blank that field (an email
  // that arrived without its event was wiped as soon as the password was typed).
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const fields = readFields(e.target.form);
    setForm(prev => ({ ...prev, ...fields, [e.target.name]: e.target.value }));
    if (error) setError('');
  }, [error]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget; // gone after the first await
    const typed = { ...form, ...readFields(formEl) };
    setForm(typed);
    setError('');
    setNotice('');
    // The validator (zod) loads on submit, not with the page — it is most of
    // the sign-in page's weight otherwise.
    const { signInSchema, signUpSchema, emailSchema, firstIssue } = await import('@/lib/validation');

    if (mode === 'forgot') {
      const typedEmail = String(new FormData(formEl).get('email') ?? '');
      const parsed = emailSchema.safeParse(typedEmail);
      if (!parsed.success) { setError(firstIssue(parsed.error)); return; }
      setLoading(true);
      try {
        const { error: sendError } = await withTimeout(
          supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${window.location.origin}${RECOVERY_PATH}` }),
          30000,
          'Request timed out.',
        );
        // The same answer whether or not the address has an account: the page
        // must not tell a stranger who is signed up. Only a failure that has
        // nothing to do with the address (rate limit, offline) is shown.
        if (sendError && !(sendError.status && sendError.status < 500 && sendError.status !== 429)) {
          setError(recoveryErrorMessage(sendError));
          return;
        }
        setNotice('If that address has an account, a reset link is on its way. It works once and expires within the hour.');
      } catch (err) {
        setError(/timed out/i.test((err as Error).message) ? 'This is taking too long — check your connection and try again.' : recoveryErrorMessage(err as Error));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'signup') {
      const parsed = signUpSchema.safeParse({
        email: typed.email.trim(),
        password: typed.password,
        username: typed.username.trim(),
      });
      if (!parsed.success) { setError(firstIssue(parsed.error)); return; }
    } else {
      const parsed = signInSchema.safeParse({
        email: typed.email.trim(),
        password: typed.password,
      });
      if (!parsed.success) { setError(firstIssue(parsed.error)); return; }
    }
    if (mode === 'signup') {
      const weak = checkPasswordWeakness(typed.password, typed.email, typed.username);
      if (weak) { setError(weak); return; }
      const count = await checkHibpBreach(typed.password);
      if (count > 0) { void logPasswordBreach(typed.email, count, 'signup'); setError(`This password has appeared in ${count.toLocaleString()} known data breaches. Choose a unique password.`); setLoading(false); return; }
    }

    setLoading(true);

    try {

      if (mode === 'signin') {
        await withTimeout(signIn(typed.email, typed.password), 30000, 'Sign-in timed out.');
        toast('Welcome back.', 'success');
      } else {
        isNewAccount.current = true;
        const created = await withTimeout(signUp(typed.email, typed.password, typed.username), 30000, 'Sign-up timed out.');
        // Email-confirmation deployments return a user but no session: stay put
        // and tell them what to do rather than bouncing into a gated page.
        if (created && !created.session) {
          setError('Account created — check your email to confirm it, then sign in.');
          return;
        }
        toast('Account created.', 'success');
      }
      // Move on the submit's own success, not only on the status effect above:
      // osSignIn/osSignUp marked the store 'authed' before returning, so the
      // destination's gate cannot bounce us back here. The effect alone left
      // this page stranded whenever the store's transition was missed or
      // reset in between — signed in (theme, toast) but going nowhere until
      // a manual refresh. The effect still covers landing here already authed.
      leave();
    } catch (err: any) {
      isNewAccount.current = false;
      const code = err.code || '';
      const msg = err.message || '';

      if (code === 'invalid_credentials' || msg.includes('Invalid login credentials')) {
        setError('Incorrect email or password.');
      } else if (code === 'user_already_exists' || msg.includes('User already registered')) {
        setError('An account with this email already exists.');
      } else if (code === 'email_not_confirmed' || msg.includes('Email not confirmed')) {
        setError('Please check your email to confirm your account.');
      } else if (code === 'user_banned' || /suspended/i.test(msg)) {
        setError(msg.includes('suspended') ? msg : signInMessage('banned'));
      } else if (code === 'weak_password') {
        setError('Password must be at least 8 characters with uppercase, lowercase, and numbers.');
      } else if (code === 'otp_expired') {
        setError('Confirmation code has expired. Please try again.');
      } else if (msg.includes('Invalid API key') || /fetch failed|failed to fetch|networkerror|load failed/i.test(msg)) {
        setError('Unable to connect. Please try again later.');
      } else if (msg.includes('timed out')) {
        setError('This is taking too long — check your connection and try again.');
      } else if (msg.includes('rate limit')) {
        setError('Too many attempts. Please wait a moment and try again.');
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode(m => m === 'signin' ? 'signup' : 'signin');
    setError('');
    setNotice('');
  };

  const heading = authHeading(mode);

  return (
    <div style={{ background: 'var(--bg)', color: 'var(--fg)', minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, position: 'relative' }}>
      <GrainOverlay />

      <div style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        background: 'radial-gradient(ellipse at 50% 40%, rgba(var(--accent-rgb), 0.05) 0%, transparent 60%)',
      }} />

      <motion.div
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3, duration: DUR.slower }}
        style={{ position: 'absolute', top: 28, left: 32 }}
      >
        <Link href="/" style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          fontFamily: 'var(--mono)',
          fontSize: 11,
          letterSpacing: 'var(--caps-track)',
          textTransform: 'var(--caps)',
          color: 'var(--fg-muted)',
          textDecoration: 'none',
          transition: 'color var(--dur-slow)',
        }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--fg)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--fg-muted)')}
        >
          <ArrowLeft size={14} /> Back
        </Link>
      </motion.div>

      <div style={{ width: '100%', maxWidth: 420, position: 'relative', zIndex: 2 }}>

        <motion.div
          initial={{ opacity: 0, y: -20, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.9, ease: EASE_EXPO }}
          style={{ textAlign: 'center', marginBottom: 48 }}
        >
          <h1 style={{
            fontFamily: 'var(--display)',
            fontSize: 'clamp(2.2rem, 8vw, 3.4rem)',
            fontWeight: 400,
            letterSpacing: '-0.02em',
            lineHeight: 1,
            margin: '0 0 10px',
          }}>
            {heading[0]}{heading[1] && (<><br /><span style={{ color: 'var(--accent)' }}>{heading[1]}</span></>)}
          </h1>
          <p style={{ fontFamily: 'var(--serif)', fontSize: '0.95rem', fontStyle: 'italic', color: 'var(--fg-muted)', margin: 0 }}>
            {mode === 'signin' ? 'Good to see you again, misfit.' : mode === 'signup' ? 'Join the cavern.' : 'Forgot it? It happens.'}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DUR.slower, delay: 0.15, ease: EASE_EXPO }}
          style={{
            background: 'var(--glass)',
            border: '1px solid var(--hairline)',
            backdropFilter: 'var(--blur-md)',
            padding: '40px 36px',
            borderRadius: 'var(--radius-sm)',
          }}
        >
          {mode !== 'forgot' && <div style={{
            display: 'flex',
            marginBottom: 32,
            background: 'rgba(var(--ink-rgb), 0.03)',
            padding: 3,
            borderRadius: 'var(--radius-sm)',
          }}>
            {(['signup', 'signin'] as Mode[]).map(m => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError(''); setNotice(''); }}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: mode === m ? 'rgba(var(--ink-rgb), 0.06)' : 'transparent',
                  border: 'none',
                  color: mode === m ? 'var(--fg)' : 'var(--fg-muted)',
                  fontFamily: 'var(--mono)',
                  fontSize: 11,
                  letterSpacing: 'var(--caps-track)',
                  textTransform: 'var(--caps)',
                  borderRadius: 'calc(var(--radius-sm) - 2px)',
                  transition: 'all var(--dur-slow)',
                }}
              >
                {m === 'signin' ? 'Sign In' : 'Sign Up'}
              </button>
            ))}
          </div>}

          {/* method="post" + a submit button disabled until hydration: before the
              JS loads, a native submit would otherwise GET /auth?email=…&password=…,
              putting the password in the URL and browser history. */}
          {/* The fields are uncontrolled (defaultValue, read from the form on
              submit): React never writes their text, so nothing typed or
              autofilled can be blanked by a re-render while the page hydrates.
              `form` mirrors them for the checks and restores the username when
              Sign up remounts it. */}
          <form ref={formRef} method="post" onSubmit={handleSubmit}>
            <Input
              name="email"
              label="Email"
              type="email"
              defaultValue={form.email}
              onChange={handleChange}
            />

            <AnimatePresence>
              {mode === 'signup' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: DUR.slow, ease: EASE_EXPO }}
                  style={{ overflow: 'hidden' }}
                >
                  <Input
                    name="username"
                    label="Username"
                    autoComplete="username"
                    type="text"
                    defaultValue={form.username}
                    onChange={handleChange}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {mode !== 'forgot' && (
              <Input
                name="password"
                label="Password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                type="password"
                defaultValue={form.password}
                onChange={handleChange}
              />
            )}
            {mode === 'signin' && (
              <p style={{ margin: '-8px 0 20px', textAlign: 'right' }}>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}
                  style={{ background: 'none', border: 'none', padding: 0, color: 'var(--fg-muted)', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textDecoration: 'underline', cursor: 'pointer' }}
                >
                  Forgot password?
                </button>
              </p>
            )}
            {mode === 'forgot' && (
              <p style={{ margin: '0 0 20px', fontSize: 13, lineHeight: 1.5, color: 'var(--fg-muted)' }}>
                Enter your email and we&apos;ll send a link to choose a new password.
              </p>
            )}

            {notice && (
              <div
                role="status"
                style={{ padding: '10px 14px', background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg)', marginBottom: 20, letterSpacing: 'var(--caps-track)', lineHeight: 1.5 }}
              >
                {notice}
              </div>
            )}

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  style={{
                    padding: '10px 14px',
                    background: 'rgba(var(--accent-rgb), 0.08)',
                    border: '1px solid rgba(var(--accent-rgb), 0.2)',
                    borderRadius: 'var(--radius-sm)',
                    fontFamily: 'var(--mono)',
                    fontSize: 11,
                    color: 'var(--accent)',
                    marginBottom: 20,
                    letterSpacing: 'var(--caps-track)',
                  }}
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <Button
              type="submit"
              fullWidth
              isLoading={loading}
              disabled={!hydrated}
              variant="solid"
            >
              {mode === 'signin' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Send reset link'}
            </Button>
            {mode === 'signup' && (
              <p style={{ margin: '14px 0 0', fontSize: 11, lineHeight: 1.5, color: 'var(--fg-dim)', textAlign: 'center' }}>
                By creating an account you agree to the{' '}
                <Link href="/terms" style={{ color: 'var(--fg-muted)' }}>Terms</Link> and{' '}
                <Link href="/privacy" style={{ color: 'var(--fg-muted)' }}>Privacy Policy</Link>.
              </p>
            )}
          </form>

          {providers && providers.length > 0 && (
          <>
          <div style={{ marginTop: 28, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ flex: 1, height: 1, background: 'rgba(var(--ink-rgb), 0.05)' }} />
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-subtle)' }}>
              or
            </span>
            <div style={{ flex: 1, height: 1, background: 'rgba(var(--ink-rgb), 0.05)' }} />
          </div>

          <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {providers.map((provider) => (
            <Button
              key={provider}
              type="button"
              variant="quiet"
              fullWidth
              leftIcon={<ProviderMark provider={provider} />}
              isLoading={startingProvider === provider}
              disabled={startingProvider !== null}
              onClick={async () => {
                setError('');
                setStartingProvider(provider);
                const failed = await startOAuthSignIn(provider, redirectTo);
                // On success the browser is already leaving for the provider.
                if (failed) { setStartingProvider(null); setError(oauthErrorMessage(failed, provider) ?? failed); }
              }}
            >
              Continue with {OAUTH_PROVIDERS[provider]}
            </Button>
          ))}
          </div>
          </>
          )}

          <p style={{
            marginTop: 20,
            textAlign: 'center',
            fontFamily: 'var(--mono)',
            fontSize: 11,
            color: 'var(--fg-muted)',
            letterSpacing: 'var(--caps-track)',
          }}>
            {mode === 'signin' ? "New here? " : 'Have an account? '}
            <button onClick={switchMode} style={{
              background: 'none',
              border: 'none',
              color: 'var(--accent)',
              fontFamily: 'var(--mono)',
              fontSize: 11,
              letterSpacing: 'var(--caps-track)',
              textDecoration: 'underline',
            }}>
              {mode === 'signin' ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </motion.div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
