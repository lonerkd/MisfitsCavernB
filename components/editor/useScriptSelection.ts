'use client';

// The completion menu that opens at the caret (its position, its
// choices, the one lit, and the text range a pick replaces). Plain state the page used to hold; the handlers that open or
// close the menu stay in the page and call these setters. The caret's line stays in the page: a layout effect there depends on its setter, and the lint
// rule only knows a setter is stable when it comes straight from useState.

import { useState } from 'react';

export function useScriptSelection() {
  const [cursorPos, setCursorPos] = useState({ top: 0, left: 0 });
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [autocompleteItems, setAutocompleteItems] = useState<string[]>([]);
  const [autocompleteIdx, setAutocompleteIdx] = useState(0);
  const [completionRange, setCompletionRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  return {
    cursorPos, setCursorPos, showAutocomplete, setShowAutocomplete,
    autocompleteItems, setAutocompleteItems, autocompleteIdx, setAutocompleteIdx, completionRange, setCompletionRange,
  };
}
