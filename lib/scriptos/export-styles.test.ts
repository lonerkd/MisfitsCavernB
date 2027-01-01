import { describe, it, expect, vi } from 'vitest';

// BACKLOG 4.9: the PDF prints an element in the style the Title Page chose for it, and every other line as before.
const drawn: Array<{ text: string; style: string }> = [];
vi.mock('jspdf', () => {
  class FakePdf {
    style = 'normal';
    setFont(_f: string, s?: string) { this.style = s ?? 'normal'; return this; }
    setFontSize() { return this; }
    splitTextToSize(t: string) { return [t]; }
    text(t: string | string[]) { drawn.push({ text: String(t), style: this.style }); return this; }
    addPage() { return this; }
    save() { return this; }
  }
  return { jsPDF: FakePdf };
});

describe('the PDF honours element styles', () => {
  it('draws a scene heading bold and a transition italic, and the rest normal', async () => {
    const { exportScriptAsPdf } = await import('./export');
    await exportScriptAsPdf({ id: 's', title: 'Pier', content: 'INT. PIER - DAY\n\nMaya waits.\n\nCUT TO:\n', format: 'screenplay' } as never, { title: 'Pier', styles: 'slug=bold;transition=italic' });
    const of = (t: string) => drawn.find((d) => d.text === t)?.style;
    expect(of('INT. PIER - DAY')).toBe('bold');
    expect(of('CUT TO:')).toBe('italic');
    expect(of('Maya waits.')).toBe('normal');
  });
});
