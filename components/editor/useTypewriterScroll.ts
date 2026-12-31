'use client';

// Typewriter mode: keep the caret line near the top third, measured from the highlight layer's real layout
// (wrapped lines and page padding counted), and only while the writer holds the caret — a remote edit must
// not smooth-scroll the page out from under them.

import { useEffect, type RefObject } from 'react';
import { lineScrollTop } from './WriteView';

export function useTypewriterScroll(p: {
  typewriterMode: boolean;
  activeView: string;
  content: string;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  highlightRef: RefObject<HTMLDivElement | null>;
}) {
  const { typewriterMode, activeView, content, textareaRef, highlightRef } = p;

  useEffect(() => {
    if (!typewriterMode || activeView !== 'write' || !textareaRef.current) return;
    const textarea = textareaRef.current;
    if (document.activeElement !== textarea) return;
    const line = textarea.value.substring(0, textarea.selectionStart).split('\n').length - 1;
    const lh = parseFloat(window.getComputedStyle(textarea).lineHeight || '25.6') || 25.6;
    const top = lineScrollTop(highlightRef.current, line, lh, 0);
    if (top == null) return;
    textarea.scrollTo({ top: Math.max(0, top - textarea.clientHeight * 0.3), behavior: 'smooth' });
  }, [content, typewriterMode, activeView, textareaRef, highlightRef]);
}
