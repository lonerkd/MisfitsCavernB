'use client';

// Records a short voice sample with the browser's own recorder (BACKLOG 4.8). It hands back a File, exactly what choosing a
// recording would give, so the card's name-and-add form is the same either way; nothing is saved by recording.
import { useCallback, useEffect, useRef, useState } from 'react';

/** A sample is a few lines of someone speaking: two minutes is far under the 10 MB limit and stops a recorder left running. */
export const MAX_RECORD_SECONDS = 120;

export type VoiceRecorderState = 'idle' | 'recording' | 'denied' | 'unsupported';

/** The recorder's format without its codec list ("audio/webm;codecs=opus" → "audio/webm"), and the extension to name the file with. */
export function recordingKind(mime: string): { type: string; ext: string } {
  const type = (mime.split(';')[0] || 'audio/webm').trim().toLowerCase();
  const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm';
  return { type, ext };
}

export function useVoiceRecorder(onRecorded: (file: File) => void) {
  const [state, setState] = useState<VoiceRecorderState>(() =>
    typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined' ? 'unsupported' : 'idle');
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const done = useRef(onRecorded);
  useEffect(() => { done.current = onRecorded; });

  const release = useCallback(() => {
    if (timer.current) { clearInterval(timer.current); timer.current = null; }
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const stop = useCallback(() => { if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop(); }, []);

  const start = useCallback(async () => {
    if (state === 'recording' || state === 'unsupported') return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const rec = new MediaRecorder(s);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => {
        release();
        recorder.current = null;
        setState('idle');
        const { type, ext } = recordingKind(rec.mimeType || chunks[0]?.type || '');
        const blob = new Blob(chunks, { type });
        if (blob.size > 0) done.current(new File([blob], `recording.${ext}`, { type }));
      };
      recorder.current = rec;
      rec.start();
      setSeconds(0);
      setState('recording');
      timer.current = setInterval(() => {
        setSeconds((n) => {
          if (n + 1 >= MAX_RECORD_SECONDS) stop();
          return n + 1;
        });
      }, 1000);
    } catch {
      release();
      setState('denied');
    }
  }, [state, release, stop]);

  // Leaving the card with the microphone open lets it go without saving anything.
  useEffect(() => () => {
    if (recorder.current) { recorder.current.onstop = null; if (recorder.current.state !== 'inactive') recorder.current.stop(); }
    release();
  }, [release]);

  return { state, seconds, start, stop };
}
