'use client';

import { printHtml, type PrintDoc } from './kit';

/** Opens the browser's print dialog for a document (choose "Save as PDF" there for a file). A hidden frame, not a pop-up, so a
 *  pop-up blocker cannot stop it. Returns false when it could not start, so the caller can say so. */
export function printDocument(doc: PrintDoc): boolean {
  return printHtmlString(printHtml(doc));
}

/** The same runner for a page that keeps its own look (the sides: screenplay pages in a typewriter face). Pass a complete HTML document
 *  without its own print script; the dialog is opened from here. */
export function printHtmlString(html: string): boolean {
  if (typeof document === 'undefined') return false;
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  const cleanup = () => { window.setTimeout(() => frame.remove(), 1000); };
  frame.onload = () => {
    const w = frame.contentWindow;
    if (!w) { cleanup(); return; }
    // Printing moves the keyboard into the frame, where Escape and Tab never reach the page: hand it back when the dialog closes.
    const opener = document.activeElement as HTMLElement | null;
    const giveBack = () => { if (opener?.isConnected) opener.focus(); };
    w.addEventListener('afterprint', () => { giveBack(); cleanup(); });
    w.focus();
    w.print();
    // print() has returned: in most browsers the dialog is closed by now, and not all of them report afterprint.
    giveBack();
    // Some browsers never report afterprint: do not leave the frame behind.
    window.setTimeout(cleanup, 60_000);
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
  return true;
}
