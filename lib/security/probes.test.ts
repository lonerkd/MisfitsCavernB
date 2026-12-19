import { describe, expect, it } from 'vitest';
import { isProbe } from './probes';

describe('isProbe', () => {
  it('turns away what scanners ask for', () => {
    for (const p of ['/.env', '/.env.local', '/.git/config', '/.aws/credentials', '/api/.env', '/app/.git/HEAD',
      '/wp-login.php', '/wp-admin/', '/xmlrpc.php', '/index.php', '/phpmyadmin/', '/cgi-bin/test', '/actuator/health',
      '/backup.sql', '/config.yml', '/database.sqlite', '/backup/', '/server-status', '/vendor/phpunit/x', '/site.zip']) {
      expect(isProbe(p), p).toBe(true);
    }
  });

  it('lets every real address through', () => {
    for (const p of ['/', '/auth', '/studio', '/admin', '/admin/users', '/api/links', '/api/calendar/abc.ics', '/u/sam.log',
      '/u/jo.db', '/p/abc', '/s/tok', '/portfolios', '/sitemap.xml', '/robots.txt', '/manifest.webmanifest', '/sw.js',
      '/.well-known/security.txt', '/projects/abc', '/editor', '/backstage', '/pmail']) {
      expect(isProbe(p), p).toBe(false);
    }
  });
});
