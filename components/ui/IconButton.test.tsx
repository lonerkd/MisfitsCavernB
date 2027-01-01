// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IconButton } from './IconButton';

afterEach(cleanup);

describe('IconButton', () => {
  it('is named by its label, in the accessibility tree and as a tooltip', () => {
    render(<IconButton label="Close thread"><svg aria-hidden /></IconButton>);
    const b = screen.getByRole('button', { name: 'Close thread' });
    expect(b.getAttribute('title')).toBe('Close thread');
    expect(b.getAttribute('type')).toBe('button');
  });

  it('keeps its own tooltip when one is given, and passes through state and events', () => {
    const onClick = vi.fn();
    render(<IconButton label="Play" title="Play the track" aria-pressed onClick={onClick}><svg aria-hidden /></IconButton>);
    const b = screen.getByRole('button', { name: 'Play' });
    expect(b.getAttribute('title')).toBe('Play the track');
    expect(b.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('has a danger tone for a remove in a row: quiet at rest, the danger colour under the pointer, quiet again on touch', () => {
    render(<IconButton label="Delete note" tone="danger"><svg aria-hidden /></IconButton>);
    expect(screen.getByRole('button', { name: 'Delete note' }).className).toMatch(/danger/);
    const css = readFileSync('components/ui/iconButton.module.css', 'utf8');
    expect(css).toMatch(/\.danger:hover:not\(:disabled\), \.danger:focus-visible \{ color: var\(--danger\)/);
  });

  it('never resizes the glyph it is given, and paints from tokens only', () => {
    const css = readFileSync('components/ui/iconButton.module.css', 'utf8');
    expect(css).not.toMatch(/svg/);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/);
  });
});

describe('Button icon sizes', () => {
  it('only a text button sizes its glyph: an icon-only one keeps what its caller gave', () => {
    const css = readFileSync('components/ui/primitives.module.css', 'utf8');
    const rule = css.split('\n').find((l) => l.includes('width: var(--icon-xs)'))!;
    expect(rule).toMatch(/^\.btnSm svg, \.btnMd svg, \.btnLg svg \{/);
  });
});
