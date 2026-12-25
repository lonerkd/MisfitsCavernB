// @vitest-environment jsdom
import React from 'react';
import Link from 'next/link';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Breadcrumb, Crumb } from './Breadcrumb';

afterEach(cleanup);
const LONG = 'A lighthouse keeper who never came ashore '.repeat(3).slice(0, 120);

describe('Breadcrumb', () => {
  it('keeps a 120-character name whole in the page, for the style to cut', () => {
    render(<Breadcrumb><Crumb>Studio</Crumb><Crumb truncate><Link href="/p" title={LONG}>{LONG}</Link></Crumb><Crumb current>Schedule</Crumb></Breadcrumb>);
    expect(screen.getByRole('link', { name: LONG.trim() }).getAttribute('title')).toBe(LONG);
    expect(screen.getByText('Schedule').getAttribute('aria-current')).toBe('page');
    const css = readFileSync(join(process.cwd(), 'components/ui/breadcrumb.module.css'), 'utf8');
    expect(css).toContain('flex-wrap: nowrap');
    expect(css).toContain('text-overflow: ellipsis');
  });

  it('empty: renders nothing', () => {
    const { container } = render(<Breadcrumb>{false}{null}</Breadcrumb>);
    expect(container.innerHTML).toBe('');
  });

  it('loading: says so and marks the crumb busy', () => {
    render(<Breadcrumb><Crumb state="loading" /></Breadcrumb>);
    expect(screen.getByRole('listitem').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('img', { name: 'Loading' })).toBeTruthy();
  });

  it('error: says the name could not be loaded', () => {
    render(<Breadcrumb><Crumb state="error">stale</Crumb></Breadcrumb>);
    expect(screen.getByRole('listitem').textContent).toBe('Could not load');
  });
});
