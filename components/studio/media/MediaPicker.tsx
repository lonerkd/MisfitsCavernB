'use client';

import React, { useCallback, useState } from 'react';
import { Link2 } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import type { LiveRows, Media } from '@/lib/studio';
import { ErrorBar } from '../ui';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { MediaFilters, MediaGrid, GridSkeleton, useMediaFilters } from './MediaGrid';
import { AddLinkForm, UploadButton, UploadQueue } from './AddMedia';
import { useUploader } from './useUploader';

/**
 * Choose library items (or add new ones on the spot) — used to attach
 * references to a scene from the Studio and from the editor. New uploads and
 * links are selected automatically.
 */
export function MediaPicker({
  title,
  projectId,
  userId,
  media,
  excludeIds,
  confirmLabel = 'Link',
  onPick,
  onClose,
}: {
  title: string;
  projectId: string;
  userId: string;
  media: LiveRows<Media>;
  excludeIds?: Set<string>;
  confirmLabel?: string;
  onPick: (ids: string[]) => Promise<void> | void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const available = media.rows.filter((m) => !excludeIds?.has(m.id));
  const f = useMediaFilters(available);

  const added = useCallback((m: Media) => {
    media.upsertLocal(m);
    setSelected((prev) => new Set(prev).add(m.id));
  }, [media]);
  const uploader = useUploader(projectId, userId, added);

  const toggle = (m: Media) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(m.id)) next.delete(m.id); else next.add(m.id);
    return next;
  });

  const confirm = async () => {
    if (!selected.size || busy) return;
    setBusy(true);
    try {
      await onPick(Array.from(selected));
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={title}
      size="lg"
      onClose={onClose}
      actions={
        <>
          <UploadButton primary={false} onFiles={(files) => void uploader.add(files)} />
          <Button type="button" variant="quiet" size="sm" leftIcon={<Link2 aria-hidden />} aria-expanded={adding} onClick={() => setAdding((a) => !a)}>Add link</Button>
          <Button type="button" variant="primary" size="sm" disabled={!selected.size || busy || uploader.busy} onClick={confirm}>
            {busy ? 'Linking…' : `${confirmLabel}${selected.size ? ` ${selected.size}` : ''}`}
          </Button>
        </>
      }
    >
      {adding && <AddLinkForm projectId={projectId} userId={userId} onAdded={added} onCancel={() => setAdding(false)} />}
      <UploadQueue queue={uploader.queue} onRetry={uploader.retry} onDismiss={uploader.dismiss} />
      {media.status === 'error' && <ErrorBar message={media.error ?? 'Could not load the library'} onRetry={() => void media.reload()} />}
      {media.status === 'loading' ? (
        <GridSkeleton count={6} />
      ) : available.length === 0 ? (
        <EmptyState
          icon={<Link2 size={26} />}
          title={media.rows.length ? 'Everything in the library is already linked here' : 'The library is empty'}
          subtitle="Upload a file or paste a link."
        />
      ) : (
        <>
          <MediaFilters f={f} />
          <MediaGrid items={f.filtered} onOpen={toggle} selected={selected} />
        </>
      )}
    </Modal>
  );
}
