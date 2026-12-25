// Context-aware commands (wishlist 4.7): with nothing typed in the search, the list knows which page it was opened on.
// The command that opens the page you are already on does nothing, so it is left out; and the commands that belong to
// this area (the scripts in the editor, the library in the Studio, the projects on Projects) come before the rest.
// Typing is never filtered by this: a search still finds everything.

/** The page each "Open ..." command goes to. */
const OPENS: Record<string, string> = {
  'nav-editor': '/editor', 'nav-studio': '/studio', 'nav-home': '/', 'nav-lounge': '/lounge', 'nav-projects': '/projects',
  'nav-portfolio': '/portfolio', 'nav-portfolios': '/portfolios', 'nav-jobs': '/jobs', 'nav-profile': '/profile', 'nav-settings': '/settings', 'nav-admin': '/admin',
};
/** The group whose commands belong to an area. */
const AREA_GROUP: [prefix: string, group: string][] = [['/editor', 'Scripts'], ['/studio', 'Studio Library'], ['/projects', 'Projects']];

const onPage = (pathname: string, to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));

export function withContext<T extends { id: string; group: string }>(commands: T[], pathname: string | null): T[] {
  if (!pathname) return commands;
  const here = commands.filter((c) => !(OPENS[c.id] && onPage(pathname, OPENS[c.id])));
  const area = AREA_GROUP.find(([prefix]) => onPage(pathname, prefix))?.[1];
  if (!area) return here;
  // Recent stays on top: it is the user's own history. This area's group follows it, in its own order.
  const recent = here.filter((c) => c.group === 'Recent');
  const mine = here.filter((c) => c.group === area);
  const rest = here.filter((c) => c.group !== 'Recent' && c.group !== area);
  return [...recent, ...mine, ...rest];
}
