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

describe('HomeHead on a narrow screen', () => {
  it('lets a long title end in an ellipsis inside the button', () => {
    render(<HomeHead activeProjectTitle="The Extraordinarily Long Misadventures of Bartholomew Featherstonehaugh" />);
    const link = screen.getByRole('link', { name: /^Open The Extraordinarily/ });
    expect(link.style.maxWidth).toBe('100%');
    expect((link.querySelector('span') as HTMLElement).style.textOverflow).toBe('ellipsis');
  });
});
