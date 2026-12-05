// The voice-memo recorder, kept outside any screen (wishlist 4.1). A recording used to live inside Capture's sheet, so
// closing the sheet or moving to another page stopped it. Here it is one recorder for the whole suite, like the voice call:
// it keeps going while you move around, holds the island ("Recording 0:42", Stop) on the dock and on the phone's pill, and
// when it stops it waits as a finished memo until Capture takes it into the chosen project.
//
// No React here, so the store can be read by any surface; Capture's recorder screen is a view over it.

import type { TranscriptLineDraft } from '@/lib/studio/transcript';
import { activityStore } from '@/lib/island/activityStore';
import { baseType, dictationLine, pickAudioType, recClock } from './capture';

export interface FinishedMemo { blob: Blob; type: string; duration: number; lines: TranscriptLineDraft[]; startedAt: Date }

export type RecorderState = 'idle' | 'recording' | 'denied' | 'unsupported';

export interface RecorderSnapshot {
  state: RecorderState;
  /** When the recording started (ms since epoch), while recording. */
  startedAtMs: number | null;
  lines: readonly TranscriptLineDraft[];
  interim: string;
  /** A stopped recording that no Capture has taken yet. */
  finished: FinishedMemo | null;
}

/** Capture listens for this: the island's Stop opens it so the memo is saved where the person chooses. */
export const CAPTURE_OPEN_EVENT = 'mc:capture-open';

interface Recognition {
  continuous: boolean; interimResults: boolean; lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
  start(): void; stop(): void;
}

export function speechRecognition(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const IDLE: RecorderSnapshot = { state: 'idle', startedAtMs: null, lines: [], interim: '', finished: null };
export const RECORDING_ACTIVITY = 'recording';

export function createRecorder(deps: { now?: () => number } = {}) {
  const now = deps.now ?? (() => Date.now());
  let snap: RecorderSnapshot = IDLE;
  const listeners = new Set<() => void>();
  let rec: MediaRecorder | null = null;
  let recog: Recognition | null = null;
  let stream: MediaStream | null = null;
  let tick: ReturnType<typeof setInterval> | null = null;
  let phraseAt: number | null = null;
  // Stop from the island opens Capture once the memo is ready (the stop event comes a moment after `stop()`).
  let openWhenDone = false;

  const set = (patch: Partial<RecorderSnapshot>) => { snap = { ...snap, ...patch }; listeners.forEach((l) => l()); };

  const hold = () => {
    if (snap.state !== 'recording' || snap.startedAtMs === null) return;
    activityStore.set({
      id: RECORDING_ACTIVITY, kind: 'recording', title: 'Recording', detail: recClock(now() - snap.startedAtMs), tone: 'warn',
      controls: [{ id: 'stop', label: 'Stop', run: () => api.stop({ openCapture: true }) }],
    });
  };

  const release = () => {
    if (tick) { clearInterval(tick); tick = null; }
    if (recog) { recog.onend = null; try { recog.stop(); } catch { /* already stopped */ } recog = null; }
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    activityStore.clear(RECORDING_ACTIVITY);
  };

  const api = {
    subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
    getSnapshot: (): RecorderSnapshot => snap,
    getServerSnapshot: (): RecorderSnapshot => IDLE,

    async start({ dictate }: { dictate: boolean }) {
      if (snap.state === 'recording') return;
      const type = typeof MediaRecorder !== 'undefined' ? pickAudioType((t) => MediaRecorder.isTypeSupported(t)) : null;
      if (!type || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) { set({ state: 'unsupported' }); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { set({ state: 'denied' }); return; }
      const chunks: BlobPart[] = [];
      const r = new MediaRecorder(stream, { mimeType: type });
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      const startedAt = new Date(now());
      r.onstop = () => {
        const duration = (now() - startedAt.getTime()) / 1000;
        const lines = [...snap.lines];
        rec = null;
        release();
        set({ state: 'idle', startedAtMs: null, interim: '', lines: [], finished: { blob: new Blob(chunks, { type: baseType(type) }), type: baseType(type), duration, lines, startedAt } });
        if (openWhenDone && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CAPTURE_OPEN_EVENT));
        openWhenDone = false;
      };
      rec = r;
      r.start(1000);
      set({ state: 'recording', startedAtMs: startedAt.getTime(), lines: [], interim: '', finished: null });
      hold();
      tick = setInterval(hold, 1000);
      const Speech = dictate ? speechRecognition() : null;
      if (Speech) {
        const listen = () => {
          const s = new Speech();
          s.continuous = true; s.interimResults = true; s.lang = navigator.language || 'en-GB';
          s.onresult = (e) => {
            let partial = '';
            for (let i = e.resultIndex; i < e.results.length; i++) {
              const res = e.results[i];
              phraseAt ??= now() - startedAt.getTime();
              if (res.isFinal) {
                const line = dictationLine(res[0].transcript, phraseAt);
                phraseAt = null;
                if (line) set({ lines: [...snap.lines, line] });
              } else partial += res[0].transcript;
            }
            set({ interim: partial });
          };
          // Browsers stop listening after a pause; keep listening while recording.
          s.onend = () => { if (rec?.state === 'recording') { try { listen(); } catch { /* give up quietly */ } } };
          s.onerror = () => {};
          recog = s;
          try { s.start(); } catch { /* the recording carries on without words */ }
        };
        listen();
      }
    },

    /** Stop and keep: the memo waits in `finished` until Capture takes it. */
    stop({ openCapture = false }: { openCapture?: boolean } = {}) {
      if (rec?.state !== 'recording') return;
      openWhenDone = openCapture;
      rec.stop();
    },

    /** Capture takes the finished memo (once). */
    take(): FinishedMemo | null {
      const f = snap.finished;
      if (f) set({ finished: null });
      return f;
    },

    /** Back to the start after a refusal (blocked microphone, no recorder). */
    reset() { if (snap.state !== 'recording') set({ state: 'idle' }); },
  };
  return api;
}

/** The suite's one recorder. */
export const recorder = createRecorder();
