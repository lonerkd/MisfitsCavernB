'use client';

// Which editor dialogs are open: the title page and watermark editors, the character bible
// (and the character it opened at), the story interview, Go to scene's number, and the compare / diff / revisions views. Plain state
// that used to sit in the page, grouped so the page reads as wiring. The right rail's tab, the revisions target and Go to scene stay in the page: effects there depend on their setters, and the lint rule only knows a setter is stable when it comes straight from useState.

import { useState } from 'react';

export function useEditorPanels() {
  const [showWatermark, setShowWatermark] = useState(false);
  const [showTitleEditor, setShowTitleEditor] = useState(false);
  const [showCharBible, setShowCharBible] = useState(false);
  const [bibleAt, setBibleAt] = useState<string | null>(null);
  const [showStoryInterview, setShowStoryInterview] = useState(false);
  const [goToSceneNum, setGoToSceneNum] = useState('');
  const [showCompare, setShowCompare] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [diffRevisionId, setDiffRevisionId] = useState<string | null>(null);
  return {
    showWatermark, setShowWatermark,
    showTitleEditor, setShowTitleEditor, showCharBible, setShowCharBible, bibleAt, setBibleAt,
    showStoryInterview, setShowStoryInterview, goToSceneNum, setGoToSceneNum,
    showCompare, setShowCompare, showDiff, setShowDiff, diffRevisionId, setDiffRevisionId,
  };
}
