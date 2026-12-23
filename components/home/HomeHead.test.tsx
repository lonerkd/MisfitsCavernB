// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { HomeHead } from './HomeHead';

afterEach(cleanup);

describe('HomeHead', () => {
  it('names the place and offers your projects when none is open', () => {
    render(<HomeHead activeProjectTitle={null} />);
    expect(screen.getByRole('heading', { name: 'Home' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Your projects' }).getAttribute('href')).toBe('/projects');
  });

  it('offers the open project by name, into the Studio', () => {
    render(<HomeHead activeProjectTitle="The Useful Dead" />);
    expect(screen.getByRole('link', { name: 'Open The Useful Dead' }).getAttribute('href')).toBe('/studio');
  });

  it('carries no marketing copy — the poster is for signed-out visitors', () => {
    const { container } = render(<HomeHead activeProjectTitle={null} />);
    expect(container.textContent).not.toContain('Script to Screen');
    expect(container.textContent).not.toContain('Enter The Cavern');
  });
});
