// Every keyboard shortcut the suite has, in one list, for the shortcuts panel and for search (the command palette and the
// panel's own filter). The chords and the island's slot keys are read from the tables the handlers use, so what is listed
// is what is bound; the rest (the editor's own keys, the plot board) are written here.

import { CHORDS, chordText, type Chord } from './chords';
import { SUITE_APPS, VERB_GRAMMAR } from '@/lib/island/keymap';

export interface Shortcut {
  group: string;
  /** How it is written for this person: `Ctrl K` or `⌘K`, `Caps Lock Q`. */
  keys: string;
  desc: string;
  /** Other words someone might type to find it (`cmd`, `command`). */
  aliases?: string;
}

const chordShortcut = (c: Chord, mac: boolean): Shortcut => ({
  group: c.scope === 'editor' ? 'ScriptOS editor' : 'Global',
  keys: chordText(c, mac),
  desc: c.label,
  // Both spellings are searchable on every machine: Ctrl Z and ⌘Z, "cmd" and "control".
  aliases: `${chordText(c, !mac)} ${c.key.toUpperCase()} cmd command ctrl control${c.shift ? ' shift' : ''}`,
});

export function shortcuts(mac: boolean): Shortcut[] {
  const global = CHORDS.filter((c) => c.scope === 'global').map((c) => chordShortcut(c, mac));
  const editor = CHORDS.filter((c) => c.scope === 'editor').map((c) => chordShortcut(c, mac));
  return [
    ...global,
    { group: 'Global', keys: '?', desc: 'Show this shortcuts panel' },
    { group: 'Global', keys: 'Esc', desc: 'Close any dialog or palette', aliases: 'escape' },
    { group: 'The island (Caps Lock on)', keys: 'Caps Lock', desc: 'Hold the island open, with a key on every control', aliases: 'capslock' },
    { group: 'The island (Caps Lock on)', keys: 'Tab', desc: 'Switch project (then arrows, 1–9, Enter)', aliases: 'project projects tab' },
    // The app row, read from the registry so the panel cannot drift from the deck.
    ...SUITE_APPS.map((a) => ({
      group: 'The island (Caps Lock on)', keys: `Caps Lock ${a.key.toUpperCase()}`,
      desc: `Go to ${a.name}`, aliases: `${a.id} app apps capslock`,
    })),
    { group: 'The island (Caps Lock on)', keys: '0', desc: 'The Map: switch tool or place (0 then Enter goes back)', aliases: 'map jump tool switch bounce zero' },
    { group: 'The island (Caps Lock on)', keys: '~', desc: 'Search', aliases: 'tilde backquote grave' },
    { group: 'The island (Caps Lock on)', keys: '\\', desc: 'Split screen', aliases: 'backslash' },
    { group: 'The island (Caps Lock on)', keys: 'Z', desc: 'Undo the last thing done in this tool', aliases: 'undo capslock' },
    { group: 'The island (Caps Lock on)', keys: '← →  ·  Enter', desc: 'Move between the page’s controls and run one', aliases: 'arrows' },
    { group: 'The island (Caps Lock on)', keys: 'Esc', desc: 'Put the island away until Caps Lock is next turned on', aliases: 'escape' },
    // Contextual digits: only while hovering or selecting a thing that offers the control.
    ...VERB_GRAMMAR.map((v) => ({
      group: 'The island (Caps Lock on)', keys: `Caps Lock ${v.key}`,
      desc: `${v.meaning}, on the thing you hover or select`, aliases: `${v.verb} capslock number numbers`,
    })),
    { group: 'The island (Caps Lock on)', keys: 'Caps Lock Shift 1–9', desc: 'Controls past the ninth on the hovered or selected thing', aliases: 'shift overflow capslock' },
    // Secondary doors, read from the registry so the cheat sheet cannot drift.
    ...SUITE_APPS.map((a) => ({
      group: 'The island (Caps Lock on)', keys: `Caps Lock Shift ${a.key.toUpperCase()}`,
      desc: `${a.name}’s secondary door: ${a.door.label}`, aliases: `${a.id} door shift capslock`,
    })),
    { group: 'The island (Caps Lock on)', keys: 'Caps Lock Shift Tab', desc: 'Script picker in Write (Tab is the project)', aliases: 'script picker shift tab capslock' },
    { group: 'The island (Caps Lock on)', keys: 'Caps Lock S', desc: 'Sync state: online, waiting captures, undo/redo depth', aliases: 'sync saved offline capslock' },
    { group: 'The island (Caps Lock on)', keys: 'Caps Lock Shift Z', desc: 'Redo the last undone thing that can be redone', aliases: 'redo shift capslock' },
    { group: 'The island (Caps Lock on)', keys: 'Caps Lock ?', desc: 'This cheat sheet: every key, every layer', aliases: 'cheat sheet help keys capslock' },
    { group: 'Global', keys: mac ? 'Ctrl ⌥ Q–P' : 'Ctrl Alt Q–P', desc: 'Open a suite app without Caps Lock (Q Home … P Portfolio)', aliases: 'apps ctrl alt capslock remap' },
    { group: 'Global', keys: 'Alt 1–9', desc: 'Run the hovered or selected thing’s digit control (outside the editor, where Alt tags)', aliases: 'alt digit zone control option' },
    { group: 'Global', keys: '1–9 · ← → · Enter', desc: 'On a focused disc: pick a stop by number, step it, flip it', aliases: 'disc switch stepped dial' },
    ...editor,
    { group: 'ScriptOS editor', keys: 'Tab', desc: 'Smart element insert (scene / dialogue)' },
    { group: 'ScriptOS editor', keys: 'Escape, then Tab', desc: 'Leave the script (move to the next control)' },
    { group: 'ScriptOS editor', keys: 'Alt 1–9', desc: 'Tag the selection (tag mode)', aliases: 'option' },
    { group: 'ScriptOS editor', keys: 'Alt Enter  ·  Alt ⌫', desc: 'Accept / dismiss a suggestion', aliases: 'option backspace' },
    { group: 'ScriptOS editor', keys: 'Alt ← →', desc: 'Back / forward through your jumps', aliases: 'option arrow history' },
    { group: 'ScriptOS editor', keys: 'Alt U L D S', desc: 'Case the selection · duplicate the line · stash it', aliases: 'option uppercase lowercase duplicate' },
    { group: 'ScriptOS editor', keys: mac ? '⌘D' : 'Ctrl D', desc: 'Select the word, then each next copy: type once, change them all', aliases: 'multi cursor carets select next occurrence cmd command ctrl control' },
    { group: 'ScriptOS editor', keys: mac ? '⌘⌥ ↑ ↓' : 'Ctrl Alt ↑ ↓', desc: 'Add a caret on the line above or below (Alt + click adds one, Alt + Shift + click selects a block; Escape for one caret)', aliases: 'multi cursor carets column block selection cmd command ctrl control option alt' },
    { group: 'ScriptOS editor', keys: '↑ ↓ · Enter', desc: 'Navigate & accept autocomplete', aliases: 'arrows' },
    { group: 'ScriptOS editor', keys: '(', desc: 'Auto-close parenthetical' },
    { group: 'ScriptOS editor', keys: 'Enter', desc: 'Auto-format a scene heading' },
    { group: 'Plot board', keys: 'Drag card', desc: 'Reorder the scene in the script' },
    { group: 'Plot board', keys: 'Click card  ·  Enter', desc: 'Jump to that scene (Enter on a focused card)' },
    { group: 'Plot board', keys: 'Alt ← → ↑ ↓  ·  Alt Home / End', desc: 'Move the focused scene card earlier or later, to the first or the last', aliases: 'option reorder arrows' },
    { group: 'Projects', keys: 'Alt ← →', desc: 'Move a project card to the previous or next phase', aliases: 'option arrows' },
  ];
}

