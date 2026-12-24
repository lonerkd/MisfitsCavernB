// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { printHtmlString } from './print';

afterEach(() => { document.body.innerHTML = ''; });

describe('printHtmlString', () => {
  it.each([['reports afterprint', true], ['never reports afterprint', false]])('hands the keyboard back when the browser %s', (_what, reports) => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    expect(printHtmlString('<p>x</p>')).toBe(true);
    const frame = document.querySelector('iframe')!;
    const inside = new EventTarget() as EventTarget & { focus: () => void; print: () => void };
    inside.focus = () => frame.focus();
    inside.print = vi.fn();
    Object.defineProperty(frame, 'contentWindow', { value: inside });
    frame.onload!(new Event('load'));
    if (reports) { opener.blur(); inside.dispatchEvent(new Event('afterprint')); }
    expect(document.activeElement).toBe(opener);
  });
});
