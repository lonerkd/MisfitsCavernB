// Settings search: every word typed must appear somewhere in a row's label,
// hint or keywords (or its section's title). Pure, so the matching is tested
// without rendering the page.

export const normaliseQuery = (q: string) => q.trim().toLowerCase().replace(/\s+/g, ' ');

/** True when the query is empty, or every word of it appears in the texts. */
export function matchesQuery(query: string, ...texts: Array<string | undefined>): boolean {
  const q = normaliseQuery(query);
  if (!q) return true;
  const hay = texts.filter(Boolean).join(' ').toLowerCase();
  return q.split(' ').every((word) => hay.includes(word));
}

/**
 * The searchable text of a settings child element: its label/hint/title/keywords
 * props and any plain text inside it, so a section knows whether anything in it
 * matches before it decides to stand or fold away.
 */
export function elementSearchText(node: unknown, depth = 0): string {
  if (depth > 6 || node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map((n) => elementSearchText(n, depth + 1)).join(' ');
  const props = (node as { props?: Record<string, unknown> }).props;
  if (!props) return '';
  const own = ['label', 'hint', 'title', 'keywords']
    .map((k) => (typeof props[k] === 'string' ? (props[k] as string) : ''))
    .join(' ');
  return `${own} ${elementSearchText(props.children, depth + 1)}`;
}
