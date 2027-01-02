'use client';

// Capture: the thing you saw, heard or thought, into the project's library in
// two taps — a photo or clip from the camera, a voice memo (written down as you
// talk, where the browser can), a note, or a link. It lands in Studio › Library
// on every device at once; with no signal it waits on this phone (the outbox)
// and goes up by itself when the connection is back.

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useOverlayLayer } from '@/lib/os/overlayStack';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Camera, Video, Mic, StickyNote, Link2, Upload, X, Square, CloudOff, RotateCw, Trash2, Check } from 'lucide-react';
import { useProject, useSession } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { ACCEPTED_UPLOAD_TYPES, classifyUrl, uploadProblem } from '@/lib/studio/media-kind';
import { describe, ownedBy, recClock, voiceMemoName, type Capture } from '@/lib/pocket/capture';
import { recorder, speechRecognition } from '@/lib/pocket/recorder';
import { capture, discard, flush, listOutbox, OUTBOX_EVENT, type FlushResult } from '@/lib/pocket/outbox';
import m from './mobile.module.css';
import { lockScroll } from '@/lib/ui/scrollLock';
import { focusDialogOnOpen } from '@/lib/ui/dialogFocus';
import { shouldDismiss } from './sheetDrag';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { PlainButton } from '@/components/ui/PlainButton';

type Mode = 'pick' | 'voice' | 'note' | 'link';

/** What the signed-in person has waiting in the outbox, kept current. */
export function useOutbox() {
  const { userId } = useSession();
  const [waiting, setWaiting] = useState<Capture[]>([]);
  useEffect(() => {
    let live = true;
    listOutbox().then((w) => { if (live) setWaiting(w); });
    const on = (e: Event) => setWaiting((e as CustomEvent<Capture[]>).detail);
    window.addEventListener(OUTBOX_EVENT, on);
    return () => { live = false; window.removeEventListener(OUTBOX_EVENT, on); };
  }, []);
  return useMemo(() => waiting.filter((c) => ownedBy(c, userId)), [waiting, userId]);
}

/** Sends what's waiting when the app opens, comes to the front, or the connection is back. */
export function OutboxFlusher() {
  const { userId, status } = useSession();
  useEffect(() => {
    if (status !== 'authed' || !userId) return;
    const go = () => { if (navigator.onLine) void flush(userId, false, true); };
    const front = () => { if (document.visibilityState === 'visible') go(); };
    go();
    window.addEventListener('online', go);
    document.addEventListener('visibilitychange', front);
    return () => { window.removeEventListener('online', go); document.removeEventListener('visibilitychange', front); };
  }, [status, userId]);
  return null;
}

const newId = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

/**
 * The voice-memo screen: a view over the suite's one recorder (`lib/pocket/recorder.ts`), so closing this sheet or moving
 * to another page does not stop a recording. The island holds it meanwhile ("Recording", Stop), and the finished memo is
 * taken by the sheet (`CaptureSheet`) into the chosen project.
 */
function Recorder({ onCancel }: { onCancel: () => void }) {
  const snap = useSyncExternalStore(recorder.subscribe, recorder.getSnapshot, recorder.getServerSnapshot);
  const Speech = speechRecognition();
  const [dictate, setDictate] = useState(!!Speech);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (snap.state !== 'recording') return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [snap.state]);
  const elapsed = snap.state === 'recording' && snap.startedAtMs !== null ? Math.max(0, now - snap.startedAtMs) : 0;

  if (snap.state === 'unsupported') return <p className={m.captureHint} role="alert">This browser can’t record audio. Record in your phone’s voice memo app and add it with “From files”.</p>;
  if (snap.state === 'denied') return <p className={m.captureHint} role="alert">The microphone is blocked for this site. Allow it in the browser’s site settings, then try again.</p>;
  return (
    <div className={m.recorder}>
      <div className={m.recClock} aria-live="off">{recClock(elapsed)}</div>
      {snap.state === 'recording' ? (
        <PlainButton type="button" className={`${m.recBtn} ${m.recOn}`} onClick={() => recorder.stop()} aria-label="Stop and keep"><Square size={26} aria-hidden /></PlainButton>
      ) : (
        <PlainButton type="button" className={m.recBtn} onClick={() => { setNow(Date.now()); void recorder.start({ dictate }); }} aria-label="Start recording"><Mic size={28} aria-hidden /></PlainButton>
      )}
      {Speech && snap.state === 'idle' && (
        <span className={m.captureCheck}><DiscSwitch hideState label="Write it down as I talk" text="Write it down as I talk" on={dictate} onChange={setDictate} /></span>
      )}
      {snap.state === 'recording' && <p className={m.captureHint}>You can close this or go elsewhere: it keeps recording, and Stop is on the island.</p>}
      {(snap.lines.length > 0 || snap.interim) && (
        <div className={m.dictation} aria-live="polite">
          {snap.lines.slice(-4).map((l, i) => <p key={i}><span>{recClock(l.start_ms ?? 0)}</span> {l.text}</p>)}
          {snap.interim && <p className={m.interim}>{snap.interim}</p>}
        </div>
      )}
      {snap.state === 'idle' && <Button variant="quiet" size="lg" onClick={onCancel}>Back</Button>}
    </div>
  );
}

