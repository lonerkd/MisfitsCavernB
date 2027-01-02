// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import React from 'react';

vi.mock('@/lib/os/usePhone', () => ({ usePhoneLayout: () => ({ phone: false }) }));
const linePreview = vi.fn();
vi.mock('@/components/editor/editorPageParts', () => ({
  LinePreview: (p: { line: { text: string }; sceneNumber?: number }) => { linePreview(p); return <p data-scene={p.sceneNumber ?? ''}>{p.line.text}</p>; },
}));

import { PreviewView } from './PreviewView';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), index: i, text: i % 10 === 0 ? `INT. PLACE ${i} - DAY` : `line ${i}`, type: i % 10 === 0 ? 'slug' : 'action', confidence: 1 }));
const ctx = (lines: unknown[], night = false) => ({ lines, nightModePreview: night, showSceneNumbers: true, showWatermark: false, titlePage: {}, scenesList: [] }) as never;

describe('PreviewView', () => {
  it('numbers scenes in order across pages without a per-line search', () => {
    const { container } = render(<PreviewView ctx={ctx(mk(120))} />);
    const numbered = [...container.querySelectorAll('p[data-scene]')].map((e) => e.getAttribute('data-scene')).filter(Boolean);
    expect(numbered).toEqual(Array.from({ length: 12 }, (_, i) => String(i + 1)));
    expect(container.textContent).toContain('Page 2');
    expect(container.textContent).toContain('Page 3');
  });

  it('hands each line the look the writer chose for its kind, and none for the others', () => {
    const c = { lines: [{ id: '0', index: 0, text: 'INT. A - DAY', type: 'slug', confidence: 1 }, { id: '1', index: 1, text: 'MAYA', type: 'character', confidence: 1 }, { id: '2', index: 2, text: 'Hi.', type: 'dialogue', confidence: 1 }], nightModePreview: false, showSceneNumbers: true, showWatermark: false, titlePage: { styles: 'slug=bold;character=bolditalic' }, scenesList: [] } as never;
    render(<PreviewView ctx={c} />);
    const byType = Object.fromEntries(linePreview.mock.calls.map(([p]) => [p.line.type, p.elementStyle]));
    expect(byType).toEqual({ slug: 'bold', character: 'bolditalic', dialogue: undefined });
  });

  it('does not rebuild a page whose lines did not change when the last one is edited', () => {
    const lines = mk(200);
    const { rerender } = render(<PreviewView ctx={ctx(lines)} />);
    const first = linePreview.mock.calls.length;
    expect(first).toBe(200);
    const edited = lines.map((l, i) => (i === 199 ? { ...l, text: 'changed' } : { ...l }));
    rerender(<PreviewView ctx={ctx(edited)} />);
    // only the last page (lines 165-199, 35 lines) is drawn again
    expect(linePreview.mock.calls.length - first).toBeLessThanOrEqual(35);
  });

  it('redraws a page when only a line’s CONT’D or dual-dialogue flag changed', () => {
    const lines = mk(60);
    const { rerender } = render(<PreviewView ctx={ctx(lines)} />);
    const first = linePreview.mock.calls.length;
    const flagged = lines.map((l, i) => (i === 3 ? { ...l, meta: { isContinued: true } } : { ...l }));
    rerender(<PreviewView ctx={ctx(flagged)} />);
    expect(linePreview.mock.calls.length - first).toBeGreaterThan(0);
  });

  it('the page carries page tokens in both modes, never theme fg on print paper (S1)', () => {
    const day = render(<PreviewView ctx={ctx(mk(3))} />);
    const dayPage = day.container.querySelector('[data-preview-page="day"]') as HTMLElement;
    expect(dayPage.style.background).toContain('var(--page-bg)');
    expect(dayPage.style.color).toContain('var(--page-ink)');
    cleanup();
    const night = render(<PreviewView ctx={ctx(mk(3), true)} />);
    const nightPage = night.container.querySelector('[data-preview-page="night"]') as HTMLElement;
    expect(nightPage.style.background).toContain('var(--page-night-bg)');
    expect(nightPage.style.color).toContain('var(--page-night-ink)');
  });
});
