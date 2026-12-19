'use client';

import { DiscSwitch, SteppedDisc } from '@/components/ui/DiscSwitch';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import React, { useState, useEffect } from 'react';
import { User, Bell, Palette, ShieldCheck, LogOut, Check, MonitorSmartphone, AlertTriangle, LayoutGrid, CalendarDays, Link2, Compass } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { collectMyData } from '@/lib/supabase/profiles';
import { getNotificationPrefs, mutedProjects, saveNotificationPrefs, setProjectMuted, DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from '@/lib/supabase/notifications';
import { DEFAULT_QUIET_HOURS, type QuietHours } from '@/lib/notifications/prefs';
import { KIND_SWITCHES, type KindSwitch } from '@/lib/notifications/kinds';
import { checkHibpBreach, checkPasswordComplexity, checkPasswordWeakness, PASSWORD_RULES_HINT } from '@/lib/account/password-strength';
import { MOTION_PREF_EVENT } from '@/components/ui/MotionPreference';
import { useUiPrefs } from '@/lib/os/uiPrefs';
import { useCurrentUser } from '@/lib/os';
import { ThemePicker } from '@/components/ui/ThemePicker';
import { GuideSetup } from '@/components/guides/GuideSetup';
import { DEPTHS, EXPERIENCES, TEAMS, depthOf } from '@/lib/guides/profile';
import DeleteAccount from '@/components/settings/DeleteAccount';
import { CalendarFeed } from '@/components/settings/CalendarFeed';
import dynamic from 'next/dynamic';
import styles from './settings.module.css';
import { OfflineChanges, useOfflineChanges } from '@/components/settings/OfflineChanges';
import { PUSH_HINT, usePushSetting } from '@/components/settings/usePushSetting';
import { DEFAULT_ISLAND_PREFS, ISLAND_PREFS_EVENT, ISLAND_STATE_LABELS, readIslandPrefs, writeIslandPrefs } from '@/lib/island/prefs';
import { saveAccountPrefs } from '@/lib/os/account-prefs';
import { ISLAND_SCALE_DEFAULT, ISLAND_SCALE_MAX, ISLAND_SCALE_MIN, ISLAND_SCALE_STEP, readIslandScale, writeIslandScale } from '@/lib/island/scale';
import { GRAIN_AMOUNT_DEFAULT, GRAIN_AMOUNT_MAX, GRAIN_AMOUNT_MIN, GRAIN_AMOUNT_STEP, GRAIN_SPEED_DEFAULT, GRAIN_SPEED_MAX, GRAIN_SPEED_MIN, GRAIN_SPEED_STEP, readGrainAmount, readGrainSpeed, writeGrainAmount, writeGrainSpeed } from '@/lib/ui/grain';
import { CURSOR_SIZE_DEFAULT, CURSOR_SIZE_MAX, CURSOR_SIZE_MIN, CURSOR_SIZE_STEP, CURSOR_TRAIL_DEFAULT, CURSOR_TRAIL_MAX, CURSOR_TRAIL_MIN, CURSOR_TRAIL_STEP, applyCursorPreset, readCursorPrefs, writeCursorColour, writeCursorCustomColour, writeCursorHideWhileTyping, writeCursorLabels, writeCursorPress, writeCursorRingWeight, writeCursorSize, writeCursorStretch, writeCursorStyle, writeCursorTrail, type CursorColour, type CursorPreset, type CursorPress, type CursorRingWeight, type CursorStyle } from '@/lib/ui/cursor';
import { clearSplitButtonPref, readSplitButtonPref, splitButtonVisible, writeSplitButtonPref } from '@/lib/island/splitButton';
import { useIslandSurface } from '@/lib/island/useIslandSurface';
// Lazy: the keymap editor's weight stays out of the settings first load (bundle budget).
const KeymapSettings = dynamic(() => import('@/components/settings/KeymapSettings').then((m) => m.KeymapSettings), { ssr: false });
import { forgetMyCopies } from '@/lib/studio/live';
import { PillZone } from '@/components/island/PillZone';
import { elementSearchText, matchesQuery } from '@/components/settings/settingsSearch';

const PREF_KEYS = {
  cursor: 'mc_custom_cursor',
  motion: 'mc_reduce_motion',
} as const;

const getPref = (k: string, dflt: boolean) => {
  try { const v = localStorage.getItem(k); return v == null ? dflt : v === 'on'; } catch { return dflt; }
};

// A Row's label names the control inside it (switches have no visible text).
const RowLabel = React.createContext<string | undefined>(undefined);

// Settings search: the query, whether the whole section matched (then every row
// stands), and a visibility report so the page can say "nothing matches".
const SettingsSearch = React.createContext<{ query: string; sectionMatch: boolean; report: (id: string, visible: boolean) => void }>(
  { query: '', sectionMatch: false, report: () => {} },
);

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  const label = React.useContext(RowLabel);
  return <DiscSwitch on={on} onChange={onChange} label={label || 'Toggle'} />;
}

// Lazy, with its flag check inside: the flag and the Google code stay out of the chunks other pages share.
const GoogleSection = dynamic(() => import('@/components/settings/GoogleSection').then((m) => m.GoogleSection), { ssr: false });

