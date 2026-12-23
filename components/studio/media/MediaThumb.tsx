'use client';

import React, { useEffect, useState } from 'react';
import { FileText, Film, Image as ImageIcon, Link2, Music, Play, StickyNote } from 'lucide-react';
import { videoEmbed, type Media } from '@/lib/studio';
import s from '../studio.module.css';
import { Skeleton } from '@/components/ui/Skeleton';

const KIND_LABEL: Record<Media['kind'], string> = { image: 'Image', video: 'Video', audio: 'Audio', document: 'PDF', link: 'Link', note: 'Note' };

export function KindIcon({ kind, size = 18 }: { kind: Media['kind']; size?: number }) {
  if (kind === 'image') return <ImageIcon size={size} />;
  if (kind === 'video') return <Film size={size} />;
  if (kind === 'audio') return <Music size={size} />;
  if (kind === 'document') return <FileText size={size} />;
  if (kind === 'note') return <StickyNote size={size} />;
  return <Link2 size={size} />;
}

export const kindLabel = (kind: Media['kind']) => KIND_LABEL[kind] ?? 'Item';

function hostOf(url: string | null) {
  try { return url ? new URL(url).hostname.replace(/^www\./, '') : ''; } catch { return ''; }
}

/** How long a thumbnail may wait on its signed URL before the card gives up
 *  and shows its cover. Signing normally lands in well under a second; a
 *  wait past this is a failure, and a failure gets a designed state — never
 *  an infinite spinner (owner photo, Dec 11 2026: a PDF card spinning
 *  forever because grids only sign image/video paths). */
export const THUMB_SRC_TIMEOUT_MS = 8000;

/**
 * The visual for a media item at thumbnail size. `src` is the displayable URL
 * (signed for files); null while it loads.
 *
 * Only kinds that actually render from `src` — images and uploaded video —
 * may show a loading state, and only while a signed URL is genuinely on its
 * way. Documents, audio and links have no thumbnail to wait for: their cover
 * (kind icon + label) IS the visual, shown immediately. Grids deliberately
 * sign only image/video paths, so waiting on `src` for any other kind waits
 * forever.
 */
export function MediaThumbVisual({ media, src }: { media: Pick<Media, 'kind' | 'title' | 'external_url' | 'storage_path'> & { notes?: string | null }; src: string | null }) {
  // Failure state is keyed to the URL it belongs to: a fresh URL is a fresh
  // chance, with no effect needed to clear the old one.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const embed = media.kind === 'video' && media.external_url ? videoEmbed(media.external_url) : null;
  const shownSrc = src ?? embed?.thumbnail ?? null;
  const broken = !!shownSrc && failedSrc === shownSrc;
  const setBroken = () => setFailedSrc(shownSrc);
  const rendersFromSrc = media.kind === 'image' || (media.kind === 'video' && !!media.storage_path && !embed);
  const waiting = rendersFromSrc && !!media.storage_path && !src && !timedOut;

  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setTimedOut(true), THUMB_SRC_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [waiting]);

  if (media.kind === 'note') return <span className={s.noteThumb}>{(media.notes ?? '').slice(0, 220)}</span>;

  if (media.kind === 'image' && src && !broken) {
    // eslint-disable-next-line @next/next/no-img-element -- signed storage URL (short-lived token; the optimizer would cache one copy per signature)
    return <img src={src} alt={media.title} loading="lazy" decoding="async" onError={() => setBroken()} />;
  }
  if (embed?.thumbnail && !broken) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube/Vimeo/Drive thumbnail host */}
        <img src={embed.thumbnail} alt={media.title} loading="lazy" onError={() => setBroken()} />
        <span className={s.playBadge}><Play size={12} /> {embed.provider === 'youtube' ? 'YouTube' : embed.provider === 'vimeo' ? 'Vimeo' : 'Drive'}</span>
      </>
    );
  }
  if (media.kind === 'video' && media.storage_path && src && !broken) {
    return (
      <>
        <video src={`${src}#t=0.5`} preload="metadata" muted playsInline onError={() => setBroken()} />
        <span className={s.playBadge}><Play size={12} /> Video</span>
      </>
    );
  }
  if (waiting) {
    // Loading-system role 2: the card's shape is known, so the wait is a
    // content-shaped skeleton filling the thumb frame — not a lone ring.
    return (
      <span className={s.thumbWait} aria-busy="true" role="status" aria-label={`Loading ${media.title || kindLabel(media.kind)}`}>
        <Skeleton height="100%" radius={0} />
      </span>
    );
  }
  return (
    <span className={s.thumbIcon}>
      <KindIcon kind={media.kind} size={22} />
      {media.kind === 'link' || (media.external_url && media.kind !== 'image') ? hostOf(media.external_url) || kindLabel(media.kind) : kindLabel(media.kind)}
    </span>
  );
}
