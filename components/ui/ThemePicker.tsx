'use client';

// Settings › Appearance: the look of the whole suite. Each card is a small
// preview of the theme; the choice applies at once and is saved to the
// account (ui_prefs.theme) so every device follows it. System follows the
// device's light/dark setting; Custom takes a background and an accent and
// works out readable text from them.

import React, { useEffect, useState } from 'react';
import { Check, Monitor } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { holdTheme, saveTheme, useUiPrefs } from '@/lib/os/uiPrefs';
import { DEFAULT_CHOICE, THEMES, THEME_EVENT, applyTheme, isFrosted, readLocalTheme, withFrosted, writeLocalTheme, type ThemeChoice } from '@/lib/themes/themes';
import t from './themePicker.module.css';
import { Lamp } from '@/components/ui/DiscSwitch';

function Preview({ swatch }: { swatch: [string, string, string] }) {
  const [bg, fg, accent] = swatch;
  return (
    <span className={t.preview} style={{ background: bg, color: fg }} aria-hidden>
      <span className={t.previewText}>Aa</span>
      <span className={t.previewBar} style={{ background: accent }} />
      <span className={t.previewLine} style={{ background: fg }} />
    </span>
  );
}

export function ThemePicker({ signedIn }: { signedIn: boolean }) {
  const { toast } = useToast();
  const { loaded, failed } = useUiPrefs();
  // Signed in, nothing is changed until the account's choice has been read.
  const reading = signedIn && !loaded;
  const [choice, setChoice] = useState<ThemeChoice>(DEFAULT_CHOICE);
  const [bg, setBg] = useState('#101010');
  const [accent, setAccent] = useState('#e8431a');

  useEffect(() => {
    const sync = () => {
      const c = readLocalTheme();
      setChoice(c);
      if (c.id === 'custom') { setBg(c.bg); setAccent(c.accent); }
    };
    sync();
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  // After a failed read this device does not know what the account holds, so saving from here could overwrite it.
  const [told, setTold] = useState(false); // once for each time the read is failing
  const keep = (next: ThemeChoice, what: string) => {
    if (!signedIn) return;
    if (failed) {
      holdTheme(next);
      if (!told) toast('Could not read your account preferences, so appearance changes stay on this device and are not saved to your account.', 'error');
      setTold(true);
      return;
    }
    setTold(false);
    saveTheme(next, (e) => toast(e instanceof Error ? e.message : `Could not save the ${what} to your account`, 'error'));
  };

  const choose = (picked: ThemeChoice) => {
    // Picking another theme keeps the frosted mode as it was; the switch below changes only the mode.
    const next = withFrosted(picked, picked.frosted === true || isFrosted(choice));
    setChoice(next);
    writeLocalTheme(next);
    applyTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
    keep(next, 'theme');
  };
  const toggleFrosted = () => {
    const next = withFrosted(choice, !isFrosted(choice));
    setChoice(next);
    writeLocalTheme(next);
    applyTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
    keep(next, 'frosted mode');
  };
  const custom = (nextBg: string, nextAccent: string) => {
    setBg(nextBg); setAccent(nextAccent);
    if (/^#[0-9a-f]{6}$/i.test(nextBg) && /^#[0-9a-f]{6}$/i.test(nextAccent)) choose({ id: 'custom', bg: nextBg.toLowerCase(), accent: nextAccent.toLowerCase() });
  };

  const card = (id: string, label: string, hint: string, visual: React.ReactNode, onPick: () => void) => {
    const on = choice.id === id;
    return (
      <button key={id} type="button" role="radio" aria-checked={on} className={t.card} onClick={onPick} disabled={reading}>
        {visual}
        <span className={t.label}>{label}{on && <Check size={12} aria-hidden className={t.check} />}</span>
        <span className={t.hint}>{hint}</span>
      </button>
    );
  };

  return (
    <div className={t.wrap}>
      <button type="button" role="switch" aria-checked={isFrosted(choice)} className={t.frost} onClick={toggleFrosted} disabled={reading}>
        <Lamp on={isFrosted(choice)} />
        <span className={t.frostText}><strong>Frosted</strong><span> Translucent surfaces with a blur behind them, over any theme below.</span></span>
      </button>
      <div className={t.grid} role="radiogroup" aria-label="Theme">
        {card('system', 'System', 'Paper in the light, Misfit in the dark — follows your device',
          <span className={t.preview} aria-hidden style={{ background: 'linear-gradient(135deg, var(--bg) 50%, var(--paper) 50%)' }}><Monitor size={16} className={t.systemIcon} /></span>,
          () => choose({ id: 'system' }))}
        {THEMES.map((th) => card(th.id, th.label, th.hint, <Preview swatch={th.swatch} />, () => choose({ id: th.id })))}
        {card('custom', 'Custom', 'Your background and accent', <Preview swatch={[bg, '#888888', accent]} />, () => custom(bg, accent))}
      </div>
      {choice.id === 'custom' && (
        <div className={t.custom}>
          <label className={t.field}>
            <span>Background</span>
            <input type="color" value={bg} disabled={reading} onChange={(e) => custom(e.target.value, accent)} aria-label="Custom background colour" />
            <code>{bg}</code>
          </label>
          <label className={t.field}>
            <span>Accent</span>
            <input type="color" value={accent} disabled={reading} onChange={(e) => custom(bg, e.target.value)} aria-label="Custom accent colour" />
            <code>{accent}</code>
          </label>
          <span className={t.hint}>Text and lines follow the background — dark text on a light one, light on a dark one.</span>
        </div>
      )}
      {!signedIn && <p className={t.hint}>Sign in to keep your theme on every device.</p>}
    </div>
  );
}
