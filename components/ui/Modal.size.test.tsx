// @vitest-environment jsdom
import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('@/lib/os/usePhone', () => ({ usePhoneLayout: () => ({ phone: false, landscape: false, keyboard: 0, typing: false, height: 800, offset: 0 }) }));

import { Modal } from './Modal';

afterEach(cleanup);

// One dialog chrome (design upgrade 3.72): the Studio's own Modal folded into
// this one, so its large library and viewer dialogs need a large size whose
// title and buttons stay in view while the body scrolls.
describe('Modal sizes', () => {
  it('is small by default, medium with wide or size="md", large with size="lg"', () => {
    render(<Modal title="A" onClose={() => {}}>x</Modal>);
    expect(screen.getByRole('dialog', { name: 'A' }).dataset.size).toBe('sm');
    cleanup();
    render(<Modal title="B" wide onClose={() => {}}>x</Modal>);
    expect(screen.getByRole('dialog', { name: 'B' }).dataset.size).toBe('md');
    cleanup();
    render(<Modal title="C" size="lg" onClose={() => {}} actions={<button type="button">Use</button>}>x</Modal>);
    const dialog = screen.getByRole('dialog', { name: 'C' });
    expect(dialog.dataset.size).toBe('lg');
    expect(screen.getByRole('button', { name: 'Use' })).toBeTruthy();
  });

  it('a large dialog keeps its title and buttons in view (sticky, painted over the body)', () => {
    const css = readFileSync(join(process.cwd(), 'components', 'ui', 'primitives.module.css'), 'utf8');
    const head = css.slice(css.indexOf('.panelLarge .modalHead'), css.indexOf('}', css.indexOf('.panelLarge .modalHead')));
    const actions = css.slice(css.indexOf('.panelLarge .modalActions'), css.indexOf('}', css.indexOf('.panelLarge .modalActions')));
    for (const rule of [head, actions]) {
      expect(rule).toContain('position: sticky');
      expect(rule).toMatch(/background: var\(--/);
    }
  });

  it('the Studio no longer ships a second dialog', () => {
    const studio = readFileSync(join(process.cwd(), 'components', 'studio', 'ui.tsx'), 'utf8');
    expect(studio).not.toMatch(/export function Modal\b/);
    expect(studio).not.toContain('createPortal');
  });
});
