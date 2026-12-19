/**
 * Addresses only a scanner asks for: dotfiles (.env, .git, .aws…), PHP and other server scripts, WordPress, server admin
 * panels, and backups or config files at the top of the site. The suite has none of them, so the proxy answers them with
 * a bare 404 before any other work: no page render, no auth call. `/.well-known/` stays open (security.txt, app links,
 * certificate checks). Usernames may hold dots (`/u/sam.log` is a real page), so file extensions only count at the top.
 */
const PROBES = [
  /^\/(?!\.well-known\/)\./, // a dotfile at the top: /.env, /.git/config, /.aws/credentials
  /\/\.(?:env|git|svn|hg|aws|ssh|docker|npmrc|htaccess|htpasswd|DS_Store)(?:[./]|$)/i, // the same, anywhere
  /\.(?:php\d?|phtml|asp|aspx|jsp|cgi)$/i, // server scripts: this site runs none
  /^\/[^/]+\.(?:env|ini|conf|bak|old|orig|swp|sql|sqlite|db|log|ya?ml|toml|pem|key|zip|tar|gz|tgz|rar|7z)$/i,
  /^\/(?:wp-|wordpress(?:\/|$)|xmlrpc|phpmyadmin|pma(?:\/|$)|cgi-bin|vendor\/|actuator|server-status|_profiler|telescope|config\.json|backups?(?:\/|$))/i,
];

export function isProbe(path: string): boolean {
  return PROBES.some((p) => p.test(path));
}
