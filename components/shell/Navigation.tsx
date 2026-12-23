'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

import Link from 'next/link';
import { Mark } from '@/components/brand/Mark';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Menu } from 'lucide-react';
import { useCurrentUser, useAuthState, useAuthActions } from '@/lib/os';
import { usePhoneLayout } from '@/lib/os/usePhone';
import NotificationBell from './NotificationBell';

const NAV_LINKS = [
  { label: 'Editor',    href: '/editor'    },
  { label: 'Studio',    href: '/studio'    },
  { label: 'Lounge',    href: '/lounge'    },
  { label: 'Portfolio', href: '/portfolio' },
  { label: 'Jobs',      href: '/jobs'      },
];

export default function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const phone = usePhoneLayout().phone;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { user, isGuest } = useCurrentUser();
  const { isLoading } = useAuthState();
  const { signOut } = useAuthActions();
  const displayName = user?.username || 'Account';

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useOnChange(pathname, () => setOpen(false));

  return (
    <>
      <motion.nav
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: EASE_EXPO }}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          // The bar is fixed to the viewport top, so on a phone the status-bar
          // clock overlays its row. The safe-top inset is what clears the clock —
          // and on a phone the bar stays SLIM around it: 6px of air above the row,
          // a short pad below, the mark tucked into the top-left corner (owner's
          // edit, Nov 26). Mobile screen is the scarce resource: clearance comes
          // from the inset, never from growing the bar. Desktop keeps its airier
          // pads, where the inset is 0.
          paddingTop: phone ? 'calc(6px + var(--mc-safe-top, 0px))' : `calc(${scrolled ? 12 : 18}px + var(--mc-safe-top, 0px))`,
          paddingRight: 'max(28px, var(--mc-safe-right))',
          paddingBottom: phone ? (scrolled ? 6 : 8) : (scrolled ? 12 : 18),
          paddingLeft: 'max(28px, var(--mc-safe-left))',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          // The bar holds the menu's close button, so it rides above the open drawer.
          zIndex: open ? 'calc(var(--z-modal) + 2)' : 1000,
          background: scrolled ? 'var(--surface)' : 'transparent',
          backdropFilter: scrolled ? 'var(--blur-lg)' : 'none',
          WebkitBackdropFilter: scrolled ? 'var(--blur-lg)' : 'none',
          borderBottom: scrolled ? '1px solid rgba(var(--ink-rgb), 0.04)' : '1px solid transparent',
          transition: 'padding var(--dur-slow), background var(--dur-slow), border-color var(--dur-slow)',
        }}
      >
        <Link
          prefetch={false}
              href="/"
          style={{
            display: 'inline-flex',
            color: 'var(--fg)',
            textDecoration: 'none',
            opacity: 0.9,
            transition: 'opacity var(--dur-slow)',
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '0.5')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '0.9')}
        >
          <Mark size={26} title="The Cavern home" />
        </Link>

        <div className="hide-mobile" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            background: 'rgba(var(--ink-rgb), 0.03)',
            border: '1px solid var(--hairline)',
            borderRadius: 9999,
            padding: '4px 6px',
          }}>
            {NAV_LINKS.map(link => {
              const active = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '7px 14px',
                    borderRadius: 9999,
                    fontFamily: 'var(--mono)',
                    fontSize: 11,
                    letterSpacing: 'var(--caps-track)',
                    textTransform: 'var(--caps)',
                    textDecoration: 'none',
                    color: active ? 'var(--fg)' : 'var(--fg-dim)',
                    background: active ? 'rgba(var(--ink-rgb), 0.08)' : 'transparent',
                    transition: 'color var(--dur), background var(--dur)',
                    zIndex: 1,
                  }}
                  onMouseEnter={e => {
                    if (!active) {
                      e.currentTarget.style.color = 'var(--fg-muted)';
                      e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.04)';
                    }
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.color = active ? 'var(--fg)' : 'var(--fg-dim)';
                    e.currentTarget.style.background = active ? 'rgba(var(--ink-rgb), 0.08)' : 'transparent';
                  }}
                >
                  {active && (
                    <motion.div
                      layoutId="nav-pill"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 9999,
                        background: 'rgba(var(--ink-rgb), 0.07)',
                        border: '1px solid var(--line)',
                        zIndex: -1,
                      }}
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                    />
                  )}
                  {link.label}
                </Link>
              );
            })}
          </div>

          {!isLoading && !isGuest && <NotificationBell placement="down" />}

          {isLoading ? null : !isGuest ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 10 }}>
              <Link
                prefetch={false}
              href="/profile"
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
                  textTransform: 'var(--caps)', padding: '7px 12px',
                  background: 'rgba(var(--ink-rgb), 0.05)',
                  border: '1px solid rgba(var(--ink-rgb), 0.08)',
                  color: 'var(--fg)', textDecoration: 'none', borderRadius: 9999,
                }}
              >
                <span style={{
                  width: 20, height: 20, borderRadius: '50%',
                  background: 'var(--accent)', color: 'var(--on-accent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700,
                }}>
                  {displayName.charAt(0).toUpperCase()}
                </span>
                {displayName}
              </Link>
              <button
                onClick={handleSignOut}
                style={{
                  fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
                  textTransform: 'var(--caps)', padding: '8px 14px',
                  background: 'transparent', border: '1px solid var(--line)',
                  color: 'var(--fg-dim)', borderRadius: 9999, cursor: 'pointer',
                }}
              >
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              prefetch={false}
              href="/auth"
              style={{
                marginLeft: 10,
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                textTransform: 'var(--caps)',
                padding: '9px 18px',
                background: 'var(--accent)',
                color: 'var(--on-accent)',
                textDecoration: 'none',
                borderRadius: 9999,
                fontWeight: 600,
                transition: 'transform var(--dur), box-shadow var(--dur-slow), opacity var(--dur)',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(var(--accent-rgb), 0.3)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = '';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              Sign In
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          className="show-mobile"
          style={{ background: 'none', border: 'none', color: 'var(--fg)', padding: 4, cursor: 'pointer' }}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </motion.nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ duration: DUR.slow, ease: EASE_EXPO }}
            style={{
              position: 'fixed',
              top: 0, right: 0,
              width: 280,
              height: '100dvh',
              background: 'var(--surface)',
              backdropFilter: 'var(--blur-lg)',
              borderLeft: '1px solid var(--hairline)',
              zIndex: 'calc(var(--z-modal) + 1)',
              padding: 'calc(72px + var(--mc-safe-top)) max(28px, var(--mc-safe-right)) calc(36px + var(--mc-safe-bottom)) 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {NAV_LINKS.map((link, i) => (
              <motion.div
                key={link.href}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.055, duration: DUR.slow }}
              >
                <Link
                  prefetch={false}
              href={link.href}
                  style={{
                    display: 'block',
                    fontFamily: 'var(--display)',
                    fontSize: 'var(--display-4)', fontWeight: 800,
                    letterSpacing: '-0.02em',
                    color: pathname.startsWith(link.href) ? 'var(--accent)' : 'var(--fg)',
                    textDecoration: 'none',
                    padding: '13px 0',
                    borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)',
                  }}
                >
                  {link.label}
                </Link>
              </motion.div>
            ))}

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.36 }}
              style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              {isLoading ? null : !isGuest ? (
                <>
                  <Link
                    prefetch={false}
              href="/profile"
                    style={{
                      display: 'block', textAlign: 'center', padding: '14px',
                      background: 'var(--fill)',
                      border: '1px solid var(--line)',
                      color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11,
                      letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
                      textDecoration: 'none', fontWeight: 600, borderRadius: 9999,
                    }}
                  >
                    {displayName}
                  </Link>
                  <button
                    onClick={() => { handleSignOut(); setOpen(false); }}
                    style={{
                      padding: '14px', background: 'transparent',
                      border: '1px solid var(--line)', color: 'var(--fg-dim)',
                      fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
                      textTransform: 'var(--caps)', fontWeight: 600, borderRadius: 9999,
                      cursor: 'pointer',
                    }}
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <Link
                  prefetch={false}
              href="/auth"
                  style={{
                    display: 'block',
                    textAlign: 'center',
                    padding: '14px',
                    background: 'var(--accent)',
                    color: 'var(--on-accent)',
                    fontFamily: 'var(--mono)',
                    fontSize: 11,
                    letterSpacing: 'var(--caps-track)',
                    textTransform: 'var(--caps)',
                    textDecoration: 'none',
                    fontWeight: 600,
                    borderRadius: 9999,
                  }}
                >
                  Sign In
                </Link>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(var(--scrim-rgb), 0.6)', zIndex: 'var(--z-modal)', backdropFilter: 'var(--blur-sm)' }}
          />
        )}
      </AnimatePresence>

      <style>{`
        @media (max-width: 768px) {
          .hide-mobile { display: none !important; }
          .show-mobile { display: flex !important; }
        }
        @media (min-width: 769px) {
          .hide-mobile { display: flex !important; }
          .show-mobile { display: none !important; }
        }
      `}</style>
    </>
  );
}
