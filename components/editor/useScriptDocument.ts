'use client';

// The open script's records beside its text: the list of scripts to pick from, the title page, the character profiles, and
// the word count the session started at. The text itself (`content`) and the open script (`currentScript`) stay in the page:
// callbacks there depend on their setters, and the lint rule only knows a setter is stable when it comes straight from useState.

import { useState } from 'react';
import { getDefaultTitlePage, type TitlePage } from '@/lib/scriptos/titlepage';
import type { StoredScript } from '@/lib/scriptos/storage';
import type { CharacterProfile } from '@/lib/scriptos/bible';

export function useScriptDocument() {
  const [scripts, setScripts] = useState<StoredScript[]>([]);
  const [titlePage, setTitlePage] = useState<TitlePage>(getDefaultTitlePage());
  const [charProfiles, setCharProfiles] = useState<CharacterProfile[]>([]);
  const [sessionStartWords, setSessionStartWords] = useState(0);
  return { scripts, setScripts, titlePage, setTitlePage, charProfiles, setCharProfiles, sessionStartWords, setSessionStartWords };
}
