'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertCircle, Link2, RotateCw, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { ACCEPTED_UPLOAD_TYPES, studio, type Media } from '@/lib/studio';
import { lookupLink } from '@/lib/integrations/lookup';
import type { Pin } from '@/lib/integrations/links';
import type { UploadItem } from './useUploader';
import { cx } from '../ui';
import s from '../studio.module.css';
import { InlineSpinner } from '@/components/ui/Loading';
import { keepOnce } from '@/lib/intake/keep';

/** "Upload" button backed by a hidden file input. */
export function UploadButton({ onFiles, primary = true, label = 'Upload' }: { onFiles: (files: File[]) => void; primary?: boolean; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button type="button" size="sm" variant={primary ? 'primary' : 'quiet'} leftIcon={<Upload aria-hidden />} onClick={() => input.current?.click()}>
        {label}
      </Button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPTED_UPLOAD_TYPES}
        hidden
        onChange={(e) => { if (e.target.files?.length) onFiles(Array.from(e.target.files)); e.target.value = ''; }}
      />
    </>
  );
}

/**
 * Paste a web address into the library. A YouTube or Vimeo video comes in
 * under its real title (and channel); a public Pinterest board offers to
 * bring in its pins; anything else (an image, a pin, a page) as it is.
 */
export function AddLinkForm({ projectId, userId, board, initialUrl, initialPinboard, onAdded, onCancel }: { projectId: string; userId: string; board?: string | null; initialUrl?: string; initialPinboard?: { board: string | null; pins: Pin[] }; onAdded: (m: Media) => void; onCancel: () => void }) {
  const { toast } = useToast();
  const [url, setUrl] = useState(initialUrl ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinboard, setPinboard] = useState<{ board: string | null; pins: Pin[] } | null>(initialPinboard ?? null);
  /** The address this person already keeps on the project (3.87): the form says so and offers to add it again. */
  const [repeat, setRepeat] = useState<string | null>(null);

  const done = (message: string) => {
    toast(message, 'success');
    setUrl('');
    setPinboard(null);
    onCancel();
  };

  const submit = async (e: React.FormEvent, again = false) => {
    e.preventDefault();
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      // Kept once (3.87), as a paste and Capture are: a link already kept says so, and "Add it again" goes past it
      // (the person may have removed the library item since, which does not forget the key).
      const add = () => captureLink(projectId, userId, url, board);
      const kept = again ? { repeat: false as const, value: await add() } : await keepOnce(projectId, userId, url, add, (r) => r.kind !== 'board');
      if (kept.repeat) { setRepeat(url); return; }
      setRepeat(null);
      const result = kept.value;
      if (result.kind === 'board') {
        setPinboard({ board: result.board, pins: result.pins });
        return;
      }
      onAdded(result.media);
      done('Added to the library');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the link');
    } finally {
      setBusy(false);
    }
  };

  const addPins = async () => {
    if (!pinboard || busy) return;
    setBusy(true);
    setError(null);
    try {
      const added = await studio.addPins(projectId, userId, pinboard.pins, board || pinboard.board);
      added.forEach(onAdded);
      done(`${added.length} pin${added.length === 1 ? '' : 's'} added`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the pins');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={s.panel} style={{ marginBottom: 18, padding: 14 }}>
      <div className={s.row}>
        <Link2 size={14} className={s.dim} aria-hidden />
        <label className={s.srOnly} htmlFor="studio-add-link">Web address</label>
        <Input id="studio-add-link" data-autofocus autoFocus style={{ flex: 1, minWidth: 0 }} type="url" inputMode="url" placeholder="Paste a link — an article, Wikipedia, YouTube, Vimeo, an image, a Pinterest pin or board…" value={url} onChange={(e) => { setUrl(e.target.value); setPinboard(null); setRepeat(null); }} />
        <Button type="submit" size="sm" disabled={busy || !url.trim() || !!pinboard}>{busy && !pinboard ? 'Adding…' : 'Add'}</Button>
        <Button type="button" size="sm" variant="quiet" onClick={onCancel}>Cancel</Button>
      </div>
      {pinboard && (
        <div className={s.row} style={{ marginTop: 10, justifyContent: 'space-between', flexWrap: 'wrap' }} role="status">
          <span className={s.hint}>
            Pinterest board{pinboard.board ? ` “${pinboard.board}”` : ''} · its latest {pinboard.pins.length} pin{pinboard.pins.length === 1 ? '' : 's'}, onto the board “{board || pinboard.board || 'Pinterest'}”.
          </span>
          <Button type="button" size="sm" disabled={busy} onClick={addPins}>{busy ? 'Adding…' : `Add ${pinboard.pins.length} pin${pinboard.pins.length === 1 ? '' : 's'}`}</Button>
        </div>
      )}
      {repeat === url && (
        <div className={s.row} style={{ marginTop: 10, justifyContent: 'space-between', flexWrap: 'wrap' }} role="status">
          <span className={s.hint}>You already kept this link in this project.</span>
          <Button type="button" size="sm" variant="quiet" disabled={busy} onClick={(e) => void submit(e, true)}>Add it again</Button>
        </div>
      )}
      {error && <div className={cx(s.hint, s.queueError)} style={{ marginTop: 8 }} role="alert">{error}</div>}
    </form>
  );
}

/**
 * Keep one web address in the library, as the Add link form does: a YouTube
 * or Vimeo video under its real title (and channel), anything else as it is.
 * A public Pinterest board is not added here: its pins are offered first,
 * so the answer is the board for the form to show.
 */
export async function captureLink(projectId: string, userId: string, url: string, board?: string | null): Promise<{ kind: 'media'; media: Media } | { kind: 'board'; board: string | null; pins: Pin[] }> {
  const found = await lookupLink(url);
  if (found.type === 'board') {
    if (!found.pins.length) throw new Error(found.error ?? 'That board has no pins we can see — is it public?');
    return { kind: 'board', board: found.board, pins: found.pins };
  }
  if (found.type === 'pin') {
    // One pin comes in as its picture, with the pin's page in its notes, as a board's pins do.
    const [media] = await studio.addPins(projectId, userId, [found.pin], board ?? null);
    if (media) return { kind: 'media', media };
  }
  if (found.type === 'page') {
    const d = found.details;
    const notes = [d.description, d.site ? `From ${d.site}` : null].filter(Boolean).join('\n\n');
    const media = await studio.addLink(projectId, userId, { url, board, title: d.title, notes: notes || null });
    return { kind: 'media', media };
  }
  const details = found.type === 'video' ? found.details : null;
  const media = await studio.addLink(projectId, userId, { url, board, title: details?.title, notes: details?.author ? `By ${details.author}` : null });
  return { kind: 'media', media };
}

/** Write a note into the library — the same kind of note a phone captures on the go. */
export function AddNoteForm({ projectId, userId, board, onAdded, onCancel }: { projectId: string; userId: string; board?: string | null; onAdded: (m: Media) => void; onCancel: () => void }) {
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<string | null>(null);
  const submit = async (e: React.FormEvent, again = false) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      // The same note kept twice is one note (3.87); "Add it again" goes past the check.
      const add = () => studio.addNote(projectId, userId, { title, text, board });
      const kept = again ? { repeat: false as const, value: await add() } : await keepOnce(projectId, userId, text, add);
      if (kept.repeat) { setRepeat(text); return; }
      onAdded(kept.value);
      toast('Note added to the library', 'success');
      onCancel();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the note');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className={s.panel} style={{ marginBottom: 18, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label className={s.srOnly} htmlFor="studio-note-title">Note title</label>
      <Input id="studio-note-title" placeholder="Title (optional)" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className={s.srOnly} htmlFor="studio-note-text">Note</label>
      <Textarea id="studio-note-text" data-autofocus autoFocus rows={4} maxLength={5000} placeholder="A line, an idea, what someone said…" value={text} onChange={(e) => { setText(e.target.value); setRepeat(null); }} />
      <div className={s.row} style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <Button type="button" size="sm" variant="quiet" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={busy || !text.trim()}>{busy ? 'Saving…' : 'Add note'}</Button>
      </div>
      {repeat === text && (
        <div className={s.row} style={{ justifyContent: 'space-between', flexWrap: 'wrap' }} role="status">
          <span className={s.hint}>You already kept this note in this project.</span>
          <Button type="button" size="sm" variant="quiet" disabled={busy} onClick={(e) => void submit(e, true)}>Add it again</Button>
        </div>
      )}
      {error && <div className={cx(s.hint, s.queueError)} role="alert">{error}</div>}
    </form>
  );
}

