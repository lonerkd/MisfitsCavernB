'use client';

// Moved out of the editor page unchanged: its wiring, with the page's state passed in as props.

import { AnimatePresence } from 'framer-motion';
import { FindReplaceBar } from '@/components/editor/EditorModals';



export interface EditorFindBarProps {
  showFindReplace: boolean;
  findText: string;
  setFindText: React.Dispatch<React.SetStateAction<string>>;
  replaceText: string;
  setReplaceText: React.Dispatch<React.SetStateAction<string>>;
  matchCase: boolean;
  setMatchCase: React.Dispatch<React.SetStateAction<boolean>>;
  findCount: number;
  handleFindReplaceOne: () => void;
  handleFindReplace: () => void;
  setShowFindReplace: React.Dispatch<React.SetStateAction<boolean>>;
}

export function EditorFindBar(p: EditorFindBarProps) {
  const { showFindReplace, findText, setFindText, replaceText, setReplaceText, matchCase, setMatchCase, findCount, handleFindReplaceOne, handleFindReplace, setShowFindReplace } = p;
  return (
    <>
      <AnimatePresence>
        {showFindReplace && (
          <FindReplaceBar
            findText={findText} setFindText={setFindText}
            replaceText={replaceText} setReplaceText={setReplaceText}
            matchCase={matchCase} setMatchCase={setMatchCase}
            findCount={findCount}
            onReplaceOne={handleFindReplaceOne}
            onReplaceAll={handleFindReplace}
            onClose={() => setShowFindReplace(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
