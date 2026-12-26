'use client';

// The project's sound references for the writing room (BACKLOG 3.92, out of app/(suite)/editor/page.tsx): read once per project, and
// played by kind (a Spotify track in the player, a catalogue song on its own page, an upload in the browser). A nicety: when the list
// cannot load, the editor works the same with none.

import { useCallback, useEffect, useState } from 'react';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { audioRefUrl, listAudioRefs } from '@/lib/supabase/audio';

// The panels this feeds each read their own shape of the row, so the list stays loose (it moved here from the page as it was).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AudioRef = any;

export function useWritingRoomAudio(projectId: string | undefined) {
  const { playUri } = useSpotify();
  const [refs, setRefs] = useState<AudioRef[]>([]);

  useEffect(() => {
    if (projectId) listAudioRefs(projectId).then(setRefs, () => setRefs([]));
  }, [projectId]);

  const play = useCallback((ref: AudioRef) => {
    if (ref.reference_type === 'spotify') playUri(ref.uri);
    else if (ref.reference_type === 'catalogue') window.open(ref.uri, '_blank', 'noopener,noreferrer');
    else if (ref.reference_type === 'custom_upload') void new Audio(audioRefUrl(ref.uri)).play();
  }, [playUri]);

  return { refs, setRefs, play };
}
