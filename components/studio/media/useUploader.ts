'use client';

import { useCallback, useEffect, useId, useSyncExternalStore } from 'react';
import { studio, uploadProblem, type Media, type MediaMeta } from '@/lib/studio';

export interface UploadItem {
  key: string;
  name: string;
  state: 'uploading' | 'failed';
  error?: string;
  file: File;
}

/** Width/height/duration read in the browser, so layouts know the aspect ratio. */
async function readMeta(file: File): Promise<MediaMeta> {
  try {
    if (file.type.startsWith('image/') && typeof createImageBitmap === 'function') {
      const bmp = await createImageBitmap(file);
      const meta = { width: bmp.width, height: bmp.height };
      bmp.close();
      return meta;
    }
    if (file.type.startsWith('video/') || file.type.startsWith('audio/')) {
      const url = URL.createObjectURL(file);
      try {
        const el = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio');
        el.preload = 'metadata';
        el.src = url;
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          el.onloadedmetadata = done;
          el.onerror = done;
          setTimeout(done, 4000);
        });
        const v = el as HTMLVideoElement;
        return {
          duration_seconds: Number.isFinite(el.duration) ? Math.round(el.duration * 10) / 10 : null,
          width: v.videoWidth || null,
          height: v.videoHeight || null,
        };
      } finally {
        URL.revokeObjectURL(url);
      }
    }
  } catch { /* metadata is a nicety; the upload still proceeds */ }
  return {};
}

// The queues live outside React, keyed per uploader, so an upload that is
// still running when its screen remounts (the Library's sections each remount
// the tab) keeps its place, and a failure keeps its Retry.
const queues = new Map<string, UploadItem[]>();
const listeners = new Set<() => void>();
const EMPTY: UploadItem[] = [];
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function update(key: string, fn: (q: UploadItem[]) => UploadItem[]) {
  const next = fn(queues.get(key) ?? EMPTY);
  if (next.length) queues.set(key, next); else queues.delete(key);
  listeners.forEach((l) => l());
}

/**
 * Upload queue for the project library. Files upload one at a time (steady on
 * weak connections); each shows until it succeeds, and a failure stays listed
 * with its reason and a retry. With `keep`, the queue outlives the component
 * for that name and project (the Library passes 'library').
 */
export function useUploader(projectId: string | null, userId: string | null, onUploaded: (m: Media) => void, board?: string | null, keep?: string) {
  const ownId = useId();
  const key = keep ? `${keep}:${projectId ?? ''}` : ownId;
  const queue = useSyncExternalStore(subscribe, () => queues.get(key) ?? EMPTY, () => EMPTY);
  const setQueue = useCallback((fn: (q: UploadItem[]) => UploadItem[]) => update(key, fn), [key]);
  // A queue that belongs to this component alone goes with it.
  useEffect(() => (keep ? undefined : () => { queues.delete(key); }), [keep, key]);

  const runOne = useCallback(async (item: UploadItem) => {
    if (!projectId || !userId) return;
    setQueue((q) => q.map((x) => (x.key === item.key ? { ...x, state: 'uploading', error: undefined } : x)));
    try {
      const meta = await readMeta(item.file);
      const media = await studio.uploadFile(projectId, userId, item.file, { meta, board });
      setQueue((q) => q.filter((x) => x.key !== item.key));
      onUploaded(media);
    } catch (e) {
      setQueue((q) => q.map((x) => (x.key === item.key ? { ...x, state: 'failed', error: e instanceof Error ? e.message : 'Upload failed' } : x)));
    }
  }, [projectId, userId, onUploaded, board, setQueue]);

  const add = useCallback(async (files: FileList | File[]) => {
    const items: UploadItem[] = Array.from(files).map((file) => {
      const problem = uploadProblem(file);
      return { key: `${file.name}:${file.size}:${Math.random().toString(36).slice(2)}`, name: file.name, file, state: problem ? 'failed' : 'uploading', error: problem ?? undefined };
    });
    setQueue((q) => [...q, ...items]);
    for (const item of items) if (item.state === 'uploading') await runOne(item);
  }, [runOne, setQueue]);

  const retry = useCallback((itemKey: string) => {
    const item = queue.find((x) => x.key === itemKey);
    if (item && !uploadProblem(item.file)) void runOne(item);
  }, [queue, runOne]);

  const dismiss = useCallback((itemKey: string) => setQueue((q) => q.filter((x) => x.key !== itemKey)), [setQueue]);

  return { queue, add, retry, dismiss, busy: queue.some((x) => x.state === 'uploading') };
}