export interface CaptureStart { mode?: Mode; text?: string; url?: string; title?: string }

/**
 * What another app shared (the phone's share menu → The Cavern, via the
 * manifest's share_target): a link becomes a link, anything else a note.
 * The home-screen shortcut (?capture=1) just opens Capture.
 */
export function fromShare(q: URLSearchParams): CaptureStart | null {
  const title = q.get('title')?.trim() ?? '', text = q.get('text')?.trim() ?? '', url = q.get('url')?.trim() ?? '';
  const link = url || text.match(/https?:\/\/\S+/)?.[0] || '';
  if (link) return { mode: 'link', url: link };
  if (text || title) return { mode: 'note', text: text || title, title: text ? title : '' };
  return q.get('capture') ? {} : null;
}

export function CaptureSheet({ onClose, start }: { onClose: () => void; start?: CaptureStart | null }) {
  const [closing, setClosing] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  // Every way out goes through here: the sheet slides down into the island it came from, then the
  // host unmounts it. It used to unmount on the spot — only a drag-close moved, because the finger
  // carried it down before it vanished, while the X, the scrim and Escape cut instantly (the owner
  // noticed, Nov 26, 2026). Now the slide is the close, on every path.
  const requestClose = () => {
    if (closing) return;
    setClosing(true);
    const sheet = sheetRef.current;
    if (sheet) {
      sheet.style.transition = 'transform 0.24s cubic-bezier(0.32, 0.72, 0.35, 1)';
      sheet.style.transform = 'translateY(105%)';
      sheet.style.pointerEvents = 'none';
    }
    const scrim = scrimRef.current;
    if (scrim) { scrim.style.transition = 'opacity 0.24s ease'; scrim.style.opacity = '0'; }
    const reduce = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    closeTimer.current = window.setTimeout(onClose, reduce ? 0 : 240);
  };

  // On the overlay stack while open: the bars' back chevron closes Capture before it navigates anywhere.
  useOverlayLayer(true, requestClose);
  const router = useRouter();
  const { toast } = useToast();
  const confirm = useConfirm();
  // An unsent capture exists only on this phone, so there is nothing to bring it back from: ask.
  const drop = async (c: Capture) => {
    if (!(await confirm({ title: 'Discard this capture?', message: `${describe(c)} has not been sent. It is only on this phone, so it cannot be brought back.`, confirmLabel: 'Discard', danger: true }))) return;
    // The question can sit open while the connection returns and the capture goes.
    try {
      const outcome = await discard(c.id);
      if (outcome === 'gone') toast('It had already been sent, so it is in the library.', 'info');
      if (outcome === 'sending') toast('Too late to discard: it is being sent now.', 'info');
    } catch { toast('Could not discard it: this phone’s storage did not answer.', 'error'); }
  };
  const { userId } = useSession();
  const { projects, loading: projectsLoading, activeProject, setActiveProject } = useProject();
  // Until the person picks one, it goes to the project last worked in. Derived, not copied once: the list can land after the
  // sheet is up (a share or the home-screen shortcut on a cold open).
  const [picked, setPicked] = useState<string | null>(null);
  const projectId = picked ?? activeProject?.id ?? projects[0]?.id ?? '';
  // A recording already running (the sheet was closed while it went on) opens on the recorder.
  const [mode, setMode] = useState<Mode>(() => start?.mode ?? (recorder.getSnapshot().state === 'recording' ? 'voice' : 'pick'));
  const [text, setText] = useState(start?.text ?? '');
  const [title, setTitle] = useState(start?.title ?? '');
  const [url, setUrl] = useState(start?.url ?? '');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const waiting = useOutbox();
  const photo = useRef<HTMLInputElement>(null), clip = useRef<HTMLInputElement>(null), files = useRef<HTMLInputElement>(null);
  const project = projects.find((p) => p.id === projectId) ?? null;

  useEffect(() => () => { if (closeTimer.current) window.clearTimeout(closeTimer.current); }, []);

  // Focus moves into the sheet once, when it opens. The host passes a fresh onClose on every render (the island
  // re-renders often), and keying this to it put focus back on the sheet mid-typing: the note's words went nowhere.
  const closeRef = useRef(requestClose);
  useLayoutEffect(() => { closeRef.current = requestClose; });
  useEffect(() => {
    focusDialogOnOpen(sheetRef.current);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', esc);
    const unlock = lockScroll();
    return () => { window.removeEventListener('keydown', esc); unlock(); };
  }, []);

  // Swipe down on the handle or the title to put it away — the same drag the More sheet has, from the first
  // pixel of movement (a sheet that will not move feels stuck; the owner said so, Nov 26). Pointer events, so
  // a finger and a mouse behave the same; a press on a button inside (Close) is left to the button.
  const drag = useRef<{ y: number; t: number } | null>(null);
  const pull = (e: React.PointerEvent) => Math.max(0, e.clientY - (drag.current?.y ?? e.clientY));
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (closing) return;
    if ((e.target as HTMLElement).closest('button')) return;
    drag.current = { y: e.clientY, t: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (sheetRef.current) sheetRef.current.style.transition = 'none';
  };
  const onMove = (e: React.PointerEvent) => {
    if (drag.current && sheetRef.current) sheetRef.current.style.transform = `translateY(${pull(e)}px)`;
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !sheetRef.current) return;
    if (shouldDismiss(Math.max(0, e.clientY - d.y), e.timeStamp - d.t)) { requestClose(); return; }
    sheetRef.current.style.transition = 'transform 0.2s ease';
    sheetRef.current.style.transform = '';
  };

  const report = (what: string, r: FlushResult, id: string) => {
    if (r.repeats.includes(id)) toast(`${what} was already in ${project?.title ?? 'the library'}, so it was not added again.`, 'info');
    else if (r.sent.includes(id)) { toast(`${what} is in ${project?.title ?? 'the library'}.`, 'success'); setDone((d) => [what, ...d].slice(0, 5)); }
    else if (r.failed.some((f) => f.id === id)) toast(r.failed.find((f) => f.id === id)!.error, 'error');
    else toast(`${what} is saved on this phone — it goes up when you’re back online.`, 'info');
  };

  /** True once it is on this phone, so a form only clears what was typed when nothing can lose it. */
  const keep = async (c: Capture, what: string): Promise<boolean> => {
    if (!userId) return false;
    setBusy(true);
    try { report(what, await capture(c, userId), c.id); return true; } catch { toast('This phone couldn’t keep that — check storage space and try again.', 'error'); return false; }
    finally { setBusy(false); }
  };

  const onFiles = async (list: FileList | null) => {
    for (const f of Array.from(list ?? [])) {
      const problem = uploadProblem(f);
      if (problem) { toast(problem, 'error'); continue; }
      await keep({ id: newId(), projectId, createdAt: nowIso(), kind: 'file', blob: f, name: f.name || `Capture ${Date.now()}`, type: f.type }, f.type.startsWith('video/') ? 'The clip' : f.type.startsWith('image/') ? 'The photo' : 'The file');
    }
  };

  // A memo the recorder finished (here, or from the island's Stop while this was closed) goes into the chosen project.
  const rec = useSyncExternalStore(recorder.subscribe, recorder.getSnapshot, recorder.getServerSnapshot);
  const keepRef = useRef(keep);
  useEffect(() => { keepRef.current = keep; });
  useEffect(() => {
    if (!rec.finished || !userId || !projectId) return;
    const f = recorder.take();
    if (!f) return;
    void keepRef.current({ id: newId(), projectId, createdAt: nowIso(), kind: 'file', blob: f.blob, type: f.type, name: voiceMemoName(f.startedAt, f.type), duration: f.duration, lines: f.lines }, 'The voice memo')
      .then(() => setMode((md) => (md === 'voice' ? 'pick' : md)));
  }, [rec.finished, userId, projectId]);

  const noProject = !projectsLoading && !projects.length;

  return createPortal(
    <>
      <div ref={scrimRef} className={m.scrim} onClick={requestClose} aria-hidden />
      <div ref={sheetRef} className={m.sheet} role="dialog" aria-modal="true" aria-labelledby="mc-capture-title" tabIndex={-1}>
        <div className={m.dragZone} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} data-testid="sheet-drag">
          <div className={m.grip} aria-hidden />
          <div className={m.sheetHead}>
            <h2 id="mc-capture-title" className={m.sheetTitle}>Capture</h2>
            <IconButton label="Close" size="lg" tone="filled" onClick={requestClose}><X size={18} aria-hidden /></IconButton>
          </div>
        </div>

        {projectsLoading && !projects.length ? (
          <p className={m.captureHint} role="status">Loading your projects…</p>
        ) : noProject ? (
          <>
            <p className={m.captureHint}>Captures go into a project’s library. Start a project first, then anything you see, hear or think of on the go lands there.</p>
            <Link href="/projects?new=Notes" className={m.capturePrimary} onClick={onClose}>Start a project</Link>
          </>
        ) : (
          <>
            <label className={m.captureField}>
              <span className={m.section}>Into</span>
              <Select size="lg" value={projectId} onChange={(e) => { setPicked(e.target.value); setDone([]); }} aria-label="Project to capture into">
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Select>
            </label>

            {mode === 'pick' && (
              <div className={m.captureGrid}>
                <PlainButton type="button" className={m.tile} disabled={busy} onClick={() => photo.current?.click()}><Camera size={22} className={m.tileIcon} aria-hidden />Photo</PlainButton>
                <PlainButton type="button" className={m.tile} disabled={busy} onClick={() => clip.current?.click()}><Video size={22} className={m.tileIcon} aria-hidden />Clip</PlainButton>
                <PlainButton type="button" className={m.tile} disabled={busy} onClick={() => setMode('voice')}><Mic size={22} className={m.tileIcon} aria-hidden />Voice memo</PlainButton>
                <PlainButton type="button" className={m.tile} disabled={busy} onClick={() => setMode('note')}><StickyNote size={22} className={m.tileIcon} aria-hidden />Note</PlainButton>
                <PlainButton type="button" className={m.tile} disabled={busy} onClick={() => setMode('link')}><Link2 size={22} className={m.tileIcon} aria-hidden />Link</PlainButton>
                <PlainButton type="button" className={m.tile} disabled={busy} onClick={() => files.current?.click()}><Upload size={22} className={m.tileIcon} aria-hidden />From files</PlainButton>
                <input ref={photo} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
                <input ref={clip} type="file" accept="video/*" capture="environment" hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
                <input ref={files} type="file" accept={ACCEPTED_UPLOAD_TYPES} multiple hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
              </div>
            )}

            {mode === 'voice' && (
              <Recorder onCancel={() => setMode('pick')} />
            )}

            {mode === 'note' && (
              <form className={m.captureForm} onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; void keep({ id: newId(), projectId, createdAt: nowIso(), kind: 'note', title: title.trim() || null, text }, 'The note').then((kept) => { if (!kept) return; setText(''); setTitle(''); setMode('pick'); }); }}>
                <Input size="lg" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" aria-label="Note title" maxLength={80} />
                <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="A line, an idea, what the location manager said…" aria-label="Note" rows={5} maxLength={5000} autoFocus />
                <div className={m.captureRow}>
                  <Button variant="quiet" size="lg" onClick={() => setMode('pick')}>Back</Button>
                  <Button type="submit" variant="primary" size="lg" disabled={busy || !text.trim()}>Save note</Button>
                </div>
              </form>
            )}

            {mode === 'link' && (
              <form className={m.captureForm} onSubmit={(e) => {
                e.preventDefault();
                const u = url.trim();
                if (!u) return;
                const link = classifyUrl(/^https?:\/\//i.test(u) ? u : `https://${u}`);
                if (!link) { toast('That doesn’t look like a web address.', 'error'); return; }
                void keep({ id: newId(), projectId, createdAt: nowIso(), kind: 'link', url: link.url }, 'The link').then((kept) => { if (!kept) return; setUrl(''); setMode('pick'); });
              }}>
                <Input size="lg" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a link: a video, a board, a place" aria-label="Web address" autoFocus />
                <div className={m.captureRow}>
                  <Button variant="quiet" size="lg" onClick={() => setMode('pick')}>Back</Button>
                  <Button type="submit" variant="primary" size="lg" disabled={busy || !url.trim()}>Add link</Button>
                </div>
              </form>
            )}

            {busy && <p className={m.captureHint} role="status">Saving…</p>}

            {done.length > 0 && (
              <div className={m.captureDone} role="status">
                <Check size={16} aria-hidden /> {done.length === 1 ? done[0] : `${done.length} things`} in {project?.title}.
                <PlainButton type="button" className={m.captureLink} onClick={() => { if (project) setActiveProject(project); onClose(); router.push('/studio?tab=library'); }}>See the library</PlainButton>
              </div>
            )}
          </>
        )}

        {waiting.length > 0 && (
          <>
            <p className={m.section}><CloudOff size={12} aria-hidden /> Waiting on this phone · {waiting.length}</p>
            <div className={m.list}>
              {waiting.map((c) => (
                <div key={c.id} className={m.row}>
                  <span className={m.captureWaitName}>{describe(c)}</span>
                  <span className={m.rowMeta}>{c.error ? 'Not sent' : 'Waiting'}</span>
                  {c.error && <IconButton label={`Try again: ${describe(c)}`} onClick={() => { if (userId) void flush(userId, true); }}><RotateCw size={14} aria-hidden /></IconButton>}
                  <IconButton label={`Discard: ${describe(c)}`} onClick={() => void drop(c)}><Trash2 size={14} aria-hidden /></IconButton>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>,
    document.body,
  );
}