const words = (s: string): string[] => s.toLowerCase().split(/[^a-z0-9⌘⇧←-↓⌫\\/?(~`]+/).filter(Boolean);

/**
 * Whether a shortcut answers a typed query, by its keys or its name. Every word typed has to match a word of the shortcut:
 * a longer word as the start of one (`und` finds Undo), a single character only as a whole one (`z` finds Ctrl Z, not Zoom),
 * so `ctrl z`, `cmd z`, `caps q` and `undo` all land where you would expect. An empty query matches everything.
 */
export function matchesShortcut(query: string, s: Shortcut): boolean {
  // Nothing typed matches everything; something typed with no letter, digit or key in it (`+`, `…`) matches nothing.
  if (!query.trim()) return true;
  const q = words(query);
  if (q.length === 0) return false;
  const w = words(`${s.keys} ${s.desc} ${s.group} ${s.aliases ?? ''}`);
  // A chord written without a space (⌘Z) is also its parts: the glyph, then the key.
  const extra = w.flatMap((x) => (/^[⌘⇧]+./.test(x) ? [x.replace(/^[⌘⇧]+/, '')] : []));
  const all = [...w, ...extra];
  return q.every((t) => all.some((x) => (t.length === 1 ? x === t : x.startsWith(t))));
}

/** Whether a query is written like a key press (`ctrl z`, `cmd k`, `caps q`, `alt 1`, `⌘k`): shortcuts then lead the palette's results. */
export function looksLikeKeys(query: string): boolean {
  return words(query).some((t) => ['ctrl', 'control', 'cmd', 'command', 'caps', 'capslock', 'alt', 'option', 'shift', 'esc', 'escape', '~', '`'].includes(t) || /^[\u2318\u21e7]/.test(t));
}
