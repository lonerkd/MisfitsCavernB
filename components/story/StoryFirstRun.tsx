'use client';

import React, { useState } from 'react';
import { useUiPrefs } from '@/lib/os/uiPrefs';
import { useToast } from '@/components/ui/Toast';
import { firstRunKey, offerStoryFirstRun } from '@/lib/story/first-run';
import { FORM_WORDS, formOf } from '@/lib/story/forms';

/** The story interview offered as the first step of an empty script (a film, a song, a book, a game). Skip is kept on the account (ui_prefs.dismissed). */
export function StoryFirstRun({ onStart, ...o }: {
  projectId: string;
  projectType: string | null | undefined;
  isOwner: boolean;
  scriptText: string;
  interviewLoaded: boolean;
  answered: boolean;
  onStart: () => void;
}) {
  const { prefs, loaded, failed, save } = useUiPrefs();
  const { toast } = useToast();
  const [skipped, setSkipped] = useState<string | null>(null);
  if (!offerStoryFirstRun({ ...o, prefsLoaded: loaded && !failed, dismissed: prefs.dismissed }) || skipped === o.projectId) return null;
  const skip = () => {
    setSkipped(o.projectId);
    void save({ dismissed: [...prefs.dismissed, firstRunKey(o.projectId)].slice(-200) }).catch(() => {
      setSkipped(null);
      toast('Could not save that. Check your connection and try again.', 'error');
    });
  };
  const form = formOf(o.projectType);
  const words = FORM_WORDS[form === 'other' ? 'film' : form];
  return (
    <aside aria-label="Start with the story" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '12px 12px 0', padding: '10px 14px', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface)', flexShrink: 0 }}>
      <p style={{ margin: 0, flex: '1 1 220px', fontSize: 13 }}>
        <strong>{words.newOne}</strong> Answer seven questions and get a {words.unit} skeleton to write into. Or just start typing.
      </p>
      <button type="button" onClick={onStart} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: 'var(--accent)', color: 'var(--on-accent)', cursor: 'pointer', fontWeight: 600 }}>Start the story interview</button>
      <button type="button" onClick={skip} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg)', cursor: 'pointer' }}>Skip</button>
    </aside>
  );
}