export function UploadQueue({ queue, onRetry, onDismiss }: { queue: UploadItem[]; onRetry: (key: string) => void; onDismiss: (key: string) => void }) {
  if (!queue.length) return null;
  return (
    <div className={s.queue} aria-live="polite">
      {queue.map((item) => (
        <div key={item.key} className={s.queueRow}>
          {item.state === 'uploading' ? <InlineSpinner /> : <AlertCircle size={14} className={s.queueError} aria-hidden />}
          <span className={s.queueName}>{item.name}</span>
          {item.state === 'uploading' ? (
            <span>Uploading…</span>
          ) : (
            <>
              <span className={s.queueError}>{item.error}</span>
              <IconButton size="sm" label={`Retry ${item.name}`} onClick={() => onRetry(item.key)}><RotateCw size={14} /></IconButton>
              <IconButton size="sm" label={`Dismiss ${item.name}`} onClick={() => onDismiss(item.key)}><X size={14} /></IconButton>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** Full-window drop target while files are dragged over the page. */
export function useFileDrop(onFiles: (files: File[]) => void, enabled = true) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const cb = useRef(onFiles);
  useLayoutEffect(() => { cb.current = onFiles; });
  useEffect(() => {
    if (!enabled) return;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); depth.current++; setOver(true); };
    const leave = (e: DragEvent) => { if (!hasFiles(e)) return; depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false); };
    const overFn = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setOver(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length) cb.current(files);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', overFn);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', overFn);
      window.removeEventListener('drop', drop);
    };
  }, [enabled]);
  return over;
}

export function DropOverlay({ label }: { label: string }) {
  return (
    <div className={s.dropOverlay} aria-hidden>
      <div className={s.dropInner}><Upload size={22} style={{ marginBottom: 10 }} /><div>{label}</div></div>
    </div>
  );
}
