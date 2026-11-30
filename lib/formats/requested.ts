/** `/projects?new=Notes` opens the New Project form with that format picked. Only the formats a shortcut links to are taken. */
const SHORTCUTS = ['Notes'];

export function requestedNewFormat(search: string): string | null {
  const asked = new URLSearchParams(search).get('new');
  return SHORTCUTS.find((f) => f === asked) ?? null;
}
