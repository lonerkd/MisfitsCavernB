'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { listOwnCoverImages, signedThumbUrls, type CoverImage } from '@/lib/supabase/media';
import { coverUrlFor } from '@/lib/portfolio/cover';
import { Skeleton } from '@/components/ui/Skeleton';

/**
 * A portfolio cover is picked from the Library, never pasted as a raw link
 * (design upgrade Wave 3). The picker offers every image the person added to
 * any project's Library; one that cannot be a cover yet — an unpublished
 * upload, a private project, an archived still — stays visible with the
 * reason in plain words (lib/portfolio/cover.ts), so the fix is obvious
 * instead of the image silently missing. One click picks and closes.
 */

const choiceOf = (image: CoverImage) => coverUrlFor({
  id: image.id,
  kind: 'image',
  storagePath: image.storage_path,
  externalUrl: image.external_url,
  shared: image.shared,
  lifecycle: image.lifecycle,
  hiddenAt: image.hidden_at,
  projectVisibility: image.project_visibility,
}, typeof window !== 'undefined' ? window.location.origin : '');

function CoverThumb({ src, alt, width, height }: { src: string | null; alt: string; width?: number; height?: number }) {
  const box: React.CSSProperties = {
    width: width ?? '100%', height: height ?? undefined, aspectRatio: height ? undefined : '16 / 9',
    objectFit: 'cover', display: 'block', background: 'var(--media-bg)', borderRadius: 'var(--r-sm)',
  };
  if (!src) {
    return (
      <span aria-hidden style={{ ...box, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--media-fg-dim)', fontFamily: 'var(--mono)', fontSize: 11 }}>
        No cover
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- the person's own Library image, at an address the cover rules approved
  return <img src={src} alt={alt} style={box} />;
}

export function CoverPicker({
  userId, title, currentUrl, onPick, onClose,
}: {
  userId: string;
  /** The piece the cover is for, named in the dialog and its labels. */
  title: string;
  currentUrl?: string | null;
  onPick: (url: string) => void;
  onClose: () => void;
}) {
  const [images, setImages] = useState<CoverImage[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    listOwnCoverImages(userId).then((rows) => {
      setImages(rows);
      // Thumbnails for uploads are signed; a signing failure only costs the
      // previews, never the pick itself, so it does not fail the dialog.
      const paths = rows.map((r) => r.storage_path).filter((path): path is string => !!path);
      if (paths.length) signedThumbUrls(paths).then(setThumbs).catch(() => undefined);
    }).catch((err) => {
      setError(err instanceof Error ? err.message : 'Could not load your Library');
    });
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  return (
    <Modal title={`Cover for ${title}`} eyebrow="From your Library" onClose={onClose} wide>
      <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--fg-muted)', lineHeight: 1.5 }}>
        Covers come from your Library. A linked image works as it is; an upload works once it is
        published from a shared project. Anything that cannot be a cover yet says why.
      </p>
      {error ? (
        <div role="alert" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--danger)' }}>{error}</p>
          <Button variant="quiet" size="sm" onClick={() => { setError(null); setImages(null); load(); }}>Try again</Button>
        </div>
      ) : images === null ? (
        <div aria-label="Loading your Library" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} height="auto" radius="sm" style={{ aspectRatio: '16 / 9' }} />)}
        </div>
      ) : images.length === 0 ? (
        <EmptyState
          icon={<ImageIcon size={28} />}
          title="No images in your Library yet"
          subtitle="Add images in a project's Studio Library — upload a still or link one — then come back and pick a cover."
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
          {images.map((image) => {
            const choice = choiceOf(image);
            const thumb = image.storage_path ? thumbs[image.storage_path] ?? null : image.external_url;
            const current = !!choice.url && choice.url === currentUrl;
            return (
              <Button
                key={image.id}
                variant="ghost"
                disabled={!choice.url}
                aria-label={choice.url ? `Use ${image.title} as the cover for ${title}` : `${image.title} cannot be a cover yet: ${choice.note}`}
                onClick={() => { if (choice.url) { onPick(choice.url); onClose(); } }}
                style={{
                  display: 'grid', gap: 8, padding: 8, textAlign: 'left', height: 'auto',
                  alignItems: 'stretch', justifyContent: 'stretch', whiteSpace: 'normal', fontWeight: 400,
                  background: 'var(--fill)', color: 'var(--fg)',
                  border: `1px solid ${current ? 'var(--border-accent)' : 'var(--line)'}`,
                  borderRadius: 'var(--r-md)',
                }}
              >
                <CoverThumb src={thumb} alt="" />
                <span style={{ display: 'grid', gap: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{image.title}</span>
                  {image.project_title && (
                    <span style={{ fontSize: 11, color: 'var(--fg-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{image.project_title}</span>
                  )}
                  {current && <span style={{ fontSize: 11, color: 'var(--accent)' }}>Current cover</span>}
                  {choice.note && <span style={{ fontSize: 11, color: 'var(--fg-dim)', lineHeight: 1.45 }}>{choice.note}</span>}
                </span>
              </Button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

/**
 * The cover row on the manage screen: the whole thumbnail is the button that
 * opens the Library picker, with Choose and Remove beside it. Used for a new
 * piece (the chosen address waits in state) and for each piece already there.
 */
export function CoverField({
  userId, title, coverUrl, onPick, onRemove,
}: {
  userId: string;
  title: string;
  coverUrl: string | null;
  onPick: (url: string) => void;
  onRemove?: () => void;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>Cover</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Button
          variant="ghost"
          aria-label={`${coverUrl ? '' : 'No cover. '}Choose a cover for ${title} from your Library`}
          onClick={() => setPicking(true)}
          style={{ padding: 0, height: 'auto', background: 'none', border: '1px solid var(--line)', borderRadius: 'var(--r-sm)', display: 'block' }}
        >
          <CoverThumb src={coverUrl} alt={coverUrl ? `Cover of ${title}` : ''} width={128} height={72} />
        </Button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="quiet" size="sm" onClick={() => setPicking(true)}>Choose from Library</Button>
          {coverUrl && onRemove && <Button variant="ghost" size="sm" onClick={onRemove}>Remove</Button>}
        </div>
      </div>
      {picking && (
        <CoverPicker userId={userId} title={title} currentUrl={coverUrl} onPick={onPick} onClose={() => setPicking(false)} />
      )}
    </div>
  );
}
