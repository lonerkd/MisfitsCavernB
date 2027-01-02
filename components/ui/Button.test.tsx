// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Button } from './Button';

afterEach(cleanup);

// The Wave 2 button: suite-regime classes, no ripple and no timers to leak
// (the old test pinned the ripple timer's cleanup; the ripple is gone).
describe('Button', () => {
  it('is a primary button by default and reports clicks', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    const b = screen.getByRole('button', { name: 'Save' });
    expect(b.className).toContain('btnPrimary');
    expect(b.className).toContain('btnMd');
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('keeps the legacy variant names working as aliases', () => {
    render(<><Button variant="solid">A</Button><Button variant="outline">B</Button></>);
    expect(screen.getByRole('button', { name: 'A' }).className).toContain('btnPrimary');
    expect(screen.getByRole('button', { name: 'B' }).className).toContain('btnQuiet');
  });

  it('danger and ghost carry their own classes; sizes map to the control scale', () => {
    render(<><Button variant="danger" size="sm">Delete</Button><Button variant="ghost" size="lg">Later</Button></>);
    expect(screen.getByRole('button', { name: 'Delete' }).className).toContain('btnDanger');
    expect(screen.getByRole('button', { name: 'Delete' }).className).toContain('btnSm');
    expect(screen.getByRole('button', { name: 'Later' }).className).toContain('btnGhost');
    expect(screen.getByRole('button', { name: 'Later' }).className).toContain('btnLg');
  });

  it('loading disables the button and says it is busy', () => {
    const onClick = vi.fn();
    render(<Button isLoading onClick={onClick}>Saving</Button>);
    const b = screen.getByRole('button');
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(b.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('href renders a link; external opens safely in a new tab', () => {
    render(<><Button href="/welcome">Guided start</Button><Button href="https://example.com" external>Elsewhere</Button></>);
    expect(screen.getByRole('link', { name: 'Guided start' }).getAttribute('href')).toBe('/welcome');
    const ext = screen.getByRole('link', { name: 'Elsewhere' });
    expect(ext.getAttribute('target')).toBe('_blank');
    expect(ext.getAttribute('rel')).toContain('noopener');
  });

  // A Back or Cancel beside a Save in a form must not submit it (the Capture note form saved a note on Back).
  it('does not submit a form unless it says type="submit"', () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(<form onSubmit={onSubmit}><Button>Back</Button><Button type="submit">Save</Button></form>);
    expect(screen.getByRole('button', { name: 'Back' }).getAttribute('type')).toBe('button');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('type={undefined} still gives a plain button', () => {
    render(<Button type={undefined}>X</Button>);
    expect(screen.getByRole('button', { name: 'X' }).getAttribute('type')).toBe('button');
  });

  it('line and xs are the thin outlined text button for a link-like action', () => {
    render(<Button variant="line" size="xs">Open</Button>);
    const b = screen.getByRole('button', { name: 'Open' });
    expect(b.className).toContain('btnLine');
    expect(b.className).toContain('btnXs');
  });

  it('a bare button keeps the caller\'s look: no size or colour class, a safe type, busy and disabled', () => {
    render(<Button variant="bare" className="mine" isLoading>Go</Button>);
    const b = screen.getByRole('button', { name: 'Go' });
    expect(b.className).toContain('mine');
    expect(b.className).toContain('btnBare');
    expect(b.className).not.toMatch(/btnMd|btnPrimary|btnGhost/);
    expect(b.getAttribute('type')).toBe('button');
    expect(b.getAttribute('aria-busy')).toBe('true');
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(b.querySelector('svg')).toBeNull();
  });
});
