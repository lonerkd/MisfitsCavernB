/**
 * The script's ink in Write, by element (globals.css, "ScriptOS Write ink"): theme tokens, so every theme writes in its own
 * colours. Headings strongest, the cue tinted by the theme's accent, action and dialogue full ink, asides stepped back.
 */
export const TYPE_COLORS: Record<string, string> = {
  slug: 'var(--script-head)',
  character: 'var(--script-cue)',
  dialogue: 'var(--script-ink)',
  parenthetical: 'var(--script-aside)',
  transition: 'var(--script-aside)',
  action: 'var(--script-ink)',
  note: 'var(--script-note)',
};