function Section({ icon, title, keywords, children }: { icon: React.ReactNode; title: string; keywords?: string; children: React.ReactNode }) {
  const id = `settings-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const { query, report } = React.useContext(SettingsSearch);
  const sectionMatch = matchesQuery(query, title, keywords);
  const visible = !query || sectionMatch
    || React.Children.toArray(children).some((child) => matchesQuery(query, elementSearchText(child)));
  React.useEffect(() => { report(id, visible); }, [id, visible, report]);
  if (!visible) return null;
  return (
    <SettingsSearch.Provider value={{ query, sectionMatch, report }}>
    <PillZone descriptor={{ module: 'settings', title, fields: [{ label: 'Settings', value: title }], actions: [{ id: `view-${id}`, slot: 'view', label: `→ ${title}`, onClick: () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }] }}>
    <section id={id} style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, color: 'var(--accent)' }}>
        <span className={styles.sectionIcon} aria-hidden>{icon}</span>
        <h2 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', margin: 0, color: 'var(--fg-muted)' }}>{title}</h2>
      </div>
      <div className="mc-container" style={{ background: 'var(--bg-2)', border: '1px solid var(--hairline)', borderRadius: 14, overflow: 'hidden' }}>
        {children}
      </div>
    </section>
    </PillZone>
    </SettingsSearch.Provider>
  );
}

function Row({ label, hint, keywords, control }: { label: string; hint?: string; keywords?: string; control: React.ReactNode }) {
  const { query, sectionMatch } = React.useContext(SettingsSearch);
  if (query && !sectionMatch && !matchesQuery(query, label, hint, keywords)) return null;
  return (
    <div className="mc-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '14px 16px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)', flexWrap: 'wrap' }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, color: 'var(--fg)' }}>{label}</div>
        {hint && <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 3, lineHeight: 1.4 }}>{hint}</div>}
      </div>
      <div style={{ flexShrink: 0 }}><RowLabel.Provider value={label}>{control}</RowLabel.Provider></div>
    </div>
  );
}

// A heading between groups of notification switches.
function KindGroup({ title, hint }: { title: string; hint?: string }) {
  const { query, sectionMatch } = React.useContext(SettingsSearch);
  if (query && !sectionMatch && !matchesQuery(query, title, hint)) return null;
  return (
    <div style={{ padding: '12px 16px 4px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)' }}>
      <h3 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', margin: 0, color: 'var(--fg-muted)', fontWeight: 'inherit' }}>{title}</h3>
      {hint && <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 4, lineHeight: 1.4 }}>{hint}</div>}
    </div>
  );
}

const kindRows = (group: KindSwitch['group'], kinds: Record<string, boolean>, set: (type: string, v: boolean) => void) =>
  KIND_SWITCHES.filter((k) => k.group === group).map((k) => (
    <Row key={k.type} label={k.label} hint={k.hint} control={<Toggle on={kinds[k.type] !== false} onChange={(v) => set(k.type, v)} />} />
  ));

const inputStyle: React.CSSProperties = {
  padding: '8px 10px', background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid var(--line)',
  color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, borderRadius: 8, outline: 'none', width: 200,
};
const btnStyle: React.CSSProperties = {
  padding: '8px 14px', background: 'var(--accent)', color: 'var(--on-accent)', border: 'none', borderRadius: 8,
  fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer', fontWeight: 600,
};
const ghostBtn: React.CSSProperties = {
  padding: '8px 14px', background: 'transparent', color: 'var(--fg-muted)', border: '1px solid rgba(var(--ink-rgb), 0.12)',
  borderRadius: 8, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer',
};

export default function SettingsPage() {
  const router = useRouter();
  const { isAdmin } = useCurrentUser();
  const [user, setUser] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  // Device-level prefs (this browser's storage). The page shows them only once
  // the account has loaded, after hydration, so reading them up front is safe.
  const [cursor, setCursor] = useState(() => getPref(PREF_KEYS.cursor, true));
  const [motion, setMotion] = useState(() => getPref(PREF_KEYS.motion, false));
  const [islandScale, setIslandScale] = useState(readIslandScale);
  const [grainAmount, setGrainAmount] = useState(readGrainAmount);
  const [grainSpeed, setGrainSpeed] = useState(readGrainSpeed);
  const [cursorPrefs, setCursorPrefs] = useState(readCursorPrefs);
  const { style: cursorStyle, size: cursorSize, trail: cursorTrail, colour: cursorColour, labels: cursorLabels } = cursorPrefs;
  const [islandStates, setIslandStates] = useState(readIslandPrefs);
  const [splitBtnPref, setSplitBtnPref] = useState(readSplitButtonPref);
  const islandSurface = useIslandSurface();
  const [notifyReplies, setNotifyReplies] = useState(true);
  const [notifyJobs, setNotifyJobs] = useState(true);
  const [notifyProduct, setNotifyProduct] = useState(false);
  const [leakCheck, setLeakCheck] = useState(true);
  const [quiet, setQuiet] = useState<QuietHours>(DEFAULT_QUIET_HOURS);
  const [kinds, setKinds] = useState<Record<string, boolean>>({});
  // Projects whose notifications the person muted from the bell (3.53), with each one's title when they can still open it.
  const [muted, setMuted] = useState<{ id: string; title: string | null }[]>([]);
  const { prefs: uiPrefs, save: saveUiPrefs } = useUiPrefs();
  const [editingGuide, setEditingGuide] = useState(false);
  // Settings search + which sections stand under it (for the nothing-matches line).
  const [query, setQuery] = useState('');
  const [visibleSections, setVisibleSections] = useState<ReadonlySet<string>>(new Set());
  const reportSection = React.useCallback((id: string, visible: boolean) => {
    setVisibleSections((prev) => {
      if (prev.has(id) === visible) return prev;
      const next = new Set(prev);
      if (visible) next.add(id); else next.delete(id);
      return next;
    });
  }, []);
  const guide = uiPrefs.guide;
  const guideSummary = guide
    ? [EXPERIENCES.find((x) => x.id === guide.experience)?.label, `${guide.hours}h a week`, TEAMS.find((x) => x.id === guide.team)?.label,
       DEPTHS.find((x) => x.id === depthOf(guide))?.label].filter(Boolean).join(' · ')
    : 'Not set yet — every project’s guide asks the first time.';

  // The account's island choice can arrive after this page opened (AccountPrefsSync).
  useEffect(() => {
    const read = () => setIslandStates(readIslandPrefs());
    window.addEventListener(ISLAND_PREFS_EVENT, read);
    return () => window.removeEventListener(ISLAND_PREFS_EVENT, read);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session?.user) { router.replace('/auth'); return; }
      setUser(data.session.user);
      setNewEmail(data.session.user.email || '');
      setLoaded(true);
      const prefs = await getNotificationPrefs(data.session.user.id);
      setNotifyReplies(prefs.replies);
      setNotifyJobs(prefs.jobs);
      setNotifyProduct(prefs.product);
      setLeakCheck(prefs.leak_check);
      setKinds(prefs.kinds);
      setMuted(await mutedProjects(prefs.muted));
      // A window never saved has no zone yet: use this device's, so "22:00" means the person's own night.
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || prefs.quiet.tz;
      setQuiet({ ...prefs.quiet, tz: prefs.quiet.on ? prefs.quiet.tz : zone });
    });
  }, [router]);

  const flash = (text: string, ok = true) => { setMsg({ text, ok }); setTimeout(() => setMsg(null), 3500); };
  const offline = useOfflineChanges(user?.id);
  const push = usePushSetting(user?.id ?? null, (m) => flash(m, false));

  // Account prefs live in the DB: show the change, put it back if the save fails.
  const savePrefs = (patch: Partial<NotificationPrefs>, apply: (v: boolean) => void, v: boolean) => {
    apply(v);
    if (!user) return;
    saveNotificationPrefs(user.id, patch).catch((e: any) => { apply(!v); flash(e?.message || 'Could not save that setting', false); });
  };
  const setNotifyPref = (key: 'replies' | 'jobs' | 'product', v: boolean) => {
    const apply = key === 'replies' ? setNotifyReplies : key === 'jobs' ? setNotifyJobs : setNotifyProduct;
    savePrefs({ [key]: v }, apply, v);
  };
  // A kind's own switch (3.53): the whole map is saved, so two quick flips cannot drop each other.
  const setKindPref = (type: string, v: boolean) => {
    if (!user) return;
    const before = kinds;
    const next = { ...kinds };
    if (v) delete next[type]; else next[type] = false;
    setKinds(next);
    saveNotificationPrefs(user.id, { kinds: next }).catch((e: unknown) => { setKinds(before); flash(e instanceof Error ? e.message : 'Could not save that setting', false); });
  };
  const unmute = async (projectId: string) => {
    if (!user) return;
    try {
      await setProjectMuted(user.id, projectId, false);
      setMuted((m) => m.filter((x) => x.id !== projectId));
      flash('Its notifications reach you again.');
    } catch (e: unknown) {
      flash(e instanceof Error ? e.message : 'Could not unmute that project', false);
    }
  };
  // Quiet hours: show the change, put it back if the save fails (the zone is this device's whenever it is changed).
  const saveQuiet = (patch: Partial<QuietHours>) => {
    if (!user) return;
    const before = quiet;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || quiet.tz;
    const next = { ...quiet, ...patch, tz: zone };
    setQuiet(next);
    saveNotificationPrefs(user.id, { quiet: next }).catch((e: unknown) => { setQuiet(before); flash(e instanceof Error ? e.message : 'Could not save that setting', false); });
  };
  const savePref = (key: string, val: boolean) => { try { localStorage.setItem(key, val ? 'on' : 'off'); } catch (e) { flash('Could not save that setting', false); } };

  const setCursorPref = (v: boolean) => {
    setCursor(v); savePref(PREF_KEYS.cursor, v);
    window.dispatchEvent(new Event('mc-cursor-pref-change'));
  };
  const setMotionPref = (v: boolean) => {
    setMotion(v); savePref(PREF_KEYS.motion, v);
    window.dispatchEvent(new Event(MOTION_PREF_EVENT));
  };
  const setIslandScalePref = (v: number) => setIslandScale(writeIslandScale(v));
  const setGrainAmountPref = (v: number) => setGrainAmount(writeGrainAmount(v));
  const setGrainSpeedPref = (v: number) => setGrainSpeed(writeGrainSpeed(v));
  const refreshCursorPrefs = () => setCursorPrefs(readCursorPrefs());
  const setCursorStylePref = (v: CursorStyle) => { writeCursorStyle(v); refreshCursorPrefs(); };
  const setCursorSizePref = (v: number) => { writeCursorSize(v); refreshCursorPrefs(); };
  const setCursorTrailPref = (v: number) => { writeCursorTrail(v); refreshCursorPrefs(); };
  const setCursorColourPref = (v: CursorColour) => { writeCursorColour(v); refreshCursorPrefs(); };
  const setCursorLabelsPref = (v: boolean) => { writeCursorLabels(v); refreshCursorPrefs(); };
  const setCursorPreset = (v: CursorPreset) => setCursorPrefs(applyCursorPreset(v));
  // House defaults: the Dec 12 numbers, one tap. Stored choices are only
  // ever overwritten by this explicit reset, never silently.
  const resetHouseDefaults = () => {
    setCursorPref(true); // the master switch is a cursor dial too: house is on
    setCursorPrefs(applyCursorPreset('house'));
    setGrainAmount(writeGrainAmount(GRAIN_AMOUNT_DEFAULT));
    setGrainSpeed(writeGrainSpeed(GRAIN_SPEED_DEFAULT));
    setIslandScale(writeIslandScale(ISLAND_SCALE_DEFAULT));
    const islandDefaults = writeIslandPrefs({ ...DEFAULT_ISLAND_PREFS });
    setIslandStates(islandDefaults);
    void saveAccountPrefs({ island: islandDefaults }); // the island follows the account, so its reset does too
    setSplitBtnPref(clearSplitButtonPref());
    flash('House defaults restored on this device.');
  };
  const setIslandDial = (patch: Partial<typeof islandStates>) => {
    const next = writeIslandPrefs({ ...islandStates, ...patch });
    setIslandStates(next);
    void saveAccountPrefs({ island: next });
  };

  const changeEmail = async () => {
    if (!newEmail || newEmail === user?.email) return;
    setBusy('email');
    const { error } = await supabase.auth.updateUser({ email: newEmail });
    setBusy(null);
    flash(error ? error.message : 'Confirmation sent to your new email.', !error);
  };
  const changePassword = async () => {
    const problem = checkPasswordComplexity(newPassword) ?? checkPasswordWeakness(newPassword, user?.email);
    if (problem) { flash(problem, false); return; }
    if (leakCheck) {
      setBusy('password');
      const count = await checkHibpBreach(newPassword);
      if (count > 0) { setBusy(null); flash(`This password has appeared in ${count.toLocaleString()} known data breaches. Choose something unique.`, false); return; }
    }
    setBusy('password');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(null);
    if (!error) setNewPassword('');
    flash(error ? error.message : 'Password updated.', !error);
  };

  // Dynamic import: push code stays out of every page's first-load JS (bundle budget).
  const forgetPush = () => import('@/lib/push/client').then((m) => m.forgetThisDevicePush());
  const signOut = async () => { await forgetPush(); await forgetMyCopies(); await supabase.auth.signOut(); router.replace('/auth'); };
  const signOutEverywhere = async () => {
    setBusy('global');
    await forgetPush();
    await forgetMyCopies();
    await supabase.auth.signOut({ scope: 'global' });
    router.replace('/auth');
  };

  const exportData = async () => {
    if (!user) return;
    setBusy('export');
    try {
      const payload = {
        exported_at: new Date().toISOString(),
        account: { id: user.id, email: user.email, created_at: user.created_at },
        ...(await collectMyData(user.id)),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `the-cavern-data-${user.id.slice(0, 8)}.json`; a.click();
      URL.revokeObjectURL(url);
      flash('Your data export has downloaded.');
    } catch (e: any) {
      flash(e?.message || 'Export failed.', false);
    } finally {
      setBusy(null);
    }
  };

  if (!loaded) {
    return <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: 11}}>Loading settings…</div>;
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)' }}>
      <header style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, padding: '12px 24px 0' }}>
        <h1 className="sr-only">Settings</h1>
        {msg && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--mono)', fontSize: 11, color: msg.ok ? 'var(--ok)' : 'var(--danger)' }}>
            {msg.ok && <Check size={12} />} {msg.text}
          </span>
        )}
      </header>

      <div style={{ maxWidth: 'var(--w-form)', margin: '8px auto 0', padding: '20px 24px calc(var(--taskbar-height, 94px) + 20px)' }}>
      <SettingsSearch.Provider value={{ query, sectionMatch: false, report: reportSection }}>

        {/* Search first, then the sections by name: settings is long, and the dial
            someone came for should be one word or one tap away. The bar is slim and
            frosted; clearance comes from the safe area, never a taller bar. */}
        <div style={{ position: 'sticky', top: 'calc(12px + var(--mc-safe-top, 0px))', zIndex: 5, marginBottom: 20, padding: 10, borderRadius: 14, border: '1px solid var(--hairline)', background: 'var(--surface)', backdropFilter: 'var(--frost, none)', WebkitBackdropFilter: 'var(--frost, none)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Input
              type="search"
              aria-label="Search settings"
              placeholder="Search settings — island, grain, quiet hours…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ flex: 1, minWidth: 0 }}
            />
            {query && (
              <Button type="button" variant="ghost" size="sm" aria-label="Clear settings search" onClick={() => setQuery('')}>Clear</Button>
            )}
          </div>
          {!query && (
            <nav aria-label="Settings sections" style={{ display: 'flex', gap: 6, marginTop: 10, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 2, maxWidth: '100%', minWidth: 0 }}>
              {['Account', 'Workspace', 'Appearance', 'Island', 'Notifications', 'Calendar', 'Data & Privacy', 'Sessions'].map((name) => (
                <Button
                  key={name}
                  type="button"
                  variant="quiet"
                  size="sm"
                  onClick={() => document.getElementById(`settings-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  style={{ flexShrink: 0, borderRadius: 9999 }}
                >{name}</Button>
              ))}
            </nav>
          )}
        </div>

        {/* House defaults where they can be found: the whole card is the button. */}
        {matchesQuery(query, 'House defaults', 'reset cursor grain island defaults') && (
          <Button
            type="button"
            variant="ghost"
            fullWidth
            onClick={resetHouseDefaults}
            aria-label="Reset to house defaults"
            style={{ display: 'block', height: 'auto', textAlign: 'left', whiteSpace: 'normal', marginBottom: 32, padding: '16px', borderRadius: 14, border: '1px solid color-mix(in srgb, var(--accent) 35%, transparent)', background: 'color-mix(in srgb, var(--accent) 8%, var(--bg-2))', color: 'var(--fg)' }}
          >
            <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
              <span style={{ fontSize: 13 }}>House defaults</span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--accent)' }}>Reset</span>
            </span>
            <span style={{ display: 'block', fontSize: 11, color: 'var(--fg-dim)', marginTop: 4, lineHeight: 1.4 }}>
              {`Cursor ${CURSOR_SIZE_DEFAULT.toFixed(2)}x with ${Math.round(CURSOR_TRAIL_DEFAULT * 100)}% trail, film grain 20% at ${GRAIN_SPEED_DEFAULT.toFixed(2)}x, island ${ISLAND_SCALE_DEFAULT.toFixed(2)}x with every island state and dial at its house setting — on this device. Your stored choices change only when you tap this.`}
            </span>
          </Button>
        )}
        {query && visibleSections.size === 0 && !matchesQuery(query, 'House defaults', 'reset cursor grain island defaults') && (
          <p role="status" style={{ fontSize: 13, color: 'var(--fg-dim)', textAlign: 'center', padding: '24px 0' }}>
            Nothing in settings matches “{query}”.
          </p>
        )}

        <Section icon={<User />} title="Account" keywords="email password profile sign in">
          <Row label="Email address" hint="Changing this sends a confirmation link to the new address." control={
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="email" aria-label="New email address" autoComplete="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} style={inputStyle} />
              <button style={btnStyle} onClick={changeEmail} disabled={busy === 'email'}>{busy === 'email' ? '…' : 'UPDATE'}</button>
            </div>
          } />
          <Row label="Password" hint={PASSWORD_RULES_HINT} control={
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password" style={inputStyle} />
              <button style={btnStyle} onClick={changePassword} disabled={busy === 'password'}>{busy === 'password' ? '…' : 'CHANGE'}</button>
            </div>
          } />
          <Row label="Public profile" hint="Edit your name, role, bio and availability." control={
            <Link href="/profile" style={{ ...ghostBtn, textDecoration: 'none', display: 'inline-block' }}>EDIT PROFILE</Link>
          } />
        </Section>

        <Section icon={<LayoutGrid />} title="Workspace" keywords="tools guidance guide">
          <Row label="Show every tool" hint="Open every tool in every project at once, instead of each arriving with its phase. You can also open everything in a single project from its phase panel." control={
            <Toggle on={uiPrefs.show_all_tools} onChange={(v) => { void saveUiPrefs({ show_all_tools: v }).catch((e: any) => flash(e?.message || 'Could not save that setting', false)); }} />
          } />
          <Row label="Guidance" hint="The guided pass: the project's guide, the brief's nudges, and the brain's brief and guide callouts. Off stops all of it, everywhere — the brief and every tool stay put. Per project, you can mute the callouts or, on your own productions, turn guidance off from the guide panel." control={
            <Toggle on={!uiPrefs.guidance.off} onChange={(v) => { void saveUiPrefs({ guidance: { ...uiPrefs.guidance, off: !v } }).catch((e) => flash(e instanceof Error ? e.message : 'Could not save that setting', false)); }} />
          } />
          <Row label="Project guides" hint={guideSummary} control={
            <button type="button" style={ghostBtn} aria-label={editingGuide ? 'Close project guides' : 'Edit project guides'} aria-expanded={editingGuide} onClick={() => setEditingGuide((v) => !v)}>{editingGuide ? 'CLOSE' : 'EDIT'}</button>
          } />
          {editingGuide && (
            <div style={{ padding: '0 16px 16px', ['--pa' as string]: 'var(--accent)', ['--pa-dim' as string]: 'color-mix(in srgb, var(--accent) 14%, transparent)', ['--pa-line' as string]: 'color-mix(in srgb, var(--accent) 45%, transparent)' }}>
              <GuideSetup initial={guide} idPrefix="settings-guide" onCancel={() => setEditingGuide(false)}
                onSave={async (p) => {
                  try { await saveUiPrefs({ guide: p }); setEditingGuide(false); flash('Guides updated', true); }
                  catch (e: any) { flash(e?.message || 'Could not save that setting', false); }
                }} />
            </div>
          )}
        </Section>

        <Section icon={<Palette />} title="Appearance" keywords="cursor grain theme motion">
          <Row label="Custom cursor" hint="The adaptive Cavern cursor on mouse/trackpad devices." control={<Toggle on={cursor} onChange={setCursorPref} />} />
          <Row label="Cursor style" hint="The cursor's shape, on this device. It changes as you pick — the pixel mark is the Cavern's own." control={
            <select
              aria-label="Cursor style"
              value={cursorStyle}
              onChange={e => setCursorStylePref(e.target.value as CursorStyle)}
              style={inputStyle}
            >
              <option value="classic">Classic — dot + ring</option>
              <option value="dot">Dot only</option>
              <option value="ring">Ring only</option>
              <option value="pixel">Pixel mark</option>
            </select>
          } />
          <Row label="Cursor size" hint="How big the cursor is, on this device. It resizes as you drag." control={
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input
                type="range"
                aria-label="Cursor size"
                min={CURSOR_SIZE_MIN}
                max={CURSOR_SIZE_MAX}
                step={CURSOR_SIZE_STEP}
                value={cursorSize}
                onChange={e => setCursorSizePref(parseFloat(e.target.value))}
                style={{ width: 120, accentColor: 'var(--accent)' }}
              />
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--accent)', minWidth: 36, textAlign: 'right' }}>{cursorSize.toFixed(2)}x</span>
            </div>
          } />
          <Row label="Cursor trail" hint="How far the ring floats behind the pointer, on this device. All the way down, it snaps to the dot." control={
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input
                type="range"
                aria-label="Cursor trail"
                min={CURSOR_TRAIL_MIN}
                max={CURSOR_TRAIL_MAX}
                step={CURSOR_TRAIL_STEP}
                value={cursorTrail}
                onChange={e => setCursorTrailPref(parseFloat(e.target.value))}
                style={{ width: 120, accentColor: 'var(--accent)' }}
              />
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--accent)', minWidth: 36, textAlign: 'right' }}>{cursorTrail === 0 ? 'Snap' : `${Math.round(cursorTrail * 100)}%`}</span>
            </div>
          } />
          <Row label="Cursor colour" hint="What the cursor's accent moments are drawn in, on this device: the theme's accent, plain ink, the active project's accent, or your own colour." control={
            <select
              aria-label="Cursor colour"
              value={cursorColour}
              onChange={e => setCursorColourPref(e.target.value as CursorColour)}
              style={inputStyle}
            >
              <option value="accent">Theme accent</option>
              <option value="ink">Ink</option>
              <option value="project">Project accent</option>
              <option value="custom">Custom colour</option>
            </select>
          } />
          <Row label="Cursor labels" hint="The little word chips inside the ring — DRAG over something draggable, VIEW over media. On this device." control={<Toggle on={cursorLabels} onChange={setCursorLabelsPref} />} />
          {cursorColour === 'custom' && (
            <Row label="Cursor custom colour" hint="Your colour for the cursor's accent moments, on this device." control={
              <Input type="color" aria-label="Cursor custom colour" value={cursorPrefs.customColour} size="sm"
                onChange={e => { writeCursorCustomColour(e.target.value); refreshCursorPrefs(); }}
                style={{ width: 56 }} />
            } />
          )}
          <Row label="Cursor ring weight" hint="How heavy the ring's line is, on this device." control={
            <Select aria-label="Cursor ring weight" value={cursorPrefs.ringWeight} size="sm" style={{ width: 200 }}
              onChange={e => { writeCursorRingWeight(e.target.value as CursorRingWeight); refreshCursorPrefs(); }}>
              <option value="hairline">Hairline</option>
              <option value="standard">Standard</option>
              <option value="bold">Bold</option>
            </Select>
          } />
          <Row label="Cursor press" hint="What a click does to the ring, on this device: it shrinks, ripples, or stays put." control={
            <Select aria-label="Cursor press" value={cursorPrefs.press} size="sm" style={{ width: 200 }}
              onChange={e => { writeCursorPress(e.target.value as CursorPress); refreshCursorPrefs(); }}>
              <option value="shrink">Shrink</option>
              <option value="ripple">Ripple</option>
              <option value="none">None</option>
            </Select>
          } />
          <Row label="Cursor stretch" hint="The ring leans into fast travel and settles as it arrives. On this device." control={
            <Toggle on={cursorPrefs.stretch} onChange={v => { writeCursorStretch(v); refreshCursorPrefs(); }} />
          } />
          <Row label="Hide cursor while typing" hint="The cursor fades while you type in a field, and returns when you stop. On this device." control={
            <Toggle on={cursorPrefs.hideWhileTyping} onChange={v => { writeCursorHideWhileTyping(v); refreshCursorPrefs(); }} />
          } />
          <Row label="Cursor presets" hint="One tap sets the cursor dials; every dial stays editable after. The preview follows your size and colour." control={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span aria-hidden style={{ position: 'relative', width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ width: Math.round(34 * cursorSize), height: Math.round(34 * cursorSize), borderRadius: '50%', border: '1.5px solid rgba(var(--ink-rgb), 0.35)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transition: 'width var(--dur) var(--ease-expo), height var(--dur) var(--ease-expo)' }}>
                  <span style={{ width: Math.max(5, Math.round(8 * cursorSize)), height: Math.max(5, Math.round(8 * cursorSize)), borderRadius: '50%', background: cursorColour === 'custom' ? cursorPrefs.customColour : cursorColour === 'ink' ? 'var(--fg)' : 'var(--accent)' }} />
                </span>
              </span>
              {(['house', 'discreet', 'bold', 'pixel'] as CursorPreset[]).map(name => (
                <Button key={name} type="button" variant="quiet" size="sm" onClick={() => setCursorPreset(name)}>{name[0].toUpperCase() + name.slice(1)}</Button>
              ))}
            </div>
          } />
          <Row label="Reduce motion" hint="Minimise animations and transitions across the app." control={<Toggle on={motion} onChange={setMotionPref} />} />
          <div style={{ borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)' }}>
            <div style={{ padding: '14px 16px 0' }}>
              <div style={{ fontSize: 13, color: 'var(--fg)' }}>Theme</div>
              <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 3, lineHeight: 1.4 }}>The look of the whole suite, on every device you sign in on.</div>
            </div>
            <ThemePicker signedIn={!!user} />
          </div>
          <Row label="Film grain" hint="How much grain sits over everything, on this device. It changes as you drag — all the way down, it's gone." control={
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input
                type="range"
                aria-label="Film grain amount"
                min={GRAIN_AMOUNT_MIN}
                max={GRAIN_AMOUNT_MAX}
                step={GRAIN_AMOUNT_STEP}
                value={grainAmount}
                onChange={e => setGrainAmountPref(parseFloat(e.target.value))}
                style={{ width: 120, accentColor: 'var(--accent)' }}
              />
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--accent)', minWidth: 36, textAlign: 'right' }}>{Math.round((grainAmount / GRAIN_AMOUNT_MAX) * 100)}%</span>
            </div>
          } />
          <Row label="Film grain speed" hint="How fast the grain dances, on this device. It changes as you drag." control={
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input
                type="range"
                aria-label="Film grain speed"
                min={GRAIN_SPEED_MIN}
                max={GRAIN_SPEED_MAX}
                step={GRAIN_SPEED_STEP}
                value={grainSpeed}
                onChange={e => setGrainSpeedPref(parseFloat(e.target.value))}
                style={{ width: 120, accentColor: 'var(--accent)' }}
              />
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--accent)', minWidth: 36, textAlign: 'right' }}>{grainSpeed.toFixed(2)}x</span>
            </div>
          } />
        </Section>

        <Section icon={<Compass />} title="Island" keywords="caps lock deck dot typing hints trigger near lean map project switcher">
          <Row label="Island size" hint="How big the island at the foot of the screen is, on this device. It resizes as you drag." control={
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input
                type="range"
                aria-label="Island size"
                min={ISLAND_SCALE_MIN}
                max={ISLAND_SCALE_MAX}
                step={ISLAND_SCALE_STEP}
                value={islandScale}
                onChange={e => setIslandScalePref(parseFloat(e.target.value))}
                style={{ width: 120, accentColor: 'var(--accent)' }}
              />
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--accent)', minWidth: 36, textAlign: 'right' }}>{islandScale.toFixed(2)}x</span>
            </div>
          } />
          <Row label="Split screen button" hint="The split-screen button in the island's deck, on this device. On a phone the split shows one pane at a time at full width, switched from the bar at your thumb; the keyboard shortcut opens a split either way." control={
            <Toggle on={splitButtonVisible(splitBtnPref, islandSurface === 'compact-dock')} onChange={(v) => setSplitBtnPref(writeSplitButtonPref(v))} />
          } />
          {ISLAND_STATE_LABELS.map(({ key, label, hint }) => (
            <Row key={key} label={label} hint={hint} control={
              <Toggle on={islandStates[key]} onChange={(v) => setIslandDial({ [key]: v })} />
            } />
          ))}
          <Row label="Lean in when close" hint="The island swells a little as the pointer comes near it." keywords="near hover swell" control={
            <Toggle on={islandStates.near} onChange={(v) => setIslandDial({ near: v })} />
          } />
          <Row label="Deck opens" hint="How the deck opens for a pointer: Hover at once, Rest after the pointer settles, or Press only when you tap the island. Keyboard focus and Caps Lock always open it." keywords="trigger hover intent click open" control={
            <SteppedDisc
              label="Deck opens"
              value={islandStates.trigger}
              options={[{ value: 'hover', label: 'Hover' }, { value: 'intent', label: 'Rest' }, { value: 'click', label: 'Press' }]}
              onChange={(v) => setIslandDial({ trigger: v })}
            />
          } />
          <Row label="Caps Lock hints" hint="The row of key hints under the deck while Caps Lock is on." keywords="hints keys row" control={
            <Toggle on={islandStates.hints} onChange={(v) => setIslandDial({ hints: v })} />
          } />
          <Row label="While typing" hint="Dot shrinks the island to a dot, Slim keeps the place named on a small pill, Stay leaves it as it is." keywords="dot slim stay typing shrink" control={
            <SteppedDisc
              label="While typing"
              value={islandStates.dot}
              options={[{ value: 'dot', label: 'Dot' }, { value: 'slim', label: 'Slim' }, { value: 'stay', label: 'Stay' }]}
              onChange={(v) => setIslandDial({ dot: v })}
            />
          } />
          <Row label="Dot holds" hint="How long the dot holds after your last key before the island returns: 2.5 seconds, 6 seconds, or until you leave the field." keywords="dot idle hold seconds focus" control={
            <SteppedDisc
              label="Dot holds"
              value={islandStates.dotIdle}
              options={[{ value: '2.5', label: '2.5s' }, { value: '6', label: '6s' }, { value: 'focus', label: 'Focus' }]}
              onChange={(v) => setIslandDial({ dotIdle: v })}
            />
          } />
          <div style={{ borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)' }}>
            <KeymapSettings />
          </div>
        </Section>

        <Section icon={<Bell />} title="Notifications" keywords="push quiet hours mute bell">
          <KindGroup title="What reaches you" hint="A kind switched off stays out of the bell and never buzzes your phone." />
          <KindGroup title="People" />
          <Row label="Replies" hint="Someone sends you a direct message, or replies in a Lounge thread you started." control={<Toggle on={notifyReplies} onChange={v => setNotifyPref('replies', v)} />} />
          {kindRows('people', kinds, setKindPref)}
          <Row label="Jobs" hint="About a job application: one sent to your posting, or an answer to yours." control={<Toggle on={notifyJobs} onChange={v => setNotifyPref('jobs', v)} />} />
          <KindGroup title="Your projects" />
          {kindRows('project', kinds, setKindPref)}
          <KindGroup title="Project alerts" hint="Sent to a project's owner and leads when something needs doing before a date." />
          {kindRows('alerts', kinds, setKindPref)}
          <KindGroup title="From Misfits Cavern" />
          {kindRows('account', kinds, setKindPref)}
          <Row label="Product news" hint="Occasional news about new tools and features." control={<Toggle on={notifyProduct} onChange={v => setNotifyPref('product', v)} />} />
          <Row label="Always on" hint="Call sheets, crew invitations, your support cases and the outcome of a report have no switch: each says where you work or waits on your answer." control={null} />
          <KindGroup title="Muted projects" hint={muted.length ? 'Nothing from these reaches the bell or your phone, except the kinds that are always on.' : 'None. Under a notification, Why this? lets you mute the project it is about.'} />
          {muted.map((m) => (
            <Row key={m.id} label={m.title ?? 'A project you can no longer open'} control={
              <Button variant="quiet" size="sm" aria-label={`Unmute ${m.title ?? 'this project'}`} onClick={() => void unmute(m.id)}>Unmute</Button>
            } />
          ))}
          <KindGroup title="Delivery" />
          <Row label="Push on this device" hint={PUSH_HINT[push.state]} control={push.switchable ? <Toggle on={push.state === 'on'} onChange={(v) => void push.toggle(v)} /> : null} />
          <Row label="Quiet hours" hint={quiet.on ? `No pushes to your phone from ${quiet.start} to ${quiet.end} (${quiet.tz}). They wait in the bell. A call sheet for a shoot always gets through.` : 'Pause pushes to your phone overnight. They wait in the bell. A call sheet for a shoot always gets through.'} control={<Toggle on={quiet.on} onChange={v => saveQuiet({ on: v })} />} />
          {quiet.on && (
            <Row label="Quiet from / until" hint="Your own night, in this device’s time zone." control={
              <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                <input type="time" aria-label="Quiet hours start" value={quiet.start} onChange={(e) => e.target.value && saveQuiet({ start: e.target.value })} style={{ background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', fontSize: 12 }} />
                <span aria-hidden style={{ color: 'var(--fg-dim)' }}>to</span>
                <input type="time" aria-label="Quiet hours end" value={quiet.end} onChange={(e) => e.target.value && saveQuiet({ end: e.target.value })} style={{ background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', fontSize: 12 }} />
              </span>
            } />
          )}
        </Section>

        {(offline.waiting > 0 || offline.refused.length > 0) && (
          <Section icon={<MonitorSmartphone />} title="Offline changes">
            <OfflineChanges userId={user.id} />
          </Section>
        )}

        <Section icon={<CalendarDays />} title="Calendar" keywords="feed subscribe">
          <CalendarFeed />
        </Section>

        <GoogleSection frame={(body) => <Section icon={<Link2 />} title="Google">{body}</Section>} />

        <Section icon={<ShieldCheck />} title="Data & Privacy" keywords="export password breach download">
              <Row label="Leaked-password detection" hint="Checks passwords against known data breaches (k-anonymity — only a hash prefix leaves your device)." control={<Toggle on={leakCheck} onChange={v => savePrefs({ leak_check: v }, setLeakCheck, v)} />} />
          <Row label="Export my data" hint="Download your profile, projects, scripts and jobs as JSON." control={
            <button style={{ ...ghostBtn, display: 'flex', alignItems: 'center', gap: 6 }} onClick={exportData} disabled={busy === 'export'}>
              {busy === 'export' ? 'PREPARING…' : 'EXPORT'}
            </button>
          } />
        </Section>

        <Section icon={<MonitorSmartphone />} title="Sessions" keywords="sign out devices">
          <Row label="Sign out" hint="Sign out of this device only." control={
            <button style={{ ...ghostBtn, display: 'flex', alignItems: 'center', gap: 6 }} onClick={signOut}><LogOut size={12} /> SIGN OUT</button>
          } />
          <Row label="Sign out everywhere" hint="End every active session on all devices." control={
            <button style={{ ...ghostBtn, color: 'var(--danger)', borderColor: 'color-mix(in srgb, var(--danger) 35%, transparent)' }} onClick={signOutEverywhere} disabled={busy === 'global'}>
              {busy === 'global' ? '…' : 'SIGN OUT ALL'}
            </button>
          } />
        </Section>

        {isAdmin && (
          <Section icon={<ShieldCheck />} title="Admin">
            <Row label="Admin area" hint="People, reports, support, errors and the catalogues. Only admins see this." control={
              <Link href="/admin" style={{ ...ghostBtn, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>OPEN ADMIN</Link>
            } />
          </Section>
        )}

        <Section icon={<AlertTriangle />} title="Delete account">
          <DeleteAccount userId={user.id} />
        </Section>

      </SettingsSearch.Provider>
        <div style={{ textAlign: 'center', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginTop: 40 }}>
          THE CAVERN · {user.email}
          <div style={{ marginTop: 10, display: 'flex', justifyContent: 'center', gap: 18 }}>
            <Link href="/privacy" style={{ color: 'inherit' }}>PRIVACY</Link>
            <Link href="/terms" style={{ color: 'inherit' }}>TERMS</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
