import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ADMIN_LINKS } from './links';
import { ADMIN_TABS } from '@/components/admin/AdminShell';

// Every admin screen is reachable: the admin shell's tab row links to each
// one (a screen added without a tab is hidden, which is how the admin area
// stayed hard to find), the shell titles each one, and the island offers the
// most used ones (its deck has eight keys). The layout guards the whole area
// once, so no page guards or heads itself.
describe('admin links', () => {
  const root = join(process.cwd(), 'app', '(suite)', 'admin');
  const screens = readdirSync(root).filter((n) => statSync(join(root, n)).isDirectory() && readdirSync(join(root, n)).includes('page.tsx')).map((n) => `/admin/${n}`);

  it('the shell links every admin screen, and only real screens, each once', () => {
    const tabs = ADMIN_TABS.map((t) => t.href);
    expect(new Set(tabs).size).toBe(tabs.length);
    for (const path of screens) expect(tabs, path).toContain(path);
    for (const href of tabs) if (href !== '/admin') expect(screens, href).toContain(href);
    expect(tabs).toContain('/admin');
  });
  it('every tab has a label and a sentence-case title for the shell h1', () => {
    for (const t of ADMIN_TABS) {
      expect(t.label.trim(), t.href).not.toBe('');
      expect(t.title.trim(), t.href).not.toBe('');
      expect(t.title, t.href).not.toBe(t.title.toUpperCase());
    }
  });
  it('the layout guards once and no page guards or heads itself', () => {
    const layout = readFileSync(join(root, 'layout.tsx'), 'utf8');
    expect(layout).toContain('<ProtectedPage require="admin">');
    expect(layout).toContain('<AdminShell>');
    const pages = [join(root, 'page.tsx'), ...screens.map((s) => join(root, s.slice('/admin/'.length), 'page.tsx'))];
    for (const page of pages) {
      const src = readFileSync(page, 'utf8');
      expect(src, page).not.toContain('ProtectedPage');
      expect(src, page).not.toContain('<h1');
    }
  });
  it('the island offers only real screens, no more than it has keys for, each once', () => {
    expect(ADMIN_LINKS.length).toBeLessThanOrEqual(8);
    for (const l of ADMIN_LINKS) expect(screens, l.href).toContain(l.href);
    expect(new Set(ADMIN_LINKS.map((l) => l.id)).size).toBe(ADMIN_LINKS.length);
  });
});
