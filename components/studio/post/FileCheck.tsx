'use client';

// "Check the file": reads a finishing step's attached file for what the library does not know: its picture codec, frame rate and
// sound, and (for a file small enough to decode here) its loudness and true peak, against what "About this project" says the film is
// (its frame rate, frame, sound mix and where it is released; the usual numbers where a question is not answered). Only the file's header is fetched to probe it; loudness needs the
// whole file, so it is measured only up to MAX_DECODE_BYTES and says so above that. It reports, it never blocks the step.
import React, { useState } from 'react';
import { Gauge } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { probeMedia, type Reader } from '@/lib/media/probe';
import { measureLoudness, type Loudness } from '@/lib/media/loudness';
import { checkMasterFile, deliveryTargets } from '@/lib/os/master-spec';
import type { Answers } from '@/lib/brief/core';
import s from '../studio.module.css';

export const MAX_DECODE_BYTES = 300 * 1024 * 1024;

/** A reader over a URL that honours Range, and the file's size from the first answer. */
async function rangedReader(url: string): Promise<{ read: Reader; size: number } | { error: string }> {
  let res: Response;
  try { res = await fetch(url, { headers: { Range: 'bytes=0-15' } }); }
  catch { return { error: 'The file could not be reached from here. Check that its link opens, then check it again.' }; }
  if (res.status !== 206) return { error: 'The file’s host does not allow reading a part of it, so it cannot be checked here.' };
  const total = Number(/\/(\d+)$/.exec(res.headers.get('Content-Range') ?? '')?.[1]);
  if (!Number.isFinite(total) || total <= 0) return { error: 'The file’s size could not be read.' };
  const read: Reader = async (start, length) => {
    const r = await fetch(url, { headers: { Range: `bytes=${start}-${Math.min(total, start + length) - 1}` } });
    if (r.status !== 206 && r.status !== 200) throw new Error(`The host answered ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  };
  return { read, size: total };
}

async function loudnessOf(url: string): Promise<Loudness | null> {
  const buf = await (await fetch(url)).arrayBuffer();
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  try {
    const audio = await ctx.decodeAudioData(buf);
    return measureLoudness(Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i)), audio.sampleRate);
  } finally { void ctx.close(); }
}

export function FileCheck({ url, mastering, answers }: { url: string | null; mastering: boolean; answers?: Answers | null }) {
  const [state, setState] = useState<{ busy: boolean; notes: string[]; problems: string[]; error: string | null } | null>(null);
  if (!url) return null;

  const run = async () => {
    setState({ busy: true, notes: [], problems: [], error: null });
    try {
      const src = await rangedReader(url);
      if ('error' in src) { setState({ busy: false, notes: [], problems: [], error: src.error }); return; }
      const res = await probeMedia(src.read, src.size);
      if (!res.ok) { setState({ busy: false, notes: [], problems: [], error: res.reason }); return; }
      let loud: Loudness | null = null;
      const extra: string[] = [];
      if (res.probe.audio) {
        if (res.probe.container === 'mxf') extra.push('Loudness is not measured here for an MXF file: browsers cannot decode its sound.');
        else if (src.size > MAX_DECODE_BYTES) extra.push(`Loudness is not measured here: the file is over ${Math.round(MAX_DECODE_BYTES / 1048576)} MB.`);
        else { try { loud = await loudnessOf(url); } catch { extra.push('The sound could not be decoded here, so loudness is not measured.'); } }
      }
      const r = checkMasterFile(res.probe, loud, { mastering, targets: deliveryTargets(answers) });
      setState({ busy: false, notes: [...r.notes, ...extra], problems: r.problems, error: null });
    } catch (e) {
      setState({ busy: false, notes: [], problems: [], error: e instanceof Error ? e.message : 'The file could not be checked. Try again.' });
    }
  };

  return (
    <div style={{ margin: '4px 0 0 23px' }}>
      <Button variant="quiet" size="sm" onClick={() => void run()} disabled={state?.busy} aria-label="Check the file’s picture and sound" leftIcon={<Gauge size={12} aria-hidden />}>{state?.busy ? 'Checking…' : 'Check codec, frame rate and loudness'}</Button>
      {state && !state.busy && (
        <div data-testid="file-check" className={s.hint} style={{ marginTop: 4 }}>
          {state.error && <p role="alert" style={{ margin: 0 }}>{state.error}</p>}
          {state.notes.length > 0 && <p style={{ margin: 0 }}>{state.notes.join(' · ')}</p>}
          {!state.error && state.problems.length === 0 && <p style={{ margin: 0 }}>Nothing looks off against the usual delivery numbers.</p>}
          {state.problems.length > 0 && <ul style={{ margin: 0, paddingLeft: 16, color: 'var(--warn)' }}>{state.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}
