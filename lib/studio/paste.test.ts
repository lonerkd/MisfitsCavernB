// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { pasteIsForThePage, pastedUrl, readPaste, readPastedText } from './paste';

const clip = (o: { files?: File[]; text?: string; uri?: string }) => ({
  files: o.files ?? [],
  getData: (type: string) => (type === 'text/plain' ? o.text ?? '' : type === 'text/uri-list' ? o.uri ?? '' : ''),
});

describe('pastedUrl', () => {
  it('keeps one http or https address', () => {
    expect(pastedUrl('  https://example.org/still.jpg \n')).toBe('https://example.org/still.jpg');
    expect(pastedUrl('http://example.org')).toBe('http://example.org/');
  });
  it('refuses text, other schemes and a sentence holding a link', () => {
    expect(pastedUrl('a quiet line')).toBeNull();
    expect(pastedUrl('javascript:alert(1)')).toBeNull();
    expect(pastedUrl('see https://example.org for more')).toBeNull();
    expect(pastedUrl('')).toBeNull();
  });
});

describe('readPaste', () => {
  it('takes a copied image as files, even when it carries its address too', () => {
    const f = new File(['x'], 'shot.png', { type: 'image/png' });
    expect(readPaste(clip({ files: [f], text: 'https://example.org/shot.png' }))).toEqual({ kind: 'files', files: [f] });
  });
  it('takes one address, from the uri list first', () => {
    expect(readPaste(clip({ uri: '# comment\nhttps://a.example/x' }))).toEqual({ kind: 'link', url: 'https://a.example/x' });
    expect(readPaste(clip({ text: 'https://youtu.be/abc' }))).toEqual({ kind: 'link', url: 'https://youtu.be/abc' });
  });
  it('leaves plain text, empty files and no clipboard alone', () => {
    expect(readPaste(clip({ text: 'just words' }))).toBeNull();
    expect(readPaste(clip({ files: [new File([], 'empty.png')] }))).toBeNull();
    expect(readPaste(null)).toBeNull();
  });
});

describe('pasteIsForThePage', () => {
  it('lets fields, editable areas and dialogs keep their paste', () => {
    const input = document.createElement('input');
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    const inside = document.createElement('span');
    dialog.appendChild(inside);
    document.body.append(input, dialog);
    expect(pasteIsForThePage(input)).toBe(false);
    expect(pasteIsForThePage(inside)).toBe(false);
  });
  it('takes a paste onto the page itself', () => {
    expect(pasteIsForThePage(document.body)).toBe(true);
    expect(pasteIsForThePage(null)).toBe(true);
  });
});

describe('readPastedText', () => {
  it('gives the pasted text, trimmed', () => {
    expect(readPastedText(clip({ text: '  A line about the opening \n' }))).toBe('A line about the opening');
  });
  it('gives nothing for an empty paste, a paste with files, or no clipboard', () => {
    expect(readPastedText(clip({ text: '   ' }))).toBeNull();
    expect(readPastedText(clip({ text: 'caption', files: [new File(['x'], 'a.png', { type: 'image/png' })] }))).toBeNull();
    expect(readPastedText(null)).toBeNull();
  });
});
