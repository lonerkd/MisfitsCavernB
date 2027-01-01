// A short list of script elements whose look a writer can change in the PDF (4.9; owner accepted the recommendation: a short list, saved
// per script). Stored as one line on the script's title page (`script_metadata.title_page.styles`, like the page header), so no migration:
// `slug=bold;character=bolditalic`. An element left out prints as it always did.

export const STYLED_ELEMENTS = [
  { type: 'slug', label: 'Scene heading' },
  { type: 'character', label: 'Character name' },
  { type: 'parenthetical', label: 'Parenthetical' },
  { type: 'transition', label: 'Transition' },
] as const;

export type StyledElement = (typeof STYLED_ELEMENTS)[number]['type'];
export const ELEMENT_STYLES = [
  { id: 'normal', label: 'Normal' },
  { id: 'bold', label: 'Bold' },
  { id: 'italic', label: 'Italic' },
  { id: 'bolditalic', label: 'Bold italic' },
] as const;
export type ElementStyle = (typeof ELEMENT_STYLES)[number]['id'];
export type ElementStyles = Partial<Record<StyledElement, Exclude<ElementStyle, 'normal'>>>;

const STYLED = new Set<string>(STYLED_ELEMENTS.map((e) => e.type));
const NON_NORMAL = new Set<string>(ELEMENT_STYLES.filter((s) => s.id !== 'normal').map((s) => s.id));

/** The styles a stored line holds: only the listed elements, only a real style. */
export function parseStyles(stored: string | null | undefined): ElementStyles {
  const out: ElementStyles = {};
  for (const part of (stored ?? '').split(';')) {
    const [type, style] = part.split('=').map((x) => x.trim());
    if (STYLED.has(type) && NON_NORMAL.has(style)) out[type as StyledElement] = style as Exclude<ElementStyle, 'normal'>;
  }
  return out;
}

/** The stored line with one element's style changed; `normal` removes it, so nothing stored means nothing changed. */
export function withStyle(stored: string | null | undefined, type: StyledElement, style: ElementStyle): string {
  const next = parseStyles(stored);
  if (style === 'normal') delete next[type]; else next[type] = style;
  return STYLED_ELEMENTS.filter((e) => next[e.type]).map((e) => `${e.type}=${next[e.type]}`).join(';');
}

/** jsPDF's font style for a script line of this type. */
export function fontStyleOf(styles: ElementStyles, type: string | undefined): ElementStyle {
  return (type && STYLED.has(type) ? styles[type as StyledElement] : undefined) ?? 'normal';
}
